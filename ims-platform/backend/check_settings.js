'use strict';
require('dotenv').config();
const mongoose = require('mongoose');

async function check() {
    await mongoose.connect(process.env.MONGO_URI);
    const settings = await mongoose.connection.db.collection('platformsettings').findOne();
    console.log('Full Settings:', JSON.stringify(settings, null, 2));
    process.exit(0);
}

check();
