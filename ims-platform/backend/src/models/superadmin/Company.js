'use strict';
const mongoose = require('mongoose');
const crypto = require('crypto');

const ENCRYPTION_KEY = (process.env.ENCRYPTION_KEY || 'default_32_char_key_must_change!!').slice(0, 32);
const IV_LENGTH = 16;

function encrypt(text) {
    if (!text) return '';
    const iv = crypto.randomBytes(IV_LENGTH);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), iv);
    let encrypted = cipher.update(text, 'utf8', 'hex');
    encrypted += cipher.final('hex');
    const authTag = cipher.getAuthTag().toString('hex');
    return `${iv.toString('hex')}:${encrypted}:${authTag}`;
}

function decrypt(text) {
    if (!text || !text.includes(':')) return text;
    try {
        const parts = text.split(':');
        // parts[0] = iv, parts[1] = encrypted, parts[2] = authTag (for GCM)

        if (parts.length === 3) {
            // New AES-GCM decryption
            const [ivHex, encHex, tagHex] = parts;
            const iv = Buffer.from(ivHex, 'hex');
            const authTag = Buffer.from(tagHex, 'hex');
            const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(ENCRYPTION_KEY), iv);
            decipher.setAuthTag(authTag);
            let decrypted = decipher.update(encHex, 'hex', 'utf8');
            decrypted += decipher.final('utf8');
            return decrypted;
        } else {
            // Legacy AES-CBC fallback
            const [ivHex, encHex] = parts;
            const iv = Buffer.from(ivHex, 'hex');
            const encBuf = Buffer.from(encHex, 'hex');
            const decipher = crypto.createDecipheriv('aes-256-cbc', Buffer.from(ENCRYPTION_KEY), iv);
            let decrypted = decipher.update(encBuf);
            decrypted = Buffer.concat([decrypted, decipher.final()]);
            return decrypted.toString();
        }
    } catch (err) {
        console.error('[Company Model] Decrypt failed:', err.message);
        return '';
    }
}

const companySchema = new mongoose.Schema({
    companyName: { type: String, required: true, trim: true, unique: true },
    adminName: { type: String, required: true, trim: true },
    adminEmail: { type: String, required: true, lowercase: true, trim: true, unique: true },
    adminPhone: { type: String, trim: true },
    adminPasswordHash: { type: String, required: true, select: false },
    adminRole: { type: String, default: 'admin' },
    _mongoUri: { type: String }, // encrypted
    subscriptionStatus: {
        type: String,
        enum: ['active', 'trial', 'suspended', 'cancelled', 'expired'],
        default: 'trial',
    },
    subscriptionPlan: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan' },
    mandateStatus: { type: String, enum: ['active', 'pending', 'failed', 'cancelled', null], default: null },
    autopayEnabled: { type: Boolean, default: false },
    nextChargeDate: { type: Date },
    // Lifecycle & Trial fields
    trialStartDate: { type: Date },
    trialEndDate: { type: Date },
    dataDeletionDate: { type: Date },
    accountStatus: {
        type: String,
        enum: ['active', 'trial_expired', 'deleted'],
        default: 'active',
    },
    lastCleanupAt: { type: Date },
    totalUsers: { type: Number, default: 0 },
    databaseConfigured: { type: Boolean, default: false },
    isOnboardingComplete: { type: Boolean, default: false },
    slug: { type: String, unique: true, index: true, sparse: true },
    logoUrl: { type: String, trim: true }, // Workspace/Company Logo (stored in System Cloudinary)
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { 
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true }
});

// Virtual for encrypted mongoUri
companySchema.virtual('mongoUri').set(function (val) {
    this._mongoUri = encrypt(val);
});
companySchema.virtual('mongoUri').get(function () {
    return decrypt(this._mongoUri);
});

companySchema.methods.getMaskedUri = function () {
    const uri = this.mongoUri;
    if (!uri) return '';
    return uri.replace(/:\/\/([^:]+):([^@]+)@/, '://$1:****@');
};

module.exports = mongoose.model('Company', companySchema);
