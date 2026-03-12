'use strict';
require('dotenv').config();
const mongoose = require('mongoose');
const Company = require('./src/models/superadmin/Company');
const LifecycleService = require('./src/services/superadmin/lifecycle.service');
const SubscriptionCronService = require('./src/services/subscriptionCron.service');

async function verifyLifecycle() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        // 1. Create a test company
        const testCompany = await Company.create({
            companyName: 'Lifecycle Test Co',
            adminName: 'Test Admin',
            adminEmail: 'lifecycle-test@example.com',
            adminPasswordHash: 'fake_hash',
            mongoUri: process.env.MONGO_URI // Using same DB for test
        });
        console.log('Test company created');

        // 2. Test Onboarding
        await LifecycleService.handleOnboarding(testCompany);
        console.log('Onboarding handled. Trial End:', testCompany.trialEndDate);

        // 3. Test Expiration (Force expiry)
        testCompany.trialEndDate = new Date(Date.now() - 1000); // 1 sec ago
        await testCompany.save();

        console.log('Simulating Cron: checkExpirations');
        await LifecycleService.checkExpirations();

        const updated = await Company.findById(testCompany._id);
        console.log('Status after expiry check:', updated.accountStatus); // Should be trial_expired

        // 4. Test Deletion Warning (Force warning threshold)
        updated.dataDeletionDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000); // 5 days from now
        await updated.save();

        console.log('Simulating Cron: checkDeletionWarnings');
        await LifecycleService.checkDeletionWarnings();
        console.log('Warning sent flag:', updated.metadata?.deletion_warning_sent);

        // 5. Test Cleanup (Force deletion threshold)
        updated.dataDeletionDate = new Date(Date.now() - 1000); // 1 sec ago
        await updated.save();

        console.log('Simulating Cron: cleanupExpiredData');
        await LifecycleService.cleanupExpiredData();

        const final = await Company.findById(testCompany._id);
        console.log('Final Status:', final.accountStatus); // Should be deleted
        console.log('Last Cleanup At:', final.lastCleanupAt);

        // Cleanup test data
        await Company.findByIdAndDelete(testCompany._id);
        console.log('Test data cleaned up.');
        process.exit(0);
    } catch (err) {
        console.error('Verification failed:', err);
        process.exit(1);
    }
}

verifyLifecycle();
