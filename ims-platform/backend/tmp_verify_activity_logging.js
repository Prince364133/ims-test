const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

// Mock dependencies before requiring AutomationService
const Module = require('module');
const originalRequire = Module.prototype.require;
Module.prototype.require = function () {
    if (arguments[0].includes('queue.service')) {
        return { queueAutomation: async () => { console.log('   [Mock] Queue Automation Triggered'); } };
    }
    if (arguments[0].includes('email.service') || arguments[0].includes('smart-notification.service')) {
        return {};
    }
    return originalRequire.apply(this, arguments);
};

const AutomationService = require('./src/services/automation.service');

async function verifyActivityLogging() {
    console.log('--- Activity Logging Verification (Mocked) ---');

    // Connect to the tenant database
    const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ims-saas';
    const tenantDbName = 'snapshiksha';
    const connectionUri = `${MONGODB_URI.split('?')[0].replace(/\/+$/, '')}/${tenantDbName}`;

    console.log(`Connecting to tenant DB: ${connectionUri}`);
    const tenantDb = await mongoose.createConnection(connectionUri).asPromise();

    // Define the AutomationLog model for this connection
    const AutomationLogSchema = new mongoose.Schema({
        eventType: String,
        triggeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        targetUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        description: String,
        timestamp: { type: Date, default: Date.now },
        metadata: mongoose.Schema.Types.Mixed
    });
    const AutomationLog = tenantDb.model('AutomationLog', AutomationLogSchema);

    const mockUser = new mongoose.Types.ObjectId();

    try {
        console.log('Triggering a mock project_assigned event...');
        // We use the real service method
        await AutomationService.trigger({
            eventType: 'project_assigned',
            triggeredBy: mockUser,
            targetUser: new mongoose.Types.ObjectId(),
            description: 'Verification Test Activity Isolation',
            metadata: { test: true }
        }, tenantDb);

        console.log('Waiting for log entry...');
        await new Promise(resolve => setTimeout(resolve, 500));

        const latestLog = await AutomationLog.findOne({ description: 'Verification Test Activity Isolation' }).sort({ timestamp: -1 });

        if (latestLog) {
            console.log('✅ Success: Activity log found in tenant database!');
            console.log('Log Entry ID:', latestLog._id);
            console.log('Company (DB Name):', tenantDb.name);
        } else {
            console.error('❌ Error: Activity log NOT found in tenant database.');
        }

    } catch (error) {
        console.error('❌ Error during verification!');
        console.error(error);
    } finally {
        await tenantDb.close();
        process.exit();
    }
}

verifyActivityLogging();
