const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
    companyName: {
        type: String,
        default: '',
    },
    logoUrl: {
        type: String,
        default: '',
    },
    themeColor: {
        type: String,
        default: '#4f46e5',
    },
    webhookUrl: {
        type: String,
        default: '',
    },
    webhookSecret: {
        type: String,
        default: '',
    },
    // SMTP Email Settings
    smtpHost: { type: String, default: '' },
    smtpPort: { type: Number, default: 587 },
    smtpUser: { type: String, default: '' },
    smtpPass: { type: String, default: '' },
    smtpSecure: { type: Boolean, default: false },
    emailFrom: { type: String, default: '' },
    lastEmailTestStatus: { type: String, enum: ['success', 'failure', 'none'], default: 'none' },
    lastEmailTestDate: { type: Date },
    lastEmailTestError: { type: String },

    // AI Configuration
    aiProvider: { type: String, enum: ['none', 'openai', 'groq', 'gemini'], default: 'none' },
    openaiKey: { type: String, default: '' },
    groqKey: { type: String, default: '' },
    geminiKey: { type: String, default: '' },

    // Storage Configuration (Google Drive / Cloudinary)
    storageMode: { type: String, enum: ['cloudinary', 'google_drive', 'local'], default: 'cloudinary' },
    googleDriveServiceAccount: { type: String, default: '' }, // Stringified JSON
    googleDriveFolderId: { type: String, default: '' },
    cloudinaryCloudName: { type: String, default: '' },
    cloudinaryApiKey: { type: String, default: '' },
    cloudinaryApiSecret: { type: String, default: '' },
    recruitmentApiKey: { type: String, default: '' },

    // Test Statuses
    lastAiTestStatus: { type: String, enum: ['success', 'failure', 'none'], default: 'none' },
    lastAiTestDate: { type: Date },
    lastAiTestError: { type: String, default: '' },
    lastStorageTestStatus: { type: String, enum: ['success', 'failure', 'none'], default: 'none' },
    lastStorageTestDate: { type: Date },
    lastStorageTestError: { type: String, default: '' },
    lastDbTestStatus: { type: String, enum: ['success', 'failure', 'none'], default: 'none' },
    lastDbTestDate: { type: Date },
    lastDbTestError: { type: String, default: '' },

    // Structured DB Configuration
    dbHost: { type: String, default: '' },
    dbPort: { type: Number, default: 27017 },
    dbUser: { type: String, default: '' },
    _dbPass: { type: String, default: '' },
    dbName: { type: String, default: '' },
    dbSrv: { type: Boolean, default: true },
    useManualUri: { type: Boolean, default: false },
    _manualUri: { type: String, default: '' }, // encrypted

    // CRM Settings & Algorithm Weights
    salesConfig: {
        leadScoring: {
            companySizeWeight: { type: Number, default: 0.3 },
            industryWeight: { type: Number, default: 0.25 },
            engagementWeight: { type: Number, default: 0.25 },
            sourceWeight: { type: Number, default: 0.20 },
        },
        opportunityStages: {
            leadWeight: { type: Number, default: 0.10 },
            qualifiedWeight: { type: Number, default: 0.30 },
            demoWeight: { type: Number, default: 0.50 },
            proposalWeight: { type: Number, default: 0.70 },
            negotiationWeight: { type: Number, default: 0.85 },
        },
        repProductivity: {
            dealsClosedWeight: { type: Number, default: 0.5 },
            revenueGeneratedWeight: { type: Number, default: 0.3 },
            activitiesCompletedWeight: { type: Number, default: 0.2 },
        }
    },
    // Plausible Analytics
    plausibleApiKey: { type: String, default: '' },
    plausibleSiteId: {
        type: String,
        default: '',
        set: function (val) {
            if (!val) return val;
            return val.replace(/^https?:\/\//, '').replace(/\/$/, '');
        }
    },
    // ── Tenant Isolation ──────────────────────────────────────────────────────
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
}, { timestamps: true, toObject: { virtuals: true }, toJSON: { virtuals: true } });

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

settingsSchema.virtual('dbPass').set(function (val) {
    this._dbPass = encrypt(val);
});

settingsSchema.virtual('dbPass').get(function () {
    return decrypt(this._dbPass);
});

settingsSchema.virtual('manualUri').set(function (val) {
    this._manualUri = encrypt(val);
});

settingsSchema.virtual('manualUri').get(function () {
    return decrypt(this._manualUri);
});

module.exports = mongoose.model('Settings', settingsSchema);

