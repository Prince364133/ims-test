const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const DocumentPage = require('../src/models/DocumentPage');
const googleSheetsService = require('../src/services/google-sheets.service');
const { getModelForTenant } = require('../src/utils/dbManager');

dotenv.config({ path: path.join(__dirname, '../.env') });

async function syncDocs() {
    try {
        console.log('--- Documentation to Google Sheets Sync ---');
        
        // Connect to the main database to get settings
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        // Note: In this system, 'Settings' is often a tenant-specific model.
        // We need to decide which tenant/company we are syncing for.
        // For development/testing, we'll look for settings in the current connection.
        const Settings = mongoose.model('Settings', require('../src/models/Settings').schema);
        const settings = await Settings.findOne();

        if (!settings || !settings.googleSheetsId) {
            console.error('Error: googleSheetsId not configured in Settings.');
            console.log('Please configure the Google Sheets ID in the dashboard settings first.');
            process.exit(1);
        }

        console.log(`Using Spreadsheet ID: ${settings.googleSheetsId}`);

        // Fetch all documents from MongoDB
        // If the system uses tenant-specific databases for documents, we'd need to loop through them.
        // For now, we'll fetch from the active connection.
        const docs = await DocumentPage.find();
        console.log(`Found ${docs.length} documents in MongoDB.`);

        if (docs.length === 0) {
            console.log('No documents found to sync.');
            process.exit(0);
        }

        // Sync to Google Sheets
        console.log('Uploading to Google Sheets...');
        await googleSheetsService.updateDocumentation(settings, docs);

        console.log('✅ Sync completed successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Sync failed:', error.message);
        if (error.stack) console.error(error.stack);
        process.exit(1);
    }
}

syncDocs();
