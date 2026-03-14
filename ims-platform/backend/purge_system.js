'use strict';
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const MONGO_URI = process.env.MONGO_URI || 'mongodb+srv://princegupta3641_db_user:cMMzYMnAX3KDLg56@cluster0.fizmeb6.mongodb.net/ims_platform?appName=Cluster0';
const SuperAdmin = require('./src/models/superadmin/SuperAdmin');
const Company = require('./src/models/superadmin/Company');
const TenantUserMapping = require('./src/models/superadmin/TenantUserMapping');
const Subscription = require('./src/models/superadmin/Subscription');
const ActivityLog = require('./src/models/superadmin/ActivityLog');
const Plan = require('./src/models/superadmin/Plan');
const SupportTicket = require('./src/models/superadmin/SupportTicket');
const Announcement = require('./src/models/superadmin/Announcement');
const Coupon = require('./src/models/superadmin/Coupon');
const FeatureFlag = require('./src/models/superadmin/FeatureFlag');
const PlatformSettings = require('./src/models/superadmin/PlatformSettings');

async function purgeSystem() {
    try {
        console.log('--- PURGING SYSTEM DATABASE ---');
        console.log(`Connecting to: ${MONGO_URI.split('@')[1]}`); // Safe logging
        await mongoose.connect(MONGO_URI);

        const modelsToPurge = [
            { name: 'Companies', model: Company },
            { name: 'TenantUserMappings', model: TenantUserMapping },
            { name: 'Subscriptions', model: Subscription },
            { name: 'ActivityLogs', model: ActivityLog },
            { name: 'Plans', model: Plan },
            { name: 'SupportTickets', model: SupportTicket },
            { name: 'Announcements', model: Announcement },
            { name: 'Coupons', model: Coupon },
            { name: 'FeatureFlags', model: FeatureFlag },
            { name: 'PlatformSettings', model: PlatformSettings }
        ];

        for (const item of modelsToPurge) {
            const count = await item.model.countDocuments();
            await item.model.deleteMany({});
            console.log(`✅ Deleted ${count} ${item.name}`);
        }

        // 5. Handle Super Admin
        const adminEmail = 'superadmin@platform.com'; // Discussed in plan
        const adminPass = 'SuperAdmin@2025!';

        // Delete ALL other super admins
        const adminPurgeCount = await SuperAdmin.countDocuments({ email: { $ne: adminEmail } });
        await SuperAdmin.deleteMany({ email: { $ne: adminEmail } });
        console.log(`✅ Deleted ${adminPurgeCount} other Super Admins`);

        let admin = await SuperAdmin.findOne({ email: adminEmail });
        if (!admin) {
            admin = await SuperAdmin.create({
                name: 'System Super Admin',
                email: adminEmail,
                passwordHash: adminPass
            });
            console.log('✅ Created FRESH Super Admin');
        } else {
            admin.passwordHash = adminPass;
            await admin.save();
            console.log('✅ Reset EXISTING Super Admin password');
        }

        console.log('\n--- SYSTEM DATABASE PURGE COMPLETED ---');
        console.log('LOGIN_EMAIL:', adminEmail);
        console.log('LOGIN_PASS :', adminPass);

        await mongoose.disconnect();
        console.log('👋 Disconnected from MongoDB');
        process.exit(0);
    } catch (err) {
        console.error('❌ Purge failed:', err);
        process.exit(1);
    }
}

purgeSystem();
