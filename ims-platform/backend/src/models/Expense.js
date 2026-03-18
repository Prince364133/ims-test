'use strict';
const mongoose = require('mongoose');

const expenseSchema = new mongoose.Schema({
    // Reference to company/tenant for data isolation
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },

    // Links to other modules
    projectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', index: true },
    clientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Client', index: true },
    isBillable: { type: Boolean, default: false },

    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    amount: { type: Number, required: true },
    category: { type: String, enum: ['travel', 'food', 'accommodation', 'equipment', 'software', 'training', 'marketing', 'office', 'other'], default: 'other' },
    date: { type: Date, required: true },
    receiptUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNote: { type: String, default: '' },
}, { 
    timestamps: true,
    toJSON: { virtuals: true, getters: true },
    toObject: { virtuals: true, getters: true }
});

expenseSchema.index({ companyId: 1, employeeId: 1, status: 1 });
expenseSchema.index({ companyId: 1, projectId: 1 });

module.exports = expenseSchema;
