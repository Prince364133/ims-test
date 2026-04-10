'use strict';
const express = require('express');
const router = express.Router();
const forumCtrl = require('../controllers/forum.controller');
const auth = require('../middleware/auth');

// Public/Read-only
router.get('/posts', forumCtrl.listPosts);
router.get('/posts/:id', forumCtrl.getPost);

// Protected actions
router.use(auth.protect);
router.post('/posts', forumCtrl.createPost);
router.post('/posts/:postId/replies', forumCtrl.createReply);
router.post('/posts/:postId/like', forumCtrl.toggleLike);

module.exports = router;
