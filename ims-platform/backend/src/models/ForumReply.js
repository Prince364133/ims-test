'use strict';
const mongoose = require('mongoose');

const forumReplySchema = new mongoose.Schema({
    postId: { type: mongoose.Schema.Types.ObjectId, ref: 'ForumPost', required: true, index: true },
    author: {
        userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        name: { type: String, required: true },
        companyName: { type: String },
        photoUrl: { type: String }
    },
    content: { type: String, required: true },
    upvotes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    parentReplyId: { type: mongoose.Schema.Types.ObjectId, ref: 'ForumReply', default: null }, // for nesting
    status: { type: String, enum: ['active', 'deleted', 'flagged'], default: 'active' },
}, { timestamps: true });

forumReplySchema.index({ createdAt: 1 });

module.exports = mongoose.model('ForumReply', forumReplySchema);
