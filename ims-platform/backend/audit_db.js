'use strict';
require('dotenv').config();
const mongoose = require('mongoose');

async function audit() {
    await mongoose.connect(process.env.MONGO_URI);
    const db = mongoose.connection.db;
    const collections = await db.listCollections().toArray();

    console.log(`Auditing database: ${db.databaseName}`);
    for (const coll of collections) {
        const count = await db.collection(coll.name).countDocuments();
        if (count > 0) {
            console.log(`- ${coll.name}: ${count} docs`);
        } else {
            // Log empty ones if they are related to plans
            if (coll.name.includes('plan') || coll.name.includes('sub')) {
                console.log(`- ${coll.name}: 0 docs (EMPTY)`);
            }
        }
    }
    process.exit(0);
}

audit();
