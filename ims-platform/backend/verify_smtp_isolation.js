const mongoose = require('mongoose');
const EmailService = require('./src/services/email.service');
require('dotenv').config();

async function run() {
    try {
        console.log('--- STARTING SMTP ISOLATION VERIFICATION ---');
        await mongoose.connect(process.env.MONGO_URI);
        const platformDb = mongoose.connection;
        console.log('Connected to Platform DB:', platformDb.name);

        // 1. Find a sample tenant
        // Assuming there is a Tenant model in the platform DB
        const Tenant = platformDb.model('Tenant', new mongoose.Schema({ name: String, dbName: String }));
        const tenant = await Tenant.findOne();
        if (!tenant) {
            console.error('No tenant found in DB to test isolation.');
            process.exit(1);
        }
        console.log('Testing with Tenant:', tenant.name, '(', tenant.dbName, ')');

        const tenantDb = platformDb.useDb(tenant.dbName);
        
        // Define simple models for EmailService (it expects these on tenantDb)
        if (!tenantDb.models['Settings']) {
            tenantDb.model('Settings', new mongoose.Schema({ smtpHost: String, smtpUser: String, smtpPass: String }));
        }
        if (!tenantDb.models['EmailLog']) {
            tenantDb.model('EmailLog', new mongoose.Schema({ to: String, status: String, errorMessage: String }));
        }
        if (!tenantDb.models['CompanyConfig']) {
            tenantDb.model('CompanyConfig', new mongoose.Schema({ companyName: String }));
        }

        console.log('\n--- SCENARIO 1: Work Email (Task Assigned) ---');
        console.log('Expected: Should FAIL because tenant has no SMTP settings and fallback is DISABLED for WORK category.');
        const result1 = await EmailService.sendTaskAssignedEmail(
            'test@example.com',
            'Test User',
            'Verify Isolation Task',
            'Test Project',
            'http://localhost:3000',
            tenantDb
        );
        console.log('Result 1 Success:', result1.success);
        if (!result1.success) {
            console.log('✅ PASS: Work email correctly isolated and aborted due to missing tenant SMTP.');
        } else {
            console.error('❌ FAIL: Work email should have failed but reported success!');
        }

        console.log('\n--- SCENARIO 2: System Email (Company Welcome) ---');
        console.log('Expected: Should SUCCESS (or try) because category is SYSTEM and fallback to .env is ENABLED.');
        const result2 = await EmailService.sendCompanyWelcomeEmail(
            'admin@example.com',
            'Admin User',
            'http://localhost:3000',
            tenantDb
        );
        console.log('Result 2 Success:', result2.success);
        // Note: It might still fail if .env credentials are fake/missing, 
        // but the LOGS should show it ATTEMPTED to use .env SMTP.
        console.log('Check logs above for "[ISOLATION:SYSTEM] Using .env SMTP fallback"');

        console.log('\n--- VERIFICATION COMPLETE ---');
        await mongoose.disconnect();
    } catch (err) {
        console.error('Verification Script Error:', err);
        process.exit(1);
    }
}

run();
