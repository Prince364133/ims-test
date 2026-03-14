'use strict';

/**
 * Billing Service — Central subscription business logic (single-tenant)
 * 
 * Interacts heavily with `PaymentService` to push operations implicitly
 * towards securely configured generalized gateways (e.g. Razorpay, Stripe),
 * persisting outcomes generically inside PlatformSettings/Subscription loops.
 */

const Subscription = require('../models/superadmin/Subscription');
const Plan = require('../models/superadmin/Plan');
const PlatformSettings = require('../models/superadmin/PlatformSettings');
const Coupon = require('../models/superadmin/Coupon');
const User = require('../models/User');
const PaymentHistory = require('../models/superadmin/PaymentHistory');
const PaymentService = require('./payment/PaymentService');
const mongoose = require('mongoose');
const dbManager = require('../utils/dbManager');

// SYSTEM_TENANT_ID removed for multi-tenancy support

// ─── Get Default / Free Plan ──────────────────────────────────────────────────
async function getOrCreateDefaultPlan(settings) {
    let plan = await Plan.findOne({ isActive: true, price: 0 }).sort({ createdAt: 1 });
    if (!plan) plan = await Plan.findOne({ isActive: true }).sort({ price: 1 });
    if (!plan) {
        plan = await Plan.create({
            planName: 'Free Trial',
            price: 0,
            currency: 'INR',
            billingCycle: 'monthly',
            maxUsers: settings.maxFreeUsers || 10,
            features: ['Core Platform features', 'Project Management', 'HR Module', 'Attendance'],
            isActive: true,
        });
    }
    return plan;
}

// ─── Create Initial Trial Subscription (automatic start) ──────────────────────
exports.createTrialSubscription = async (companyId, userId) => {
    const settings = await PlatformSettings.getInstance();
    const plan = await getOrCreateDefaultPlan(settings);
    const trialDays = (plan.trialDays > 0) ? plan.trialDays : (settings.trialDays || 14);

    const now = new Date();
    const trialEndDate = new Date(now);
    trialEndDate.setDate(trialEndDate.getDate() + trialDays);

    // Clean up any existing subscriptions for this company (safety check)
    await Subscription.deleteMany({ companyId });

    const subscription = await Subscription.create({
        companyId,
        planId: plan._id,
        status: 'trial', // Start as 'trial' for immediate access
        mandateStatus: 'pending',
        autopayEnabled: false,
        trialStartDate: now,
        trialEndDate,
        startDate: now,
        paymentStatus: 'pending',
    });

    const Company = require('../models/superadmin/Company');
    const company = await Company.findById(companyId);
    if (company) {
        company.trialStartDate = now;
        company.trialEndDate = trialEndDate;
        company.subscriptionStatus = 'trial';
        company.subscriptionPlan = plan._id;
        company.accountStatus = 'active';
        await company.save();
    }

    return { subscription, trialDays };
};

// ─── Initiate Mandate / Checkout Order ─────────────────────────────
exports.initiateMandateOrder = async (planId) => {
    const settings = await PlatformSettings.getInstance();
    const config = settings.paymentConfig || {};
    const providerName = config.activeProvider || 'razorpay';

    const plan = await Plan.findById(planId);
    if (!plan || !plan.isActive) throw new Error('Plan not found or inactive');

    const mandateAmount = settings.trialMandateAmount || 100; // Minor units

    // Unified call to abstracted gateway layer
    const session = await PaymentService.createCheckoutSession({
        planId: planId.toString(),
        amount: mandateAmount,
        currency: settings.currency || 'INR',
        customerDetails: { email: 'admin@company.com' }, // Dynamic later if multi-tenant
        notes: {
            planId: planId.toString(),
            purpose: 'trial_mandate',
            trialDays: String(settings.trialDays || 14),
        }
    });

    return {
        ...session.options,
        url: session.url,
        orderId: session.providerOrderId,
        providerName,
        planName: plan.planName,
        planPrice: plan.price,
        trialDays: (plan.trialDays > 0) ? plan.trialDays : (settings.trialDays || 14),
        planId: plan._id,
    };
};

