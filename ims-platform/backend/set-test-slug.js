const mongoose = require('mongoose');
const Company = require('./src/models/superadmin/Company');
require('dotenv').config();

async function setSlug() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const company = await Company.findOne();
        if (company) {
            company.slug = 'demo';
            await company.save();
            console.log('Successfully set slug to "demo" for company:', company.companyName);
        } else {
            console.log('No company found in the database.');
        }
    } catch (err) {
        console.error('Error setting slug:', err);
    } finally {
        await mongoose.connection.close();
    }
}

setSlug();
