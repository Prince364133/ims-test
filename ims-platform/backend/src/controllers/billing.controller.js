'use strict';

/**
 * Billing Controller — Handles e-Mandate flows and sub management
 */

const BillingService = require('../services/billing.service');
const Plan = require('../models/superadmin/Plan');
const PlatformSettings = require('../models/superadmin/PlatformSettings');
const Subscription = require('../models/superadmin/Subscription');
const EmailService = require('../services/email.service');
const AutomationService = require('../services/automation.service');
const dbManager = require('../utils/dbManager');
const Company = require('../models/superadmin/Company');

// ─── GET /api/billing/status — Current subscription & autopay status ────────
exports.getStatus = async (req, res, next) => {
    try {
        const companyId = req.user.companyId;
        const sub = await BillingService.getCurrentSubscription(companyId);
        const countdown = BillingService.getTrialCountdown(sub);
        const settings = await PlatformSettings.getInstance();

        const company = await Company.findById(companyId);

        res.json({
            subscription: sub,
            plan: sub?.planId || null,
            ...countdown,
            dataDeletionDate: company?.dataDeletionDate || null,
            paymentsEnabled: settings.paymentsEnabled,
            currency: settings.currency || 'INR',
            mandateStatus: sub?.mandateStatus || 'pending',
            autopayEnabled: sub?.autopayEnabled || false,
            autopayFailCount: sub?.autopayFailCount || 0,
            nextChargeDate: sub?.nextChargeDate || null,
        });
    } catch (err) { next(err); }
};

// ─── GET /api/billing/plans — Available plans ───────────────────────────────
exports.getPlans = async (req, res, next) => {
    try {
        const plans = await Plan.find({ isActive: true }).sort({ price: 1 });
        const settings = await PlatformSettings.getInstance();
        res.json({
            plans,
            trialMandateAmount: settings.trialMandateAmount || 100,
            trialDays: settings.trialDays || 14
        });
    } catch (err) { next(err); }
};

// ─── POST /api/billing/mandate/initiate — Start ₹1 Trial Mandate ────────────
exports.initiateMandate = async (req, res, next) => {
    try {
        const { planId } = req.body;
        if (!planId) return res.status(400).json({ error: 'Plan ID required' });

        const result = await BillingService.initiateMandateOrder(planId);
        res.json(result);
    } catch (err) { next(err); }
};

// ─── POST /api/billing/mandate/verify — Verify Auth & Start Trial ────────
exports.verifyMandate = async (req, res, next) => {
    try {
        const { providerOrderId, providerPaymentId, signature, providerSubscriptionId, planId } = req.body;
        if (!providerOrderId || !providerPaymentId || !signature || !planId) {
            return res.status(400).json({ error: 'Missing required payment verification fields' });
        }

        const result = await BillingService.verifyMandate({
            orderId: providerOrderId,
            paymentId: providerPaymentId,
            signature,
            tokenId: providerSubscriptionId,
            planId,
            companyId: req.user.companyId
        });

        // Send confirmation email
        try {
            const settings = await PlatformSettings.getInstance();
            await EmailService.notify(req.user, 'subscription_confirmation', {
                planName: result.plan.planName,
                amount: settings.trialMandateAmount / 100, // ₹1
                expiryDate: result.subscription.trialEndDate
            }, req.tenantDb);
        } catch (emailErr) {
            console.error('[Billing] Subscription confirmation email failed:', emailErr.message);
        }

        // Log Activity in Tenant DB
        try {
            const company = await Company.findById(req.user.companyId);
            const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
            await AutomationService.trigger({
                eventType: 'subscription_started',
                triggeredBy: req.user._id,
                description: `Trial started for ${result.plan.planName} plan.`,
                metadata: { planName: result.plan.planName, trialEndDate: result.subscription.trialEndDate }
            }, tenantDb);
        } catch (logErr) {
            console.error('[Billing Controller] Failed to log activity:', logErr.message);
        }

        res.json({
            success: true,
            subscription: result.subscription,
            plan: result.plan,
            providerName: result.subscription.provider,
            message: `Trial started! Mandate authorized successfully.`
        });
    } catch (err) {
        if (err.message.includes('signature mismatch')) return res.status(400).json({ error: err.message });
        next(err);
    }
};

