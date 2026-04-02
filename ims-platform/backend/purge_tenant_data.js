'use strict';
const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

async function purge() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to Database.');

        const collections = await mongoose.connection.db.listCollections().toArray();
        const keep = ['superadmins', 'companies', 'tenantusermappings', 'plans', 'system.views', 'system.users', 'system.roles'];
        
        let droppedCount = 0;
        for (const coll of collections) {
            if (!keep.includes(coll.name)) {
                await mongoose.connection.db.dropCollection(coll.name);
                console.log(`Dropped collection: ${coll.name}`);
                droppedCount++;
            } else {
                console.log(`Kept core collection: ${coll.name}`);
            }
        }

        console.log(`Purged ${droppedCount} tenant collections from the SuperAdmin database.`);
        process.exit(0);
    } catch (e) {
        console.error('Purge error:', e);
        process.exit(1);
    }
}
purge();
