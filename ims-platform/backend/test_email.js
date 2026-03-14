'use strict';

require('dotenv').config();
const { sendEmail } = require('./src/services/email.service');

const testEmail = async () => {
    console.log('🧪 Starting Gmail SMTP verification test...');
    console.log(`📡 Config: Host=${process.env.SMTP_HOST}, User=${process.env.SMTP_USER}`);

    const options = {
        to: process.env.SMTP_USER, // Send to yourself
        subject: '🧪 IMS Gmail SMTP Test',
        html: `
            <h1>Success!</h1>
            <p>Your Gmail SMTP configuration is working correctly.</p>
            <p><b>Time:</b> ${new Date().toLocaleString()}</p>
        `
    };

    try {
        // We pass null as tenantDb to trigger the system fallback in email.service.js
        const result = await sendEmail(options, null);
        if (result.success) {
            console.log('✅ Success! Test email sent successfully.');
            console.log('Message ID:', result.messageId);
        } else {
            console.error('❌ Failed! Email send reported failure:', result.error);
        }
    } catch (err) {
        console.error('❌ Critical Error during test:', err);
    }
    process.exit(0);
};

testEmail();
