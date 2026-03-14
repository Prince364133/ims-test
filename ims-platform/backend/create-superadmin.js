'use strict';

require('dotenv').config();
const mongoose = require('mongoose');
const SuperAdmin = require('./src/models/superadmin/SuperAdmin');
const { connectDB } = require('./src/config/db');

const createSuperAdmin = async () => {
    try {
        await connectDB();
        console.log('🌱 Starting SuperAdmin account creation...');

        const saEmail = process.env.SA_EMAIL || 'ims@ims.live';
        const saPassword = process.env.SA_PASSWORD || '364133';
        const saName = process.env.SA_NAME || 'IMS Super Admin';

        let sa = await SuperAdmin.findOne({ email: saEmail.toLowerCase() });

        if (!sa) {
            sa = await SuperAdmin.create({
                name: saName,
                email: saEmail.toLowerCase(),
                passwordHash: saPassword, // Pre-save hook will hash this
                isActive: true
            });
            console.log(`✅ SuperAdmin account created: ${saEmail}`);
        } else {
            sa.passwordHash = saPassword;
            sa.name = saName;
            await sa.save();
            console.log(`ℹ️ SuperAdmin account already exists. Updated password for: ${saEmail}`);
        }

        console.log('\n✨ SuperAdmin initialization completed successfully!');
        process.exit(0);
    } catch (err) {
        console.error('❌ SuperAdmin creation failed:', err);
        process.exit(1);
    }
};

createSuperAdmin();
