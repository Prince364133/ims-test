'use strict';

const EmailService = require('./email.service');
const AnalyticsService = require('./analytics.service');

/**
 * Smart Notification Service
 * Handles delivery optimization, prioritization, and delivery channel selection.
 * Multi-tenant aware: methods now accept tenantDb context.
 */
class SmartNotificationService {
    /**
     * Send notification with smart routing
     * @param {Object} params - { userId, type, title, message, actionUrl, priority }
     * @param {Object} tenantDb - The tenant's database connection
     */
    async send(params, tenantDb) {
        if (!tenantDb) {
            console.error('[SmartNotificationService] tenantDb context is required for send');
            return null;
        }

        const Notification = tenantDb.model('Notification');
        const User = tenantDb.model('User');

        const { userId, type, title, message, actionUrl, priority = 'medium' } = params;

        // 1. Save to Database for persistence
        const notification = await Notification.create({
            userId,
            type,
            title,
            message,
            actionUrl,
            priority
        });

        // 2. Real-time Socket Delivery
        let io = null;
        let onlineUsers = null;
        try {
            const sockets = require('../sockets');
            io = sockets.getIo();
            onlineUsers = sockets.onlineUsers;
        } catch (err) {
            // Socket not initialized
        }
        if (io && onlineUsers) {
            const sockets = onlineUsers.get(userId.toString());
            if (sockets) {
                for (const sid of sockets) {
                    io.to(sid).emit('notification:new', notification);
                }
            }
        }

        // 3. Smart Email Delivery
        const score = AnalyticsService.calculateNotificationScore(
            priority === 'high' ? 3 : (priority === 'medium' ? 2 : 1),
            ['meeting_reminder', 'project_deadline', 'project_risk_alert', 'task_overdue'].includes(type) ? 3 : 1,
            1 // Default relevance
        );

        const { onlineUsers: currentOnlineUsers } = require('../sockets');
        const isUserOnline = currentOnlineUsers.has(userId.toString());
        const THRESHOLD = 4; // Threshold for immediate email dispatch

        const shouldSendEmail = score >= THRESHOLD || !isUserOnline;

        if (shouldSendEmail) {
            const user = await User.findById(userId).select('name email').lean();
            if (user && user.email) {
                const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
                await EmailService.sendTransitionalEmail(user.email, title, {
                    name: user.name,
                    message: message,
                    ctaLink: actionUrl ? `${clientUrl}${actionUrl}` : null,
                    ctaText: 'View Details'
                }, tenantDb);
            }
        }

        return notification;
    }

    /**
     * Batch notifications for a user to reduce fatigue (Daily Summary)
     * @param {string} userId
     * @param {Object} tenantDb - The tenant's database connection
     */
    async sendDailySummary(userId, tenantDb) {
        if (!tenantDb) return;

        const Notification = tenantDb.model('Notification');
        const User = tenantDb.model('User');

        const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const unread = await Notification.find({
            userId,
            isRead: false,
            createdAt: { $gte: yesterday },
            priority: { $ne: 'high' }
        }).lean();

        if (unread.length === 0) return;

        const user = await User.findById(userId).select('name email').lean();
        if (user && user.email) {
            const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
            const summary = unread.map(n => `• ${n.title}: ${n.message}`).join('\n');
            await EmailService.sendTransitionalEmail(user.email, 'Your Daily Activity Summary', {
                name: user.name,
                message: `You have ${unread.length} new notifications:\n\n${summary}`,
                ctaLink: `${clientUrl}/dashboard/notifications`,
                ctaText: 'Open Notifications'
            }, tenantDb);
        }
    }
}

module.exports = new SmartNotificationService();
