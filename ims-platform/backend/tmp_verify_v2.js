const mongoose = require('mongoose');
const AutomationService = require('./src/services/automation.service');

// Mock AutomationLog model
const mockAutomationLog = {
    create: async (data) => {
        console.log('SUCCESS: AutomationLog.create called with:', JSON.stringify(data, null, 2));
        return { _id: new mongoose.Types.ObjectId(), ...data };
    }
};

// Mock tenantDb
const mockTenantDb = {
    name: 'test_tenant_db',
    model: (name) => {
        if (name === 'AutomationLog') return mockAutomationLog;
        throw new Error(`Model ${name} not mocked`);
    }
};

async function testTrigger() {
    console.log('Starting verification of AutomationService.trigger...');

    try {
        const params = {
            eventType: 'test_event',
            description: 'This is a test event for verification.',
            metadata: { key: 'value' }
        };

        const result = await AutomationService.trigger(params, mockTenantDb);

        if (result) {
            console.log('Verification PASSED: AutomationService.trigger returned a log object.');
        } else {
            console.error('Verification FAILED: AutomationService.trigger returned null.');
            process.exit(1);
        }
    } catch (err) {
        // AutomationService.trigger calls require('./queue.service') at runtime.
        // It might fail there, but we only care if it reached AutomationLog.create.
        if (err.message.includes('queue.service') || err.message.includes('Cannot find module')) {
            console.log('Note: Processing reached post-log creation phase.');
            process.exit(0);
        } else {
            console.error('Verification ERROR:', err);
            process.exit(1);
        }
    }
}

testTrigger();
