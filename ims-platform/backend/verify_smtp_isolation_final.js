const mongoose = require('mongoose');
const EmailService = require('./src/services/email.service');
const dbManager = require('./src/utils/dbManager');
require('dotenv').config();

async function run() {
    try {
        console.log('--- STARTING SMTP ISOLATION VERIFICATION ---');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to Platform DB');

        const companyId = '69cdea3961c02fb5485fe548';
        console.log('Using Company ID:', companyId);

        const tenantDb = await dbManager.getTenantDb(companyId);
        console.log('Connected to Tenant DB:', tenantDb.name);

        console.log('\n--- SCENARIO 1: Work Email (Task Assigned) ---');
        console.log('Expected: Should ABORT sending because tenant has no SMTP settings and category is WORK.');
        const result1 = await EmailService.sendTaskAssignedEmail(
            'test@example.com',
            'Test User',
            'Verify Isolation Task',
            'Test Project',
            'http://localhost:3000',
            tenantDb
        );
        console.log('Result 1 Success:', result1.success);
        if (!result1.success && result1.error.includes('SMTP not configured')) {
            console.log('✅ PASS: Work email correctly isolated and aborted.');
        } else {
            console.error('❌ FAIL: Work email should have aborted but result was', result1);
        }

        console.log('\n--- SCENARIO 2: System Email (Company Welcome) ---');
        console.log('Expected: Should ATTEMPT using .env (PLATFORM_SYSTEM category).');
        const result2 = await EmailService.sendCompanyWelcomeEmail(
            'admin@example.com',
            'Admin User',
            'http://localhost:3000',
            tenantDb
        );
        console.log('Result 2 Success:', result2.success);
        console.log('Check logs above for "[ISOLATION:SYSTEM] Using .env SMTP fallback"');

        console.log('\n--- VERIFICATION COMPLETE ---');
        process.exit(0);
    } catch (err) {
        console.error('Verification Script Error:', err);
        process.exit(1);
    }
}

run();
