'use strict';
const PlatformSettings = require('../../models/superadmin/PlatformSettings');

exports.get = async (req, res) => {
    try {
        const settings = await PlatformSettings.getInstance();
        const safe = settings.toObject();
        // Hide internal encrypted fields but show virtuals
        delete safe._razorpayKeyId; delete safe._razorpaySecret; delete safe._razorpayWebhookSecret; delete safe._smtpPass; delete safe._superAdminDbUri;
        res.json({ settings: safe });
    } catch { res.status(500).json({ error: 'Failed to fetch settings' }); }
};

exports.update = async (req, res) => {
    try {
        const settings = await PlatformSettings.getInstance();
        const allowed = ['platformName', 'maintenanceMode', 'maintenanceMessage', 'maxFreeUsers', 'supportEmail', 'logoUrl', 'faviconUrl', 'currency', 'smtpHost', 'smtpPort', 'smtpUser', 'smtpFrom', 'smtpSecure', 'allowSelfRegistration', 'trialDays', 'defaultPlanId', 'smtpPass', 'superAdminDbUri', 'dbHost', 'dbPort', 'dbUser', 'dbPass', 'dbName', 'dbSrv', 'brandingTagline', 'themeColor', 'companyLegalName', 'companyAddress', 'companyPhone', 'companyWebsite'];
        allowed.forEach(k => { if (req.body[k] !== undefined) settings[k] = req.body[k]; });
        await settings.save();
        res.json({ message: 'Settings updated' });
    } catch { res.status(500).json({ error: 'Failed to update settings' }); }
};

exports.toggleMaintenance = async (req, res) => {
    try {
        const settings = await PlatformSettings.getInstance();
        settings.maintenanceMode = !settings.maintenanceMode;
        await settings.save();
        res.json({ maintenanceMode: settings.maintenanceMode, message: `Maintenance mode ${settings.maintenanceMode ? 'enabled' : 'disabled'}` });
    } catch { res.status(500).json({ error: 'Failed to toggle maintenance' }); }
};

exports.testDbConnection = async (req, res) => {
    const { dbHost, dbPort, dbUser, dbPass, dbName, dbSrv, superAdminDbUri } = req.body;
    const mongoose = require('mongoose');

    let uri = superAdminDbUri;
    if (dbHost) {
        const proto = dbSrv ? 'mongodb+srv' : 'mongodb';
        const auth = (dbUser && dbPass) ? `${dbUser}:${dbPass}@` : '';
        const port = (!dbSrv && dbPort) ? `:${dbPort}` : '';
        uri = `${proto}://${auth}${dbHost}${port}/${dbName || ''}`;
    }

    if (!uri) return res.status(400).json({ error: 'No connection string provided' });

    try {
        const conn = await mongoose.createConnection(uri, {
            serverSelectionTimeoutMS: 5000,
            connectTimeoutMS: 5000
        }).asPromise();
        await conn.close();
        res.json({ message: 'Connection established successfully' });
    } catch (err) {
        res.status(400).json({ error: `Connection failed: ${err.message}` });
    }
};

exports.testEmailConnection = async (req, res) => {
    try {
        const settings = await PlatformSettings.getInstance();
        
        const smtpHost = req.body.smtpHost || settings?.smtpHost;
        const smtpPort = req.body.smtpPort || settings?.smtpPort;
        const smtpUser = req.body.smtpUser || settings?.smtpUser;
        const smtpPass = req.body.smtpPass || settings?.smtpPass;
        const smtpSecure = req.body.smtpSecure !== undefined ? req.body.smtpSecure : settings?.smtpSecure;
        const emailFrom = req.body.smtpFrom || settings?.emailFrom || req.body.emailFrom || smtpUser;

        if (!smtpHost || !smtpUser || !smtpPass) {
            return res.status(400).json({ error: 'SMTP settings are not fully configured' });
        }

        const nodemailer = require('nodemailer');

        const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpSecure !== undefined ? smtpSecure : (smtpPort === 465),
            auth: {
                user: smtpUser,
                pass: smtpPass,
            },
        });

        await transporter.verify();

        await transporter.sendMail({
            from: emailFrom,
            to: smtpUser,
            subject: `${settings?.platformName || 'Your Platform'} — SMTP Connection Test`,
            text: `Connection test successful! Date: ${new Date().toLocaleString()}`,
            html: `<h3>Connection successful!</h3><p>Your SMTP settings are correctly configured for <b>${settings?.platformName || 'Your Platform'}</b>.</p><p>Tested on: ${new Date().toLocaleString()}</p>`,
        });

        res.json({ message: 'Test email sent successfully! Please check your inbox.' });
    } catch (error) {
        console.error('Superadmin Email connection test failed:', error);
        res.status(500).json({
            error: 'Email connection test failed',
            details: error.message
        });
    }
};
