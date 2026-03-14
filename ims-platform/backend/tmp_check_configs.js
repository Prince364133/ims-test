
const mongoose = require('mongoose');
require('dotenv').config();

const Company = require('./src/models/superadmin/Company');
const CompanyConfigSchema = require('./src/models/CompanyConfig').schema;

async function debugTenantConfigs() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('--- System DB Connected ---');

        const companies = await Company.find();
        console.log(`Found ${companies.length} companies.`);

        for (const company of companies) {
            console.log(`\nChecking Company: ${company.companyName} (${company._id})`);
            const mongoUri = company.mongoUri;
            if (!mongoUri) {
                console.log('  [!] No MongoURI configured.');
                continue;
            }

            try {
                const conn = await mongoose.createConnection(mongoUri).asPromise();
                const CompanyConfig = conn.model('CompanyConfig', CompanyConfigSchema);
                const config = await CompanyConfig.findOne();

                if (!config) {
                    console.log('  [!] No CompanyConfig record found in tenant DB.');
                } else {
                    console.log('  [✓] CompanyConfig found:');
                    console.log(`      Enabled Apps: ${JSON.stringify(config.enabledApps)}`);
                    console.log(`      Enabled Modules: ${JSON.stringify(config.enabledModules)}`);
                }
                await conn.close();
            } catch (err) {
                console.error(`  [X] Failed to connect/query tenant DB: ${err.message}`);
            }
        }

        await mongoose.disconnect();
        console.log('\n--- Finished ---');
    } catch (error) {
        console.error('Debug script failed:', error);
    }
}

debugTenantConfigs();
