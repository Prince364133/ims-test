'use strict';
require('dotenv').config();
const mongoose = require('mongoose');

async function audit() {
    await mongoose.connect(process.env.MONGO_URI);
    const db = mongoose.connection.db;

    const superadmins = await db.collection('superadmins').find().toArray();
    const plans = await db.collection('plans').find().toArray();
    const subscriptions = await db.collection('subscriptions').find().toArray();

    console.log('Superadmins:', superadmins.length);
    if (superadmins.length > 0) console.log(JSON.stringify(superadmins, null, 2));

    console.log('Plans:', plans.length);
    if (plans.length > 0) console.log(JSON.stringify(plans, null, 2));

    console.log('Subscriptions:', subscriptions.length);
    if (subscriptions.length > 0) console.log(JSON.stringify(subscriptions, null, 2));

    process.exit(0);
}

audit();
