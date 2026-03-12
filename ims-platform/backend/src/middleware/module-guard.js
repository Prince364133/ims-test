'use strict';

/**
 * Module Guard Middleware
 * Prevents access to disabled applications or specific modules.
 * Usage: 
 *   const moduleGuard = require('../middleware/module-guard');
 *   router.get('/path', moduleGuard('crm'), controller.method); // App level check
 *   router.get('/path', moduleGuard(null, 'leads'), controller.method); // Module level check
 */
module.exports = function moduleGuard(appId, moduleId) {
    return async (req, res, next) => {
        try {
            const company = req.company;
            const tenantDb = req.tenantDb;
            
            if (!company && !tenantDb) {
                // If no company context or DB, we allow but log
                return next();
            }

            // Ensure we have enabledApps/enabledModules
            // req.company from tenant-db.js is the SuperAdmin Company model which doesn't have these.
            // We need CompanyConfig from the tenant's own database.
            let config = req.companyConfig;
            
            if (!config && tenantDb) {
                try {
                    const CompanyConfig = tenantDb.model('CompanyConfig');
                    config = await CompanyConfig.findOne().lean();
                    req.companyConfig = config; // Cache for rest of request
                } catch (dbErr) {
                    console.error('[Module Guard] Failed to fetch CompanyConfig:', dbErr.message);
                }
            }

            // If still no config, we might be in a state where it's not seeded or missing.
            // For safety in MVP, we allow if config is missing but log warning.
            if (!config) {
                console.warn(`[Module Guard] No configuration found for appId: ${appId}, moduleId: ${moduleId}. Proceeding with caution.`);
                return next();
            }

            if (process.env.DEBUG_AUTH === 'true') {
                console.log(`[Module Guard] Checking appId: ${appId}, moduleId: ${moduleId}`);
                console.log(`[Module Guard] Enabled Apps: ${config.enabledApps}`);
            }

            // Check App Level
            if (appId && config.enabledApps && !config.enabledApps.includes(appId)) {
                console.warn(`[Module Guard] App "${appId}" is DISABLED for this company.`);
                return res.status(403).json({
                    error: 'App Disabled',
                    message: `The ${appId} application is currently disabled for your workspace.`,
                    code: 'APP_DISABLED'
                });
            }

            // Check Module Level
            if (moduleId && config.enabledModules && !config.enabledModules.includes(moduleId)) {
                console.warn(`[Module Guard] Module "${moduleId}" is DISABLED for this company.`);
                return res.status(403).json({
                    error: 'Module Disabled',
                    message: `The ${moduleId} module is currently disabled for your workspace.`,
                    code: 'MODULE_DISABLED'
                });
            }

            next();
        } catch (err) {
            console.error('[Module Guard] Error:', err);
            next(); // Proceed to avoid hard-locking the UI on system glitches
        }
    };
};
