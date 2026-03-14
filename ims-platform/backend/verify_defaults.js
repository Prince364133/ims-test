'use strict';

require('dotenv').config();
const mongoose = require('mongoose');

async function verify() {
    const MONGO_URI = process.env.MONGO_URI;
    if (!MONGO_URI) {
        console.error('❌ MONGO_URI not set');
        process.exit(1);
    }

    console.log('🔌 Connecting to System DB...');
    await mongoose.connect(MONGO_URI);
    
    // 1. Get Company Model
    const Company = mongoose.model('Company', require('./src/models/superadmin/Company').schema);
    
    // 2. Find the most recent company
    const latestCompany = await Company.findOne().sort({ createdAt: -1 });
    
    if (!latestCompany) {
        console.log('⚠️ No companies found in System DB.');
        await mongoose.disconnect();
        return;
    }

    console.log(`🏢 Latest Company: ${latestCompany.companyName} (${latestCompany.slug})`);
    console.log(`🔗 Tenant URI: ${latestCompany.mongoUri.replace(/:[^@]*@/, ':****@')}`);

    // 3. Connect to Tenant DB
    const tenantConn = mongoose.createConnection(latestCompany.mongoUri);
    await tenantConn.asPromise();
    console.log('✅ Connected to Tenant DB');

    // 4. Check CompanyConfig
    const configSchema = require('./src/models/CompanyConfig');
    const TenantCompanyConfig = tenantConn.model('CompanyConfig', configSchema);
    
    const config = await TenantCompanyConfig.findOne();
    
    if (config) {
        console.log('✅ CompanyConfig found!');
        console.log('   - Enabled Apps:', config.enabledApps);
        console.log('   - Enabled Modules Count:', config.enabledModules.length);
        
        if (config.enabledApps.includes('crm') && config.enabledApps.includes('projects')) {
            console.log('🚀 Verification SUCCESS: Default apps (CRM, Projects) are present.');
        } else {
            console.log('❌ Verification FAILED: Missing default apps.');
        }
    } else {
        console.log('❌ CompanyConfig NOT FOUND for this tenant.');
    }

    await tenantConn.close();
    await mongoose.disconnect();
}

verify().catch(err => {
    console.error('❌ Error during verification:', err);
    process.exit(1);
});
