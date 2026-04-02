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
            const { getTenantDb } = require('../utils/dbManager');
            const { to, subject, html, template, data, tenantId } = job.data;

            try {
                const tenantDb = await getTenantDb(tenantId);
                if (template) {
                    await EmailService.sendTransactEmail({ to, subject, template, data }, tenantDb);
                } else {
                    await EmailService.sendEmail({ to, subject, html }, tenantDb);
                }
                console.log(`[Queue] Email sent to ${to}: ${subject} (Tenant: ${tenantId})`);
            } catch (err) {
                console.error(`[Queue] Email worker error for tenant ${tenantId}:`, err.message);
                throw err;
            }
        }, { connection });

        // ── Notification Worker ───────────────────────────────────────────────────
        const notificationWorker = new Worker('notification', async (job) => {
            const { getTenantDb } = require('../utils/dbManager');
            const { tenantId, ...notificationData } = job.data;

            try {
                const tenantDb = await getTenantDb(tenantId);
                const NotificationModel = tenantDb.model('Notification');
                await NotificationModel.create(notificationData);
                console.log(`[Queue] Notification created for user ${notificationData.userId} in tenant ${tenantId}`);
            } catch (err) {
                console.error(`[Queue] Notification worker error for tenant ${tenantId}:`, err.message);
                throw err;
            }
        }, { connection });

        // ── Automation Worker ─────────────────────────────────────────────────────
        const automationWorker = new Worker('automation', async job => {
            const { type, data, tenantId } = job.data;
            const { getTenantDb } = require('../utils/dbManager');

            try {
                const { triggerN8nWebhook } = require('../routes/webhook.routes');
                if (type === 'external_webhook') {
                    await triggerN8nWebhook(data.path, data.payload);
                } else if (type === 'internal_trigger') {
                    const AutomationService = require('./automation.service');
                    const tenantDb = await getTenantDb(tenantId);
                    await AutomationService.processTrigger(data, tenantDb);
                }
            } catch (err) {
                console.error(`[Queue] Automation worker error [${type}] for tenant ${tenantId}:`, err.message);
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
async function queueEmail({ to, subject, html, template, data, tenantId }) {
    if (!emailQueue) {
        const EmailService = require('./email.service');
        const { getTenantDb } = require('../utils/dbManager');
        
        // If no queue, send immediately using the internal send method
        // We use sendEmail({options}, db) to bypass recursion
        try {
            const tenantDb = await getTenantDb(tenantId);
            return EmailService.sendEmail({ 
                to, 
                subject, 
                html, 
                templateName: template, 
                templateData: data 
            }, tenantDb);
        } catch (err) {
            console.error('[Queue Fallback] Failed to send email:', err.message);
            // Don't throw here to prevent crashing the main thread, just return failure
            return { success: false, error: err.message };
        }
    }
    return emailQueue.add('send', { to, subject, html, template, data, tenantId }, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });
}

/**
 * Add a notification job to the queue
 */
async function queueNotification(data, tenantId) {
    const jobData = { ...data, tenantId };
    if (!notificationQueue) {
        const { getTenantDb } = require('../utils/dbManager');
        const tenantDb = await getTenantDb(tenantId);
        const NotificationModel = tenantDb.model('Notification');
        return NotificationModel.create(data);
    }
    return notificationQueue.add('create', jobData);
}

/**
 * Trigger an n8n automation via queue
 */
async function queueAutomation(type, data, tenantId) {
    if (!automationQueue) {
        if (type === 'internal_trigger') {
            try {
                const { getTenantDb } = require('../utils/dbManager');
                const AutomationService = require('./automation.service');
                const tenantDb = await getTenantDb(tenantId);
                console.log(`[Queue Fallback] Processing automation [${data.eventType}] immediately for tenant ${tenantId}`);
                return await AutomationService.processTrigger(data, tenantDb);
            } catch (err) {
                console.error('[Queue Fallback] Failed to process automation immediately:', err.message); return { success: false, error: err.message };
            }
        }
        console.warn('[Queue] Automation skipped — Queue not initialized and no direct fallback for type:', type);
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
