'use strict';

const EmailService = require('../services/email.service');
const { logAction } = require('../middleware/audit');
const AutomationService = require('../services/automation.service');

exports.getTasks = async (req, res, next) => {
    try {
        const Task = req.tenantDb.model('Task');
        const { projectId, assigneeId, status, page = 1, limit = 100 } = req.query;
        const query = {};
        if (projectId) query.projectId = projectId;
        if (assigneeId) query.assigneeId = assigneeId;
        if (status) query.status = status;
        if (req.user.role === 'employee') query.assigneeId = req.user._id;

        const skip = (Number(page) - 1) * Number(limit);
        const [tasks, total] = await Promise.all([
            Task.find(query)
                .populate('assigneeId', 'name email photoUrl')
                .populate('projectId', 'name status')
                .sort({ dueDate: 1, createdAt: -1 })
                .skip(skip).limit(Number(limit)).lean(),
            Task.countDocuments(query),
        ]);
        res.json({ tasks, total });
    } catch (err) { next(err); }
};

exports.createTask = async (req, res, next) => {
    try {
        const Task = req.tenantDb.model('Task');
        const Project = req.tenantDb.model('Project');

        const body = { ...req.body, createdBy: req.user._id };

        // Auto-calculate estimatedHours from now → dueDate if dueDate provided
        if (body.dueDate && !body.estimatedHours) {
            const now = new Date();
            const due = new Date(body.dueDate);
            const diffMs = due.getTime() - now.getTime();
            body.estimatedHours = diffMs > 0 ? Math.round(diffMs / (1000 * 60 * 60)) : 0;
        }

        const task = await Task.create(body);
        await logAction(req.user._id, 'CREATE_TASK', 'task', task._id, { title: task.title }, req);

        let notificationResult = null;
        if (task.assigneeId && task.assigneeId.toString() !== req.user._id.toString()) {
            const project = task.projectId ? await Project.findById(task.projectId).select('name') : null;
            const triggerResult = await AutomationService.trigger({
                eventType: 'task_assigned',
                triggeredBy: req.user._id,
                targetUser: task.assigneeId,
                relatedItem: { itemId: task._id, itemModel: 'Task' },
                description: `You were assigned to task: ${task.title}`,
                sendEmailNotification: req.body.sendEmailNotification !== false,
                metadata: { 
                    taskName: task.title, 
                    projectName: project ? project.name : 'Personal',
                    priority: task.priority || 'medium',
                    dueDate: task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date',
                    description: task.description || 'No description provided.',
                    assignedBy: req.user.name || 'System'
                }
            }, req.tenantDb);
            notificationResult = triggerResult?.notificationResult;
        }

        if (task.projectId) {
            await updateProjectProgress(task.projectId, req.tenantDb);
        }

        const populatedTask = await Task.findById(task._id)
            .populate('assigneeId', 'name email photoUrl')
            .populate('projectId', 'name status memberIds description progress').lean();

        res.status(201).json({ 
            success: true, 
            task: populatedTask,
            notificationResult 
        });
    } catch (err) { next(err); }
};

exports.getTaskById = async (req, res, next) => {
    try {
        const Task = req.tenantDb.model('Task');
        const Document = req.tenantDb.model('Document');
        
        const task = await Task.findById(req.params.id)
            .populate('assigneeId', 'name email photoUrl')
            .populate('projectId', 'name status memberIds description progress').lean();
            
        if (!task) return res.status(404).json({ error: 'Task not found' });
        
        // Fetch attachments
        const attachments = await Document.find({ relatedId: task._id, relatedModel: 'Task' }).lean();
        task.attachments = attachments || [];
        
        res.json({ task });
    } catch (err) { next(err); }
};

