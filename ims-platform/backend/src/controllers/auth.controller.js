'use strict';

const User = require('../models/User');
const { logAction } = require('../middleware/audit');
const { signAccessToken, signRefreshToken } = require('../middleware/auth');
const { totp } = require('otplib');
const qrcode = require('qrcode');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Settings = require('../models/Settings');
const BillingService = require('../services/billing.service');
const EmailService = require('../services/email.service');

exports.register = async (req, res, next) => {
    try {
        const { name, email, password, role, roles, department, position } = req.body;
        if (!name || !email || !password) {
            return res.status(400).json({ error: 'Name, email, and password are required' });
        }

        if (!req.tenantDb) {
            return res.status(400).json({ error: 'Workspace context missing. Cannot register user.' });
        }

        const TenantUser = req.tenantDb.model('User');
        const exists = await TenantUser.findOne({ email: email.toLowerCase() });
        if (exists) return res.status(409).json({ error: 'Email already registered in this workspace' });

        // User Requirement: ADMIN SHOULD AND WILL ONLY BELONG TO ONE COMPANY
        // Check if this email is an admin/owner of ANY company in the system
        const Company = require('../models/superadmin/Company');
        const globalAdmin = await Company.findOne({ adminEmail: email.toLowerCase() });
        if (globalAdmin && globalAdmin._id.toString() !== req.company?._id?.toString()) {
            return res.status(403).json({ error: 'This email is registered as an administrator of another workspace and cannot be added to this one.' });
        }

        // Check if ANY admin exists in this workspace
        const adminExists = await TenantUser.exists({ roles: 'admin' });

        // Multi-role handling
        let safeRoles = (roles && Array.isArray(roles)) ? roles : [(role || 'employee')];

        // Validation & Normalization
        const validRoles = ['admin', 'manager', 'hr', 'employee', 'client'];
        safeRoles = [...new Set(safeRoles.filter(r => validRoles.includes(r)))];
        if (safeRoles.length === 0) safeRoles = ['employee'];

        // Security check
        const isGrantingHigherPrivilage = safeRoles.some(r => ['admin', 'hr'].includes(r));

        if (!adminExists) {
            // First user is ALWAYS admin if no admin exists in the system
            safeRoles = ['admin'];
        } else if (isGrantingHigherPrivilage && req.user?.role !== 'admin') {
            // Only logged-in admin can grant admin/hr to others
            // If not logged in as admin (e.g. public signup), force to employee
            safeRoles = ['employee'];
        }

        // Auto-generate employeeId if it's an employee/manager/hr and not provided
        let employeeId = req.body.employeeId;
        if (!employeeId && safeRoles.some(r => ['employee', 'manager', 'hr'].includes(r))) {
            const count = await TenantUser.countDocuments();
            employeeId = `EMP-${String(count + 1).padStart(4, '0')}`;
        }

        // Enforce user limit if not the first admin
        if (adminExists) {
            const limitCheck = await BillingService.enforceUserLimit(req.company?._id);
            if (!limitCheck.allowed) {
                return res.status(403).json({
                    error: `User limit reached for your ${limitCheck.plan} plan (${limitCheck.current}/${limitCheck.max}). Please upgrade.`,
                    limitReached: true
                });
            }
        }

        // If this is the primary admin, don't store password in tenant DB
        const isSelfAdmin = req.company?.adminEmail === email.toLowerCase();
        
        const user = await TenantUser.create({ 
            name, 
            email: email.toLowerCase(), 
            password: isSelfAdmin ? undefined : password, 
            roles: safeRoles, 
            employeeId, 
            department, 
            position 
        });

        // Map User in the System Database for Central Login
        const TenantUserMapping = require('../models/superadmin/TenantUserMapping');
        // CVE-2 Fix: Use both email and companyId in the filter to handle multi-workspace users correctly
        await TenantUserMapping.findOneAndUpdate(
            { email: user.email.toLowerCase(), companyId: req.company._id },
            { companyId: req.company._id },
            { upsert: true }
        );

        const token = signAccessToken(user._id, req.company._id);
        const refreshToken = signRefreshToken(user._id, req.company._id);

        // Notify via Automation Service
        const AutomationService = require('../services/automation.service');
        await AutomationService.trigger({
            eventType: 'user_onboarded',
            triggeredBy: req.user?._id || user._id, // If admin created, use admin, else self
            targetUser: user._id,
            relatedItem: { itemId: user._id, itemModel: 'User' },
            description: `Welcome to the team, ${user.name}! Your account is ready.`,
            metadata: { hasTemporaryPassword: !!password } // Don't send raw password to logs
        }, req.tenantDb); // Pass tenantDb to automation

        if (req.user) {
            const Notification = req.tenantDb.model('Notification');
            const { getIo } = require('../sockets');
            const Settings = req.tenantDb.model('Settings');
            const settings = await Settings.findOne();
            const companyName = settings?.companyName || req.company?.companyName || 'Your Company';
            const subject = encodeURIComponent(`Welcome to ${companyName}`);
            const body = encodeURIComponent(`Hi ${user.name},\n\nYour account has been created.\nEmail: ${user.email}\nPassword: ${password}\n\nLogin at: ${process.env.CLIENT_URL}`);
            const actionUrl = `mailto:${user.email}?subject=${subject}&body=${body}`;

            const notification = await Notification.create({
                userId: req.user._id,
                type: 'email_pending',
                title: 'Send Welcome Email',
                message: `New user ${user.name} created. Click to send their credentials.`,
                actionUrl,
            });
            const io = getIo();
            if (io) {
                io.to(req.user._id.toString()).emit('notification:new', {
                    _id: notification._id.toString(),
                    type: 'email_pending',
                    title: 'Send Welcome Email',
                    message: `New user ${user.name} created. Click to send their credentials.`,
                    actionUrl,
                    isRead: false,
                    createdAt: notification.createdAt
                });
            }
        }

        // ── Trial subscription + welcome email + Notification for first admin ──────────────
        if (!adminExists && safeRoles.includes('admin')) {
            try {
                const PlatformSettings = require('../models/superadmin/PlatformSettings');
                const ps = await PlatformSettings.getInstance();
                const trialResult = await BillingService.createTrialSubscription(req.company._id, user._id);
                const trialDaysActive = trialResult.trialDays || ps.trialDays || 14;
                
                await EmailService.notify(user, 'trial_started', { trialDays: trialDaysActive }, req.tenantDb);

                const Notification = req.tenantDb.model('Notification');
                const { getIo } = require('../sockets');
                
                // Add trial notification
                const trialNotification = await Notification.create({
                    userId: user._id,
                    type: 'system_alert',
                    title: 'Trial Evaluation Active',
                    message: `Welcome! You are currently on a ${trialDaysActive}-day free trial plan. Enjoy the platform.`,
                    link: '/dashboard/settings',
                });

                const io = getIo();
                if (io) {
                    io.to(user._id.toString()).emit('notification:new', {
                        _id: trialNotification._id.toString(),
                        type: 'system_alert',
                        title: 'Trial Evaluation Active',
                        message: `Welcome! You are currently on a ${trialDaysActive}-day free trial plan. Enjoy the platform.`,
                        link: '/dashboard/settings',
                        isRead: false,
                        createdAt: trialNotification.createdAt
                    });
                }
            } catch (billingErr) {
                console.error('[Auth] Trial creation/notification error (non-fatal):', billingErr.message);
            }
        }

        // Send Welcome Email (Proactive) via system SMTP
        try {
            await EmailService.sendWelcomeEmail(user, password, req.tenantDb);
        } catch (emailErr) {
            console.error('[Auth] Failed to send welcome email:', emailErr.message);
        }

        await logAction(user._id, 'REGISTER', 'user', user._id, {}, req);
        res.status(201).json({ token, refreshToken, user: sanitizeUser(user, req.company._id) });
    } catch (err) { next(err); }
};

