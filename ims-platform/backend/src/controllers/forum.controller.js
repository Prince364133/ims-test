'use strict';
const ForumPost = require('../models/ForumPost');
const ForumReply = require('../models/ForumReply');

// User actions
exports.listPosts = async (req, res) => {
    try {
        const { category, search } = req.query;
        let query = { status: 'active' };
        if (category) query.category = category;
        if (search) query.$or = [
            { title: { $regex: search, $options: 'i' } },
            { content: { $regex: search, $options: 'i' } }
        ];

        const posts = await ForumPost.find(query).sort({ isPinned: -1, createdAt: -1 });
        res.json(posts);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.getPost = async (req, res) => {
    try {
        const post = await ForumPost.findById(req.params.id);
        if (!post) return res.status(404).json({ error: 'Post not found' });
        
        // Increment views
        post.viewCount += 1;
        await post.save();

        const replies = await ForumReply.find({ postId: req.params.id, status: 'active' }).sort({ createdAt: 1 });
        res.json({ post, replies });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.createPost = async (req, res) => {
    try {
        const post = await ForumPost.create({
            ...req.body,
            author: {
                userId: req.user._id,
                name: req.user.name,
                companyName: req.user.companyName, // should be available in req.user from auth middleware
                photoUrl: req.user.photoUrl
            }
        });
        res.status(201).json(post);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.createReply = async (req, res) => {
    try {
        const reply = await ForumReply.create({
            ...req.body,
            postId: req.params.postId,
            author: {
                userId: req.user._id,
                name: req.user.name,
                companyName: req.user.companyName,
                photoUrl: req.user.photoUrl
            }
        });

        // Update post reply count
        await ForumPost.findByIdAndUpdate(req.params.postId, { $inc: { replyCount: 1 } });
        res.status(201).json(reply);
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

exports.toggleLike = async (req, res) => {
    try {
        const post = await ForumPost.findById(req.params.postId);
        if (!post) return res.status(404).json({ error: 'Post not found' });
        
        const userId = req.user._id;
        const idx = post.upvotes.indexOf(userId);
        
        if (idx > -1) {
            post.upvotes.splice(idx, 1);
        } else {
            post.upvotes.push(userId);
        }
        
        await post.save();
        res.json(post);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Superadmin actions
exports.deletePost = async (req, res) => {
    try {
        const post = await ForumPost.findById(req.params.id);
        if (!post) return res.status(404).json({ error: 'Post not found' });
        
        // Soft delete or status change
        post.status = 'deleted';
        await post.save();
        res.json({ message: 'Post removed' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

exports.deleteReply = async (req, res) => {
    try {
        const reply = await ForumReply.findById(req.params.id);
        if (!reply) return res.status(404).json({ error: 'Reply not found' });
        
        reply.status = 'deleted';
        await reply.save();
        
        await ForumPost.findByIdAndUpdate(reply.postId, { $inc: { replyCount: -1 } });
        res.json({ message: 'Reply removed' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};
