
const mongoose = require('mongoose');
require('dotenv').config();

const Company = require('./src/models/superadmin/Company');
const TenantUserMapping = require('./src/models/superadmin/TenantUserMapping');

async function checkSystemDb() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to System DB');

        const companies = await Company.find();
        console.log('Companies found:', companies.length);
        companies.forEach(c => console.log(`- ${c.name} (${c.adminEmail}) DB Configured: ${c.databaseConfigured}`));

        const mappings = await TenantUserMapping.find();
        console.log('Mappings found:', mappings.length);
        mappings.forEach(m => console.log(`- ${m.email} -> ${m.companyId}`));

        await mongoose.disconnect();
    } catch (error) {
        console.error('Check failed:', error.message);
    }
}

checkSystemDb();
