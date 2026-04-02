const AutomationService = require('../services/automation.service');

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

        // Trigger goal assignment notification
        if (goal.ownerId && goal.ownerId.toString() !== req.user._id.toString()) {
            await AutomationService.trigger('goal_assigned', {
                userId: goal.ownerId,
                metadata: {
                    goalTitle: goal.title,
                    motivation: goal.motivation,
                    celebration: goal.celebration,
                    difficulty: goal.difficulty,
                    dueDate: goal.dueDate ? new Date(goal.dueDate).toLocaleDateString() : 'Ongoing',
                    assignedBy: req.user.name
                },
                relatedItem: {
                    itemType: 'Goal',
                    itemId: goal._id
                }
            }, req.tenantDb);
        }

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
        const oldGoal = await Goal.findById(req.params.id);
        if (!oldGoal) return res.status(404).json({ error: 'Goal not found' });

        const goal = await Goal.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true })
            .populate('ownerId assignedTo', 'name email photoUrl').lean();

        // If owner changed, notify the new owner
        if (req.body.ownerId && req.body.ownerId.toString() !== oldGoal.ownerId.toString()) {
            await AutomationService.trigger('goal_assigned', {
                userId: req.body.ownerId,
                metadata: {
                    goalTitle: goal.title,
                    motivation: goal.motivation,
                    celebration: goal.celebration,
                    difficulty: goal.difficulty,
                    dueDate: goal.dueDate ? new Date(goal.dueDate).toLocaleDateString() : 'Ongoing',
                    assignedBy: req.user.name
                },
                relatedItem: {
                    itemType: 'Goal',
                    itemId: goal._id
                }
            }, req.tenantDb);
        }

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
