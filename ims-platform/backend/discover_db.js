'use strict';
require('dotenv').config();
const { MongoClient } = require('mongodb');

async function discover() {
    const client = new MongoClient(process.env.MONGO_URI);
    await client.connect();
    const admin = client.db().admin();
    const dbs = await admin.listDatabases();

    console.log('Databases in cluster:');
    for (const dbInfo of dbs.databases) {
        console.log(`\n- ${dbInfo.name}`);
        const db = client.db(dbInfo.name);
        const collections = await db.listCollections().toArray();
        for (const coll of collections) {
            const count = await db.collection(coll.name).countDocuments();
            if (count > 0) {
                console.log(`  * ${coll.name}: ${count} docs`);
            }
        }
    }
    await client.close();
    process.exit(0);
}

discover();
