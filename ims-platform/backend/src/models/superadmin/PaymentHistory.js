'use strict';
const mongoose = require('mongoose');

const paymentHistorySchema = new mongoose.Schema({
    paymentId: { type: String, required: true, unique: true }, // Internal unique transaction ID
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    subscriptionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },

    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },

    provider: { type: String, enum: ['razorpay', 'stripe', 'paddle', 'lemonsqueezy'], required: true },
    providerPaymentId: { type: String, required: true }, // Provider's explicit transaction/charge/invoice ID
    providerInvoiceUrl: { type: String }, // Links to invoice if the provider generates one

    status: { type: String, enum: ['success', 'failed', 'refunded', 'pending'], default: 'pending' },
    rawWebhookData: { type: mongoose.Schema.Types.Mixed }, // Complete payload for debugging/auditing

    timestamp: { type: Date, default: Date.now }
}, { timestamps: true });

paymentHistorySchema.index({ companyId: 1, timestamp: -1 });
paymentHistorySchema.index({ providerPaymentId: 1 }, { unique: true });

module.exports = mongoose.model('PaymentHistory', paymentHistorySchema);