// ─── Verify Mandate + Start Trial ─────────────────────────────────────────────
exports.verifyMandate = async ({ orderId, paymentId, signature, tokenId, planId, companyId }) => {
    // Abstracted signature verifier (Razorpay relies on this primarily if non-webhook)
    await PaymentService.verifyPaymentSignature(orderId, paymentId, signature);

    const settings = await PlatformSettings.getInstance();
    const config = settings.paymentConfig || {};
    const providerName = config.activeProvider || 'razorpay';

    const plan = await Plan.findById(planId);
    if (!plan) throw new Error('Plan not found');

    const trialDays = (plan.trialDays > 0) ? plan.trialDays : (settings.trialDays || 14);
    const now = new Date();
    const trialEndDate = new Date(now);
    trialEndDate.setDate(trialEndDate.getDate() + trialDays);

    await Subscription.updateMany(
        { companyId, status: 'mandate_pending' },
        { status: 'cancelled', cancelReason: 'superseded by new mandate' }
    );

    const subscription = await Subscription.create({
        companyId,
        planId: plan._id,
        status: 'trial',
        provider: providerName,
        providerSubscriptionId: tokenId || null, // Abstract token referencing
        providerOrderId: orderId,
        providerCustomerId: null,
        mandateStatus: tokenId ? 'authorized' : 'pending',
        mandateAmount: settings.trialMandateAmount || 100,
        autopayEnabled: !!tokenId,
        trialStartDate: now,
        trialEndDate,
        nextChargeDate: trialEndDate,
        startDate: now,
        paymentId,
        paymentStatus: 'paid',
        amount: (settings.trialMandateAmount || 100) / 100,
        currency: settings.currency || 'INR',
    });

    // Record internal payment history logging
    await PaymentHistory.create({
        paymentId: `PAY-${Date.now()}`,
        companyId,
        subscriptionId: subscription._id,
        amount: (settings.trialMandateAmount || 100) / 100,
        currency: settings.currency || 'INR',
        provider: providerName,
        providerPaymentId: paymentId || orderId,
        status: 'success'
    });

    const Company = require('../models/superadmin/Company');
    const company = await Company.findById(companyId);
    if (company) {
        company.trialStartDate = now;
        company.trialEndDate = trialEndDate;
        company.subscriptionStatus = 'trial';
        company.subscriptionPlan = plan._id;
        company.accountStatus = 'active';
        company.mandateStatus = tokenId ? 'authorized' : 'pending';
        company.autopayEnabled = !!tokenId;
        company.nextChargeDate = trialEndDate;
        await company.save();
    }

    return { subscription, plan, trialDays };
};

// ─── Charge Recurring ─────────────────────────────────────────────────────────
exports.chargeRecurring = async (subscription) => {
    if (!subscription.providerSubscriptionId) {
        throw new Error('No mandate token found for subscription abstraction layer.');
    }

    const plan = await Plan.findById(subscription.planId);
    if (!plan) throw new Error('Plan not found for subscription');

    let finalAmount = plan.price;
    if (subscription.couponApplied) {
        try {
            const result = await exports.applyCoupon(subscription.couponApplied, plan.price);
            finalAmount = result.finalAmount;
        } catch { /* ignore */ }
    }

    const amountInPaise = Math.round(finalAmount * 100);
    if (amountInPaise < 100) throw new Error('Charge amount too low');

    // Rely on Payment Service Abstractor
    const transaction = await PaymentService.chargeRecurring(
        subscription.provider || 'razorpay',
        subscription.providerSubscriptionId,
        amountInPaise,
        plan.currency || 'INR',
        {
            subscriptionId: subscription._id.toString(),
            planId: subscription.planId.toString(),
            purpose: 'auto_renewal',
        }
    );

    return { transaction, plan, amountInPaise };
};

