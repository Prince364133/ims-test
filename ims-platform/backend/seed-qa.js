
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const Company = require('./src/models/superadmin/Company');
const TenantUserMapping = require('./src/models/superadmin/TenantUserMapping');
const dbManager = require('./src/utils/dbManager');

async function seedQA() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to System DB');

        const ADMIN_EMAIL = 'qa@instaura.live';
        const CLIENT_EMAIL = 'client@instaura.live';
        const ADMIN_PASSWORD = 'Admin@123456';
        const COMPANY_NAME = 'QA Audit Testing';
        const MONGO_URI = process.env.MONGO_URI; // Using same cluster for QA tenant

        // 1. Create Company
        let company = await Company.findOne({ adminEmail: ADMIN_EMAIL });
        if (!company) {
            company = await Company.create({
                companyName: COMPANY_NAME,
                adminName: 'QA Auditor',
                adminEmail: ADMIN_EMAIL,
                adminPasswordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
                databaseConfigured: true,
                mongoUri: MONGO_URI
            });
            console.log('✅ Company Created');
        }

        // 2. Create Mappings
        await TenantUserMapping.findOneAndUpdate(
            { email: ADMIN_EMAIL },
            { companyId: company._id },
            { upsert: true }
        );
        await TenantUserMapping.findOneAndUpdate(
            { email: CLIENT_EMAIL },
            { companyId: company._id },
            { upsert: true }
        );
        console.log('✅ Tenant User Mappings Created');

        // 3. Create User in Tenant DB
        const tenantDb = await dbManager.getTenantConnection(company._id, MONGO_URI);
        const User = tenantDb.model('User');

        let user = await User.findOneAndUpdate(
            { email: ADMIN_EMAIL },
            {
                name: 'QA Admin',
                password: ADMIN_PASSWORD,
                role: 'admin',
                roles: ['admin', 'manager', 'employee'],
                isActive: true
            },
            { upsert: true, new: true }
        );
        console.log(`✅ Admin User Seeded/Updated: ${user.role}`);

        // --- Client User (for RBAC testing) ---
        let client = await User.findOne({ email: CLIENT_EMAIL });
        if (!client) {
            await User.create({
                name: 'QA Client',
                email: CLIENT_EMAIL,
                password: ADMIN_PASSWORD,
                role: 'client',
                roles: ['client'],
                isActive: true
            });
            const created = await User.findOne({ email: CLIENT_EMAIL });
            console.log(`✅ Client User Created: ${created.email}, Role: ${created.role}, Roles: ${created.roles}`);
        }

        await mongoose.disconnect();
        console.log('--- SEED COMPLETE ---');
        process.exit(0);
    } catch (error) {
        console.error('Seed failed:', error);
        process.exit(1);
    }
}

seedQA();
