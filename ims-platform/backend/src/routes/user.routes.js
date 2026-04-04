'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireAdmin, requireHR, requireEmployee } = require('../middleware/rbac');
const { upload, handleUpload } = require('../middleware/upload');
const {
    getUsers, getUserById, updateUser, deleteUser, updatePhoto, getProfileStats,
} = require('../controllers/user.controller');

router.get('/', protect, requireEmployee, getUsers);
router.get('/:id', protect, getUserById);
router.put('/:id', protect, updateUser);
router.delete('/:id', protect, requireAdmin, deleteUser);
router.put('/:id/photo', protect, upload.single('photo'), handleUpload('employees', { isLogo: true }), updatePhoto);
router.get('/:id/stats', protect, getProfileStats);

module.exports = router;
