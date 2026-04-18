'use strict';
const jwt = require('jsonwebtoken');
const Company = require('../models/superadmin/Company');
const dbManager = require('../utils/dbManager');

const mongoose = require('mongoose');

/**
 * Middleware to intercept requests, identify the tenant (company),
 * and attach the tenant's database connection to the request object.
 */
async function tenantDbMiddleware(req, res, next) {
    try {
        // FAST FAIL: Check if System DB is connected
        const { waitForDB } = require('../config/db');
        const dbReady = await waitForDB(3000); // Wait up to 3 seconds for connection

        if (!dbReady) {
            console.error(`[Tenant DB] System DB NOT connected. readyState: ${mongoose.connection.readyState}`);
            return res.status(503).json({
                error: 'Database connection is currently unavailable. Please check backend logs or white-list your IP in MongoDB Atlas.',
                retryAfter: 30
            });
        }

        // 0. Detect Workspace via Subdomain (e.g., snapshiksha.localhost:5000)
        const host = req.headers.host || '';
        const parts = host.split('.');
        const isLocalhost = host.includes('localhost') || host.includes('127.0.0.1');
        let subdomain = null;

        // Standardized logic matching frontend middleware
        if (isLocalhost) {
            // company.localhost:5000 -> ["company", "localhost:5000"]
            // OR localhost:5000 -> ["localhost:5000"]
            if (parts.length >= 2 && parts[parts.length - 1].split(':')[0] === 'localhost') {
                subdomain = parts[0].toLowerCase();
                if (subdomain === 'localhost') {
                    subdomain = null;
                }
            }
        } else {
            // company.ims.com -> ["company", "ims", "com"]
            if (parts.length > 2) {
                subdomain = parts[0].toLowerCase();
            }
        }

        // Validate subdomain against ignored list
        const ignoredSubdomains = ['www', 'ims', 'api', 'admin', 'app'];
        if (subdomain && ignoredSubdomains.includes(subdomain)) {
            subdomain = null;
        }

        // 0.5 Skip for public routes that don't need tenant DB context yet
        const publicRoutes = ['/api/auth/login', '/api/setup', '/api/public', '/api/health', '/api/auth/find-workspaces'];
        const isPublic = publicRoutes.some(route => req.path.startsWith(route));
        const isOnboardingRoute = (req.originalUrl || req.url).includes('/api/auth/complete-workspace-setup') || 
                                 (req.originalUrl || req.url).includes('/api/setup/configure') ||
                                 (req.originalUrl || req.url).includes('/api/setup/register') ||
                                 (req.originalUrl || req.url).includes('/api/setup/check-db');

        // Resolve companyId from header or JWT first, even for public routes
        let companyId = req.headers['x-tenant-id'];
        const authHeader = req.headers.authorization;
        let token = null;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7);
        } else if (req.query.token) {
            token = req.query.token;
        }

        if (!companyId && token) {
            try {
                const secret = process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET || 'secret';
                const decoded = jwt.verify(token, secret);
                if (decoded && decoded.companyId) companyId = decoded.companyId;
            } catch (e) {
                // Fallback to decode only if verify fails, but mark it as unverified
                // The actual 'protect' middleware will still properly verify and block access
                const decoded = jwt.decode(token);
                if (decoded && decoded.companyId) companyId = decoded.companyId;
            }
        }

        if ((isPublic || isOnboardingRoute) && !subdomain && !companyId) {
            if (process.env.DEBUG_TENANT === 'true') {
                console.log(`[Tenant DB] Public or Onboarding route on root domain (subdomain: ${subdomain}). Skipping tenant resolution.`);
            }
            if (!isOnboardingRoute) {
                return next();
            }
        }

        // 1. Identify Workspace (Subdomain -> Header -> JWT)
        // (companyId already resolved from header/JWT above if present)

        // If subdomain is present, prioritize it
        if (subdomain) {
            const companyBySlug = await Company.findOne({ slug: subdomain }).select('_id');
            if (companyBySlug) {
                companyId = companyBySlug._id.toString();
                console.log(`[Tenant DB] Resolved subdomain "${subdomain}" to companyId: ${companyId}`);
            } else {
                console.warn(`[Tenant DB] Subdomain "${subdomain}" provided but no company found with that slug.`);
            }
        }

        const onboardingTokenHeader = req.headers['x-onboarding-token'];

        // If onboardingToken is provided, resolve companyId from it
        if (!companyId && onboardingTokenHeader) {
            const companyByToken = await Company.findOne({ 'metadata.onboardingToken': onboardingTokenHeader }).select('_id');
            if (companyByToken) {
                companyId = companyByToken._id.toString();
                if (process.env.DEBUG_TENANT === 'true') {
                    console.log(`[Tenant DB] Resolved companyId from x-onboarding-token: ${companyId}`);
                }
            }
        }

        // If no explicit subdomain or header, try to extract from JWT token
        if (!companyId) {
            const authHeader = req.headers.authorization;
            let token = null;
            if (authHeader && authHeader.startsWith('Bearer ')) {
                token = authHeader.substring(7);
            } else if (req.query.token) {
                token = req.query.token;
            }

            if (token) {
                try {
                    const secret = process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET || 'secret';
                    const decoded = jwt.verify(token, secret);
                    if (decoded && decoded.companyId) {
                        companyId = decoded.companyId;
                        if (process.env.DEBUG_TENANT === 'true') {
                            console.log(`[Tenant DB] Resolved companyId from JWT (query/header): ${companyId}`);
                        }
                    }
                } catch (e) {
                    const decoded = jwt.decode(token);
                    if (decoded && decoded.companyId) companyId = decoded.companyId;
                }
            }
        }

        if (!companyId) {
            console.log(`[Tenant DB] No companyId resolved for path: ${req.path}. Subdomain: ${subdomain}, Header: ${req.headers['x-tenant-id']}`);
            if (mongoose.connection.readyState !== 1) {
                return res.status(503).json({
                    error: 'We\'re experiencing temporary connection issues. Please try again in 30 seconds.',
                    retryAfter: 30
                });
            }
            // Some routes don't need a tenant DB (like superadmin or setup)
            // Just proceed without setting req.tenantDb
            return next();
        }

        console.log(`[Tenant DB] Resolving connection for companyId: ${companyId}`);
        
        // 0.75 Validate companyId as a valid ObjectId to prevent CastError ("test" etc.)
        if (!mongoose.Types.ObjectId.isValid(companyId)) {
            console.error(`[Tenant DB] Invalid companyId provided: "${companyId}". Aborting resolution.`);
            return res.status(400).json({ error: 'Invalid workspace identifier provided. Please ensure your URL and headers are correct.' });
        }

        // 1. Fetch Company (with Redis Caching)
        let company = null;
        const { redis } = require('../config/redis');
        const cacheKey = `company:${companyId}`;

        if (redis) {
            try {
                const cached = await redis.get(cacheKey);
                if (cached) company = JSON.parse(cached);
            } catch (err) {
                console.warn('[Tenant DB] Redis cache read failed:', err.message);
            }
        }

        if (!company) {
            company = await Company.findById(companyId);
            if (!company) {
                return res.status(404).json({ error: 'Your workspace could not be found. Please check your URL or contact support.' });
            }

            if (redis) {
                try {
                    await redis.set(cacheKey, JSON.stringify(company), 'EX', 3600); // Cache for 1 hour
                } catch (err) {
                    console.warn('[Tenant DB] Redis cache write failed:', err.message);
                }
            }
        }

        // 2. Security & Onboarding Checks
        if (!company.databaseConfigured) {
            return res.status(403).json({ error: 'Your workspace setup is incomplete. Please complete your registration or contact your administrator.' });
        }

        // Strict Onboarding Enforcement: Block API access if onboarding is not done (unless it's the onboarding route or public branding)
        if (!company.isOnboardingComplete && !isOnboardingRoute && !isPublic) {
            return res.status(403).json({
                error: 'Your workspace requires setup. Redirecting to onboarding...',
                onboardingRequired: true
            });
        }

        // 3. Get connection from dbManager
        const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);

        // 4. Attach to request
        req.tenantDb = tenantDb;
        req.company = company;
        req.subdomain = subdomain; // Informative for logging

        next();
    } catch (err) {
        console.error('[Tenant DB Middleware Error]', err);
        return res.status(500).json({ error: 'Failed to connect to tenant database.' });
    }
}

module.exports = tenantDbMiddleware;