// ─── Find Workspaces by Email ────────────────────────────────────────────────
exports.findWorkspaces = async (req, res, next) => {
    try {
        const { email } = req.query;
        if (!email) return res.status(400).json({ error: 'Email is required' });

        const TenantMapping = require('../models/superadmin/TenantUserMapping');
        const mappings = await TenantMapping.find({ email: email.toLowerCase() })
            .populate({
                path: 'companyId',
                select: 'companyName slug logoUrl brandColor address contactNumber email'
            });

        const workspaces = mappings.map(m => ({
            name: m.companyId.companyName,
            slug: m.companyId.slug,
            logo: m.companyId.logoUrl,
            brandColor: m.companyId.brandColor,
            _id: m.companyId._id
        })).filter(w => w.slug); // Only return those with a slug

        res.json({ workspaces });
    } catch (err) { next(err); }
};

// ─── Login ────────────────────────────────────────────────────────────────────
exports.login = async (req, res, next) => {
    try {
        const { email, password, mfaToken } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        // 1. Identify Tenant (Company)
        // CVE-6 Fix: If req.company is already set by subdomain detection (tenant-db middleware),
        // use it directly. This prevents cross-tenant login confusion.
        let company = req.company || null;

        if (!company) {
            // Fallback: look up via TenantUserMapping (main domain login)
            const TenantMapping = require('../models/superadmin/TenantUserMapping');
            const mapping = await TenantMapping.findOne({ email: email.toLowerCase() })
                .populate({ path: 'companyId', select: '+adminPasswordHash' });
            company = mapping ? mapping.companyId : null;
        }

        // Final fallback: check if unconfigured admin in Company registry
        if (!company) {
            const Company = require('../models/superadmin/Company');
            const unconfiguredCompany = await Company.findOne({ adminEmail: email.toLowerCase() }).select('+adminPasswordHash');

            if (unconfiguredCompany) {
                // BUGFIX: Safety guard for bcrypt.compare
                const isMatch = await bcrypt.compare(password, unconfiguredCompany.adminPasswordHash || '');
                if (isMatch) {
                    if (!unconfiguredCompany.databaseConfigured) {
                        return res.status(403).json({
                            error: 'Your workspace setup is incomplete. Please complete your registration or contact support.',
                            setupToken: unconfiguredCompany.metadata?.setupToken
                        });
                    }
                    company = unconfiguredCompany;
                }
            }
        }

        if (!company) {
            return next({ status: 401, message: 'We couldn\'t find an account with that email. Please sign up or contact your administrator.' });
        }

        // Set req.company for the error handler
        req.company = company;

        if (!company.databaseConfigured) {
            return res.status(403).json({
                error: 'Your workspace setup is incomplete. Please complete your registration or contact support.',
                setupToken: company.metadata?.setupToken
            });
        }

        // --- NEW: Onboarding Gate ---
        if (!company.isOnboardingComplete) {
            let onboardingToken = company.metadata?.onboardingToken;

            // CVE-8 Fix: If company was from Redis cache, it's a plain object and lacks .save()
            if (typeof company.save !== 'function') {
                const CompanyRegistry = require('../models/superadmin/Company');
                const freshCompany = await CompanyRegistry.findById(company._id);
                if (freshCompany) {
                    freshCompany.metadata = {
                        ...(freshCompany.metadata || {}),
                        onboardingToken
                    };
                    freshCompany.markModified('metadata');
                    await freshCompany.save();
                    company = freshCompany; // Update local reference
                }
            } else {
                company.metadata = {
                    ...(company.metadata || {}),
                    onboardingToken
                };
                company.markModified('metadata');
                await company.save();
            }
            console.log(`[Auth] Generated/Verified onboardingToken for ${company.companyName}`);

            return res.status(403).json({
                error: 'Your workspace requires setup. Redirecting to onboarding...',
                onboardingRequired: true,
                onboardingToken: onboardingToken
            });
        }

        if (company.isSuspended) {
            return res.status(403).json({ error: `Your workspace has been suspended: ${company.suspendedReason}. Please contact billing support.` });
        }

        // 2. Obtain Dynamic Connection for this specific Tenant
        const dbManager = require('../utils/dbManager');
        let tenantDb;
        try {
            tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        } catch (dbErr) {
            console.error(`[Auth] Tenant DB connection failed for ${company.companyName}:`, dbErr.message);
            return next({ 
                status: 500, 
                message: 'We\'re having trouble connecting to your workspace data. Please try again in a few moments or contact support.' 
            });
        }

        // 3. Authenticate User against the appropriate source of truth
        const isPrimaryAdmin = company.adminEmail && 
                              company.adminEmail.toLowerCase() === email.toLowerCase();
        let isMatch = false;
        let user;

        console.log(`[Auth Debug] Attempting login for ${email}. isPrimaryAdmin: ${isPrimaryAdmin}`);

        if (isPrimaryAdmin) {
            // ADMIN LOGIN: Validate against System DB
            // Ensure we have the hash (it's select: false)
            if (!company.adminPasswordHash) {
                const CompanyRegistry = require('../models/superadmin/Company');
                const fullCompany = await CompanyRegistry.findById(company._id).select('+adminPasswordHash');
                if (fullCompany) {
                    company.adminPasswordHash = fullCompany.adminPasswordHash;
                } else {
                    console.error(`[Auth] Failed to fetch full company record for admin auth: ${company._id}`);
                    return next({ status: 500, message: 'Authentication error. Please contact support.' });
                }
            }

            isMatch = await bcrypt.compare(password, company.adminPasswordHash || '');
            console.log(`[Auth Debug] Primary Admin bcrypt match: ${isMatch}`);
            
            if (!isMatch) {
                return next({ status: 401, message: 'Incorrect email or password. Please try again.' });
            }

            // Fetch the user record from Tenant DB for role/isActive/MFA info
            const TenantUser = tenantDb.model('User');
            user = await TenantUser.findOne({ email: email.toLowerCase() })
                .select('+mfaSecret +mfaEnabled +refreshTokens');
            
            if (!user) {
                console.warn(`[Auth] Admin verified in system DB but missing in tenant DB: ${email}. Creating shadow record...`);
                // Auto-fix: if they exist in System DB as owner but were purged from Tenant DB
                user = await TenantUser.create({
                    name: company.adminName,
                    email: email.toLowerCase(),
                    role: 'admin',
                    roles: ['admin'],
                    isActive: true
                });
            }
        } else {
            // EMPLOYEE LOGIN: Validate against Tenant DB
            const TenantUser = tenantDb.model('User');
            user = await TenantUser.findOne({ email: email.toLowerCase() })
                .select('+password +mfaSecret +mfaEnabled +refreshTokens');
            
            if (!user) {
                console.log(`[Auth Debug] User not found in Tenant DB: ${email}`);
                return next({ status: 401, message: 'Incorrect email or password. Please try again.' });
            }

            try {
                isMatch = await bcrypt.compare(password, user.password || '');
                console.log(`[Auth Debug] Employee bcrypt match for ${email}: ${isMatch}`);
            } catch (bcryptErr) {
                console.error(`[Auth] bcrypt.compare error for ${email}:`, bcryptErr.message);
                isMatch = false;
            }

            if (!isMatch) return next({ status: 401, message: 'Incorrect email or password. Please try again.' });
        }

        // Set temporary role hint for error handler if we found the user
        if (user) {
            req.user = { role: user.role || (user.roles && user.roles[0]) };
        }

        if (!user.isActive) {
            return next({ status: 401, message: 'Your account has been deactivated. Please contact your workspace administrator.' });
        }

        // MFA check
        if (user.mfaEnabled) {
            if (!mfaToken) {
                return res.status(200).json({ mfaRequired: true, userId: user._id });
            }
            // Use totp from otplib (already imported at the top)
            const valid = totp.check(mfaToken, user.mfaSecret);
            if (!valid) return next({ status: 401, message: 'The MFA code you entered is invalid. Please try again.' });
        }

        // 4. Generate Tokens binding the user AND the Company
        const accessToken = signAccessToken(user._id, company._id);
        const refreshToken = signRefreshToken(user._id, company._id);

        // Store refresh token hashed in Tenant DB
        const hashed = await bcrypt.hash(refreshToken, 8);
        user.refreshTokens = [...(user.refreshTokens || []).slice(-4), hashed]; // keep last 5

        await user.save({ validateBeforeSave: false });

        await logAction(user._id, 'LOGIN', 'user', user._id, {}, req);

        res.json({
            token: accessToken,
            refreshToken,
            user: sanitizeUser(user, company._id),
            company: {
                _id: company._id,
                companyName: company.companyName,
                slug: company.slug || null,
                logoUrl: company.logoUrl,
                databaseConfigured: company.databaseConfigured,
                isSuspended: company.isSuspended,
                suspendedReason: company.suspendedReason,
            }
        });
    } catch (err) {
        const fs = require('fs');
        fs.appendFileSync('auth_error.log', `[${new Date().toISOString()}] Login Error: ${err.stack}\n`);
        console.error(`[Auth] Login Error:`, err);
        next(err);
    }
};

