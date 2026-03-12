'use strict';

const { Queue, Worker } = require('bullmq');
const { redis } = require('../config/redis');

let emailQueue = null;
let notificationQueue = null;
let automationQueue = null;

async function initQueues() {
    if (!redis) {
        console.warn('[Queue] Skipping queue init — Redis not configured or in error state');
        return;
    }

    try {
        const connection = redis;

        emailQueue = new Queue('email', { connection });
        notificationQueue = new Queue('notification', { connection });
        automationQueue = new Queue('automation', { connection });

        // ── Email Worker ──────────────────────────────────────────────────────────
        const emailWorker = new Worker('email', async (job) => {
            const EmailService = require('./email.service');
            const { to, subject, html, template, data } = job.data;

            if (template) {
                await EmailService.sendTransactEmail({ to, subject, template, data });
            } else {
                await EmailService.sendEmail({ to, subject, html });
            }
            console.log(`[Queue] Email sent to ${to}: ${subject}`);
        }, { connection });

        // ── Notification Worker ───────────────────────────────────────────────────
        const notificationWorker = new Worker('notification', async (job) => {
            const Notification = require('../models/Notification');
            await Notification.create(job.data);
            console.log(`[Queue] Notification created for user ${job.data.userId}`);
        }, { connection });

        // ── Automation Worker ─────────────────────────────────────────────────────
        const automationWorker = new Worker('automation', async job => {
            const { type, data, tenantId } = job.data;
            const { getTenantDb } = require('../config/db');

            try {
                const { triggerN8nWebhook } = require('../routes/webhook.routes'); // Moved here to avoid circular dependency if not used
                if (type === 'external_webhook') {
                    await triggerN8nWebhook(data.path, data.payload);
                } else if (type === 'internal_trigger') {
                    const AutomationService = require('./automation.service');
                    const tenantDb = await getTenantDb(tenantId);
                    await AutomationService.processTrigger(data, tenantDb);
                }
            } catch (err) {
                console.error(`[Queue] Automation worker error [${type}]:`, err.message);
                throw err;
            }
        }, { connection });

        [emailWorker, notificationWorker, automationWorker].forEach((w) => {
            w.on('error', (err) => console.error(`[Queue Worker Error]`, err.message));
            w.on('failed', (job, err) => console.error(`[Queue] ${job?.name} failed:`, err.message));
        });

        console.log('✅ BullMQ queues initialized (email, notification, automation)');
    } catch (err) {
        console.error('❌ [Queue] Initialization failed. System will run without background workers.', err.message);
        emailQueue = null;
        notificationQueue = null;
        automationQueue = null;
    }
}

/**
 * Add an email job to the queue
 */
async function queueEmail({ to, subject, html, template, data }) {
    if (!emailQueue) {
        const EmailService = require('./email.service');
        if (template) {
            return EmailService.sendTransactEmail({ to, subject, template, data });
        }
        return EmailService.sendEmail({ to, subject, html }); // fallback: send directly
    }
    return emailQueue.add('send', { to, subject, html, template, data }, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });
}

/**
 * Add a notification job to the queue
 */
async function queueNotification(data) {
    if (!notificationQueue) {
        const Notification = require('../models/Notification');
        return Notification.create(data);
    }
    return notificationQueue.add('create', data);
}

/**
 * Trigger an n8n automation via queue
 */
async function queueAutomation(type, data, tenantId) {
    if (!automationQueue) {
        console.warn('[Queue] Automation skipped — Queue not initialized');
        return;
    }
    return automationQueue.add('automation_task', { type, data, tenantId });
}

module.exports = {
    initQueues,
    queueEmail,
    queueNotification,
    queueAutomation,
    getRedis: () => redis,
    getEmailQueue: () => emailQueue,
    getNotificationQueue: () => notificationQueue,
    getAutomationQueue: () => automationQueue
};
