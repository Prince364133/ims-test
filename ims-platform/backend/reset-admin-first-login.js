const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function run() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const Company = require('./src/models/superadmin/Company');

        // Find existing company
        const company = await Company.findOne();
        if (!company) {
            console.log("No company found, please register one via the UI first.");
            process.exit(0);
        }

        const tenantDb = mongoose.connection.useDb(company.databaseName);
        const User = require('./src/models/User');
        const userSchema = User.schema;
        if (!tenantDb.models.User) {
            tenantDb.model('User', userSchema);
        }
        const TenantUser = tenantDb.model('User');

        const testUserEmail = 'admin_onboarding@test.com';

        let admin = await TenantUser.findOne({ email: testUserEmail });
        if (!admin) {
            console.log(`Creating new test admin: ${testUserEmail}`);
            const salt = await bcrypt.genSalt(10);
            const hashedPassword = await bcrypt.hash('Password123!', salt);

            admin = await TenantUser.create({
                name: 'Test Admin',
                email: testUserEmail,
                password: hashedPassword,
                role: 'admin',
                roles: ['admin'],
                isActive: true,
                isFirstLogin: true
            });
            console.log(`Created successfully. Login with ${testUserEmail} / Password123!`);
        } else {
            console.log(`Found admin: ${testUserEmail}. Resetting isFirstLogin to true for testing.`);
            admin.isFirstLogin = true;
            await admin.save();
            console.log("Reset isFirstLogin successfully.");
        }

    } catch (e) {
        console.error(e);
    } finally {
        process.exit();
    }
}

run();