// ─── Logout ───────────────────────────────────────────────────────────────────
exports.logout = async (req, res, next) => {
    try {
        const { refreshToken } = req.body;
        if (refreshToken && req.user && req.tenantDb) {
            const UserModel = req.tenantDb.model('User');
            const user = await UserModel.findById(req.user._id).select('+refreshTokens');
            if (user) {
                // Remove matching refresh token
                const checked = await Promise.all(
                    (user.refreshTokens || []).map(async (h) => {
                        if (!h) return null; // Skip nulls
                        const match = await bcrypt.compare(refreshToken, h).catch(() => false);
                        return match ? null : h;
                    })
                );
                user.refreshTokens = checked.filter(Boolean);
                await user.save({ validateBeforeSave: false });
            }
        }
        res.json({ message: 'Logged out successfully' });
    } catch (err) { next(err); }
};

// ─── Refresh Token ────────────────────────────────────────────────────────────
exports.refreshToken = async (req, res, next) => {
    try {
        const { refreshToken } = req.body;
        if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

        let decoded;
        try {
            decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
        } catch {
            return next({ status: 401, message: 'Invalid or expired refresh token' });
        }

        const companyId = decoded.companyId;
        if (!companyId) {
            return res.status(400).json({ error: 'Invalid token structure. Missing tenant binding.' });
        }

        const Company = require('../models/superadmin/Company');
        const company = await Company.findById(companyId);
        if (!company) return res.status(401).json({ error: 'Associated company not found' });

        const dbManager = require('../utils/dbManager');
        const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        const User = tenantDb.model('User');

        const user = await User.findById(decoded.id).select('+refreshTokens');
        if (!user) return next({ status: 401, message: 'User not found' });

        req.user = user;
        req.company = company;

        // Validate stored tokens
        const isValid = await Promise.any(
            (user.refreshTokens || []).map((h) => bcrypt.compare(refreshToken, h))
        ).catch(() => false);

        if (!isValid) return next({ status: 401, message: 'Refresh token not recognized' });

        const newAccessToken = signAccessToken(user._id, company._id);
        res.json({ token: newAccessToken });
    } catch (err) { next(err); }
};

