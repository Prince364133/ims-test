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

        const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        
        const logs = await tenantDb.db.collection('emaillogs').find().sort({ createdAt: -1 }).limit(5).toArray();
        console.log('Recent Email Logs:', JSON.stringify(logs, null, 2));

        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

debug();
