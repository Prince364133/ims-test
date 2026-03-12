'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const meetingAIController = require('../controllers/meeting-ai.controller');
const PlatformSettings = require('../models/superadmin/PlatformSettings');
const { randomUUID } = require('crypto');

/**
 * @desc    Create a new instant meeting room
 * @route   POST /api/meeting
 * @access  Protected
 */
router.post('/', protect, async (req, res) => {
    try {
        const { title } = req.body;
        const companyId = req.user.companyId;
        const userId = req.user._id;
        const tenantDb = req.tenantDb;

        if (!tenantDb) return res.status(403).json({ error: 'Tenant database not connected' });

        // Generate a company-scoped room ID that passes validate
        const roomId = `room-${companyId}-${randomUUID().slice(0, 8)}`;

        const MeetingLog = tenantDb.model('MeetingLog');
        const log = await MeetingLog.create({
            roomId,
            companyId,
            createdBy: userId,
            status: 'active',
            participants: [],
            ...(title ? { title } : {}),
        });

        res.status(201).json({ meeting: { _id: log._id, roomId, title, startedAt: log.startTime, status: log.status } });
    } catch (err) {
        console.error('[Meeting] Create error:', err);
        res.status(500).json({ error: 'Failed to create meeting' });
    }
});

/**
 * @desc    List recent meetings for the company
 * @route   GET /api/meeting
 * @access  Protected
 */
router.get('/', protect, async (req, res) => {
    try {
        const companyId = req.user.companyId;
        const tenantDb = req.tenantDb;

        if (!tenantDb) return res.status(403).json({ error: 'Tenant database not connected' });

        const MeetingLog = tenantDb.model('MeetingLog');
        const meetings = await MeetingLog.find({ companyId })
            .sort({ createdAt: -1 })
            .limit(20)
            .populate('createdBy', 'name')
            .lean();

        res.json({ meetings });
    } catch (err) {
        console.error('[Meeting] List error:', err);
        res.status(500).json({ error: 'Failed to fetch meetings' });
    }
});

/**
 * @desc    Validate access to a meeting room
 * @route   GET /api/meeting/validate/:roomId
 * @access  Protected (Tenant Aware)
 */
router.get('/validate/:roomId', protect, async (req, res) => {
    try {
        const { roomId } = req.params;
        const userId = req.user._id;
        const companyId = req.user.companyId;
        const tenantDb = req.tenantDb;

        if (!tenantDb) {
            return res.status(403).json({ error: 'Tenant database not connected' });
        }

        const CalendarEvent = tenantDb.model('CalendarEvent');

        // 1. Strict Room ID Prefix Validation
        const roomParts = roomId.split('-');
        if (roomParts[0] === 'room' && roomParts[1]) {
            const roomCompanyId = roomParts[1];
            if (roomCompanyId !== companyId.toString()) {
                return res.status(403).json({ error: 'Security Alert: Access denied to external company room' });
            }
        } else {
            // For now, allow rooms without prefix for migration, but ideally enforce room-ID-
            console.warn(`[Meeting] Room ID ${roomId} lacks company prefix`);
        }

        // 2. Check if it's a scheduled meeting in the tenant's DB
        const event = await CalendarEvent.findOne({ 'meeting.roomId': roomId });

        if (event) {
            const isAttendee = event.meeting.attendees?.some(id => id.toString() === userId.toString());
            const isCreator = event.createdBy.toString() === userId.toString();

            if (!isAttendee && !isCreator) {
                return res.status(403).json({ error: 'You are not invited to this scheduled meeting' });
            }

            return res.json({
                success: true,
                type: 'scheduled',
                title: event.title,
                meetingId: event._id
            });
        }

        // 3. Ad-hoc/Personal calls (isolated by tenantDb scope)
        return res.json({
            success: true,
            type: 'adhoc',
            title: (await PlatformSettings.getInstance()).platformName + ' Native Call'
        });

    } catch (err) {
        console.error('[Meeting Routes] Validation error:', err);
        res.status(500).json({ error: 'Failed to validate room access' });
    }
});

/**
 * @desc    Log joining a meeting
 * @route   POST /api/meeting/log/join
 */
router.post('/log/join', protect, async (req, res) => {
    try {
        const { roomId, meetingId } = req.body;
        const userId = req.user._id;
        const companyId = req.user.companyId;
        const tenantDb = req.tenantDb;

        if (!tenantDb) return res.status(403).json({ error: 'Tenant DB missing' });

        const MeetingLog = tenantDb.model('MeetingLog');

        let log = await MeetingLog.findOne({ roomId, status: 'active' });

        if (!log) {
            log = new MeetingLog({
                meetingId: meetingId || null,
                roomId,
                companyId, // System level ref
                createdBy: userId,
                status: 'active',
                participants: []
            });
        }

        const existingParticipant = log.participants.find(p => p.userId.toString() === userId.toString() && !p.leaveTime);

        if (!existingParticipant) {
            log.participants.push({
                userId,
                joinTime: new Date()
            });
            await log.save();
        }

        res.json({ success: true, logId: log._id });
    } catch (err) {
        console.error('[Meeting Routes] Join log error:', err);
        res.status(500).json({ error: 'Failed to log join event' });
    }
});

/**
 * @desc    Log leaving a meeting
 * @route   POST /api/meeting/log/leave
 */
router.post('/log/leave', protect, async (req, res) => {
    try {
        const { roomId } = req.body;
        const userId = req.user._id;
        const tenantDb = req.tenantDb;

        if (!tenantDb) return res.status(403).json({ error: 'Tenant DB missing' });

        const MeetingLog = tenantDb.model('MeetingLog');

        const log = await MeetingLog.findOne({ roomId, status: 'active' });
        if (!log) return res.status(404).json({ error: 'Active meeting log not found' });

        const participant = log.participants.find(p => p.userId.toString() === userId.toString() && !p.leaveTime);

        if (participant) {
            participant.leaveTime = new Date();
            participant.duration = Math.round((participant.leaveTime - participant.joinTime) / 1000);
            await log.save();
        }

        const activeParticipants = log.participants.filter(p => !p.leaveTime);
        if (activeParticipants.length === 0) {
            log.status = 'completed';
            log.endTime = new Date();
            await log.save();
        }

        res.json({ success: true });
    } catch (err) {
        console.error('[Meeting Routes] Leave log error:', err);
        res.status(500).json({ error: 'Failed to log leave event' });
    }
});

/**
 * @desc    Process meeting transcript with AI
 * @route   POST /api/meeting/ai/process
 */
router.post('/ai/process', protect, (req, res, next) => meetingAIController.processTranscript(req, res, next));

/**
 * @desc    Get meeting summary from Google Sheets
 * @route   GET /api/meeting/ai/summary/:roomId
 */
router.get('/ai/summary/:roomId', protect, (req, res, next) => meetingAIController.getSummary(req, res, next));

module.exports = router;
