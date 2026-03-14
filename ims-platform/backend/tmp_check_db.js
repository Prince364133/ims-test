
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const Company = require('./src/models/superadmin/Company');

async function check() {
    try {
        if (!process.env.MONGO_URI) {
            console.error('MONGO_URI not found in .env');
            return;
        }
        await mongoose.connect(process.env.MONGO_URI);
        const count = await Company.countDocuments();
        console.log('Total Companies:', count);
        const companies = await Company.find().limit(5);
        console.log('Sample Companies:', JSON.stringify(companies, null, 2));
        await mongoose.disconnect();
    } catch (err) {
        console.error('Error:', err);
    }
}

check();