// ─── Handle Successful Auto-Charge ────────────────────────────────────────────
exports.processRecurringSuccess = async (subscriptionId, paymentId, amountInPaise) => {
    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) throw new Error('Subscription not found');

    const now = new Date();
    const newEndDate = new Date(subscription.subscriptionEndDate || now);
    const plan = await Plan.findById(subscription.planId);
    const daysToAdd = (plan?.billingCycle === 'yearly') ? 365 : 30;
    newEndDate.setDate(newEndDate.getDate() + daysToAdd);

    subscription.status = 'active';
    subscription.paymentStatus = 'paid';
    subscription.paymentId = paymentId;
    subscription.autopayFailCount = 0;
    subscription.autopayLastFailedAt = undefined;
    subscription.subscriptionEndDate = newEndDate;
    subscription.subscriptionStartDate = subscription.subscriptionStartDate || now;
    subscription.renewalDate = newEndDate;
    subscription.nextChargeDate = newEndDate;
    subscription.amount = amountInPaise / 100;
    await subscription.save();

    await PaymentHistory.create({
        paymentId: `PAY-${Date.now()}`,
        companyId: subscription.companyId,
        subscriptionId: subscription._id,
        amount: amountInPaise / 100,
        currency: subscription.currency,
        provider: subscription.provider,
        providerPaymentId: paymentId,
        status: 'success'
    });

    const Company = require('../models/superadmin/Company');
    await Company.findByIdAndUpdate(subscription.companyId, {
        subscriptionStatus: 'active',
        subscriptionPlan: subscription.planId,
        mandateStatus: 'authorized',
        autopayEnabled: true,
        nextChargeDate: newEndDate,
    });

    return subscription;
};

// ─── Handle Autopay Failure ───────────────────────────────────────────────────
exports.handleAutopayFailure = async (subscriptionId, paymentId = null, errorReason = null) => {
    const settings = await PlatformSettings.getInstance();
    const maxRetries = settings.maxAutopayRetries || 3;
    const retryIntervalDays = settings.autopayRetryIntervalDays || 3;

    const subscription = await Subscription.findById(subscriptionId);
    if (!subscription) return;

    subscription.autopayFailCount = (subscription.autopayFailCount || 0) + 1;
    subscription.autopayLastFailedAt = new Date();
    subscription.paymentStatus = 'failed';

    if (paymentId) {
        await PaymentHistory.create({
            paymentId: `PAY-${Date.now()}`,
            companyId: subscription.companyId,
            subscriptionId: subscription._id,
            amount: subscription.amount, // Default to expected amount
            currency: subscription.currency,
            provider: subscription.provider,
            providerPaymentId: paymentId,
            status: 'failed',
            rawWebhookData: { reason: errorReason }
        });
    }

    if (subscription.autopayFailCount >= maxRetries) {
        subscription.status = 'paused';
        subscription.autopayEnabled = false;
        subscription.autopayPausedAt = new Date();

        const Company = require('../models/superadmin/Company');
        await Company.findByIdAndUpdate(subscription.companyId, {
            subscriptionStatus: 'suspended',
            mandateStatus: 'failed',
            autopayEnabled: false,
            nextChargeDate: null
        });
    } else {
        const nextRetry = new Date();
        nextRetry.setDate(nextRetry.getDate() + retryIntervalDays);
        subscription.nextChargeDate = nextRetry;

        const Company = require('../models/superadmin/Company');
        await Company.findByIdAndUpdate(subscription.companyId, {
            nextChargeDate: nextRetry
        });
    }

    await subscription.save();
    return subscription;
};

