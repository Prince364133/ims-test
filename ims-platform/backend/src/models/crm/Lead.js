'use strict';
const mongoose = require('mongoose');

const leadSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    industry: { type: String, trim: true },
    companySize: { type: Number, default: 0 },
    source: { type: String, trim: true },
    value: { type: Number, default: 0 },
    leadScore: { type: Number, default: 0 },

    engagementScore: { type: Number, default: 0 },
    status: {
        type: String,
        enum: ['new', 'contacted', 'qualified', 'converted', 'lost'],
        default: 'new'
    },
    assignedSalesRep: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    notes: { type: String, default: '' },
    deletedAt: { type: Date, default: null },

    // ── Tenant Isolation ──────────────────────────────────────────────────────
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
}, { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } });

leadSchema.index({ assignedSalesRep: 1 });
leadSchema.index({ status: 1, createdAt: -1 });
leadSchema.index({ email: 1 });

leadSchema.pre(/^find/, function () {
    const filter = this.getFilter ? this.getFilter() : this._conditions;
    if (filter && !filter.deletedAt) {
        this.where({ deletedAt: null });
    }
});


module.exports = leadSchema;

