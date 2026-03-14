const mongoose = require('mongoose');
require('dotenv').config({ path: 'c:/Users/hp/Downloads/IMS-SYSTEM-main/IMS-SYSTEM-main/ims-platform/backend/.env' });

async function fixOnboarding() {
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
        console.log('Current status:', {
            companyName: company.companyName,
            isOnboardingComplete: company.isOnboardingComplete,
            databaseConfigured: company.databaseConfigured
        });

        if (!company.isOnboardingComplete || !company.databaseConfigured) {
            console.log('Fixing status...');
            await Company.updateOne({ _id: company._id }, {
                $set: {
                    isOnboardingComplete: true,
                    databaseConfigured: true
                }
            });
            console.log('Status updated.');
        }
        
        await mongoose.disconnect();
    } catch (err) {
        console.error(err);
    }
}

fixOnboarding();
