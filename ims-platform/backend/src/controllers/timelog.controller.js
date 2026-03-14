'use strict';

/**
 * TimeLog Controller
 * Handles manual logging, timers, and auto-logging with multi-tenant support.
 */

exports.getTimeLogs = async (req, res, next) => {
    try {
        const tenantDb = req.tenantDb;
        const TimeLog = tenantDb.model('TimeLog');
        const { userId, projectId, date, startDate, endDate } = req.query;

        const filter = {};
        
        // Employees can only see their own logs
        if (req.user.role === 'employee') {
            filter.userId = req.user._id;
        } else if (userId) {
            filter.userId = userId;
        }

        if (projectId) filter.projectId = projectId;
        if (date) filter.date = date;
        
        if (startDate || endDate) {
            filter.startTime = {};
            if (startDate) filter.startTime.$gte = new Date(startDate);
            if (endDate) filter.startTime.$lte = new Date(endDate);
        }

        const logs = await TimeLog.find(filter)
            .populate('userId', 'name email photoUrl')
            .populate('projectId', 'name')
            .populate('taskId', 'title')
            .sort({ startTime: -1 })
            .lean();

        res.json({ logs });
    } catch (err) { next(err); }
};

exports.startTimer = async (req, res, next) => {
    try {
        const tenantDb = req.tenantDb;
        const TimeLog = tenantDb.model('TimeLog');
        const { projectId, taskId, description } = req.body;

        const now = new Date();

        // Stop any currently running timer for this user
        await TimeLog.updateMany(
            { userId: req.user._id, status: 'running' },
            { 
                status: 'stopped', 
                endTime: now,
                // We'll calculate duration below for the one we just stopped if needed, 
                // but usually there's only one.
            }
        );

        const log = await TimeLog.create({
            userId: req.user._id,
            projectId: projectId || undefined,
            taskId: taskId || undefined,
            description: description || '',
            startTime: now,
            date: now.toISOString().split('T')[0],
            status: 'running',
        });

        res.status(201).json({ log });
    } catch (err) { next(err); }
};

exports.stopTimer = async (req, res, next) => {
    try {
        const tenantDb = req.tenantDb;
        const TimeLog = tenantDb.model('TimeLog');
        const now = new Date();

        const running = await TimeLog.findOne({ userId: req.user._id, status: 'running' });
        if (!running) {
            return res.status(404).json({ error: 'No active timer found.' });
        }

        running.status = 'stopped';
        running.endTime = now;
        running.durationMinutes = Math.round((now - running.startTime) / 60000);
        await running.save();

        res.json({ log: running });
    } catch (err) { next(err); }
};

exports.createEntry = async (req, res, next) => {
    try {
        const tenantDb = req.tenantDb;
        const TimeLog = tenantDb.model('TimeLog');
        const { projectId, taskId, description, startTime, endTime, hours } = req.body;

        let start, end, durationMinutes;

        if (hours && !startTime) {
            // If hours provided directly, set date to today and end to now
            end = new Date();
            start = new Date(end.getTime() - (hours * 3600000));
            durationMinutes = Math.round(hours * 60);
        } else {
            start = new Date(startTime);
            end = new Date(endTime || Date.now());
            durationMinutes = Math.round((end - start) / 60000);
        }

        const log = await TimeLog.create({
            userId: req.user._id,
            projectId: projectId || undefined,
            taskId: taskId || undefined,
            description: description || '',
            startTime: start,
            endTime: end,
            durationMinutes,
            date: start.toISOString().split('T')[0],
            status: 'stopped',
        });

        res.status(201).json({ log });
    } catch (err) { next(err); }
};

exports.deleteTimeLog = async (req, res, next) => {
    try {
        const tenantDb = req.tenantDb;
        const TimeLog = tenantDb.model('TimeLog');
        
        const log = await TimeLog.findOne({ _id: req.params.id });
        if (!log) return res.status(404).json({ error: 'Log not found.' });

        // Only owner or admin/manager can delete
        const isOwner = log.userId.toString() === req.user._id.toString();
        const isAdmin = ['admin', 'manager'].includes(req.user.role);

        if (!isOwner && !isAdmin) {
            return res.status(403).json({ error: 'Permission denied.' });
        }

        await TimeLog.findByIdAndDelete(req.params.id);
        res.json({ message: 'Time log deleted successfully.' });
    } catch (err) { next(err); }
};