// ─── POST /api/billing/activate — Manual Activation (after trial ends) ──────
exports.activatePlan = async (req, res, next) => {
    try {
        const { planId, providerOrderId, providerPaymentId, signature, providerSubscriptionId, couponCode } = req.body;

        if (!planId) {
            return res.status(400).json({ error: 'Plan ID is required' });
        }

        const plan = await Plan.findById(planId);
        if (!plan) {
            return res.status(404).json({ error: 'Plan not found' });
        }

        // Only require payment details if price > 0
        if (plan.price > 0) {
            if (!providerOrderId || !providerPaymentId || !signature) {
                return res.status(400).json({ error: 'Missing required payment fields' });
            }
        }

        const result = await BillingService.activateManualPlan({
            planId,
            orderId: providerOrderId,
            paymentId: providerPaymentId,
            signature,
            tokenId: providerSubscriptionId,
            couponCode,
            companyId: req.user.companyId
        });

        try {
            await EmailService.notify(req.user, 'subscription_confirmation', {
                planName: result.plan.planName,
                amount: result.subscription.amount,
                expiryDate: result.subscription.subscriptionEndDate
            }, req.tenantDb);
        } catch (emailErr) {
            console.error('[Billing] Activation confirmation email failed:', emailErr.message);
        }

        // Log Activity in Tenant DB
        try {
            const company = await Company.findById(req.user.companyId);
            const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
            await AutomationService.trigger({
                eventType: 'plan_activated',
                triggeredBy: req.user._id,
                description: `${result.plan.planName} plan activated.`,
                metadata: { planName: result.plan.planName, expiry: result.subscription.subscriptionEndDate }
            }, tenantDb);
        } catch (logErr) {
            console.error('[Billing Controller] Failed to log activity:', logErr.message);
        }

        res.json({
            success: true,
            subscription: result.subscription,
            plan: result.plan,
            message: `${result.plan.planName} plan activated successfully!`
        });
    } catch (err) {
        if (err.message.includes('signature mismatch')) return res.status(400).json({ error: err.message });
        next(err);
    }
};

// ─── POST /api/billing/cancel-autopay ───────────────────────────────────────
exports.cancelAutopay = async (req, res, next) => {
    try {
        const subscription = await BillingService.cancelAutopay(req.user.companyId);
        // Log Activity in Tenant DB
        try {
            const company = await Company.findById(req.user.companyId);
            const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
            await AutomationService.trigger({
                eventType: 'autopay_cancelled',
                triggeredBy: req.user._id,
                description: 'Subscription autopay was cancelled.',
            }, tenantDb);
        } catch (logErr) {
            console.error('[Billing Controller] Failed to log activity:', logErr.message);
        }

        res.json({
            success: true,
            message: 'Autopay has been cancelled. Your access will remain until the end of your current billing period.',
            subscription
        });
    } catch (err) { next(err); }
};

// ─── POST /api/billing/resume-autopay ───────────────────────────────────────
exports.resumeAutopay = async (req, res, next) => {
    try {
        // Technically this just returns a new mandate order, then frontend calls verifyMandate
        const sub = await BillingService.getCurrentSubscription(req.user.companyId);
        if (!sub || !sub.planId) return res.status(400).json({ error: 'No active plan found' });
        const result = await BillingService.initiateMandateOrder(sub.planId);
        res.json(result);
    } catch (err) { next(err); }
};

// ─── GET /api/billing/history — Transaction history ─────────────────────────
exports.getHistory = async (req, res, next) => {
    try {
        // We'll also return Razorpay payments mapped from the subscription history later if needed,
        // for now just return the subscriptions records as "history"
        const subscriptions = await Subscription.find({ companyId: req.user.companyId })
            .populate('planId', 'planName price currency')
            .sort({ createdAt: -1 });
        res.json({ subscriptions });
    } catch (err) { next(err); }
};

// ─── POST /api/billing/coupon — Validate coupon code ────────────────────────
exports.validateCoupon = async (req, res, next) => {
    try {
        const { couponCode, planId } = req.body;
        if (!couponCode || !planId) return res.status(400).json({ error: 'Coupon code and plan ID required' });

        const plan = await Plan.findById(planId);
        if (!plan) return res.status(404).json({ error: 'Plan not found' });

        const result = await BillingService.applyCoupon(couponCode.toUpperCase(), plan.price);
        res.json({
            valid: true,
            couponCode: couponCode.toUpperCase(),
            discountAmount: result.discountAmount,
            finalAmount: result.finalAmount,
            originalAmount: plan.price,
            discountType: result.coupon.discountType,
            discountValue: result.coupon.discountValue,
        });
    } catch (err) {
        if (err.message.includes('Invalid') || err.message.includes('expired') || err.message.includes('limit')) {
            return res.status(400).json({ error: err.message });
        }
        next(err);
    }
};

// ─── POST /api/billing/cron-test — Manual cron trigger (debug) ────────────
exports.triggerCron = async (req, res, next) => {
    try {
        const CronService = require('../services/subscriptionCron.service');
        await CronService.runNow();
        res.json({ message: 'Cron job ran manually — check server logs' });
    } catch (err) { next(err); }
};