// ─── Manual Plan Activation (after trial ends or for free plans) ──────────────
exports.activateManualPlan = async ({ planId, orderId, paymentId, signature, tokenId, couponCode, providerOverride, companyId }) => {
    const plan = await Plan.findById(planId);
    if (!plan) throw new Error('Plan not found');

    // Skip payment verification if plan price is 0
    if (plan.price > 0) {
        if (!orderId || !paymentId || !signature) {
            throw new Error('Payment verification details required for paid plans');
        }
        await PaymentService.verifyPaymentSignature(orderId, paymentId, signature);
    }

    const settings = await PlatformSettings.getInstance();
    const config = settings.paymentConfig || {};
    const defaultProvider = config.activeProvider || 'razorpay';
    const providerName = providerOverride || defaultProvider;

    let finalAmount = plan.price;
    let discountAmount = 0;
    if (couponCode && plan.price > 0) {
        try {
            const result = await exports.applyCoupon(couponCode, plan.price);
            finalAmount = result.finalAmount;
            discountAmount = result.discountAmount;
            await Coupon.findOneAndUpdate(
                { couponCode: couponCode.toUpperCase() },
                { $inc: { usedCount: 1 } }
            );
        } catch { /* ignore coupon errors */ }
    }

    const now = new Date();
    const subEndDate = new Date(now);

    // Determine duration: trialDays if present, else standard cycle
    const durationDays = plan.trialDays > 0 ? plan.trialDays : (plan.billingCycle === 'yearly' ? 365 : 30);
    subEndDate.setDate(subEndDate.getDate() + durationDays);

    const isTrial = plan.price === 0 && plan.trialDays > 0;

    await Subscription.updateMany(
        { companyId, status: { $in: ['trial', 'active', 'paused', 'mandate_pending'] } },
        { status: 'cancelled', cancelledAt: now, cancelReason: 'replaced by manual activation' }
    );

    const subscription = await Subscription.create({
        companyId,
        planId,
        status: isTrial ? 'trial' : 'active',
        provider: plan.price > 0 ? providerName : 'none',
        providerSubscriptionId: tokenId || null,
        providerOrderId: orderId || `FREE-${Date.now()}`,
        mandateStatus: tokenId ? 'authorized' : 'pending',
        autopayEnabled: !!tokenId,
        subscriptionStartDate: now,
        subscriptionEndDate: subEndDate,
        trialStartDate: isTrial ? now : undefined,
        trialEndDate: isTrial ? subEndDate : undefined,
        startDate: now,
        renewalDate: subEndDate,
        nextChargeDate: tokenId ? subEndDate : null,
        paymentId: paymentId || `FREE-PAY-${Date.now()}`,
        paymentStatus: plan.price > 0 ? 'paid' : 'none',
        amount: finalAmount,
        currency: plan.currency || 'INR',
        couponApplied: (couponCode && plan.price > 0) ? couponCode.toUpperCase() : undefined,
        discountAmount,
    });

    if (plan.price > 0) {
        await PaymentHistory.create({
            paymentId: `PAY-${Date.now()}`,
            companyId,
            subscriptionId: subscription._id,
            amount: finalAmount,
            currency: plan.currency || 'INR',
            provider: providerName,
            providerPaymentId: paymentId,
            status: 'success'
        });
    }

    const Company = require('../models/superadmin/Company');
    await Company.findByIdAndUpdate(companyId, {
        subscriptionStatus: isTrial ? 'trial' : 'active',
        subscriptionPlan: plan._id,
        mandateStatus: tokenId ? 'authorized' : 'pending',
        autopayEnabled: !!tokenId,
        nextChargeDate: tokenId ? subEndDate : null,
        trialEndDate: isTrial ? subEndDate : undefined,
    });

    return { subscription, plan, discountAmount };
};

// ─── Cancel Autopay ───────────────────────────────────────────────────────────
exports.cancelAutopay = async (companyId) => {
    const subscription = await Subscription.findOne({
        companyId,
        status: { $in: ['trial', 'active'] },
    });
    if (!subscription) throw new Error('No active subscription found');

    if (subscription.providerSubscriptionId) {
        try {
            await PaymentService.cancelSubscription(subscription.provider, subscription.providerSubscriptionId);
        } catch (e) { /* non fatal, local disabling suffices */ }
    }

    subscription.autopayEnabled = false;
    subscription.providerSubscriptionId = undefined; // Drop association
    subscription.mandateStatus = 'pending';
    subscription.nextChargeDate = undefined;
    await subscription.save();

    const Company = require('../models/superadmin/Company');
    await Company.findByIdAndUpdate(companyId, {
        autopayEnabled: false,
        mandateStatus: 'pending',
        nextChargeDate: null,
    });

    return subscription;
};

