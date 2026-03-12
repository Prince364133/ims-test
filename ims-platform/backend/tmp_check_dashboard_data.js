const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const MONGO_URI = process.env.MONGO_URI;

async function checkData() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected to MongoDB');

        const db = mongoose.connection.useDb('instaura_ims');

        // Check superadmins
        const superadminCount = await db.collection('superadmins').countDocuments({});
        console.log('Total Superadmins:', superadminCount);
        if (superadminCount > 0) {
            const superadmins = await db.collection('superadmins').find({}).toArray();
            console.log('Superadmins:', superadmins.map(s => ({ name: s.name, email: s.email })));
        }

        // Check companies
        const companyCount = await db.collection('companies').countDocuments({});
        console.log('Total Companies:', companyCount);
        if (companyCount > 0) {
            const companies = await db.collection('companies').find({}).toArray();
            console.log('Companies:', companies.map(c => ({ name: c.name, slug: c.slug, dbName: c.dbName, databaseConfigured: c.databaseConfigured })));

            for (const ws of companies) {
                // Determine tenant DB name. It might be in ws.databaseConfig.database or ws.dbName
                const tenantDbName = ws.dbName || (ws.databaseConfig && ws.databaseConfig.database);
                if (tenantDbName) {
                    const tenantDb = mongoose.connection.useDb(tenantDbName);
                    const tCollections = await tenantDb.db.listCollections().toArray();
                    console.log(`--- Tenant: ${ws.name} (DB: ${tenantDbName}) ---`);

                    const collectionNames = tCollections.map(c => c.name);

                    if (collectionNames.includes('users')) {
                        const userCount = await tenantDb.collection('users').countDocuments({});
                        const admins = await tenantDb.collection('users').countDocuments({ role: 'admin' });
                        const employees = await tenantDb.collection('users').countDocuments({ role: 'employee' });
                        console.log(`  Users: ${userCount} (Admins: ${admins}, Employees: ${employees})`);
                    }
                    if (collectionNames.includes('projects')) {
                        const projectCount = await tenantDb.collection('projects').countDocuments({});
                        console.log(`  Projects: ${projectCount}`);
                    }
                    if (collectionNames.includes('tasks')) {
                        const taskCount = await tenantDb.collection('tasks').countDocuments({});
                        console.log(`  Tasks: ${taskCount}`);
                    }
                    if (collectionNames.includes('attendances')) {
                        const attCount = await tenantDb.collection('attendances').countDocuments({});
                        console.log(`  Attendances: ${attCount}`);
                    }
                }
            }
        }

        await mongoose.disconnect();
    } catch (err) {
        console.error('Error:', err);
    }
}

checkData();
