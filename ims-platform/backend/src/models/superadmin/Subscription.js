'use strict';
const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema({
    companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
    planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true },
    status: {
        type: String,
        enum: ['trial', 'active', 'mandate_pending', 'paused', 'cancelled', 'expired', 'past_due'],
        default: 'mandate_pending',
    },

    // ─── Trial period ──────────────────────────────────────────────────────────
    trialStartDate: { type: Date },
    trialEndDate: { type: Date },

    // ─── Paid period ───────────────────────────────────────────────────────────
    subscriptionStartDate: { type: Date },
    subscriptionEndDate: { type: Date },

    // Legacy aliases kept for compatibility
    startDate: { type: Date, default: Date.now },
    renewalDate: { type: Date },
    endDate: { type: Date },

    // ─── Provider Abstraction ───────────────────────────────────────────
    provider: { type: String, enum: ['razorpay', 'stripe', 'paddle', 'lemonsqueezy', 'none'], default: 'razorpay' },
    providerSubscriptionId: { type: String },  // Maps to mandateId, stripe sub ID, etc.
    providerCustomerId: { type: String },      // E.g., Stripe customer_id
    providerOrderId: { type: String },         // Used to set up the mandate

    mandateStatus: {
        type: String,
        enum: ['pending', 'authorized', 'failed'],
        default: 'pending',
    },
    mandateAmount: { type: Number, default: 100 }, // in minor units (e.g. paise, cents)

    // ─── Autopay ───────────────────────────────────────────────────────────────
    autopayEnabled: { type: Boolean, default: false },
    nextChargeDate: { type: Date },
    autopayFailCount: { type: Number, default: 0 },
    autopayLastFailedAt: { type: Date },
    autopayPausedAt: { type: Date },

    // ─── Payment ───────────────────────────────────────────────────────────────
    paymentId: { type: String },           // Most recent successful internal payment ID
    paymentStatus: { type: String, enum: ['paid', 'pending', 'failed', 'refunded', 'none'], default: 'pending' },
    amount: { type: Number },
    currency: { type: String, default: 'INR' },
    couponApplied: { type: String },
    discountAmount: { type: Number, default: 0 },

    // ─── Reminder tracking — prevents duplicate emails ─────────────────────────
    remindersSent: [{
        type: { type: String }, // 'trial' | 'subscription' | 'autopay_failed'
        daysLeft: { type: Number },
        sentAt: { type: Date, default: Date.now },
    }],

    notes: { type: String },
    cancelledAt: { type: Date },
    cancelReason: { type: String },
}, { timestamps: true });

subscriptionSchema.index({ companyId: 1, status: 1 });
subscriptionSchema.index({ trialEndDate: 1, status: 1 });
subscriptionSchema.index({ subscriptionEndDate: 1, status: 1 });
subscriptionSchema.index({ nextChargeDate: 1, autopayEnabled: 1, mandateStatus: 1 }); // For cron query

module.exports = mongoose.model('Subscription', subscriptionSchema);
