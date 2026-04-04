'use strict';

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { encrypt, decrypt } = require('../utils/crypto');

const userSchema = new mongoose.Schema(
    {
        // ── Core identity ──────────────────────────────────────────────────────────
        name: { type: String, required: [true, 'Name is required'], trim: true },
        email: {
            type: String, required: [true, 'Email is required'],
            unique: true, lowercase: true, trim: true,
        },
        googleId: { type: String, unique: true, sparse: true },
        password: { type: String, required: [true, 'Password is required'], minlength: 6, select: false },
        roles: {
            type: [String],
            enum: ['admin', 'manager', 'hr', 'finance', 'employee', 'client'],
            default: ['employee'],
        },
        role: {
            type: String,
            enum: ['admin', 'manager', 'hr', 'finance', 'employee', 'client'],
            default: 'employee',
        },

        // ── Profile ────────────────────────────────────────────────────────────────
        photoUrl: { type: String, default: '' },
        phone: { type: String, default: '' },
        isActive: { type: Boolean, default: true },
        canViewActivity: { type: Boolean, default: false },

        // ── HR / Employee fields ───────────────────────────────────────────────────
        employeeId: { type: String, trim: true, uppercase: true },
        department: { type: String, default: '' },
        position: { type: String, default: '' },
        joinDate: { type: Date },
        performanceScore: { type: Number, default: 100, min: 0, max: 500 },
        salary: { type: Number, default: 0, min: 0 },
        leaveBalance: { type: Number, default: 20, min: 0 },
        emergencyContact: { type: String, default: '' },
        bankAccount: { type: String, select: false, default: '' }, // Legacy

        // ── Bank Details for Payouts ──────────────────────────────────────────────
        bankDetails: {
            accountHolderName: { type: String, default: '' },
            accountNumber: { type: String, set: encrypt, get: decrypt, default: '' },
            ifscCode: { type: String, default: '', uppercase: true, trim: true },
            bankName: { type: String, default: '' },
            verificationStatus: {
                type: String,
                enum: ['unverified', 'pending', 'verified', 'failed'],
                default: 'unverified'
            },
            verificationId: { type: String, default: '' }
        },

        // ── MFA ───────────────────────────────────────────────────────────────────
        mfaEnabled: { type: Boolean, default: false },
        mfaSecret: { type: String, select: false },

        // ── Initial Setup ─────────────────────────────────────────────────────────
        isFirstLogin: { type: Boolean, default: true },

        // ── Refresh tokens (stored hashed) ────────────────────────────────────────
        refreshTokens: [{ type: String, select: false }],

        // ── Personal API Key (public profile embed) ───────────────────────────────
        apiKey: { type: String, default: null, select: false },
        apiKeyEnabled: { type: Boolean, default: false },

        // ── Soft delete ───────────────────────────────────────────────────────────
        deletedAt: { type: Date, default: null },
        
        // ── Tenant Isolation ──────────────────────────────────────────────────────
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    },
    { timestamps: true }
);

// ── Indexes ───────────────────────────────────────────────────────────────────
// email has unique: true in field definition, no manual index needed for simple lookup
userSchema.index({ employeeId: 1 }, { sparse: true, unique: true });
// ── Pre-save: Ensure roles and role are in sync ─────────────────────────────
userSchema.pre('save', async function () {
    // If roles is provided but role is not, set role to first element
    if (this.roles && this.roles.length > 0 && !this.role) {
        this.role = this.roles[0];
    }
    // If role is provided but roles is empty, set roles to contain role
    if (this.role && (!this.roles || this.roles.length === 0)) {
        this.roles = [this.role];
    }
    // Final fallback
    if (!this.role) this.role = 'employee';
    if (!this.roles || this.roles.length === 0) this.roles = ['employee'];

    if (!this.isModified('password')) return;
    this.password = await bcrypt.hash(this.password, 12);
});

// ── Method: compare password ──────────────────────────────────────────────────
userSchema.methods.matchPassword = async function (entered) {
    return bcrypt.compare(entered, this.password);
};

// ── Virtual: role (legacy support, now uses physical field) ────────────────
userSchema.virtual('role_legacy') // Renamed just to avoid conflict during transition if any
    .get(function () {
        return this.role || (this.roles && this.roles.length > 0 ? this.roles[0] : 'employee');
    })
    .set(function (val) {
        this.role = val;
        if (!this.roles) this.roles = [];
        if (!this.roles.includes(val)) this.roles.push(val);
    });

// ── Virtual: fullName alias ───────────────────────────────────────────────────
userSchema.virtual('fullName').get(function () { return this.name; });

// ── Virtual: achievementTag based on performanceScore ────────────────────────
userSchema.virtual('achievementTag').get(function () {
    const score = this.performanceScore || 0;
    if (score >= 500) return { tag: 'Legendary Executor', emoji: '🏆', color: '#FFD700', level: 5 };
    if (score >= 400) return { tag: 'Elite Performer', emoji: '💎', color: '#8B5CF6', level: 4 };
    if (score >= 300) return { tag: 'High Achiever', emoji: '🚀', color: '#F97316', level: 3 };
    if (score >= 200) return { tag: 'Rising Star', emoji: '⭐', color: '#06B6D4', level: 2 };
    if (score >= 100) return { tag: 'Consistent Contributor', emoji: '🔥', color: '#10B981', level: 1 };
    return { tag: 'Rookie', emoji: '🌱', color: '#94A3B8', level: 0 };
});

// ── Prevent deleted users from appearing in normal queries ────────────────────
userSchema.pre(/^find/, function () {
    const filter = this.getFilter ? this.getFilter() : this._conditions;
    if (filter && !filter.deletedAt) {
        this.where({ deletedAt: null });
    }
});


// ── Ensure virtuals and getters are included in JSON/Object ──────────────
userSchema.set('toJSON', { virtuals: true, getters: true });
userSchema.set('toObject', { virtuals: true, getters: true });

userSchema.index({ roles: 1 });
module.exports = userSchema;

