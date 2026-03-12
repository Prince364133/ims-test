'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/rbac');

// GET /api/activity — list automation logs (activity feed)
router.get('/', protect, async (req, res, next) => {
    try {
        const AutomationLog = req.tenantDb.model('AutomationLog');
        const Notification = req.tenantDb.model('Notification');
        const { page = 1, limit = 50, eventType, triggeredBy, startDate, endDate, includeNotifications = 'true' } = req.query;

        const activityQuery = {};
        if (eventType) activityQuery.eventType = eventType;
        if (triggeredBy) activityQuery.triggeredBy = triggeredBy;
        if (startDate || endDate) {
            activityQuery.timestamp = {};
            if (startDate) activityQuery.timestamp.$gte = new Date(startDate);
            if (endDate) activityQuery.timestamp.$lte = new Date(endDate);
        }

        const skip = (Number(page) - 1) * Number(limit);
        const isAdmin = req.user.role === 'admin';
        const hasAccess = isAdmin || req.user.canViewActivity;

        let activityLogs = [];
        let activitiesTotal = 0;

        // Only admins or permitted users can see system activities
        if (hasAccess) {
            [activityLogs, activitiesTotal] = await Promise.all([
                AutomationLog.find(activityQuery)
                    .populate('triggeredBy', 'name email photoUrl role')
                    .populate('targetUser', 'name email photoUrl role')
                    .sort({ timestamp: -1 })
                    .skip(skip)
                    .limit(Number(limit))
                    .lean(),
                AutomationLog.countDocuments(activityQuery),
            ]);
        }

        let combinedLogs = activityLogs.map(log => ({ ...log, isNotification: false }));

        // If including notifications, fetch user specifically-intended ones
        if (includeNotifications === 'true') {
            const notifQuery = { userId: req.user._id };
            if (startDate || endDate) {
                notifQuery.createdAt = {};
                if (startDate) notifQuery.createdAt.$gte = new Date(startDate);
                if (endDate) notifQuery.createdAt.$lte = new Date(endDate);
            }

            const notifications = await Notification.find(notifQuery)
                .sort({ createdAt: -1 })
                .limit(Number(limit))
                .lean();

            const normalizedNotifs = notifications.map(n => ({
                _id: n._id,
                eventType: n.type,
                triggeredBy: null,
                description: n.message,
                metadata: { title: n.title, actionUrl: n.actionUrl, link: n.link },
                timestamp: n.createdAt,
                isNotification: true,
                isRead: n.isRead,
                title: n.title
            }));

            // Combine and sort by timestamp
            combinedLogs = [...combinedLogs, ...normalizedNotifs]
                .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
                .slice(0, Number(limit));
        }

        res.json({
            logs: combinedLogs,
            total: activitiesTotal,
            page: Number(page),
            pages: Math.ceil(activitiesTotal / Number(limit))
        });
    } catch (err) {
        next(err);
    }
});

// PUT /api/activity/access — Admin only: grant/revoke activity feed access
router.put('/access', protect, requireRole(['admin']), async (req, res, next) => {
    try {
        const User = req.tenantDb.model('User');
        const { userId, canViewActivity } = req.body;

        if (!userId) return res.status(400).json({ error: 'User ID is required' });

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ error: 'User not found' });

        user.canViewActivity = !!canViewActivity;
        await user.save();

        res.json({ message: `Access ${user.canViewActivity ? 'granted' : 'revoked'} for ${user.name}`, user });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