// ─── Get Me ───────────────────────────────────────────────────────────────────
exports.getMe = async (req, res) => {
    const Company = require('../models/superadmin/Company');
    const company = await Company.findById(req.user.companyId || req.company?._id);
    res.json({
        user: sanitizeUser(req.user, req.user.companyId || req.company?._id),
        company: company ? {
            _id: company._id,
            companyName: company.companyName,
            logoUrl: company.logoUrl,
            databaseConfigured: company.databaseConfigured,
            isSuspended: company.isSuspended,
            suspendedReason: company.suspendedReason,
        } : null
    });
};

// ─── Change Password ──────────────────────────────────────────────────────────
exports.changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({ error: 'Both current and new password are required' });
        }

        const isPrimaryAdmin = req.company?.adminEmail === req.user.email;
        const User = req.tenantDb.model('User');
        const user = await User.findById(req.user._id).select('+password');
        
        if (isPrimaryAdmin) {
            // ADMIN CHANGE: Use System DB as source of truth
            const Company = require('../models/superadmin/Company');
            const company = await Company.findById(req.company._id).select('+adminPasswordHash');
            
            const ok = await bcrypt.compare(currentPassword, company.adminPasswordHash || '');
            if (!ok) return next({ status: 401, message: 'Current password is incorrect' });

            // Generate new hash
            const salt = await bcrypt.genSalt(12);
            const newPasswordHash = await bcrypt.hash(newPassword, salt);
            
            // Save ONLY to System DB
            await Company.findByIdAndUpdate(req.company._id, { adminPasswordHash: newPasswordHash });
            
            // Optional: Ensure tenant DB record has no password
            if (user.password) {
                user.password = undefined;
                await user.save({ validateBeforeSave: false });
            }
            console.log(`[Auth] Updated admin password in System DB for: ${user.email}`);
        } else {
            // EMPLOYEE CHANGE: Use Tenant DB as source of truth
            const ok = await bcrypt.compare(currentPassword, user.password || '');
            if (!ok) return next({ status: 401, message: 'Current password is incorrect' });

            user.password = newPassword;
            await user.save();
            console.log(`[Auth] Updated employee password in Tenant DB for: ${user.email}`);
        }

        await logAction(user._id, 'CHANGE_PASSWORD', 'user', user._id, {}, req);
        res.json({ message: 'Password updated successfully' });
    } catch (err) { next(err); }
};

