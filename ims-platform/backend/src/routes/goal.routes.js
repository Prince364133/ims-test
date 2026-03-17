'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireManager } = require('../middleware/rbac');
const ctrl = require('../controllers/goal.controller');

router.get('/', protect, ctrl.getGoals);
router.post('/', protect, requireManager, ctrl.createGoal);
router.get('/:id', protect, ctrl.getGoalById);
router.put('/:id', protect, requireManager, ctrl.updateGoal);
router.delete('/:id', protect, requireManager, ctrl.deleteGoal);

module.exports = router;
