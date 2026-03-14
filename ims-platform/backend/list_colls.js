const mongoose = require('mongoose');
require('dotenv').config({ path: 'c:/Users/hp/Downloads/IMS-SYSTEM-main/IMS-SYSTEM-main/ims-platform/backend/.env' });

async function listColls() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const admin = mongoose.connection.db.admin();
        const dbs = await admin.listDatabases();
        console.log('Databases:', dbs.databases.map(d => d.name));

        const collections = await mongoose.connection.db.listCollections().toArray();
        console.log('Collections in ims_db:', collections.map(c => c.name));
        
        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
}

listColls();