// ─── MFA Setup ────────────────────────────────────────────────────────────────
exports.setupMFA = async (req, res, next) => {
    try {
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        const companyName = settings?.companyName || req.company?.companyName || 'Your Company';
        const secret = totp.generateSecret();
        const uri = totp.keyuri(req.user.email, companyName, secret);
        const qrCode = await qrcode.toDataURL(uri);
        res.json({ secret, qrCode, provisioningUri: uri });
    } catch (err) { next(err); }
};

// ─── MFA Enable ───────────────────────────────────────────────────────────────
exports.enableMFA = async (req, res, next) => {
    try {
        const { secret, token } = req.body;
        if (!totp.check(token, secret)) {
            return res.status(400).json({ error: 'Invalid MFA token' });
        }
        const User = req.tenantDb.model('User');
        await User.findByIdAndUpdate(req.user._id, { mfaEnabled: true, mfaSecret: secret });
        await logAction(req.user._id, 'MFA_ENABLED', 'user', req.user._id, {}, req);
        res.json({ message: 'MFA enabled successfully' });
    } catch (err) { next(err); }
};

// ─── MFA Verify (during login) ────────────────────────────────────────────────
exports.verifyMFA = async (req, res, next) => {
    try {
        const { userId, token } = req.body;
        // MFA Verify acts during Login when they don't have a normal token yet.
        // We need to look up their tenant mapping again.

        // Wait, how do we know their company? We need email!
        // Right now frontend sends { userId, token } for verifyMFA?
        // Let's actually check: during login, we just return `mfaRequired: true, userId: user._id`.
        // The token is not provided. So the frontend sends login request AGAIN with mfaToken to the /login endpoint!
        // Let me verify if /login handles this... Yes, `login` function supports mfaToken!
        // Wait, what is `verifyMFA` for? Does frontend even use it?
        // In login page: `await login(email, password, mfaToken);` which posts to `/login`!
        // So `verifyMFA` might be legacy or for something else?
        // Let's fix verifyMFA anyway just in case it is called with email instead of userId, or look up their company via mapping.
        // If they send userId, maybe we should just query TenantUserMapping by something else?
        // Actually, let's keep it safe. Since we don't know the DB here easily without email.
        return res.status(400).json({ error: 'Please submit MFA via the main /login endpoint.' });

    } catch (err) { next(err); }
};

