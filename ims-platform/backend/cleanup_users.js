'use strict';
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const Company = require('./src/models/superadmin/Company');
const User = require('./src/models/User');
const TenantUserMapping = require('./src/models/superadmin/TenantUserMapping');

const MONGO_URI = process.env.MONGO_URI;

async function cleanupUsersData() {
    try {
        console.log('--- STARTING SYSTEM CLEANUP ---');
        if (!MONGO_URI) throw new Error('MONGO_URI not found in environment');

        await mongoose.connect(MONGO_URI);
        console.log('✅ Connected to System Database');

        const companies = await Company.find();
        console.log(`Processing ${companies.length} companies...`);

        for (const company of companies) {
            // 1. Preserve Admin Phone
            const adminUser = await User.findOne({ email: company.adminEmail });
            if (adminUser && adminUser.phone) {
                company.adminPhone = adminUser.phone;
                console.log(`  - Saved phone for ${company.adminEmail}: ${adminUser.phone}`);
            }

            // 2. Delete Subdomain (Slug)
            if (company.slug) {
                console.log(`  - Clearing slug for ${company.companyName}: ${company.slug}`);
                company.slug = undefined;
            }

            await company.save();
        }

        // 3. Wipe User Collection
        const userCount = await User.countDocuments();
        await User.deleteMany({});
        console.log(`✅ Deleted ${userCount} User records`);

        // 4. Wipe TenantUserMapping Collection
        const mappingCount = await TenantUserMapping.countDocuments();
        await TenantUserMapping.deleteMany({});
        console.log(`✅ Deleted ${mappingCount} TenantUserMapping records`);

        console.log('\n--- CLEANUP COMPLETED ---');
        console.log('Preserved: Company info (Admin Name, Email, Phone)');
        console.log('Deleted: All login credentials, All user mappings, All subdomains');

        await mongoose.disconnect();
        process.exit(0);
    } catch (err) {
        console.error('❌ Cleanup failed:', err.message);
        process.exit(1);
    }
}

cleanupUsersData();
