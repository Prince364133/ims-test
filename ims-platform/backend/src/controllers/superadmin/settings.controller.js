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
        const allowed = ['platformName', 'maintenanceMode', 'maintenanceMessage', 'maxFreeUsers', 'supportEmail', 'logoUrl', 'faviconUrl', 'currency', 'smtpHost', 'smtpPort', 'smtpUser', 'smtpFrom', 'allowSelfRegistration', 'trialDays', 'defaultPlanId', 'smtpPass', 'superAdminDbUri', 'dbHost', 'dbPort', 'dbUser', 'dbPass', 'dbName', 'dbSrv', 'brandingTagline', 'themeColor', 'companyLegalName', 'companyAddress', 'companyPhone', 'companyWebsite', 'googleSheetsId', 'googleServiceAccount'];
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
