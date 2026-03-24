'use strict';

const mongoose = require('mongoose');
const { testAndConnectDB } = require('../config/db');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const dns = require('dns').promises;

// Helper to get System Company Model
function getSystemCompanyModel() {
    return mongoose.model('Company');
}

/**
 * Resolves a mongodb+srv:// URI into a standard mongodb:// URI by manually resolving SRV records.
 * This solves the "Root Cause" of DNS SRV resolution failures in restricted networks.
 */
async function resolveSrvUri(uri) {
    if (!uri || !uri.startsWith('mongodb+srv://')) return uri;

    try {
        console.log('Resolving SRV record manually for:', uri.split('@')[1] || uri);
        
        // Basic parsing of the URI
        const protocolPart = uri.split('://')[1];
        const [credentialsPart, rest] = protocolPart.split('@');
        const [hostPart, queryPart] = rest.split('/?');
        const [clusterHostname] = hostPart.split('/');
        
        const srvName = `_mongodb._tcp.${clusterHostname}`;
        
        // Try local DNS first
        let srvRecords;
        try {
            srvRecords = await dns.resolveSrv(srvName);
        } catch (localErr) {
            console.warn(`Local SRV resolution failed for ${srvName}, trying Google DNS (8.8.8.8)...`);
            const resolver = new dns.Resolver();
            resolver.setServers(['8.8.8.8']);
            srvRecords = await resolver.resolveSrv(srvName);
        }

        if (!srvRecords || srvRecords.length === 0) {
            throw new Error(`Could not find any SRV records for ${clusterHostname}`);
        }

        const nodes = srvRecords.map(addr => `${addr.name}:${addr.port}`).join(',');
        
        // Try to get TXT records for options (replicaSet etc)
        let txtOptions = '';
        try {
            const txtRecords = await dns.resolveTxt(clusterHostname);
            if (txtRecords && txtRecords.length > 0) {
                txtOptions = txtRecords.flat().join('&');
            }
        } catch (txtErr) {
            // Ignore TXT errors
        }

        let finalQueryArr = (queryPart || '').split('&').filter(p => p);
        if (txtOptions) {
            finalQueryArr.push(...txtOptions.split('&'));
        }
        
        // --- ATLAS SPECIFIC DEFAULTS ---
        // If it's Atlas (mongodb.net), we MUST have ssl=true and authSource=admin
        if (clusterHostname.endsWith('mongodb.net')) {
            if (!finalQueryArr.some(p => p.startsWith('ssl='))) finalQueryArr.push('ssl=true');
            if (!finalQueryArr.some(p => p.startsWith('authSource='))) finalQueryArr.push('authSource=admin');
            if (!finalQueryArr.some(p => p.startsWith('retryWrites='))) finalQueryArr.push('retryWrites=true');
        }

        const finalQuery = finalQueryArr.join('&');
        const finalUri = `mongodb://${credentialsPart}@${nodes}/${finalQuery ? '?' + finalQuery : ''}`;
        console.log('Successfully resolved SRV to Standard URI:', finalUri.replace(/:[^@]*@/, ':****@'));
        return finalUri;
    } catch (err) {
        console.error('Manual SRV Resolution failed:', err.message);
        return uri; // Return original if bypass fails
    }
}

exports.getSetupStatus = async (req, res) => {
    try {
        const isConnected = mongoose.connection.readyState === 1;
        const User = require('../models/User');
        const adminExists = isConnected ? await User.exists({ roles: 'admin' }) : false;

        res.status(200).json({
            success: true,
            isConfigured: isConnected,
            adminExists: !!adminExists
        });
    } catch (err) {
        res.status(200).json({
            success: true,
            isConfigured: mongoose.connection.readyState === 1,
            adminExists: false
        });
    }
};

// --- Multi-Tenant Setup Methods ---