// ─── Get Current Subscription ─────────────────────────────────────────────────
exports.getActiveSubscription = async (companyId) => {
    return Subscription.findOne({
        companyId,
        status: { $in: ['trial', 'active'] },
    }).populate('planId').sort({ createdAt: -1 });
};

exports.getCurrentSubscription = async (companyId) => {
    return Subscription.findOne({ companyId })
        .populate('planId')
        .sort({ createdAt: -1 });
};

// ─── Trial Countdown ──────────────────────────────────────────────────────────
exports.getTrialCountdown = (subscription) => {
    if (!subscription) {
        return { daysLeft: 0, isExpired: true, isWarning: false, isTrialing: false, status: 'expired' };
    }

    if (subscription.status === 'active') {
        const endDate = subscription.subscriptionEndDate || subscription.renewalDate;
        if (!endDate) return { daysLeft: 999, isExpired: false, isWarning: false, isTrialing: false, status: 'active' };
        const msLeft = new Date(endDate) - new Date();
        const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
        return { daysLeft, isExpired: daysLeft === 0, isWarning: daysLeft <= 5, isTrialing: false, status: 'active' };
    }

    if (subscription.status === 'trial') {
        const msLeft = new Date(subscription.trialEndDate) - new Date();
        const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));
        return { daysLeft, isExpired: daysLeft === 0, isWarning: daysLeft <= 3, isTrialing: true, status: 'trial' };
    }

    if (subscription.status === 'paused') {
        return { daysLeft: 0, isExpired: false, isWarning: true, isTrialing: false, status: 'paused' };
    }

    if (subscription.status === 'mandate_pending') {
        return { daysLeft: 0, isExpired: false, isWarning: false, isTrialing: false, status: 'mandate_pending' };
    }

    return { daysLeft: 0, isExpired: true, isWarning: false, isTrialing: false, status: subscription.status };
};

// ─── Enforce User Limit ───────────────────────────────────────────────────────
exports.enforceUserLimit = async (companyId) => {
    const sub = await exports.getActiveSubscription(companyId);
    if (!sub || !sub.planId) return { allowed: true, current: 0, max: Infinity };

    const maxUsers = sub.planId.maxUsers;
    if (!maxUsers || maxUsers <= 0) return { allowed: true, current: 0, max: Infinity };

    // Get tenant connection via DB Manager
    const tenantDb = await dbManager.getTenantDb(companyId);
    if (!tenantDb) {
        // Fallback or early return if DB mapping fails
        return { allowed: true, current: 0, max: Infinity };
    }

    const TenantUser = tenantDb.model('User');
    const current = await TenantUser.countDocuments({ isActive: true, deletedAt: null });
    const allowed = current < maxUsers;

    return { allowed, current, max: maxUsers, plan: sub.planId.planName };
};

// ─── Apply Coupon ─────────────────────────────────────────────────────────────
exports.applyCoupon = async (couponCode, originalAmount) => {
    if (!couponCode) return { discountAmount: 0, finalAmount: originalAmount, coupon: null };

    const coupon = await Coupon.findOne({ couponCode: couponCode.toUpperCase(), isActive: true });
    if (!coupon) throw new Error('Invalid or inactive coupon code');

    if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new Error('Coupon has expired');
    if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) throw new Error('Coupon usage limit reached');

    let discountAmount = 0;
    if (coupon.discountType === 'percentage') {
        discountAmount = Math.round((originalAmount * coupon.discountValue) / 100);
    } else {
        discountAmount = Math.min(coupon.discountValue, originalAmount);
    }

    return { discountAmount, finalAmount: Math.max(0, originalAmount - discountAmount), coupon };
};

// ─── Legacy Mapping (Backward Compat Controller Fallbacks) ────────────────────
exports.processPayment = async ({ planId, razorpayOrderId, razorpayPaymentId, razorpaySignature, couponCode, companyId }) => {
    return exports.activateManualPlan({
        planId,
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
        couponCode,
        providerOverride: 'razorpay', // Explict mapping fallback
        companyId
    });
};
