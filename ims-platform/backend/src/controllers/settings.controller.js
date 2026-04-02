'use strict';

/**
 * Settings Controller
 * Handles tenant-specific platform configurations.
 * Multi-tenant aware: uses req.tenantDb for all operations.
 */
exports.getSettings = async (req, res) => {
    try {
        if (!req.tenantDb) {
            // Fallback for public/unauthenticated requests (branding/logo)
            return res.json({
                settings: {
                    companyName: '',
                    logoUrl: '',
                    themeColor: '#6366f1'
                }
            });
        }

        const Settings = req.tenantDb.model('Settings');
        let settings = await Settings.findOne();

        // Auto-create initial settings if they don't exist yet
        if (!settings) {
            settings = await Settings.create({
                companyName: req.company?.name || '',
                logoUrl: '',
                themeColor: '#4f46e5',
            });
        }

        const responseSettings = settings.toObject();
        // Mask sensitive keys for general fetch (if needed)
        // For now, only superadmins or admins see this anyway

        res.json({ settings: responseSettings });
    } catch (error) {
        console.error('Get Settings error:', error);
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
};

exports.updateSettings = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Only admins can update company settings' });
        }

        const Settings = req.tenantDb.model('Settings');
        const updateData = req.body;

        // Strip fields that shouldn't be updated directly via this endpoint
        const forbiddenFields = ['_id', 'createdAt', 'updatedAt', '__v'];
        forbiddenFields.forEach(f => delete updateData[f]);

        let settings = await Settings.findOne();
        if (!settings) settings = new Settings();

        // Update fields manually to trigger virtual setters for encryption
        const encryptionFields = ['dbPass', 'manualUri'];
        Object.keys(updateData).forEach(key => {
            if (!forbiddenFields.includes(key)) {
                settings[key] = updateData[key];
            }
        });

        await settings.save();

        // DATABASE PROPAGATION LOGIC
        // If DB fields are provided, sync them with the platform-level Company record
        const dbFields = ['dbHost', 'dbPort', 'dbUser', 'dbPass', 'dbName', 'dbSrv', 'useManualUri', 'manualUri'];
        const hasDbUpdate = dbFields.some(field => field in updateData);

        if (hasDbUpdate && req.company?._id) {
            const Company = require('../models/superadmin/Company');
            const company = await Company.findById(req.company._id);
            
            if (company) {
                let newUri = '';
                if (settings.useManualUri) {
                    newUri = settings.manualUri;
                } else {
                    const host = settings.dbHost;
                    const name = settings.dbName;
                    const user = settings.dbUser;
                    const pass = settings.dbPass;
                    const srv = settings.dbSrv;
                    const port = settings.dbPort;

                    const proto = srv ? 'mongodb+srv' : 'mongodb';
                    const auth = (user && pass) ? `${encodeURIComponent(user)}:${encodeURIComponent(pass)}@` : '';
                    const portStr = (!srv && port) ? `:${port}` : '';
                    newUri = `${proto}://${auth}${host}${portStr}/${name || ''}?retryWrites=true&w=majority`;
                }

                if (newUri) {
                    company.mongoUri = newUri; // Triggers GCM encryption setter
                    company.databaseConfigured = true;
                    await company.save();

                    // 1. Invalidate Redis Cache for Company
                    const { redis } = require('../config/redis');
                    if (redis) {
                        await redis.del(`company:${company._id}`);
                    }

                    // 2. Destroy current connection in dbManager to force reconnect
                    const dbManager = require('../utils/dbManager');
                    await dbManager.destroyTenantConnection(company._id);
                    
                    console.log(`[Settings Controller] Propagated DB update for company: ${company.companyName} (${company._id})`);
                }
            }
        }

        res.json({ settings, message: 'Settings updated successfully' });
    } catch (error) {
        console.error('Update Settings error:', error);
        res.status(500).json({ error: 'Failed to update settings' });
    }
};

