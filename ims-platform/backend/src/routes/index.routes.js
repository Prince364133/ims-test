'use strict';

const express = require('express');
const router = express.Router();

// Middleware
const { protect } = require('../middleware/auth');
const subscriptionGuard = require('../middleware/subscription-guard');
const moduleGuard = require('../middleware/module-guard');
const { rateLimit } = require('express-rate-limit');

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    skip: (req) => {
        const host = req.headers.host || '';
        return host.includes('localhost') || host.includes('127.0.0.1');
    },
    message: { error: 'Too many auth attempts, please try again later.' },
});

// ─── Direct Route Imports ──────────────────────────────────────────────────
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const projectRoutes = require('./project.routes');
const taskRoutes = require('./task.routes');
const clientRoutes = require('./client.routes');
const attendanceRoutes = require('./attendance.routes');
const hrmsRoutes = require('./hrms.routes');
const chatRoutes = require('./chat.routes');
const notificationRoutes = require('./notification.routes');
const fileRoutes = require('./file.routes');
const goalRoutes = require('./goal.routes');
const jobRoutes = require('./job.routes');
const applicationRoutes = require('./application.routes');
const salaryRoutes = require('./salary.routes');
const webhookRoutes = require('./webhook.routes');
const forumRoutes = require('./forum.routes');
const releaseNotesRoutes = require('./release-notes.routes');

const setupRoutes = require('./setup.routes');
const healthRoutes = require('./health.routes');
const aiRoutes = require('./ai.routes');
const settingsRoutes = require('./settings.routes');
const leaveRoutes = require('./leave.routes');
const holidayRoutes = require('./holiday.routes');
const superAdminRoutes = require('./superadmin.routes');
const supportRoutes = require('./support.routes');
const billingRoutes = require('./billing.routes');
const salesRoutes = require('./sales.routes');
const analyticsRoutes = require('./analytics.routes');

// ─── Public & Core ─────────────────────────────────────────────────────────
router.use('/auth', authLimiter, authRoutes);
router.use('/public', require('./public.routes'));
router.use('/setup', setupRoutes);
router.use('/branding', require('./branding.routes'));
router.use('/webhooks', webhookRoutes);
router.use('/community', forumRoutes);
router.use('/release-notes', releaseNotesRoutes);
router.use('/health', healthRoutes);

// ─── Protected Routes (Tenant) ─────────────────────────────────────────────
router.use('/users', protect, userRoutes);
router.use('/projects', protect, moduleGuard('projects'), projectRoutes);
router.use('/tasks', protect, moduleGuard('projects'), taskRoutes);
router.use('/clients', protect, moduleGuard('crm'), clientRoutes);
router.use('/attendance', protect, moduleGuard('hr'), attendanceRoutes);
router.use('/hrms', protect, moduleGuard('hr'), hrmsRoutes);
router.use('/chat', protect, moduleGuard('tools'), chatRoutes);
router.use('/notifications', protect, notificationRoutes);
router.use('/files', protect, moduleGuard('tools'), fileRoutes);
router.use('/goals', protect, moduleGuard('projects'), goalRoutes);
router.use('/jobs', protect, moduleGuard('hr'), jobRoutes);
router.use('/applications', protect, moduleGuard('hr'), applicationRoutes);
router.use('/salary', protect, moduleGuard('hr'), salaryRoutes);
router.use('/ai', protect, moduleGuard('tools'), aiRoutes);
router.use('/settings', protect, settingsRoutes);
router.use('/leaves', protect, moduleGuard('hr'), leaveRoutes);
router.use('/holidays', protect, moduleGuard('hr'), holidayRoutes);
router.use('/emails', protect, moduleGuard('tools'), require('./email.routes'));
router.use('/audit', protect, require('./audit.routes'));
router.use('/calendar', protect, moduleGuard('tools'), require('./calendar.routes'));
router.use('/meeting', protect, moduleGuard('tools'), require('./meeting.routes'));
router.use('/timelogs', protect, moduleGuard('projects'), require('./timelog.routes'));
router.use('/expenses', protect, moduleGuard('finance'), require('./expense.routes'));
router.use('/invoices', protect, moduleGuard('crm'), require('./invoice.routes'));
router.use('/onboarding', protect, moduleGuard('hr'), require('./onboarding.routes'));
router.use('/reviews', protect, moduleGuard('hr'), require('./review.routes'));
router.use('/milestones', protect, moduleGuard('projects'), require('./milestone.routes'));
router.use('/assets', protect, require('./asset.routes'));
router.use('/content-calendar', protect, moduleGuard('tools'), require('./content-calendar.routes'));
router.use('/company-config', protect, require('./company-config.routes'));
router.use('/analytics', protect, moduleGuard('insights'), analyticsRoutes);
router.use('/sales', protect, moduleGuard('crm'), salesRoutes);
router.use('/finance', protect, moduleGuard('finance'), require('./finance.routes'));
router.use('/vendors', protect, moduleGuard('finance'), require('./vendor.routes'));
router.use('/search', protect, require('./search.routes'));
router.use('/user-preferences', protect, require('./user-preference.routes'));
router.use('/docs', protect, require('./doc.routes'));
router.use('/employee', protect, require('./employee.routes'));
router.use('/apikey', require('./apikey.routes'));

// ─── Subscription-Protected Areas ──────────────────────────────────────────
// Apply guard to sensitive business modules if needed
// For now, mirroring server.js structure which applies to all following
router.use(subscriptionGuard);

// ─── Super Admin (isolated) ────────────────────────────────────────────────
router.use('/superadmin', superAdminRoutes);

// ─── Support & Billing ─────────────────────────────────────────────────────
router.use('/support/tickets', supportRoutes);
router.use('/billing', billingRoutes);

module.exports = router;
