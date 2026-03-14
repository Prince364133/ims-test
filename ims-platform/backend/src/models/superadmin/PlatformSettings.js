'use strict';
const mongoose = require('mongoose');
const crypto = require('crypto');

const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || 'default_32_char_key_must_change!!').slice(0, 32);
const IV_LENGTH = 16;

function encrypt(text) {
    if (!text) return '';
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
    let encrypted = cipher.update(text);
    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text) {
    if (!text || !text.includes(':')) return text;
    try {
        const [ivHex, encHex] = text.split(':');
        const iv = Buffer.from(ivHex, 'hex');
        const encBuf = Buffer.from(encHex, 'hex');
        const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
        let decrypted = decipher.update(encBuf);
        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch { return ''; }
}

const platformSettingsSchema = new mongoose.Schema({
    platformName: { type: String, default: 'IMS' },
    maintenanceMode: { type: Boolean, default: false },
    maintenanceMessage: { type: String, default: 'System is under maintenance. Please try again shortly.' },
    defaultPlanId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan' },
    maxFreeUsers: { type: Number, default: 5 },
    supportEmail: { type: String, default: '' },
    logoUrl: { type: String, default: '' },
    faviconUrl: { type: String, default: '' },
    currency: { type: String, default: 'USD' },
    // Payment settings & unified config
    paymentConfig: {
        activeProvider: { type: String, enum: ['razorpay', 'stripe', 'paddle', 'lemonsqueezy'], default: 'razorpay' },
        razorpay: {
            _keyId: { type: String },
            _secret: { type: String },
            _webhookSecret: { type: String }
        },
        stripe: {
            _publishableKey: { type: String },
            _secretKey: { type: String },
            _webhookSecret: { type: String }
        },
        paddle: {
            _vendorId: { type: String },
            _apiKey: { type: String },
            _webhookSecret: { type: String }
        },
        lemonSqueezy: {
            _apiKey: { type: String },
            _webhookSecret: { type: String }
        }
    },
    paymentsEnabled: { type: Boolean, default: false },
    platformApiUrl: { type: String, default: '' },
    // SMTP
    smtpHost: { type: String },
    smtpPort: { type: Number },
    smtpUser: { type: String },
    _smtpPass: { type: String },
    smtpFrom: { type: String },
    // Feature
    allowSelfRegistration: { type: Boolean, default: true },
    trialDays: { type: Number, default: 14 },
    dataRetentionDays: { type: Number, default: 30 },
    // Recurring / e-Mandate settings
    trialMandateAmount: { type: Number, default: 100 },   // ₹1 in paise
    maxAutopayRetries: { type: Number, default: 3 },
    autopayRetryIntervalDays: { type: Number, default: 3 },
    _superAdminDbUri: { type: String },
    brandingTagline: { type: String, default: '' },
    themeColor: { type: String, default: '#4f46e5' },
    companyLegalName: { type: String, default: '' },
    companyAddress: { type: String, default: '' },
    companyPhone: { type: String, default: '' },
    companyWebsite: { type: String, default: '' },
    // Structured DB
    dbHost: { type: String },
    dbPort: { type: Number },
    dbUser: { type: String },
    _dbPass: { type: String },
    dbName: { type: String },
    dbSrv: { type: Boolean, default: false },
    googleSheetsId: { type: String, default: '' },
    _googleServiceAccount: { type: String, default: '' }
}, { timestamps: true, toObject: { virtuals: true }, toJSON: { virtuals: true } });

// Encrypted field virtuals (top-level)
['smtpPass', 'dbPass', 'googleServiceAccount'].forEach(field => {
    const dbField = '_' + field;
    platformSettingsSchema.virtual(field).set(function (val) { this[dbField] = encrypt(val); });
    platformSettingsSchema.virtual(field).get(function () { return decrypt(this[dbField]); });
});

// Configure nested encryption for paymentConfig gateways
const paymentFieldsToEncrypt = {
    razorpay: ['keyId', 'secret', 'webhookSecret'],
    stripe: ['publishableKey', 'secretKey', 'webhookSecret'],
    paddle: ['vendorId', 'apiKey', 'webhookSecret'],
    lemonSqueezy: ['apiKey', 'webhookSecret']
};

Object.entries(paymentFieldsToEncrypt).forEach(([provider, fields]) => {
    fields.forEach(field => {
        const dbField = '_' + field;
        const virtualPath = `paymentConfig.${provider}.${field}`;

        platformSettingsSchema.virtual(virtualPath).set(function (val) {
            if (!this.paymentConfig) this.paymentConfig = {};
            if (!this.paymentConfig[provider]) this.paymentConfig[provider] = {};
            this.paymentConfig[provider][dbField] = encrypt(val);
        });

        platformSettingsSchema.virtual(virtualPath).get(function () {
            if (!this.paymentConfig || !this.paymentConfig[provider]) return undefined;
            return decrypt(this.paymentConfig[provider][dbField]);
        });
    });
});

platformSettingsSchema.virtual('superAdminDbUri').set(function (val) {
    this._superAdminDbUri = encrypt(val);
    // If it's a valid URI, try to parse it into structured fields for the UI
    if (val && !this.dbHost) {
        try {
            const url = new URL(val);
            this.dbHost = url.hostname;
            this.dbPort = url.port ? parseInt(url.port) : undefined;
            this.dbUser = url.username;
            if (url.password) this.dbPass = url.password;
            this.dbName = url.pathname.slice(1);
            this.dbSrv = url.protocol === 'mongodb+srv:';
        } catch { /* ignore parse errors */ }
    }
});

platformSettingsSchema.virtual('superAdminDbUri').get(function () {
    if (this.dbHost) {
        const proto = this.dbSrv ? 'mongodb+srv' : 'mongodb';
        const auth = (this.dbUser && this.dbPass) ? `${this.dbUser}:${this.dbPass}@` : '';
        const port = (!this.dbSrv && this.dbPort) ? `:${this.dbPort}` : '';
        return `${proto}://${auth}${this.dbHost}${port}/${this.dbName || ''}`;
    }
    return decrypt(this._superAdminDbUri);
});

platformSettingsSchema.methods.getMaskedSuperAdminDbUri = function () {
    const uri = this.superAdminDbUri;
    if (!uri) return '';
    try {
        const url = new URL(uri);
        return `${url.protocol}//${url.username ? '****:****@' : ''}${url.host}${url.pathname}`;
    } catch {
        // Fallback for non-standard URIs
        return uri.replace(/:([^:@]+)@/, ':****@');
    }
};


platformSettingsSchema.statics.getInstance = async function () {
    let settings = await this.findOne();
    if (!settings) settings = await this.create({});
    return settings;
};

module.exports = mongoose.model('PlatformSettings', platformSettingsSchema);