exports.testAiConnection = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Only admins can test AI connection' });
        }

        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        if (!settings || !settings.aiProvider || settings.aiProvider === 'none') {
            return res.status(400).json({ error: 'AI provider is not selected' });
        }

        const provider = settings.aiProvider;
        let testSuccess = false;

        if (provider === 'gemini') {
            if (!settings.geminiKey) throw new Error('Gemini API Key missing');
            const { GoogleGenAI } = require('@google/genai');
            const genAI = new GoogleGenAI(settings.geminiKey);
            const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
            const result = await model.generateContent("Say 'Connection Successful'");
            if (result.response.text()) testSuccess = true;
        } else if (provider === 'openai') {
            if (!settings.openaiKey) throw new Error('OpenAI API Key missing');
            const OpenAI = require('openai');
            const openai = new OpenAI({ apiKey: settings.openaiKey });
            const completion = await openai.chat.completions.create({
                messages: [{ role: "user", content: "Say 'Connection Successful'" }],
                model: "gpt-3.5-turbo",
            });
            if (completion.choices[0].message.content) testSuccess = true;
        } else if (provider === 'groq') {
            if (!settings.groqKey) throw new Error('Groq API Key missing');
            const Groq = require('groq-sdk');
            const groq = new Groq({ apiKey: settings.groqKey });
            const completion = await groq.chat.completions.create({
                messages: [{ role: "user", content: "Say 'Connection Successful'" }],
                model: "llama3-8b-8192",
            });
            if (completion.choices[0].message.content) testSuccess = true;
        }

        if (testSuccess) {
            settings.lastAiTestStatus = 'success';
            settings.lastAiTestDate = new Date();
            settings.lastAiTestError = null;
            await settings.save();
            res.json({ message: `${provider.toUpperCase()} connection successful!`, settings });
        } else {
            throw new Error('Test failed to return a response');
        }
    } catch (error) {
        console.error('AI connection test failed:', error);
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        if (settings) {
            settings.lastAiTestStatus = 'failure';
            settings.lastAiTestDate = new Date();
            settings.lastAiTestError = error.message;
            await settings.save();
        }
        res.status(500).json({ error: 'AI connection test failed', details: error.message });
    }
};

exports.testEmailConnection = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Only admins can test email connection' });
        }

        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        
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
            secure: smtpSecure,
            auth: {
                user: smtpUser,
                pass: smtpPass,
            },
        });

        await transporter.verify();

        await transporter.sendMail({
            from: emailFrom,
            to: smtpUser,
            subject: `${settings?.companyName || 'Your Company'} — SMTP Connection Test`,
            text: `Connection test successful! Date: ${new Date().toLocaleString()}`,
            html: `<h3>Connection successful!</h3><p>Your SMTP settings are correctly configured for <b>${settings.companyName || 'Your Company'}</b>.</p><p>Tested on: ${new Date().toLocaleString()}</p>`,
        });

        settings.lastEmailTestStatus = 'success';
        settings.lastEmailTestDate = new Date();
        settings.lastEmailTestError = null;
        await settings.save();

        res.json({ message: 'Test email sent successfully! Please check your inbox.', settings });
    } catch (error) {
        console.error('Email connection test failed:', error);
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        if (settings) {
            settings.lastEmailTestStatus = 'failure';
            settings.lastEmailTestDate = new Date();
            settings.lastEmailTestError = error.message;
            await settings.save();
        }
        res.status(500).json({
            error: 'Email connection test failed',
            details: error.message
        });
    }
};

