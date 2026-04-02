'use strict';
const mongoose = require('mongoose');

const salesActivitySchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['call', 'email', 'meeting', 'note', 'task'],
        required: true
    },
    relatedLead: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' },
    relatedDeal: { type: mongoose.Schema.Types.ObjectId, ref: 'Opportunity' },
    relatedAccount: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
    relatedContact: { type: mongoose.Schema.Types.ObjectId, ref: 'Contact' },
    timestamp: { type: Date, default: Date.now },
    notes: { type: String, default: '' },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // ── Tenant Isolation ──────────────────────────────────────────────────────
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
}, { timestamps: true });

salesActivitySchema.index({ relatedLead: 1 });
salesActivitySchema.index({ relatedDeal: 1 });
salesActivitySchema.index({ relatedAccount: 1 });
salesActivitySchema.index({ relatedContact: 1 });
salesActivitySchema.index({ owner: 1 });
salesActivitySchema.index({ relatedLead: 1, timestamp: -1 });

module.exports = salesActivitySchema;