// ─── Complete Workspace Setup (New Company Onboarding) ────────────────────────
exports.completeWorkspaceSetup = async (req, res, next) => {
    try {
        const { companyType, teamSize, enabledApps, enabledModules } = req.body;
        const onboardingTokenHeader = req.headers['x-onboarding-token'];

        let user = req.user;
        let companyId = req.companyId || req.company?._id;

        // If no authenticated user session, try to authorize via onboarding token
        if (!user && onboardingTokenHeader) {
            if (!req.company || req.company.metadata?.onboardingToken !== onboardingTokenHeader) {
                return res.status(403).json({ error: 'Invalid or expired onboarding token' });
            }

            // Find the primary admin in the tenant DB
            const User = req.tenantDb.model('User');
            user = await User.findOne({ role: 'admin' });
            companyId = req.company._id;
        }

        if (!user) {
            return res.status(401).json({ error: 'Authentication required to complete setup' });
        }

        // 1. Update CompanyConfig
        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        let config = await CompanyConfig.findOne();
        if (!config) {
            config = new CompanyConfig();
        }

        if (companyType) config.companyType = companyType;
        if (teamSize) config.teamSize = teamSize;
        if (enabledApps && Array.isArray(enabledApps)) config.enabledApps = enabledApps;
        if (enabledModules && Array.isArray(enabledModules)) config.enabledModules = enabledModules;

        await config.save();

        // 2. Update User flag
        const User = req.tenantDb.model('User');
        const updatedUser = await User.findByIdAndUpdate(
            user._id,
            { isFirstLogin: false },
            { new: true }
        );

        if (!updatedUser) {
            return res.status(404).json({ error: 'Admin user not found in workspace' });
        }

        // 3. Update Company status in System DB
        const Company = require('../models/superadmin/Company');
        await Company.findByIdAndUpdate(companyId, {
            isOnboardingComplete: true,
            'metadata.onboardingToken': null // clear token
        });

        // Clear Redis cache so subsequent API calls recognize onboarding is complete
        const { redis } = require('../config/redis');
        if (redis) {
            try {
                await redis.del(`company:${companyId.toString()}`);
            } catch (err) {
                console.warn('[Redis] Failed to invalidate company cache:', err.message);
            }
        }

        // 4. Generate Tokens for auto-login
        const accessToken = signAccessToken(updatedUser._id, companyId);
        const refreshToken = signRefreshToken(updatedUser._id, companyId);

        // Store refresh token hashed in Tenant DB for the admin
        const hashed = await bcrypt.hash(refreshToken, 8);
        updatedUser.refreshTokens = [...(updatedUser.refreshTokens || []).slice(-4), hashed];
        await updatedUser.save({ validateBeforeSave: false });

        // 5. Send Welcome Email to the Workspace Admin
        try {
            const PlatformSettings = require('../models/superadmin/PlatformSettings');
            const ps = await PlatformSettings.getInstance();
            const loginUrl = ps.platformApiUrl || process.env.CLIENT_URL || '';
            await EmailService.notify(updatedUser, 'company_welcome', { loginUrl }, req.tenantDb);
        } catch (emailErr) {
            console.error('[Auth] Failed to send company welcome email:', emailErr.message);
        }

        // 6. Log action
        await logAction(updatedUser._id, 'WORKSPACE_SETUP_COMPLETED', 'system', updatedUser._id, { companyType, teamSize, enabledApps }, req);

        res.json({
            success: true,
            message: 'Workspace configuration completed successfully.',
            token: accessToken,
            refreshToken,
            user: sanitizeUser(updatedUser, companyId),
            config
        });
    } catch (err) { next(err); }
};

