'use strict';
const mongoose = require('mongoose');

const contactSchema = new mongoose.Schema({
    accountId: { type: mongoose.Schema.Types.ObjectId, ref: 'Account', required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    linkedin: { type: String, trim: true },
    lastContacted: { type: Date, default: null },
    notes: { type: String, default: '' },
    deletedAt: { type: Date, default: null },

    // ── Tenant Isolation ──────────────────────────────────────────────────────
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', index: true },
}, { 
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true }
});

contactSchema.index({ accountId: 1 });
contactSchema.index({ email: 1 });

contactSchema.pre(/^find/, function () {
    const filter = this.getFilter ? this.getFilter() : this._conditions;
    if (filter && !filter.deletedAt) {
        this.where({ deletedAt: null });
    }
});


module.exports = contactSchema;

