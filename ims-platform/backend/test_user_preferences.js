const mongoose = require('mongoose');
require('dotenv').config();
const Company = require('./src/models/superadmin/Company');
const UserPreferenceSchema = require('./src/models/UserPreference');

async function testUserPreferences() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB');

        const company = await Company.findOne({ slug: 'saaviksolutions' });
        if (!company) {
            console.error('Company not found');
            process.exit(1);
        }
        
        const tenantConn = await mongoose.createConnection(company.mongoUri).asPromise();
        console.log('Connected to Tenant DB');

        // Register model
        const UserPreference = tenantConn.model('UserPreference', UserPreferenceSchema);
        
        // Simulate a real user ID
        // In the logs I saw user IDs like "69cdea4e29f5bbf714eb2aab"
        const testUserId = "69cdea4e29f5bbf714eb2aab";
        
        console.log(`Fetching prefs for user: ${testUserId}`);
        let prefs = await UserPreference.findOne({ userId: testUserId });
        if (!prefs) {
            console.log('Creating new prefs...');
            try {
                prefs = await UserPreference.create({ userId: testUserId });
                console.log('Created prefs:', prefs);
            } catch (createErr) {
                console.error('FAILED to create prefs:', createErr);
            }
        } else {
            console.log('Found prefs:', prefs);
        }

        process.exit(0);
    } catch (err) {
        console.error('Diagnostic failed:', err);
        process.exit(1);
    }
}

testUserPreferences();
