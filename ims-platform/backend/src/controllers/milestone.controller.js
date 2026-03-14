'use strict';

const InvoiceService = require('../services/finance/InvoiceService');

exports.getMilestones = async (req, res, next) => {
    try {
        const Milestone = req.tenantDb.model('Milestone');
        const Project = req.tenantDb.model('Project');
        const { projectId } = req.params;

        const p = await Project.findById(projectId);
        if (!p) return res.status(404).json({ error: 'Project not found' });

        // Authorization check
        const isMember = p.memberIds?.some(m => m.toString() === req.user._id.toString());
        const isClient = p.clientIds?.some(m => m.toString() === req.user._id.toString());
        const isAdmin = ['admin', 'manager', 'hr'].includes(req.user.role);

        if (!isAdmin && !isMember && !isClient) {
            return res.status(403).json({ error: 'Not authorized for this project' });
        }

        const milestones = await Milestone.find({ projectId }).sort('order dueDate');
        res.json({ milestones });
    } catch (error) { next(error); }
};

exports.createMilestone = async (req, res, next) => {
    try {
        const Milestone = req.tenantDb.model('Milestone');
        const Project = req.tenantDb.model('Project');
        const { projectId } = req.params;

        const p = await Project.findById(projectId);
        if (!p) return res.status(404).json({ error: 'Project not found' });

        if (!['admin', 'manager'].includes(req.user.role)) {
            return res.status(403).json({ error: 'Not authorized' });
        }

        const milestone = await Milestone.create({
            ...req.body,
            projectId: p._id,
            createdBy: req.user._id
        });

        res.status(201).json({ milestone });
    } catch (error) { next(error); }
};

exports.toggleMilestone = async (req, res, next) => {
    try {
        const Milestone = req.tenantDb.model('Milestone');
        const Project = req.tenantDb.model('Project');
        const milestone = await Milestone.findById(req.params.id);
        if (!milestone) return res.status(404).json({ error: 'Milestone not found' });

        const p = await Project.findById(milestone.projectId);
        if (!['admin', 'manager'].includes(req.user.role)) {
            return res.status(403).json({ error: 'Not authorized' });
        }

        milestone.completed = !milestone.completed;
        milestone.completedAt = milestone.completed ? new Date() : null;
        milestone.completedBy = milestone.completed ? req.user._id : null;

        // Auto-Invoice Logic
        let invoice = null;
        if (milestone.completed && milestone.autoInvoice && !milestone.invoiceId) {
            invoice = await InvoiceService.generateFromMilestone(milestone, p, req.tenantDb, req.user);
        }

        await milestone.save();

        res.json({ milestone, invoice });
    } catch (error) { next(error); }
};

exports.deleteMilestone = async (req, res, next) => {
    try {
        const Milestone = req.tenantDb.model('Milestone');
        const milestone = await Milestone.findById(req.params.id);
        if (!milestone) return res.status(404).json({ error: 'Milestone not found' });

        if (!['admin', 'manager'].includes(req.user.role)) {
            return res.status(403).json({ error: 'Only managers or admins can delete milestones' });
        }

        await Milestone.findByIdAndDelete(req.params.id);
        res.json({ success: true });
    } catch (error) { next(error); }
};

exports.updateMilestone = async (req, res, next) => {
    try {
        const Milestone = req.tenantDb.model('Milestone');
        const milestone = await Milestone.findById(req.params.id);
        if (!milestone) return res.status(404).json({ error: 'Milestone not found' });

        if (!['admin', 'manager'].includes(req.user.role)) {
            return res.status(403).json({ error: 'Not authorized' });
        }

        const updatedMilestone = await Milestone.findByIdAndUpdate(
            req.params.id,
            { $set: req.body },
            { new: true, runValidators: true }
        );

        res.json({ milestone: updatedMilestone });
    } catch (error) { next(error); }
};
