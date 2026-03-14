'use strict';
const PlatformSettings = require('../../models/superadmin/PlatformSettings');

exports.getConfig = async (req, res) => {
    try {
        const settings = await PlatformSettings.getInstance();
        const safe = settings.toObject();

        let config = safe.paymentConfig || {};

        // Mask sensitive fields recursively based on active providers
        const maskingProviders = ['razorpay', 'stripe'];
        maskingProviders.forEach(provider => {
            if (config[provider]) {
                if (config[provider]._keyId) config[provider].keyId = config[provider].keyId ? '***configured***' : '';
                if (config[provider]._secret) config[provider].secret = config[provider].secret ? '***configured***' : '';
                if (config[provider]._webhookSecret) config[provider].webhookSecret = config[provider].webhookSecret ? '***configured***' : '';

                delete config[provider]._keyId;
                delete config[provider]._secret;
                delete config[provider]._webhookSecret;
            }
        });

        // Strip legacy fields if any leaked out 
        delete safe._razorpayKeyId; delete safe._razorpaySecret; delete safe._razorpayWebhookSecret; delete safe._smtpPass;

        res.json({
            config: {
                paymentsEnabled: safe.paymentsEnabled,
                currency: safe.currency,
                platformApiUrl: safe.platformApiUrl,
                paymentConfig: config
            }
        });
    } catch { res.status(500).json({ error: 'Failed to get payment config' }); }
};

exports.updateConfig = async (req, res) => {
    try {
        const settings = await PlatformSettings.getInstance();
        const { paymentsEnabled, currency, platformApiUrl, paymentConfig } = req.body;

        if (paymentsEnabled !== undefined) settings.paymentsEnabled = paymentsEnabled;
        if (currency) settings.currency = currency;
        if (platformApiUrl !== undefined) settings.platformApiUrl = platformApiUrl;

        // Dynamic assignment for nested providers
        if (paymentConfig) {
            settings.paymentConfig = settings.paymentConfig || {};
            settings.paymentConfig.activeProvider = paymentConfig.activeProvider || settings.paymentConfig.activeProvider || 'razorpay';

            // Loop configured providers
            ['razorpay', 'stripe'].forEach(provider => {
                if (paymentConfig[provider]) {
                    settings.paymentConfig[provider] = settings.paymentConfig[provider] || {};
                    if (paymentConfig[provider].keyId) settings.paymentConfig[provider].keyId = paymentConfig[provider].keyId;
                    if (paymentConfig[provider].secret) settings.paymentConfig[provider].secret = paymentConfig[provider].secret;
                    if (paymentConfig[provider].webhookSecret) settings.paymentConfig[provider].webhookSecret = paymentConfig[provider].webhookSecret;
                }
            });
            // Due to nested object changes in Mongoose mixed fields or specific schema structures, marking modified is safest.
            settings.markModified('paymentConfig');
        }

        await settings.save();
        res.json({ message: 'Payment config updated' });
    } catch { res.status(500).json({ error: 'Failed to update config' }); }
};

exports.testConnection = async (req, res) => {
    try {
        const settings = await PlatformSettings.getInstance();
        const config = settings.paymentConfig || {};
        const activeProvider = config.activeProvider || 'razorpay';
        const providerKeys = config[activeProvider] || {};

        if (activeProvider === 'razorpay') {
            const keyId = providerKeys.keyId;
            const secret = providerKeys.secret;
            if (!keyId || !secret) return res.status(400).json({ error: 'Razorpay credentials not configured' });

            const axios = require('axios');
            const resp = await axios.get('https://api.razorpay.com/v1/payments', {
                auth: { username: keyId, password: secret },
                timeout: 5000,
                params: { count: 1 }
            }).catch(err => err.response);

            const connected = resp?.status === 200 || resp?.status === 403;
            return res.json({ connected, message: connected ? 'Razorpay connection successful' : 'Invalid Razorpay credentials' });
        }
        res.json({ connected: false, message: `Connection test for ${activeProvider} is not implemented natively yet.` });
    } catch (err) {
        res.json({ connected: false, message: err.message });
    }
};
