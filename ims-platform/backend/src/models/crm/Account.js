'use strict';
const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema({
    companyName: { type: String, required: true, trim: true },
    industry: { type: String, trim: true },
    website: { type: String, trim: true },
    country: { type: String, trim: true },
    employeeCount: { type: Number, default: 0 },
    annualRevenue: { type: Number, default: 0 },
    clv: { type: Number, default: 0 }, // Customer Lifetime Value calculation
    assignedManager: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String, default: '' },
    deletedAt: { type: Date, default: null },

    // ── Tenant Isolation ──────────────────────────────────────────────────────
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
}, { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } });

accountSchema.index({ assignedManager: 1 });
accountSchema.index({ industry: 1 });

accountSchema.pre(/^find/, function () {
    const filter = this.getFilter ? this.getFilter() : this._conditions;
    if (filter && !filter.deletedAt) {
        this.where({ deletedAt: null });
    }
});


module.exports = accountSchema;

