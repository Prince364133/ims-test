'use strict';
const { MongoClient } = require('mongodb');
const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const backendEnv = path.join(__dirname, 'backend', '.env');
if (fs.existsSync(backendEnv)) {
    dotenv.config({ path: backendEnv });
}

async function run() {
    const uri = process.env.MONGO_URI;
    if (!uri) {
        console.error('MONGO_URI not found in environment');
        process.exit(1);
    }
    
    const client = new MongoClient(uri);
    try {
        await client.connect();
        const db = client.db();
        const companies = await db.collection('companies').find({}).toArray();
        
        console.log('--- Raw Company Data ---');
        console.log('Total companies in collection:', companies.length);
        companies.forEach(c => {
            console.log(`- ${c.companyName}: dbConfigured=${c.databaseConfigured}, onboarding=${c.isOnboardingComplete}`);
        });
        
    } catch (err) {
        console.error('Error:', err.message);
    } finally {
        await client.close();
    }
}

run();
