'use strict';
const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

// Load .env from backend
const backendEnv = path.join(__dirname, 'backend', '.env');
if (fs.existsSync(backendEnv)) {
    dotenv.config({ path: backendEnv });
} else {
    dotenv.config();
}

async function run() {
    try {
        console.log('Connecting to:', process.env.MONGO_URI);
        await mongoose.connect(process.env.MONGO_URI);
        
        const CompanySchema = require('./backend/src/models/superadmin/Company').schema;
        const Company = mongoose.model('CompanyTest', CompanySchema);
        
        const companies = await Company.find({}).lean();
        
        console.log('--- Company Diagnostic ---');
        console.log('Total companies:', companies.length);
        
        companies.forEach(c => {
            console.log(`Company: ${c.companyName}`);
            console.log(`- Database Configured: ${c.databaseConfigured}`);
            console.log(`- mongoUri Present: ${!!c._mongoUri}`);
            console.log(`- isOnboardingComplete: ${c.isOnboardingComplete}`);
            console.log('---------------------------');
        });
        
        process.exit(0);
    } catch (err) {
        console.error('Error:', err.message);
        process.exit(1);
    }
}

run();
