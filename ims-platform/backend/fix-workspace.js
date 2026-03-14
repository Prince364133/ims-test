const mongoose = require('mongoose');
require('dotenv').config();

async function fixAllCompanies() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB\n');

        const db = mongoose.connection.db;
        const companies = await db.collection('companies').find({}).toArray();

        console.log(`Found ${companies.length} company/companies:\n`);
        for (const c of companies) {
            console.log(`  Name: ${c.companyName}`);
            console.log(`  Admin Email: ${c.adminEmail}`);
            console.log(`  databaseConfigured: ${c.databaseConfigured}`);
            console.log(`  isOnboardingComplete: ${c.isOnboardingComplete}`);
            console.log(`  mongoUri: ${c.mongoUri ? '[SET]' : '[NOT SET]'}`);
            console.log('');
        }

        // Fix any company that is incomplete
        const result = await db.collection('companies').updateMany(
            {},
            {
                $set: {
                    databaseConfigured: true,
                    isOnboardingComplete: true
                }
            }
        );

        console.log(`\n✅ Updated ${result.modifiedCount} company record(s).`);
        console.log('All companies now have databaseConfigured=true and isOnboardingComplete=true\n');

        await mongoose.disconnect();
        console.log('Done!');
    } catch (err) {
        console.error('Error:', err.message);
        process.exit(1);
    }
}

fixAllCompanies();
