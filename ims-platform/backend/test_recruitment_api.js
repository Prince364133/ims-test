const mongoose = require('mongoose');
require('dotenv').config();
const Settings = require('./src/models/Settings');
const Company = require('./src/models/superadmin/Company');
const crypto = require('crypto');

async function testRecruitmentApi() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB');

        const company = await Company.findOne({ slug: 'saaviksolutions' });
        if (!company) {
            console.error('Company not found');
            process.exit(1);
        }
        const companyId = company._id;
        console.log('Testing for Company:', company.companyName, `(${companyId})`);

        // 1. Simulate generateApiKey logic
        const newKey = crypto.randomBytes(32).toString('hex');
        console.log('Generated New Key:', newKey);

        const updatedSettings = await Settings.findOneAndUpdate(
            { companyId },
            { recruitmentApiKey: newKey },
            { upsert: true, new: true }
        );

        console.log('Settings Updated:');
        console.log(' - ID:', updatedSettings._id);
        console.log(' - Company ID in Settings:', updatedSettings.companyId);
        console.log(' - API Key Saved:', updatedSettings.recruitmentApiKey === newKey ? 'SUCCESS' : 'FAILED');

        // 2. Verify we can find it
        const found = await Settings.findOne({ companyId });
        console.log('Find by Company ID:', found ? 'SUCCESS' : 'FAILED');
        if (found) {
            console.log(' - Key matches:', found.recruitmentApiKey === newKey ? 'YES' : 'NO');
        }

        // 3. Check for any "orphaned" settings (no companyId)
        const orphaned = await Settings.findOne({ companyId: { $exists: false } });
        if (orphaned) {
            console.log('Found orphaned Settings document (no companyId):', orphaned._id);
            console.log(' - Key:', orphaned.recruitmentApiKey);
            // Optionally clean it up or just report it
        }

        process.exit(0);
    } catch (err) {
        console.error('Test Failed:', err);
        process.exit(1);
    }
}

testRecruitmentApi();
