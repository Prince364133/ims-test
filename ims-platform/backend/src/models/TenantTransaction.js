'use strict';

const mongoose = require('mongoose');

const tenantTransactionSchema = new mongoose.Schema({
    companyId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        index: true
    },

    // Core Transaction Data
    type: {
        type: String,
        enum: ['inbound', 'outbound'],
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
    status: {
        type: String,
        enum: ['pending', 'completed', 'failed', 'refunded'],
        default: 'pending'
    },

    // Gateway Details
    provider: {
        type: String,
        required: true
    }, // e.g., 'razorpay', 'stripe'
    providerTransactionId: {
        type: String,
        default: ''
    }, // paymentId, payoutId
    providerOrderId: {
        type: String,
        default: ''
    }, // orderId, fundAccountId

    // Reference Models (What is this transaction for?)
    referenceModel: {
        type: String,
        enum: ['Invoice', 'Salary', 'Expense', 'VendorBill'],
        required: true
    },
    referenceId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        refPath: 'referenceModel'
    },

    // Additional Identifiers
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }, // The employee requesting/receiving funds (if applicable)
    clientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Client'
    }, // The client paying the invoice (if applicable)

    // Diagnostics & Meta
    failureReason: { type: String, default: '' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },

}, { timestamps: true });

// Ensure fast lookups for specific transactions
tenantTransactionSchema.index({ companyId: 1, type: 1, status: 1 });
tenantTransactionSchema.index({ referenceModel: 1, referenceId: 1 });
tenantTransactionSchema.index({ providerTransactionId: 1 }, { unique: true, sparse: true });

module.exports = tenantTransactionSchema;