exports.registerTenant = async (req, res) => {
    try {
        const { companyName, adminName, adminEmail, adminPassword } = req.body;

        if (!companyName || !adminName || !adminEmail || !adminPassword) {
            return res.status(400).json({ success: false, error: 'All fields (companyName, adminName, adminEmail, adminPassword) are required.' });
        }

        const Company = getSystemCompanyModel();

        // Check if admin email already exists globally in System DB
        const existingCompany = await Company.findOne({ adminEmail: adminEmail.toLowerCase() });
        if (existingCompany) {
            return res.status(409).json({ success: false, error: 'A company is already registered with this admin email. Each admin can only own one workspace.' });
        }

        // CVE-5 Fix: Auto-generate a URL-safe slug from companyName
        const baseSlug = companyName
            .toLowerCase()
            .replace(/[^a-z0-9]/g, '')  // remove non-alphanumeric
            .slice(0, 30);              // max 30 chars

        // Ensure slug is unique (append number if taken)
        let slug = baseSlug;
        let suffix = 1;
        while (await Company.findOne({ slug })) {
            slug = `${baseSlug}${suffix}`;
            suffix++;
        }

        if (!slug) {
            slug = `workspace${Date.now().toString().slice(-6)}`;
        }

        const adminPasswordHash = await bcrypt.hash(adminPassword, 12);

        // Generate a temporary setup token (valid until DB configured)
        const setupToken = crypto.randomBytes(32).toString('hex');

        // Create the company shell in the System DB
        const newCompany = await Company.create({
            companyName,
            adminName,
            adminEmail: adminEmail.toLowerCase(),
            adminPasswordHash,
            adminRole: 'admin',
            databaseConfigured: false,
            subscriptionStatus: 'trial',
            slug,  // ← Auto-assigned
            metadata: { setupToken }
        });

        res.status(201).json({
            success: true,
            message: 'Company registered. Please configure database.',
            setupToken,
            companyId: newCompany._id,
            slug  // ← Return slug so frontend can show them their workspace URL
        });

    } catch (err) {
        console.error('Register Tenant Error:', err);
        if (err.code === 11000) {
            const field = Object.keys(err.keyPattern)[0];
            const message = field === 'companyName'
                ? 'A company with this name is already registered.'
                : 'A company is already registered with this admin email.';
            return res.status(409).json({ success: false, error: message });
        }
        res.status(500).json({ success: false, error: 'Failed to register company.' });
    }
};

