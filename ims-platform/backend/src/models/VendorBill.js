'use strict';
const mongoose = require('mongoose');

const vendorBillSchema = new mongoose.Schema({
    companyId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Company',
        required: true,
        index: true
    },
    vendorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vendor',
        required: true,
        index: true
    },
    billNumber: {
        type: String,
        required: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    currency: {
        type: String,
        default: 'INR'
    },
    date: {
        type: Date,
        required: true
    },
    dueDate: {
        type: Date,
        required: true
    },
    status: {
        type: String,
        enum: ['pending', 'approved', 'rejected', 'paid', 'overdue'],
        default: 'pending'
    },
    attachmentUrl: String,
    notes: String,
    paidAt: Date,
    payoutId: String, // ID from payment gateway
    transactionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'TenantTransaction'
    },
    fingerprint: { type: String, index: true }, // For duplicate detection
    riskScore: { type: Number, default: 0 },
    riskNotes: [String],
}, { timestamps: true, toJSON: { virtuals: true, getters: true }, toObject: { virtuals: true, getters: true } });

vendorBillSchema.index({ companyId: 1, vendorId: 1 });
vendorBillSchema.index({ companyId: 1, status: 1 });

module.exports = vendorBillSchema;
