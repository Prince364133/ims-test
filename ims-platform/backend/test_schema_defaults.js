'use strict';

require('dotenv').config();
const mongoose = require('mongoose');

async function testDefaults() {
    const MONGO_URI = process.env.MONGO_URI;
    await mongoose.connect(MONGO_URI);
    
    const configSchema = require('./src/models/CompanyConfig');
    const TestConfig = mongoose.model('TestConfig', configSchema);
    
    const newConfig = new TestConfig({
        companyName: 'Test Default',
        companyEmail: 'test@example.com'
    });
    
    console.log('New Config (Before Save) Enabled Apps:', newConfig.enabledApps);
    console.log('New Config (Before Save) Enabled Modules Count:', newConfig.enabledModules.length);
    
    await mongoose.disconnect();
}

testDefaults().catch(err => {
    console.error(err);
    process.exit(1);
});
