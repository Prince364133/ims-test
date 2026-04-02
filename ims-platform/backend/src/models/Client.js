'use strict';

const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema(
    {
        name: { type: String, required: [true, 'Client name is required'], trim: true },
        email: { type: String, required: true, lowercase: true, trim: true },
        phone: { type: String, default: '' },
        company: { type: String, default: '' },
        address: { type: String, default: '' },
        website: { type: String, default: '' },
        notes: { type: String, default: '' },
        logoUrl: { type: String, default: '' },
        clientId: { type: String, unique: true, sparse: true, uppercase: true },

        // ── Enterprise Fields ──────────────────────────────────────────────────────
        industry: { type: String, default: '' },
        clientType: { type: String, enum: ['Enterprise', 'Startup', 'Individual', 'Other', ''], default: '' },
        taxId: { type: String, default: '' },
        billingAddress: { type: String, default: '' },
        status: { type: String, enum: ['active', 'inactive', 'lead'], default: 'active' },

        // ── Relations ──────────────────────────────────────────────────────────────
        projectIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Project' }],

        // ── Linked user account (optional — for client portal login) ───────────────
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },

        // ── Soft delete ────────────────────────────────────────────────────────────
        deletedAt: { type: Date, default: null },

        // ── Tenant Isolation ──────────────────────────────────────────────────────
        companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
    },
    { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

clientSchema.index({ email: 1 });
clientSchema.index({ name: 'text', company: 'text' });
clientSchema.pre(/^find/, function () {
    const filter = this.getFilter ? this.getFilter() : this._conditions;
    if (filter && !filter.deletedAt) {
        this.where({ deletedAt: null });
    }
});


module.exports = clientSchema;

