'use strict';
require('dotenv').config();
const mongoose = require('mongoose');
const Company = require('./src/models/superadmin/Company');
const dbManager = require('./src/utils/dbManager');

async function debug() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const company = await Company.findOne({ companyName: /Saavik solutions/i });
        if (!company) {
            console.log('Company not found');
            process.exit(1);
        }
        console.log('Company:', company.companyName, 'ID:', company._id);

        const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        
        // List all collections using native driver
        const collections = await tenantDb.db.listCollections().toArray();
        console.log('Collections:', collections.map(c => c.name));

        const settings = await tenantDb.db.collection('settings').findOne();
        console.log('Settings from "settings" collection:', JSON.stringify(settings, null, 2));

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

debug();