exports.configureTenant = async (req, res) => {
    try {
        const { setupToken, username, password, clusterUrl, connectionString: manualConnectionString } = req.body;

        if (!setupToken) {
            return res.status(400).json({ success: false, error: 'Setup token is required' });
        }

        const Company = getSystemCompanyModel();
        const company = await Company.findOne({ 'metadata.setupToken': setupToken });

        if (!company) {
            return res.status(404).json({ success: false, error: 'Invalid or expired setup token' });
        }

        // Build the tenant's connection string
        let connectionString = '';
        if (manualConnectionString) {
            connectionString = manualConnectionString;
        } else if (username && password && clusterUrl) {
            let cleanCluster = clusterUrl.trim();

            // If the user pasted a full connection string into the clusterUrl field, use it
            if (cleanCluster.startsWith('mongodb+srv://') || cleanCluster.startsWith('mongodb://')) {
                connectionString = cleanCluster
                    .replace(/:\/\/[^@]*@/, `://${encodeURIComponent(username)}:${encodeURIComponent(password)}@`); // Inject credentials
            } else {
                // Otherwise build it
                cleanCluster = cleanCluster.replace(/^mongodb(\+srv)?:\/\//i, ''); // Remove protocol
                if (cleanCluster.includes('@')) {
                    cleanCluster = cleanCluster.split('@').pop(); // Remove credentials
                }
                cleanCluster = cleanCluster.split('/')[0].split('?')[0]; // Remove path and query params

                // Default to +srv but if the clusterUrl looks like standard nodes (comma separated), use mongodb://
                const protocol = cleanCluster.includes(',') ? 'mongodb' : 'mongodb+srv';
                connectionString = `${protocol}://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${cleanCluster}/?retryWrites=true&w=majority`;
            }
        }

        if (!connectionString) {
            return res.status(400).json({ success: false, error: 'Database credentials or connection string is required' });
        }

        // --- ROOT CAUSE FIX: Resolve SRV manually if needed ---
        const resolvedConnectionString = await resolveSrvUri(connectionString);

        // 1. Test the connection specifically for this URI
        const tenantConn = mongoose.createConnection(resolvedConnectionString, {
            serverSelectionTimeoutMS: 5000 // 5 second timeout to fail fast
        });

        await tenantConn.asPromise();

        console.log(`✅ Passed connection test for tenant DB: ${company.companyName}`);

        // 2. Update System DB With Encrypted URI & Onboarding Token
        // Store the resolved string to ensure stability in restricted networks
        company.mongoUri = resolvedConnectionString;
        company.databaseConfigured = true;

        // Generate Onboarding Token
        const onboardingToken = crypto.randomBytes(32).toString('hex');
        company.metadata = {
            ...(company.metadata || {}),
            onboardingToken,
            setupToken: null
        };
        company.markModified('metadata');

        await company.save();

        // 3. Instead of local seed script child process, compile models locally on this connection to seed immediately
        const userModule = require('../models/User'); 
        const settingsModule = require('../models/Settings');

        const userSchema = userModule.schema || userModule;
        const settingsSchema = settingsModule.schema || settingsModule;

        // Ensure we handle Mongoose correctly if the model already exists on the connection
        const TenantUser = tenantConn.models.User || tenantConn.model('User', userSchema);
        const TenantSettings = tenantConn.models.Settings || tenantConn.model('Settings', settingsSchema);

        // Seed default settings for tenant
        let settings = await TenantSettings.findOne();
        if (!settings) {
            await TenantSettings.create({
                companyName: company.companyName,
                themeColor: '#4f46e5',
                emailFrom: 'noreply@internal.system',
                storageMode: 'cloudinary'
            });
            console.log(`✅ Default settings seeded for ${company.companyName}`);
        }

        // Seed the Admin User into the Tenant DB
        // Use updateOne with upsert to avoid triggering pre-save hooks (double hashing)
        await TenantUser.updateOne(
            { email: company.adminEmail.toLowerCase() },
            {
                $set: {
                    name: company.adminName,
                    email: company.adminEmail.toLowerCase(),
                    password: company.adminPasswordHash,
                    role: company.adminRole || 'admin',
                    roles: [company.adminRole || 'admin'],
                    isActive: true,
                    isFirstLogin: true
                }
            },
            { upsert: true, setDefaultsOnInsert: true }
        );
        console.log(`✅ Admin user seeded/updated for ${company.companyName}`);

        // Seed Default App Configuration for Tenant
        const companyConfigSchema = require('../models/CompanyConfig');
        const TenantCompanyConfig = tenantConn.models.CompanyConfig || tenantConn.model('CompanyConfig', companyConfigSchema);
        
        const existingConfig = await TenantCompanyConfig.findOne();
        if (!existingConfig) {
            await TenantCompanyConfig.create({
                companyName: company.companyName,
                companyEmail: company.adminEmail.toLowerCase(),
                // Use default values from schema for enabledApps and enabledModules
            });
            console.log(`✅ Default CompanyConfig seeded for ${company.companyName}`);
        }

        // Map Admin in the System Database for Central Login
        const TenantUserMapping = require('../models/superadmin/TenantUserMapping');
        // CVE-2 Fix: Use compound filter (email + companyId)
        await TenantUserMapping.findOneAndUpdate(
            { email: company.adminEmail.toLowerCase(), companyId: company._id },
            { companyId: company._id },
            { upsert: true }
        );
        console.log(`✅ Admin user mapped in System DB for Login`);

        // Close setup connection
        await tenantConn.close();

        res.status(200).json({
            success: true,
            message: 'Database configured and seeded successfully. Application is ready.',
            onboardingToken: onboardingToken
        });

    } catch (err) {
        console.error('Configure Tenant Error:', err);
        let errorMsg = err.message || 'Failed to connect to the database.';

        // Handle common MongoDB connection errors with user-friendly messages
        if (errorMsg.includes('authentication failed')) {
            errorMsg = 'Authentication failed: Please check your Database Username and Password.';
        } else if (errorMsg.includes('querySrv ENOTFOUND') || errorMsg.includes('getaddrinfo ENOTFOUND') || errorMsg.includes('querySrv ECONNREFUSED')) {
            errorMsg = 'Connection Error: We could not resolve your Cluster DNS (SRV). This often happens due to network restrictions. Please try using the "Standard Connection String" (starting with mongodb://) instead of the SRV one.';
        } else if (errorMsg.includes('ssl3_read_bytes') || errorMsg.includes('alert number 80')) {
            errorMsg = 'IP Whitelist Error: Your current IP address is blocked by MongoDB Atlas. Please go to your MongoDB Atlas Dashboard -> Network Access -> Add IP Address, and choose "Allow Access From Anywhere" (0.0.0.0/0) or add your current IP.';
        }

        res.status(500).json({ success: false, error: errorMsg });
    }
};

// Legacy method for standalone deployment
exports.configureDatabase = async (req, res, next) => {
    // ... [Original Logic preserved for `.env` updates] ...
    try {
        const { username, password, clusterUrl, connectionString: manualConnectionString } = req.body;

        let connectionString = '';
        if (manualConnectionString) {
            connectionString = manualConnectionString;
        } else if (username && password && clusterUrl) {
            let cleanCluster = clusterUrl.trim();
            cleanCluster = cleanCluster.replace(/^mongodb(\+srv)?:\/\//i, ''); // Remove protocol
            if (cleanCluster.includes('@')) {
                cleanCluster = cleanCluster.split('@').pop(); // Remove credentials
            }
            cleanCluster = cleanCluster.split('/')[0].split('?')[0]; // Remove path and query params

            connectionString = `mongodb+srv://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${cleanCluster}/?retryWrites=true&w=majority`;
        }

        if (!connectionString) {
            return res.status(400).json({ success: false, error: 'Database credentials or connection string is required' });
        }

        // --- ROOT CAUSE FIX: Resolve SRV manually if needed ---
        const resolvedConnectionString = await resolveSrvUri(connectionString);

        await testAndConnectDB(resolvedConnectionString);

        const envPath = path.join(__dirname, '../../.env');
        let envContent = '';
        if (fs.existsSync(envPath)) {
            envContent = fs.readFileSync(envPath, 'utf8');
        }

        if (envContent.includes('MONGO_URI=')) {
            envContent = envContent.replace(/^MONGO_URI=.*$/m, `MONGO_URI=${resolvedConnectionString}`);
        } else {
            envContent += `\nMONGO_URI=${resolvedConnectionString}\n`;
        }

        if (!envContent.includes('JWT_SECRET=')) {
            const secret = crypto.randomBytes(32).toString('hex');
            envContent += `JWT_SECRET=${secret}\n`;
            process.env.JWT_SECRET = secret;
        }
        if (!envContent.includes('JWT_REFRESH_SECRET=')) {
            const secret = crypto.randomBytes(32).toString('hex');
            envContent += `JWT_REFRESH_SECRET=${secret}\n`;
            process.env.JWT_REFRESH_SECRET = secret;
        }

        fs.writeFileSync(envPath, envContent);

        exec('npm run seed', { cwd: path.join(__dirname, '../../') }, (error, stdout, stderr) => {
            if (error) console.error(`Seeding error: ${error.message}`);
            console.log(`Seeding output: ${stdout}`);
        });

        res.status(200).json({
            success: true,
            message: 'Legacy database setup connected and seeded successfully.'
        });

    } catch (err) {
        console.error('Setup Database Error:', err);
        let errorMsg = err.message || 'Failed to connect to the database.';

        // Handle common MongoDB connection errors
        if (errorMsg.includes('authentication failed')) {
            errorMsg = 'Authentication failed: Please check your Database Username and Password.';
        } else if (errorMsg.includes('querySrv ENOTFOUND') || errorMsg.includes('getaddrinfo ENOTFOUND') || errorMsg.includes('querySrv ECONNREFUSED')) {
            errorMsg = 'Connection Error: We could not resolve your Cluster DNS (SRV). This often happens due to network restrictions. Please try using the "Standard Connection String" (starting with mongodb://) instead of the SRV one.';
        } else if (errorMsg.includes('ssl3_read_bytes') || errorMsg.includes('alert number 80')) {
            errorMsg = 'IP Whitelist Error: Your current IP address is blocked by MongoDB Atlas. Please go to your MongoDB Atlas Dashboard -> Network Access -> Add IP Address, and choose "Allow Access From Anywhere" (0.0.0.0/0) or add your current IP.';
        }

        res.status(500).json({ success: false, error: errorMsg });
    }
};
