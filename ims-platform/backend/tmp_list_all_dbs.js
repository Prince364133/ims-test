const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });

const MONGO_URI = process.env.MONGO_URI;

async function listAllDbs() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('Connected to MongoDB');

        const admin = mongoose.connection.db.admin();
        const dbs = await admin.listDatabases();
        console.log('Databases in cluster:');
        for (const dbInfo of dbs.databases) {
            console.log(`- ${dbInfo.name} (${dbInfo.sizeOnDisk} bytes)`);
            const db = mongoose.connection.useDb(dbInfo.name);
            const collections = await db.db.listCollections().toArray();
            const collectionNames = collections.map(c => c.name);

            if (collectionNames.includes('users')) {
                const count = await db.collection('users').countDocuments({});
                console.log(`  -> contains 'users' collection with ${count} documents`);
            }
            if (collectionNames.includes('companies')) {
                const count = await db.collection('companies').countDocuments({});
                console.log(`  -> contains 'companies' collection with ${count} documents`);
            }
            if (collectionNames.includes('superadmins')) {
                const count = await db.collection('superadmins').countDocuments({});
                console.log(`  -> contains 'superadmins' collection with ${count} documents`);
            }
        }

        await mongoose.disconnect();
    } catch (err) {
        console.error('Error:', err);
    }
}

listAllDbs();
