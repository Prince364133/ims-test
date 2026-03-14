'use strict';
require('dotenv').config();
const mongoose = require('mongoose');
const Plan = require('./src/models/superadmin/Plan');
const { connectDB } = require('./src/config/db');

async function check() {
    console.log('Connecting to DB...');
    try {
        const success = await connectDB();
        console.log('ConnectDB result:', success);
        console.log('Connection readyState:', mongoose.connection.readyState);

        const plans = await Plan.find();
        console.log('Plans found:', plans.length);
        console.log('Plans data:', JSON.stringify(plans, null, 2));
    } catch (err) {
        console.error('Error during check:', err);
    } finally {
        await mongoose.disconnect();
        process.exit(0);
    }
}

check();
