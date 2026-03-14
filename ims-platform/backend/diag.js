const mongoose = require('mongoose');
require('dotenv').config();
const Company = require('./src/models/superadmin/Company');
const dbManager = require('./src/utils/dbManager');

async function run() {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to System DB');
    
    const company = await Company.findOne();
    if (!company) { 
        console.log('No company found'); 
        process.exit(0);
    }
    console.log('Found Company:', company.companyName, '(_id:', company._id, ')');
    
    const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
    console.log('Connected to Tenant DB');
    
    const User = tenantDb.model('User');
    const user = await User.findOne().lean();
    if (user) {
        console.log('USER Keys:', Object.keys(user).join(', '));
        console.log('USER _id:', user._id);
        console.log('USER id:', user.id);
    }
    
    const Client = tenantDb.model('Client');
    const client = await Client.findOne().lean();
    if (client) {
        console.log('CLIENT Keys:', Object.keys(client).join(', '));
        console.log('CLIENT _id:', client._id);
        console.log('CLIENT id:', client.id);
    }
    
    process.exit(0);
}
run().catch(err => {
    console.error(err);
    process.exit(1);
});