// ─── Forgot Password ──────────────────────────────────────────────────────────
exports.forgotPassword = async (req, res, next) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ error: 'Email is required' });

        // Identify Tenant via mapping
        const TenantMapping = require('../models/superadmin/TenantUserMapping');

        let company = req.company || null;
        if (!company) {
            const mapping = await TenantMapping.findOne({ email: email.toLowerCase() })
                .populate('companyId');
            company = mapping ? mapping.companyId : null;
        }

        // Generic response to prevent email enumeration
        const genericOk = { message: 'If that email is registered and eligible, a new password has been sent.' };

        if (!company || !company.databaseConfigured) {
            return res.json(genericOk);
        }

        const dbManager = require('../utils/dbManager');
        let tenantDb;
        try {
            tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        } catch {
            return res.json(genericOk);
        }

        const TenantUser = tenantDb.model('User');
        const user = await TenantUser.findOne({ email: email.toLowerCase() });

        if (!user) return res.json(genericOk);

        // ── Admin-only restriction ──────────────────────────────────────────
        const userRole = user.role || (user.roles && user.roles[0]) || 'employee';
        const adminRoles = ['admin', 'manager'];
        if (!adminRoles.includes(userRole)) {
            return res.status(403).json({
                error: 'Password reset via email is only available for admin and manager accounts. Please contact your administrator.'
            });
        }

        // Generate a temporary password
        const crypto = require('crypto');
        const tempPassword = crypto.randomBytes(5).toString('hex'); // 10 chars
        
        const isPrimaryAdmin = company.adminEmail && company.adminEmail.toLowerCase() === email.toLowerCase();
        
        if (isPrimaryAdmin) {
            // PRIMARY ADMIN: Update System DB (Company record)
            const bcrypt = require('bcryptjs');
            const salt = await bcrypt.genSalt(12);
            const hashedTemp = await bcrypt.hash(tempPassword, salt);
            
            const CompanyRegistry = require('../models/superadmin/Company');
            await CompanyRegistry.findByIdAndUpdate(company._id, { adminPasswordHash: hashedTemp });
            
            // Wipe from Tenant DB to ensure no redundant storage
            user.password = undefined;
            await user.save({ validateBeforeSave: false });
            console.log(`[Forgot Password] System DB updated for Primary Admin: ${email}`);
        } else {
            // REGULAR EMPLOYEE: Update Tenant DB
            user.password = tempPassword;
            await user.save();
            console.log(`[Forgot Password] Tenant DB updated for Employee: ${email}`);
        }

        // Send email with new password via system SMTP (IMS SMTP)
        try {
            const companyName = company.companyName || 'Your Company';
            // sendForgotPasswordEmail forces CATEGORIES.SYSTEM
            const result = await EmailService.sendForgotPasswordEmail(user, tempPassword, companyName, tenantDb);
            
            if (!result || !result.success) {
                console.error('[Forgot Password] Email delivery failed:', result?.error);
            }
        } catch (emailErr) {
            console.error('[Forgot Password] Email service error:', emailErr.message);
        }

        await logAction(user._id, 'FORGOT_PASSWORD', 'user', user._id, {}, req);
        res.json(genericOk);
    } catch (err) { next(err); }
};

