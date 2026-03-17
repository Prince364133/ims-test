'use strict';

const aiContentService = require('../services/ai-content.service');

// LIST calendars
exports.listCalendars = async (req, res, next) => {
    try {
        if (!req.tenantDb) return res.status(500).json({ error: 'Tenant database connection missing' });
        const ContentCalendar = req.tenantDb.model('ContentCalendar');

        const limit = parseInt(req.query.limit) || 10;
        const offset = parseInt(req.query.offset) || 0;

        const calendars = await ContentCalendar.find()
            .sort('-createdAt')
            .skip(offset)
            .limit(limit);

        res.json({ calendars });
    } catch (err) { next(err); }
};

// GET single calendar
exports.getCalendar = async (req, res, next) => {
    try {
        const ContentCalendar = req.tenantDb.model('ContentCalendar');
        const CalendarContentPiece = req.tenantDb.model('CalendarContentPiece');

        const calendar = await ContentCalendar.findById(req.params.id);
        if (!calendar) return res.status(404).json({ error: 'Calendar not found' });

        const pieces = await CalendarContentPiece.find({ calendarId: calendar._id }).sort('dateScheduled');

        res.json({ calendar, pieces });
    } catch (err) { next(err); }
};

// CREATE calendar (Triggers AI Generation)
exports.createCalendar = async (req, res, next) => {
    try {
        const ContentCalendar = req.tenantDb.model('ContentCalendar');
        const CalendarContentPiece = req.tenantDb.model('CalendarContentPiece');
        const AiRequestLog = req.tenantDb.model('AiRequestLog');

        const startTime = Date.now();

        // 1. Call AI Service to generate calendar data based on req.body
        const aiResponse = await aiContentService.generateContentCalendar(req.tenantDb, req.body, req.user);

        if (!aiResponse.success) {
            return res.status(400).json({ error: aiResponse.error || 'AI generation failed' });
        }

        const generatedPieces = aiResponse.data;
        const meta = aiResponse.meta || {};

        // 2. Save Calendar Metadata
        const calendar = await ContentCalendar.create({
            userId: req.user._id,
            brandName: req.body.brandName || req.body.brand_name || 'Brand',
            industry: req.body.industry || 'General',
            subdomain: req.body.subdomain || 'tenant',
            targetAudience: req.body.targetAudience || req.body.target_audience || 'General Audience',
            platforms: req.body.platforms || [],
            calendarDuration: req.body.durationWords || req.body.calendar_duration || '1 month',
            frequency: req.body.frequency || 'Weekly',
            startDate: req.body.startDate || new Date(),
            timezone: req.body.timezone || 'UTC',
            contentPillars: req.body.contentPillars || req.body.content_pillars || [],
            tone: req.body.brandVoice || req.body.brand_voice || 'Professional',
            engagementGoal: req.body.engagementGoal || req.body.engagement_goal || 'Growth',
            hashtagStrategy: req.body.hashtagStrategy || req.body.hashtag_strategy || 'Mixed',
            competitors: req.body.competitors || [],
            status: 'active',
            totalPieces: generatedPieces.length,
            reelsCount: generatedPieces.filter(p => ['reel', 'video', 'tiktok', 'short'].includes(p.contentType?.toLowerCase())).length,
            postsCount: generatedPieces.filter(p => ['post', 'image', 'text'].includes(p.contentType?.toLowerCase())).length,
            carouselsCount: generatedPieces.filter(p => p.contentType?.toLowerCase() === 'carousel').length,
            metadata: { aiProviderUsed: meta.provider }
        });

        // 3. Save Calendar Pieces
        const piecesToInsert = generatedPieces.map((piece, index) => ({
            ...piece,
            calendarId: calendar._id,
            weekNumber: Math.floor(index / 7) + 1,
            viralScore: 5
        }));

        const insertedPieces = piecesToInsert.length > 0 ? await CalendarContentPiece.insertMany(piecesToInsert) : [];

        // 4. Log AI Request
        await AiRequestLog.create({
            calendarId: calendar._id,
            userId: req.user._id,
            inputParameters: req.body,
            aiResponseTimeMs: meta.durationMs || 0,
            totalPiecesGenerated: insertedPieces.length,
            qualityScore: 0
        });

        res.status(201).json({
            status: 'success',
            calendar_id: calendar._id,
            message: 'Calendar generated successfully',
            total_pieces: piecesToInsert.length,
            preview_url: `/dashboard/content-calendar/${calendar._id}`
        });

    } catch (err) { next(err); }
};

// UPDATE calendar
exports.updateCalendar = async (req, res, next) => {
    try {
        const ContentCalendar = req.tenantDb.model('ContentCalendar');
        const calendar = await ContentCalendar.findByIdAndUpdate(
            req.params.id,
            { ...req.body },
            { new: true, runValidators: true }
        );
        if (!calendar) return res.status(404).json({ error: 'Calendar not found' });
        res.json({ calendar });
    } catch (err) { next(err); }
};

// DELETE calendar
exports.deleteCalendar = async (req, res, next) => {
    try {
        const ContentCalendar = req.tenantDb.model('ContentCalendar');
        const CalendarContentPiece = req.tenantDb.model('CalendarContentPiece');
        
        const calendar = await ContentCalendar.findByIdAndDelete(req.params.id);
        if (!calendar) return res.status(404).json({ error: 'Calendar not found' });

        // Delete associated pieces
        await CalendarContentPiece.deleteMany({ calendarId: req.params.id });

        res.json({ success: true, message: 'Calendar deleted successfully' });
    } catch (err) { next(err); }
};

// GET pieces
exports.getCalendarPieces = async (req, res, next) => {
    try {
        const CalendarContentPiece = req.tenantDb.model('CalendarContentPiece');
        const pieces = await CalendarContentPiece.find({ calendarId: req.params.id }).sort('dateScheduled');
        res.json({ pieces });
    } catch (err) { next(err); }
};

// UPDATE piece
exports.updateCalendarPiece = async (req, res, next) => {
    try {
        const CalendarContentPiece = req.tenantDb.model('CalendarContentPiece');
        const piece = await CalendarContentPiece.findOneAndUpdate(
            { _id: req.params.pieceId, calendarId: req.params.id },
            { ...req.body },
            { new: true, runValidators: true }
        );
        if (!piece) return res.status(404).json({ error: 'Piece not found' });
        res.json({ piece });
    } catch (err) { next(err); }
};
