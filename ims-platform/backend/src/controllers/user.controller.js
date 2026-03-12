'use strict';

const { logAction } = require('../middleware/audit');
const { deleteFromCloudinary } = require('../config/cloudinary');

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
        await User.findByIdAndUpdate(id, { deletedAt: new Date(), isActive: false });
        await logAction(req.user._id, 'DELETE_USER', 'user', id, {}, req);
        res.json({ message: 'User deleted successfully' });
    } catch (err) { next(err); }
};

exports.updatePhoto = async (req, res, next) => {
    try {
        const User = req.tenantDb.model('User');
        if (!req.cloudinaryResult) {
            return res.status(400).json({ error: 'Photo upload failed' });
        }
        const user = await User.findByIdAndUpdate(
            req.params.id,
            { photoUrl: req.cloudinaryResult.secure_url },
            { new: true }
        ).lean();
        res.json({ user, photoUrl: req.cloudinaryResult.secure_url });
    } catch (err) { next(err); }
};

exports.getProfileStats = async (req, res, next) => {
    try {
        const { id } = req.params;
        const Task = req.tenantDb.model('Task');
        const Project = req.tenantDb.model('Project');
        const mongoose = require('mongoose');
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
