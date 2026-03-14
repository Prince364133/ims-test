'use strict';
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ims-superadmin';

async function listCompanies() {
    try {
        await mongoose.connect(MONGO_URI);
        const Company = require('./src/models/superadmin/Company');
        const companies = await Company.find({}).lean();

        console.log('Registered Companies:');
        companies.forEach(c => {
            console.log(`- ${c.companyName} (Admin: ${c.adminEmail}) [DB Configured: ${c.databaseConfigured}]`);
        });

        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
}

listCompanies();
