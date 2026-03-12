'use strict';
require('dotenv').config();
const mongoose = require('mongoose');

// Correct path to Company model
require('./src/models/superadmin/Company');

// Import DB functions
const { connectDB } = require('./src/config/db');
const { getTenantConnection } = require('./src/utils/dbManager');

async function debug() {
    try {
        console.log('--- Debugging Time Tracking Backend ---');
        
        await connectDB();
        
        const Company = mongoose.model('Company');
        const company = await Company.findOne({});
        if (!company) {
            console.error('No companies found to test with.');
            process.exit(1);
        }
        
        console.log(`Testing with Company: ${company.companyName} (${company._id})`);
        
        // Use dbManager directly since middleware might depend on req object
        // We need the mongoUri from company
        const tenantDb = await getTenantConnection(company._id, company.mongoUri);
        
        console.log('\n1. Testing Model Retrieval from Tenant DB:');
        try {
            const Project = tenantDb.model('Project');
            console.log('✅ Project model retrieved');
        } catch (e) {
            console.error('❌ Failed to retrieve Project model:', e.message);
        }
        
        try {
            const TimeLog = tenantDb.model('TimeLog');
            console.log('✅ TimeLog model retrieved');
        } catch (e) {
            console.error('❌ Failed to retrieve TimeLog model:', e.message);
        }

        console.log('\n2. Testing Project Fetch:');
        try {
            const Project = tenantDb.model('Project');
            const projects = await Project.find({}).limit(5).lean();
            console.log(`✅ Successfully fetched ${projects.length} projects`);
        } catch (e) {
            console.error('❌ Failed to fetch projects:', e.message);
        }

        console.log('\n3. Testing TimeLog Fetch:');
        try {
            const TimeLog = tenantDb.model('TimeLog');
            const logs = await TimeLog.find({}).limit(5).lean();
            console.log(`✅ Successfully fetched ${logs.length} timelogs`);
        } catch (e) {
            console.error('❌ Failed to fetch timelogs:', e.message);
        }

        process.exit(0);
    } catch (err) {
        console.error('Debug script failed:', err);
        process.exit(1);
    }
}

debug();
