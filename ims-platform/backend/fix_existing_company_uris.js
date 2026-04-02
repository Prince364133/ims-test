'use strict';
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const Company = require('./src/models/superadmin/Company');

async function fixUris() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const companies = await Company.find({});
        for (const company of companies) {
            if (company.mongoUri && !company.mongoUri.includes('ims_' + company.slug) && !company.mongoUri.includes('?appName')) {
                // Not standard logic, let's just forcefully append the DB name if it's missing
                const dbName = `ims_${company.slug}`;
                const parts = company.mongoUri.split('?');
                const beforeQuery = parts[0];
                const queryPart = parts[1] ? '?' + parts[1] : '';
                
                const lastSlashIndex = beforeQuery.lastIndexOf('/');
                // Check if it already has a db name (length after slash but before query)
                const currentDbName = beforeQuery.substring(lastSlashIndex + 1);
                
                if (!currentDbName || currentDbName === 'test') {
                    const baseWithoutDb = beforeQuery.substring(0, lastSlashIndex);
                    const newUri = `${baseWithoutDb}/${dbName}${queryPart}`;
                    company.mongoUri = newUri;
                    await company.save();
                    console.log(`Updated URI for: ${company.companyName} to ${dbName}`);
                }
            } else if (company.mongoUri && company.mongoUri.includes('?')) {
                const parts = company.mongoUri.split('?');
                const beforeQuery = parts[0];
                const queryPart = parts[1] ? '?' + parts[1] : '';
                const lastSlashIndex = beforeQuery.lastIndexOf('/');
                const currentDbName = beforeQuery.substring(lastSlashIndex + 1);
                if (!currentDbName || currentDbName === 'test' || currentDbName === '') {
                    const dbName = `ims_${company.slug}`;
                    const baseWithoutDb = beforeQuery.substring(0, lastSlashIndex);
                    const newUri = `${baseWithoutDb}/${dbName}${queryPart}`;
                    company.mongoUri = newUri;
                    await company.save();
                    console.log(`Updated URI for: ${company.companyName} to ${dbName}`);
                }
            }
        }
        console.log('Fixed URIs for existing companies.');
        process.exit(0);
    } catch (e) {
        console.error(e);
        process.exit(1);
    }
}
fixUris();
