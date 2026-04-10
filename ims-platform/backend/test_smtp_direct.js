'use strict';
require('dotenv').config();
const mongoose = require('mongoose');
const Company = require('./src/models/superadmin/Company');
const dbManager = require('./src/utils/dbManager');
const nodemailer = require('nodemailer');

async function testEmail() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        const company = await Company.findOne({ companyName: /Saavik solutions/i });
        if (!company) {
            console.log('Company not found');
            process.exit(1);
        }

        const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
        const Settings = tenantDb.model('Settings');
        const settings = await Settings.findOne();

        if (!settings || !settings.smtpHost) {
            console.log('No SMTP settings found');
            process.exit(1);
        }

        console.log('Using SMTP:', settings.smtpHost, 'User:', settings.smtpUser);
        console.log('From:', settings.emailFrom);

        const transporter = nodemailer.createTransport({
            host: settings.smtpHost,
            port: settings.smtpPort || 587,
            secure: settings.smtpSecure || (settings.smtpPort === 465),
            auth: { user: settings.smtpUser, pass: settings.smtpPass },
        });

        try {
            await transporter.verify();
            console.log('SMTP connection verified');
        } catch (vErr) {
            console.error('SMTP Verification FAILED:', vErr.message);
        }

        const info = await transporter.sendMail({
            from: settings.emailFrom || settings.smtpUser,
            to: 'saaviksolutions@gmail.com',
            subject: 'Test Email from Debug Script',
            text: 'This is a test email to verify SMTP settings.'
        });

        console.log('Email sent successfully:', info.messageId);
        process.exit(0);
    } catch (err) {
        console.error('TEST FAILED:', err);
        process.exit(1);
    }
}

testEmail();
