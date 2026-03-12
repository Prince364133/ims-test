'use strict';
const mongoose = require('mongoose');

const deletionLogSchema = new mongoose.Schema({
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    companyName: { type: String, required: true },
    adminEmail: { type: String },
    deletionDate: { type: Date, default: Date.now },
    recordsDeleted: { type: mongoose.Schema.Types.Mixed }, // Detailed counts per model
    reason: { type: String, default: 'Trial Retention Expired' },
    success: { type: Boolean, default: true },
    error: { type: String }
}, { timestamps: { createdAt: true, updatedAt: false } });

deletionLogSchema.index({ companyId: 1, deletionDate: -1 });
deletionLogSchema.index({ deletionDate: -1 });

module.exports = mongoose.model('DeletionLog', deletionLogSchema);