exports.testStorageConnection = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Only admins can test storage connection' });
        }

        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        if (!settings || settings.storageMode === 'local') {
            return res.status(400).json({ error: 'Storage mode is set to local or not configured' });
        }

        if (settings.storageMode === 'google_drive') {
            const googleDriveService = require('../services/google-drive.service');
            await googleDriveService.testConnection(settings);

            settings.lastStorageTestStatus = 'success';
            settings.lastStorageTestDate = new Date();
            settings.lastStorageTestError = null;
            await settings.save();

            return res.json({ message: 'Google Drive connection successful!', settings });
        }

        if (settings.storageMode === 'cloudinary') {
            const { configureCloudinary } = require('../config/cloudinary');

            if (!settings.cloudinaryCloudName || !settings.cloudinaryApiKey || !settings.cloudinaryApiSecret) {
                throw new Error('Cloudinary credentials are not fully configured in settings');
            }

            const dynamicCloudinary = configureCloudinary({
                cloudName: settings.cloudinaryCloudName,
                apiKey: settings.cloudinaryApiKey,
                apiSecret: settings.cloudinaryApiSecret
            });

            const result = await dynamicCloudinary.api.ping();
            if (result.status === 'ok') {
                settings.lastStorageTestStatus = 'success';
                settings.lastStorageTestDate = new Date();
                settings.lastStorageTestError = null;
                await settings.save();
                return res.json({ message: 'Cloudinary connection successful!', settings });
            }
            throw new Error('Cloudinary ping failed');
        }

        res.status(400).json({ error: 'Unsupported storage mode for testing' });
    } catch (error) {
        console.error('Storage connection test failed:', error);
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        if (settings) {
            settings.lastStorageTestStatus = 'failure';
            settings.lastStorageTestDate = new Date();
            settings.lastStorageTestError = error.message;
            await settings.save();
        }
        res.status(500).json({ error: 'Storage connection test failed', details: error.message });
    }
};

exports.testDatabaseConnection = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Only admins can test database connection' });
        }

        const { dbHost, dbPort, dbUser, dbPass, dbName, dbSrv, useManualUri, manualUri } = req.body;
        
        let uri = '';
        if (useManualUri) {
            if (!manualUri) return res.status(400).json({ error: 'Manual URI is required when manual mode is enabled' });
            uri = manualUri;
        } else {
            if (!dbHost) {
                return res.status(400).json({ error: 'Database host is required' });
            }
            const proto = dbSrv ? 'mongodb+srv' : 'mongodb';
            const auth = (dbUser && dbPass) ? `${encodeURIComponent(dbUser)}:${encodeURIComponent(dbPass)}@` : '';
            const port = (!dbSrv && dbPort) ? `:${dbPort}` : '';
            uri = `${proto}://${auth}${dbHost}${port}/${dbName || ''}?retryWrites=true&w=majority`;
        }

        console.log(`[DB Test] Testing connection to potential URI (masked): ${uri.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:****@')}`);

        const mongoose = require('mongoose');
        // Create a separate connection instance to test without affecting the main app connection
        const tempConn = mongoose.createConnection(uri, {
            serverSelectionTimeoutMS: 5000,
            connectTimeoutMS: 10000,
        });

        // Wait for connection to be ready or fail
        await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
                tempConn.close();
                reject(new Error('Connection timed out (5s)'));
            }, 6000);

            tempConn.once('open', () => {
                clearTimeout(timeout);
                tempConn.close();
                resolve();
            });

            tempConn.once('error', (err) => {
                clearTimeout(timeout);
                tempConn.close();
                reject(err);
            });
        });

        // Update settings with success
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        if (settings) {
            settings.lastDbTestStatus = 'success';
            settings.lastDbTestDate = new Date();
            settings.lastDbTestError = null;
            // Also update the fields if they are different? No, usually save button handles that.
            // But let's reflect the status.
            await settings.save();
        }

        res.json({ message: 'Database connection successful!', settings });
    } catch (error) {
        console.error('Database connection test failed:', error);
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();
        if (settings) {
            settings.lastDbTestStatus = 'failure';
            settings.lastDbTestDate = new Date();
            settings.lastDbTestError = error.message;
            await settings.save();
        }
        res.status(500).json({ 
            error: 'Database connection test failed', 
            details: error.message,
            settings: settings
        });
    }
};

/**
 * clearDatabase
 * Stub for bulk data deletion.
 */
exports.clearDatabase = async (req, res) => {
    try {
        if (req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Only admins can clear database data' });
        }
        // Implementation pending: Add safety checks and specific collection clearing if needed.
        res.json({ message: 'Clear database functionality is initialized and ready for implementation.' });
    } catch (error) {
        res.status(500).json({ error: 'Failed to clear database' });
    }
};
