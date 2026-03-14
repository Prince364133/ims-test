'use strict';

const mongoose = require('mongoose');
const dbManager = require('../utils/dbManager');
const Company = require('../models/superadmin/Company');

// In-memory status tracking (CompanyId -> Status)
const migrationStatuses = {};

/**
 * Get all tenant model names
 */
const getTenantModelNames = () => {
    const schemas = dbManager.getTenantSchemas();
    return Object.keys(schemas);
};

/**
 * Start Database Migration
 */
exports.startMigration = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Only admins can migrate database' });
        }

        const companyId = req.company._id.toString();
        if (migrationStatuses[companyId] && migrationStatuses[companyId].status === 'in-progress') {
            return res.status(400).json({ error: 'A migration is already in progress' });
        }

        const { dbHost, dbPort, dbUser, dbPass, dbName, dbSrv, useManualUri, manualUri } = req.body;

        // 1. Build Target URI
        let targetUri = '';
        if (useManualUri) {
            targetUri = manualUri;
        } else {
            const proto = dbSrv ? 'mongodb+srv' : 'mongodb';
            const auth = (dbUser && dbPass) ? `${encodeURIComponent(dbUser)}:${encodeURIComponent(dbPass)}@` : '';
            const port = (!dbSrv && dbPort) ? `:${dbPort}` : '';
            targetUri = `${proto}://${auth}${dbHost}${port}/${dbName || ''}?retryWrites=true&w=majority`;
        }

        if (!targetUri) return res.status(400).json({ error: 'Invalid target database configuration' });

        // 2. Validate Target Connection
        const targetConn = mongoose.createConnection(targetUri, { serverSelectionTimeoutMS: 5000 });
        try {
            await new Promise((resolve, reject) => {
                targetConn.once('open', resolve);
                targetConn.once('error', reject);
                setTimeout(() => reject(new Error('Connection timeout')), 6000);
            });
        } catch (err) {
            await targetConn.close();
            return res.status(400).json({ error: 'Target database connection failed', details: err.message });
        }

        // 3. Setup Migration Status
        const modelsToMigrate = getTenantModelNames();
        migrationStatuses[companyId] = {
            id: companyId,
            status: 'in-progress',
            totalModels: modelsToMigrate.length,
            completedModels: 0,
            currentModel: '',
            progress: 0,
            error: null,
            startTime: new Date()
        };

        // 4. Run Migration In Background
        runMigration(req.company, req.tenantDb, targetConn, targetUri).catch(err => {
            console.error(`[Migration] Fatal error for company ${companyId}:`, err);
            migrationStatuses[companyId].status = 'failed';
            migrationStatuses[companyId].error = err.message;
        });

        res.json({ message: 'Migration started in background', status: migrationStatuses[companyId] });

    } catch (error) {
        console.error('Start Migration error:', error);
        res.status(500).json({ error: 'Failed to start migration' });
    }
};

/**
 * Get Current Migration Status
 */
exports.getMigrationStatus = async (req, res) => {
    const companyId = req.company._id.toString();
    const status = migrationStatuses[companyId] || { status: 'none' };
    res.json(status);
};

/**
 * Internal Migration Engine
 */
async function runMigration(company, sourceDb, targetConn, targetUri) {
    const companyId = company._id.toString();
    const status = migrationStatuses[companyId];
    const modelNames = getTenantModelNames();

    try {
        console.log(`[Migration] Starting data transfer for ${company.companyName}...`);

        // Need to load models into the target connectionized
        // We can reuse the loadTenantModels from dbManager
        const dbManager = require('../utils/dbManager');
        // Note: loadTenantModels is internal in dbManager, we might need to export it or replicate it.
        // For simplicity, let's assume we can call it if we export it.
        // I will update dbManager.js to export loadTenantModels.
        dbManager.loadTenantModels(targetConn);

        for (const modelName of modelNames) {
            status.currentModel = modelName;
            status.progress = Math.round((status.completedModels / status.totalModels) * 100);
            
            console.log(`[Migration] Copying ${modelName}...`);
            
            const SourceModel = sourceDb.model(modelName);
            const TargetModel = targetConn.model(modelName);

            // Fetch all data from source
            const data = await SourceModel.find({}).lean();
            
            if (data.length > 0) {
                // Clear target first to ensure clean migration if user retried
                await TargetModel.deleteMany({});
                
                // Insert in batches if large
                const batchSize = 500;
                for (let i = 0; i < data.length; i += batchSize) {
                    const batch = data.slice(i, i + batchSize);
                    await TargetModel.insertMany(batch);
                }
            }

            status.completedModels++;
        }

        // 5. Finalize Configuration
        console.log(`[Migration] Finalizing platform configuration...`);
        const CompanyModel = require('../models/superadmin/Company');
        await CompanyModel.findByIdAndUpdate(companyId, {
            mongoUri: targetUri,
            databaseConfigured: true
        });

        // Clear Redis cache
        const { redis } = require('../config/redis');
        if (redis) await redis.del(`company:${companyId}`);

        // Destroy old connection to force new one on next request
        await dbManager.destroyTenantConnection(companyId);

        status.status = 'completed';
        status.progress = 100;
        status.endTime = new Date();
        console.log(`[Migration] Successfully completed for ${company.companyName}`);

    } catch (err) {
        status.status = 'failed';
        status.error = err.message;
        throw err;
    } finally {
        await targetConn.close();
    }
}
