const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

// Determine base path (assuming we run from backend or ims-platform)
const backendPath = fs.existsSync('./src') ? process.cwd() : path.join(process.cwd(), 'backend');

require('dotenv').config({ path: path.join(backendPath, '.env') });

const Company = require(path.join(backendPath, 'src/models/superadmin/Company'));
const TenantUserMapping = require(path.join(backendPath, 'src/models/superadmin/TenantUserMapping'));
const dbManager = require(path.join(backendPath, 'src/utils/dbManager'));

async function checkUser(email) {
    try {
        console.log('Connecting to MONGO_URI:', process.env.MONGO_URI ? 'FOUND' : 'NOT FOUND');
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to System DB');

        const mapping = await TenantUserMapping.findOne({ email: email.toLowerCase() }).populate('companyId');
        if (!mapping) {
            console.log(`No mapping found for ${email}`);
            
            // Check if they are an adminEmail in Company
            const company = await Company.findOne({ adminEmail: email.toLowerCase() });
            if (company) {
                console.log(`Found company regulated by this email: ${company.companyName} (${company._id})`);
                console.log('NOTE: Mapping is missing. This will cause login failure if not at the correct subdomain.');
            } else {
                console.log('No company found for this email either.');
            }
            return;
        }

        console.log(`Found mapping to company: ${mapping.companyId.companyName} (${mapping.companyId._id})`);
        const company = mapping.companyId;

        if (!company.databaseConfigured) {
            console.log('Error: Company database not configured.');
            return;
        }

        const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        const User = tenantDb.model('User');
        const user = await User.findOne({ email: email.toLowerCase() }).select('+password');

        if (!user) {
            console.log('Error: User not found in Tenant DB.');
        } else {
            console.log('User found in Tenant DB.');
            console.log('Has password:', !!user.password);
            console.log('Is active:', user.isActive);
            console.log('Roles:', user.roles || user.role);
        }

    } catch (err) {
        console.error('Error:', err);
    } finally {
        await mongoose.disconnect();
    }
}

const targetEmail = 'saaviksolutions@gmail.com';
checkUser(targetEmail);
