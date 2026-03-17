const mongoose = require('mongoose');

const aiRequestLogSchema = new mongoose.Schema({
    calendarId: { type: mongoose.Schema.Types.ObjectId, ref: 'ContentCalendar' },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    inputParameters: { type: mongoose.Schema.Types.Mixed, default: {} },
    aiResponseTimeMs: { type: Number, default: 0 },
    totalPiecesGenerated: { type: Number, default: 0 },
    qualityScore: { type: Number, default: 0 }
}, {
    timestamps: true
});

module.exports = aiRequestLogSchema;
