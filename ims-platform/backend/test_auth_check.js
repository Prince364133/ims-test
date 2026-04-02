'use strict';
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const Company = require('./src/models/superadmin/Company');
const TenantMapping = require('./src/models/superadmin/TenantUserMapping');
const Settings = require('./src/models/Settings');

async function checkAuth() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to System DB');

        const email = 'saaviksolutions@gmail.com';
        const mapping = await TenantMapping.findOne({ email: email.toLowerCase() })
            .populate('companyId');
        
        if (mapping) {
            console.log('Mapping Found:');
            console.log(' - Company ID:', mapping.companyId?._id);
            console.log(' - Company Name:', mapping.companyId?.companyName);
            console.log(' - Company slug:', mapping.companyId?.slug);
            console.log(' - Database Configured:', mapping.companyId?.databaseConfigured);
            console.log(' - Onboarding Complete:', mapping.companyId?.isOnboardingComplete);
            console.log(' - Admin Email:', mapping.companyId?.adminEmail);
            console.log(' - Mongo URI Decrypted:', mapping.companyId?.mongoUri ? 'SUCCESS' : 'FAILED');

            const settings = await Settings.findOne({ companyId: mapping.companyId?._id });
            if (settings) {
                console.log('Settings Found:');
                console.log(' - ID:', settings._id);
                console.log(' - Recruitment API Key:', settings.recruitmentApiKey || 'NOT_SET');
            } else {
                console.log('No Settings found for companyId:', mapping.companyId?._id);
            }

            if (mapping.companyId?.mongoUri) {
                const tenantConn = await mongoose.createConnection(mapping.companyId.mongoUri).asPromise();
                console.log('Connected to Tenant DB');
                const User = tenantConn.model('User', new mongoose.Schema({}, { strict: false }));
                const user = await User.findOne({ email: email.toLowerCase() });
                if (user) {
                    console.log('User found in Tenant DB:');
                    console.log(' - ID:', user._id);
                    console.log(' - Name:', user.name);
                    console.log(' - Roles:', user.roles || user.role);
                    console.log(' - Is Active:', user.isActive);
                } else {
                    console.log('User NOT FOUND in Tenant DB for email:', email);
                }
                await tenantConn.close();
            }
        } else {
            console.log('No TenantUserMapping found for email:', email);
            
            // Check if they are at least listed as an admin in a company
            const company = await Company.findOne({ adminEmail: email.toLowerCase() });
            if (company) {
                console.log('Company found for adminEmail:', email);
                console.log(' - Company ID:', company._id);
                console.log(' - Company Name:', company.name);
            } else {
                console.log('No Company found for adminEmail:', email);
            }
        }

        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
}

checkAuth();
