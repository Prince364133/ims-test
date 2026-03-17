'use strict';

require('dotenv').config();
const path = require('path');

// Configure relative require paths to point to backend src
const srcPath = path.join(__dirname, 'ims-platform', 'backend', 'src');
const dbManager = require(path.join(srcPath, 'utils', 'dbManager'));
const AutomationService = require(path.join(srcPath, 'services', 'automation.service'));
const Company = require(path.join(srcPath, 'models', 'superadmin', 'Company'));

async function testAutomationFallback() {
    console.log('--- STARTING SYSTEMIC AUTOMATION TEST ---');
    try {
        // 1. Get a test company
        const company = await Company.findOne({ status: 'active' });
        if (!company) {
            console.error('No active company found for testing.');
            return;
        }
        console.log(`Using company: ${company.name} (${company._id})`);

        // 2. Get tenant DB
        const tenantDb = await dbManager.getTenantDb(company._id);
        const User = tenantDb.model('User');
        const testUser = await User.findOne({ role: 'admin' });
        if (!testUser) {
            console.error('No admin user found in tenant DB.');
            return;
        }
        console.log(`Targeting user: ${testUser.email}`);

        // 3. Trigger multiple automation events to verify mappings
        const eventsToTest = [
            { type: 'task_assigned', meta: { taskName: 'AUDIT TASK assigned', projectName: 'Audit' } },
            { type: 'task_overdue', meta: { taskName: 'AUDIT TASK overdue' } },
            { type: 'project_status_changed', meta: { projectName: 'Audit Project', newStatus: 'Review' } }
        ];

        for (const event of eventsToTest) {
            console.log(`\nTriggering "${event.type}" event...`);
            const log = await AutomationService.trigger({
                eventType: event.type,
                targetUser: testUser._id,
                relatedItem: { itemId: testUser._id, itemModel: 'User' },
                description: `Systemic Test for ${event.type}`,
                metadata: event.meta
            }, tenantDb);

            if (log) {
                console.log(`✅ Event "${event.type}" handled. Log ID: ${log._id}, Status: ${log.status}`);
            } else {
                console.error(`❌ Event "${event.type}" failed.`);
            }
        }

    } catch (err) {
        console.error('Test failed with error:', err);
    } finally {
        console.log('\n--- TEST FINISHED ---');
        process.exit(0);
    }
}

testAutomationFallback();