exports.updateTask = async (req, res, next) => {
    try {
        const Task = req.tenantDb.model('Task');
        const Project = req.tenantDb.model('Project');
        const oldTask = await Task.findById(req.params.id);
        if (!oldTask) return res.status(404).json({ error: 'Task not found' });

        // IDOR Check: Only admin, creator, or assignee can update
        const isAdmin = req.user.role === 'admin';
        const isCreator = oldTask.createdBy?.toString() === req.user._id.toString();
        const isAssignee = oldTask.assigneeId?.toString() === req.user._id.toString();

        if (!isAdmin && !isCreator && !isAssignee) {
            return res.status(403).json({ error: 'Access denied. You do not have permission to edit this task.' });
        }

        const task = await Task.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }).lean();
        await logAction(req.user._id, 'UPDATE_TASK', 'task', task._id, {}, req);

        // Trigger reassignment automation
        let notificationResult = null;
        if (req.body.assigneeId && req.body.assigneeId !== oldTask.assigneeId?.toString()) {
            const project = task.projectId ? await Project.findById(task.projectId).select('name') : null;
            const triggerResult = await AutomationService.trigger({
                eventType: 'task_assigned',
                triggeredBy: req.user._id,
                targetUser: req.body.assigneeId,
                relatedItem: { itemId: task._id, itemModel: 'Task' },
                description: `You were reassigned to task: ${task.title}`,
                sendEmailNotification: req.body.sendEmailNotification !== false, 
                metadata: { 
                    taskName: task.title, 
                    projectName: project ? project.name : (task.projectId ? 'Loading...' : 'Personal'),
                    priority: task.priority || 'medium',
                    dueDate: task.dueDate ? new Date(task.dueDate).toLocaleDateString() : 'No due date',
                    description: task.description || 'No description provided.',
                    assignedBy: req.user.name || 'System'
                }
            }, req.tenantDb);
            notificationResult = triggerResult?.notificationResult;
        }

        // ── Award +1 point on task completion ─────────────────────────────────────
        if (req.body.status === 'done' && oldTask.status !== 'done') {
            const now = new Date();
            const isOnTime = oldTask.dueDate ? now <= new Date(oldTask.dueDate) : true;
            
            // Update task with completion metadata
            await Task.findByIdAndUpdate(req.params.id, {
                completedOnTime: isOnTime,
                completedAt: now,
            });

            // Award +1 point to assignee for completing the task (always, not just on-time)
            const freshTask = await Task.findById(req.params.id);
            if (!freshTask.pointAwarded && oldTask.assigneeId) {
                const User = req.tenantDb.model('User');
                const assignee = await User.findById(oldTask.assigneeId);
                if (assignee) {
                    const newScore = Math.min((assignee.performanceScore || 100) + 1, 500);
                    await User.findByIdAndUpdate(oldTask.assigneeId, { performanceScore: newScore });
                    await Task.findByIdAndUpdate(req.params.id, { pointAwarded: true });
                }
            }

            await AutomationService.trigger({
                eventType: 'task_completed',
                triggeredBy: req.user._id,
                relatedItem: { itemId: task._id, itemModel: 'Task' },
                description: `Task "${task.title}" has been completed! +1 achievement point awarded.`,
                metadata: { taskName: task.title, completedOnTime: isOnTime }
            }, req.tenantDb);

            // ── Auto-Log Time on Completion ──────────────────────────────────
            if (oldTask.assigneeId && (oldTask.estimatedHours || 0) > 0) {
                const TimeLog = req.tenantDb.model('TimeLog');
                // Check if a log already exists for this task + user to avoid duplicates
                const existingLog = await TimeLog.findOne({ 
                    userId: oldTask.assigneeId, 
                    taskId: oldTask._id,
                    description: { $regex: /Auto-logged/ }
                });

                if (!existingLog) {
                    const hours = oldTask.estimatedHours;
                    const end = new Date();
                    const start = new Date(end.getTime() - (hours * 3600000));
                    
                    await TimeLog.create({
                        userId: oldTask.assigneeId,
                        projectId: oldTask.projectId,
                        taskId: oldTask._id,
                        description: `Auto-logged on task completion (Estimated: ${hours}h)`,
                        startTime: start,
                        endTime: end,
                        durationMinutes: Math.round(hours * 60),
                        date: start.toISOString().split('T')[0],
                        status: 'stopped',
                    });
                }
            }
        }

        if (task.projectId) {
            await updateProjectProgress(task.projectId, req.tenantDb);
        }

        const populatedTask = await Task.findById(task._id)
            .populate('assigneeId', 'name email photoUrl')
            .populate('projectId', 'name status memberIds description progress').lean();

        res.json({ 
            success: true, 
            task: populatedTask,
            notificationResult
        });
    } catch (err) { next(err); }
};

exports.deleteTask = async (req, res, next) => {
    try {
        const Task = req.tenantDb.model('Task');
        const task = await Task.findByIdAndUpdate(req.params.id, { deletedAt: new Date() });
        if (task && task.projectId) {
            await updateProjectProgress(task.projectId, req.tenantDb);
        }
        await logAction(req.user._id, 'DELETE_TASK', 'task', req.params.id, {}, req);
        res.json({ message: 'Task deleted' });
    } catch (err) { next(err); }
};

const updateProjectProgress = async (projectId, tenantDb) => {
    if (!projectId || !tenantDb) return;
    try {
        const Task = tenantDb.model('Task');
        const Project = tenantDb.model('Project');
        const stats = await Task.aggregate([
            { $match: { projectId: new (require('mongoose').Types.ObjectId)(String(projectId)), deletedAt: null } },
            {
                $group: {
                    _id: null,
                    total: { $sum: 1 },
                    completed: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } }
                }
            }
        ]);
        const total = stats[0]?.total || 0;
        const completed = stats[0]?.completed || 0;
        const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
        await Project.findByIdAndUpdate(projectId, { progress });
    } catch (err) {
        console.error('Error updating project progress:', err.message);
    }
};

module.exports = exports;
