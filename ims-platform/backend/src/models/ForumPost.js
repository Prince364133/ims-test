'use strict';
const mongoose = require('mongoose');

const forumPostSchema = new mongoose.Schema({
    author: {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        name: { type: String, required: true },
        companyName: { type: String },
        photoUrl: { type: String }
    },
    title: { type: String, required: true, trim: true },
    content: { type: String, required: true },
    category: { 
        type: String, 
        enum: ['general', 'technical', 'feature_request', 'showcase', 'help'], 
        default: 'general' 
    },
    tags: [String],
    viewCount: { type: Number, default: 0 },
    upvotes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    replyCount: { type: Number, default: 0 },
    isPinned: { type: Boolean, default: false },
    isLocked: { type: Boolean, default: false },
    status: { type: String, enum: ['active', 'deleted', 'flagged'], default: 'active' },
}, { timestamps: true });

forumPostSchema.index({ createdAt: -1 });
forumPostSchema.index({ category: 1 });
forumPostSchema.index({ 'author.userId': 1 });

module.exports = mongoose.model('ForumPost', forumPostSchema);