// ─── Check if email is eligible for forgot-password (admin/manager only) ──────
// Returns eligibility without leaking user existence details
exports.checkForgotEligibility = async (req, res, next) => {
    try {
        const email = (req.query.email || '').toLowerCase().trim();
        if (!email) return res.json({ eligible: false });

        const TenantMapping = require('../models/superadmin/TenantUserMapping');
        const mapping = await TenantMapping.findOne({ email }).populate('companyId');
        if (!mapping || !mapping.companyId?.databaseConfigured) return res.json({ eligible: false });

        const dbManager = require('../utils/dbManager');
        let tenantDb;
        try {
            tenantDb = await dbManager.getTenantConnection(mapping.companyId._id, mapping.companyId.mongoUri);
        } catch { return res.json({ eligible: false }); }

        const TenantUser = tenantDb.model('User');
        const user = await TenantUser.findOne({ email });
        if (!user) return res.json({ eligible: false });

        const userRole = user.role || (user.roles && user.roles[0]) || 'employee';
        res.json({ eligible: ['admin', 'manager'].includes(userRole) });
    } catch (err) { next(err); }
};

// ─── Google Auth Login ────────────────────────────────────────────────────────
exports.googleLogin = async (req, res, next) => {
    try {
        const { tokenId } = req.body;
        if (!tokenId) return res.status(400).json({ error: 'Google tokenId is required' });

        const { OAuth2Client } = require('google-auth-library');
        const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

        const ticket = await client.verifyIdToken({
            idToken: tokenId,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        const payload = ticket.getPayload();
        const email = payload.email.toLowerCase();
        
        const TenantUserMapping = require('../models/superadmin/TenantUserMapping');
        const mapping = await TenantUserMapping.findOne({ email }).populate('companyId');
        
        let tenantDb;
        const dbManager = require('../utils/dbManager');
        
        if (!mapping || !mapping.companyId?.databaseConfigured) {
             // Let user know they need to sign up or haven't configured DB
             return res.status(404).json({ error: 'No workspace found for this Google account. Please create an account.' });
        }
        
        try {
            tenantDb = await dbManager.getTenantConnection(mapping.companyId._id, mapping.companyId.mongoUri);
        } catch(err) {
            return res.status(500).json({ error: 'Failed to connect to workspace database.' });
        }
        
        const TenantUser = tenantDb.model('User');
        let user = await TenantUser.findOne({ email });

        if (!user) {
             // Unexpected: mapping exists but no user in DB. They need to create an account?
             return res.status(404).json({ error: 'User not found in workspace.' });
        }

        // Sync google profile picture if needed / available
        if (payload.picture && !user.photoUrl) {
            user.photoUrl = payload.picture;
        }
        if (!user.googleId) {
             user.googleId = payload.sub;
        }
        await user.save();

        if (!user.isActive) {
            return res.status(403).json({ error: 'Your account has been deactivated.' });
        }

        // Standard Login Procedure Returns
        const token = signAccessToken(user._id, mapping.companyId._id);
        const refreshToken = signRefreshToken(user._id, mapping.companyId._id);
        
        res.json({
            token,
            refreshToken,
            user: sanitizeUser(user, mapping.companyId._id),
            company: {
                _id: mapping.companyId._id,
                companyName: mapping.companyId.companyName,
                slug: mapping.companyId.slug,
                databaseConfigured: mapping.companyId.databaseConfigured,
                isOnboardingComplete: mapping.companyId.isOnboardingComplete,
                onboardingToken: mapping.companyId.metadata?.onboardingToken,
                setupToken: mapping.companyId.metadata?.setupToken
            }
        });

    } catch (err) {
        console.error('[GoogleLogin]', err);
        res.status(401).json({ error: 'Google Authentication failed. Invalid token.' });
    }
};

// ─── Helper ───────────────────────────────────────────────────────────────────
function sanitizeUser(user, companyId) {
    const u = user.toObject ? user.toObject() : { ...user };
    delete u.password;
    delete u.mfaSecret;
    delete u.refreshTokens;
    if (companyId) u.companyId = companyId;
    return u;
}

module.exports = exports;
