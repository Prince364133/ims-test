'use strict';
require('dotenv').config();
const mongoose = require('mongoose');
const Company = require('./src/models/superadmin/Company');
const dbManager = require('./src/utils/dbManager');

async function test() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to System DB');
        
        const company = await Company.findOne({ slug: { $exists: true } });
        if (!company) {
            console.error('No company found');
            process.exit(1);
        }
        console.log(`Found company: ${company.slug} (${company._id})`);
        
        const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        console.log('Connected to Tenant DB');
        
        const Asset = tenantDb.model('Asset');
        const count = await Asset.countDocuments();
        console.log(`Asset count: ${count}`);
        
        const stats = await Asset.aggregate([
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 }
                }
            }
        ]);
        console.log('Stats:', JSON.stringify(stats));
        
        await mongoose.disconnect();
        process.exit(0);
    } catch (err) {
        console.error('Test failed:', err);
        process.exit(1);
    }
}

test();
