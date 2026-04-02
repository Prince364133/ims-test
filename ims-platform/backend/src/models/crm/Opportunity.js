'use strict';
const mongoose = require('mongoose');

const opportunitySchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
    leadId: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' }, // Can be tied to a lead before account conversion
    value: { type: Number, required: true, default: 0 },
    stage: {
        type: String,
        enum: ['Lead', 'Qualified', 'Demo', 'Proposal', 'Negotiation', 'ClosedWon', 'ClosedLost'],
        default: 'Lead'
    },
    probability: { type: Number, default: 0, min: 0, max: 100 }, // Calculated probability
    engagementScore: { type: Number, default: 0 },
    priorityScore: { type: Number, default: 0 },
    expectedCloseDate: { type: Date },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', default: null },
    notes: { type: String, default: '' },
    deletedAt: { type: Date, default: null },

    // ── Tenant Isolation ──────────────────────────────────────────────────────
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
}, { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } });

opportunitySchema.index({ accountId: 1 });
opportunitySchema.index({ owner: 1 });
opportunitySchema.index({ stage: 1 });
opportunitySchema.index({ stage: 1, expectedCloseDate: 1 });
opportunitySchema.index({ accountId: 1, stage: 1 });

opportunitySchema.pre(/^find/, function () {
    const filter = this.getFilter ? this.getFilter() : this._conditions;
    if (filter && !filter.deletedAt) {
        this.where({ deletedAt: null });
    }
});


module.exports = opportunitySchema;

