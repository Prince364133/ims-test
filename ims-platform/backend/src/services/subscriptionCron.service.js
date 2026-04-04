'use strict';

/**
 * Subscription Cron Service — Multi-tenant
 * Runs daily to handle auto-charges and send subscription-related reminders.
 */

const cron = require('node-cron');
const Subscription = require('../models/superadmin/Subscription');
const User = require('../models/User');
const EmailService = require('./email.service');
const BillingService = require('./billing.service');
const LifecycleService = require('./superadmin/lifecycle.service');
const Company = require('../models/superadmin/Company');
const dbManager = require('../utils/dbManager');

const REMINDER_DAYS = [5, 4, 3, 2, 1];

// Helper to find the company admin details
async function getCompanyAdmin(companyId) {
    const company = await Company.findById(companyId);
    if (!company) return null;
    return { email: company.adminEmail, name: company.adminName };
}

// ─── Expire Stale Subscriptions ───────────────────────────────────────────────
async function expireSubscriptions() {
    const now = new Date();

    // Expire trials
    const expiredTrials = await Subscription.find({ status: 'trial', trialEndDate: { $lt: now } });
    for (const sub of expiredTrials) {
        sub.status = 'expired';
        await sub.save();
        try {
            const admin = await getCompanyAdmin(sub.companyId);
            const tenantDb = await dbManager.getTenantDb(sub.companyId);
            if (admin) await EmailService.notify(admin, 'trial_expired', { adminName: admin.name }, tenantDb);
        } catch { /* non-fatal */ }
    }

    // Expire paid subscriptions
    const expiredPaid = await Subscription.find({ status: 'active', subscriptionEndDate: { $lt: now } });
    for (const sub of expiredPaid) {
        sub.status = 'expired';
        await sub.save();
    }

    const total = expiredTrials.length + expiredPaid.length;
    if (total > 0) console.log(`[SubscriptionCron] Expired ${total} subscription(s)`);
}

// ─── Send Expiry Reminders ────────────────────────────────────────────────────
async function sendExpiryReminders() {
    const now = new Date();
    let reminderCount = 0;

    for (const daysLeft of REMINDER_DAYS) {
        const windowStart = new Date(now);
        const windowEnd = new Date(now);
        windowStart.setDate(windowStart.getDate() + daysLeft);
        windowStart.setHours(0, 0, 0, 0);
        windowEnd.setDate(windowEnd.getDate() + daysLeft);
        windowEnd.setHours(23, 59, 59, 999);

        // Trial reminders
        const trialSubs = await Subscription.find({
            status: 'trial',
            trialEndDate: { $gte: windowStart, $lte: windowEnd },
        });

        for (const sub of trialSubs) {
            if (sub.remindersSent.some(r => r.type === 'trial' && r.daysLeft === daysLeft)) continue;
            try {
                const admin = await getCompanyAdmin(sub.companyId);
                const tenantDb = await dbManager.getTenantDb(sub.companyId);
                if (admin) {
                    await EmailService.notify(admin, 'trial_reminder', { adminName: admin.name, daysLeft }, tenantDb);
                    sub.remindersSent.push({ type: 'trial', daysLeft });
                    await sub.save();
                    reminderCount++;
                }
            } catch (e) { console.error('[SubscriptionCron] Trial reminder error:', e.message); }
        }

        // Paid subscription reminders
        const paidSubs = await Subscription.find({
            status: 'active',
            subscriptionEndDate: { $gte: windowStart, $lte: windowEnd },
        }).populate('planId');

        for (const sub of paidSubs) {
            if (sub.remindersSent.some(r => r.type === 'subscription' && r.daysLeft === daysLeft)) continue;
            try {
                const admin = await getCompanyAdmin(sub.companyId);
                const tenantDb = await dbManager.getTenantDb(sub.companyId);
                if (admin) {
                    const planName = sub.planId?.planName || 'Subscription';
                    await EmailService.notify(admin, 'renewal_reminder', { 
                        adminName: admin.name, 
                        planName, 
                        daysLeft, 
                        renewalDate: sub.subscriptionEndDate 
                    }, tenantDb);
                    sub.remindersSent.push({ type: 'subscription', daysLeft });
                    await sub.save();
                    reminderCount++;
                }
            } catch (e) { console.error('[SubscriptionCron] Renewal reminder error:', e.message); }
        }
    }

    if (reminderCount > 0) console.log(`[SubscriptionCron] Sent ${reminderCount} reminder email(s)`);
}

// ─── Process Auto-Charges (e-Mandate) ─────────────────────────────────────────
async function runAutoCharges() {
    console.log('[SubscriptionCron] Checking for auto-charges...');
    const now = new Date();

    // Find subscriptions that are due for a charge and have a mandate setup
    const dueSubscriptions = await Subscription.find({
        autopayEnabled: true,
        mandateStatus: 'authorized',
        nextChargeDate: { $lte: now },
        status: { $in: ['trial', 'active'] },
    });

    if (dueSubscriptions.length === 0) {
        console.log('[SubscriptionCron] No auto-charges due today.');
        return;
    }

    console.log(`[SubscriptionCron] Found ${dueSubscriptions.length} subscription(s) due for auto-charge.`);

    for (const sub of dueSubscriptions) {
        try {
            console.log(`[SubscriptionCron] Initiating charge for subscription ${sub._id}`);
            await BillingService.chargeRecurring(sub);
            console.log(`[SubscriptionCron] Successfully initiated charge for subscription ${sub._id}. Webhook will complete the cycle.`);
        } catch (err) {
            console.error(`[SubscriptionCron] Failed to initiate charge for sub ${sub._id}:`, err.message);
            // Since this failed to even initiate the Razorpay call (e.g. invalid plan, Razorpay down),
            // we should treat it as an autopay failure.
            await BillingService.handleAutopayFailure(sub._id);
        }
    }
}

// ─── Run All Jobs ─────────────────────────────────────────────────────────────
async function runAllJobs() {
    console.log('[SubscriptionCron] Running...');
    try {
        // 0. Process Auto Charges first (so renewals happen before expiry)
        await runAutoCharges();

        // 1. Core Lifecycle (Trials)
        await LifecycleService.checkExpirations();
        await LifecycleService.checkDeletionWarnings();
        await LifecycleService.cleanupExpiredData();

        // 2. Original Subscriptions
        await expireSubscriptions();
        await sendExpiryReminders();

        console.log('[SubscriptionCron] Done.');
    } catch (err) {
        console.error('[SubscriptionCron] Job error:', err.message);
    }
}

// ─── Start Cron ───────────────────────────────────────────────────────────────
exports.start = () => {
    // Daily at 08:00 IST = 02:30 UTC
    cron.schedule('30 2 * * *', runAllJobs, { timezone: 'UTC' });
    console.log('[SubscriptionCron] Scheduled — runs daily at 08:00 IST');
};

exports.runNow = runAllJobs;
