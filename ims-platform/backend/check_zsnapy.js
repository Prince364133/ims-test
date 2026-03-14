const mongoose = require('mongoose');
require('dotenv').config({ path: 'c:/Users/hp/Downloads/IMS-SYSTEM-main/IMS-SYSTEM-main/ims-platform/backend/.env' });

async function checkZsnapy() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const Company = mongoose.model('Company', new mongoose.Schema({
            companyName: String,
            adminEmail: String,
            isOnboardingComplete: Boolean,
            databaseConfigured: Boolean,
            _mongoUri: String
        }), 'companies');

        const company = await Company.findOne({ companyName: 'Zsnapy' });
        console.log('Zsnapy Company:', JSON.stringify(company, null, 2));
        
        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
}

checkZsnapy();
