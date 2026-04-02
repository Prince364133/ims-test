const mongoose = require('mongoose');
require('dotenv').config(); // Loads .env from current dir (backend/)

async function check() {
    try {
        if (!process.env.MONGO_URI) {
            console.error('MONGO_URI not found in .env');
            process.exit(1);
        }
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB:', mongoose.connection.name);
        
        const DocumentPage = require('./src/models/DocumentPage');
        const count = await DocumentPage.countDocuments();
        console.log('DocumentPage count:', count);
        
        if (count > 0) {
            const docs = await DocumentPage.find().select('title category slug');
            console.log('Sample Docs:', JSON.stringify(docs, null, 2));
        } else {
            console.log('No documents found in DocumentPage collection.');
        }
        
        await mongoose.disconnect();
    } catch (err) {
        console.error('Error:', err);
    }
}

check();
