'use strict';

const { logAction } = require('../middleware/audit');
const { deleteFromCloudinary } = require('../config/cloudinary');
const TenantUserMapping = require('../models/superadmin/TenantUserMapping');

exports.getUsers = async (req, res, next) => {
    try {
        const User = req.tenantDb.model('User');
        const { search, role, page = 1, limit = 50 } = req.query;
        const query = {};
        if (search) query.$or = [
            { name: { $regex: search, $options: 'i' } },
            { email: { $regex: search, $options: 'i' } },
            { employeeId: { $regex: search, $options: 'i' } },
        ];
        if (role) query.role = role;

        const skip = (Number(page) - 1) * Number(limit);
        const [users, total] = await Promise.all([
            User.find(query).skip(skip).limit(Number(limit)).sort({ createdAt: -1 }).lean(),
            User.countDocuments(query),
        ]);

        res.json({ users, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
    } catch (err) { next(err); }
};

exports.getUserById = async (req, res, next) => {
    try {
        const User = req.tenantDb.model('User');
        let query = User.findById(req.params.id);
        
        // If requester is admin, include sensitive fields
        if (req.user.role === 'admin') {
            query = query.select('+apiKey +apiKeyEnabled +mfaSecret +bankAccount');
        }
        
        const user = await query.lean();
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json({ user });
    } catch (err) { next(err); }
};

exports.updateUser = async (req, res, next) => {
    try {
        const User = req.tenantDb.model('User');
        const { id } = req.params;
        const forbidden = ['password', 'email', 'refreshTokens', 'mfaSecret'];
        if (req.user.role !== 'admin') {
            forbidden.push('roles', 'role', 'salary', 'employeeId');
        }
        forbidden.forEach((f) => delete req.body[f]);

        let user = await User.findById(id);
        if (!user) return res.status(404).json({ error: 'User not found' });

        // Update fields
        Object.keys(req.body).forEach(key => {
            user[key] = req.body[key];
        });

        await user.save();

        await logAction(req.user._id, 'UPDATE_USER', 'user', id, {}, req);
        res.json({ user: user.toObject() });
    } catch (err) { next(err); }
};

exports.deleteUser = async (req, res, next) => {
    try {
        const User = req.tenantDb.model('User');
        const { id } = req.params;

        if (id === req.user._id.toString()) {
            return res.status(400).json({ error: 'Cannot delete your own account' });
        }

        // Fetch the user first so we have their email for TenantUserMapping cleanup
        const targetUser = await User.findById(id).select('+password +refreshTokens +mfaSecret +apiKey +bankAccount').lean();
        if (!targetUser) {
            return res.status(404).json({ error: 'User not found' });
        }

        const originalEmail = targetUser.email;

        // 1. Delete photo from Cloudinary if exists
        if (targetUser.photoUrl) {
            try {
                const publicId = targetUser.photoUrl.split('/').pop().split('.')[0];
                await deleteFromCloudinary(publicId);
            } catch (_) { /* non-critical */ }
        }

        // 2. Scrub ALL PII from the user document, keep _id & company-data fields
        //    (department, position, employeeId, performanceScore, salary, leaveBalance, joinDate)
        //    so that tasks / projects / attendance records don't break.
        const scrubbed = {
            // Identity — wiped
            name: `Deleted User`,
            email: `deleted_${id}@removed.invalid`,  // unique placeholder, not a real email
            password: 'REDACTED',                     // unusable hash placeholder
            phone: '',
            photoUrl: '',
            emergencyContact: '',

            // Auth tokens — revoked
            refreshTokens: [],
            mfaEnabled: false,
            mfaSecret: null,

            // API access — revoked
            apiKey: null,
            apiKeyEnabled: false,

            // Bank / sensitive — wiped
            bankAccount: '',
            bankDetails: {
                accountHolderName: '',
                accountNumber: '',
                ifscCode: '',
                bankName: '',
                verificationStatus: 'unverified',
                verificationId: ''
            },

            // Status
            isActive: false,
            deletedAt: new Date(),
        };

        await User.findByIdAndUpdate(id, { $set: scrubbed }, { runValidators: false });

        // 3. Remove from TenantUserMapping so they can no longer log in
        //    (uses the system/main DB connection — TenantUserMapping model is registered on the main mongoose connection)
        try {
            await TenantUserMapping.deleteOne({
                email: originalEmail.toLowerCase(),
                companyId: req.company._id
            });
        } catch (mappingErr) {
            console.warn('[deleteUser] Could not remove TenantUserMapping:', mappingErr.message);
        }

        await logAction(req.user._id, 'DELETE_USER', 'user', id, { originalEmail }, req);
        res.json({ message: 'User account and personal data deleted successfully. Company data has been retained.' });
    } catch (err) { next(err); }
};


exports.updatePhoto = async (req, res, next) => {
    try {
        const User = req.tenantDb.model('User');
        if (!req.storageResult) {
            return res.status(400).json({ error: 'Photo upload failed' });
        }
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { photoUrl: req.storageResult.fileUrl },
            { new: true }
        ).lean();
        res.json({ user, photoUrl: req.storageResult.fileUrl });
    } catch (err) { next(err); }
};

exports.getProfileStats = async (req, res, next) => {
    try {
        const { id } = req.params;
        const mongoose = require('mongoose');
        
        // Defensive check: Ensure ID is a valid MongoDB ObjectId
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({ error: 'Invalid User ID format' });
        }

        const Task = req.tenantDb.model('Task');
        const Project = req.tenantDb.model('Project');
        const userId = new mongoose.Types.ObjectId(String(id));

        const [allTasks, projects] = await Promise.all([
            Task.find({ assigneeId: userId, deletedAt: null })
                .select('title status dueDate completedOnTime completedAt projectId priority')
                .populate('projectId', 'name').lean(),
            Project.find({
                $or: [{ ownerId: userId }, { memberIds: userId }],
                deletedAt: null,
            }).select('name status progress deadline startDate ownerId priority').lean(),
        ]);

        const taskStats = {
            total: allTasks.length,
            completed: allTasks.filter(t => t.status === 'done').length,
            completedOnTime: allTasks.filter(t => t.completedOnTime === true).length,
            completedLate: allTasks.filter(t => t.status === 'done' && t.completedOnTime === false).length,
            pending: allTasks.filter(t => t.status !== 'done').length,
            overdue: allTasks.filter(t =>
                t.status !== 'done' && t.dueDate && new Date(t.dueDate) < new Date()
            ).length,
        };

        const projectsWithRole = projects.map(p => ({
            _id: p._id,
            name: p.name,
            status: p.status,
            progress: p.progress,
            deadline: p.deadline,
            startDate: p.startDate,
            priority: p.priority,
            role: p.ownerId?.toString() === id ? 'owner' : 'member',
        }));

        res.json({ taskStats, projects: projectsWithRole });
    } catch (err) { next(err); }
};
