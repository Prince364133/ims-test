'use strict';

exports.getGoals = async (req, res, next) => {
    try {
        const Goal = req.tenantDb.model('Goal');
        const goals = await Goal.find({})
            .populate('ownerId', 'name email photoUrl')
            .populate('assignedTo', 'name email photoUrl')
            .sort({ createdAt: -1 }).lean();
        res.json({ goals });
    } catch (err) { next(err); }
};

exports.createGoal = async (req, res, next) => {
    try {
        const Goal = req.tenantDb.model('Goal');
        const goalData = { ...req.body };
        if (!goalData.ownerId) goalData.ownerId = req.user._id;
        const goal = await Goal.create(goalData);
        res.status(201).json({ goal });
    } catch (err) { next(err); }
};

exports.getGoalById = async (req, res, next) => {
    try {
        const Goal = req.tenantDb.model('Goal');
        const goal = await Goal.findById(req.params.id)
            .populate('ownerId assignedTo', 'name email photoUrl').lean();
        if (!goal) return res.status(404).json({ error: 'Goal not found' });
        res.json({ goal });
    } catch (err) { next(err); }
};

exports.updateGoal = async (req, res, next) => {
    try {
        const Goal = req.tenantDb.model('Goal');
        const goal = await Goal.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
            .populate('ownerId assignedTo', 'name email photoUrl').lean();
        if (!goal) return res.status(404).json({ error: 'Goal not found' });
        res.json({ goal });
    } catch (err) { next(err); }
};

exports.deleteGoal = async (req, res, next) => {
    try {
        const Goal = req.tenantDb.model('Goal');
        await Goal.findByIdAndUpdate(req.params.id, { deletedAt: new Date() });
        res.json({ message: 'Goal deleted' });
    } catch (err) { next(err); }
};
