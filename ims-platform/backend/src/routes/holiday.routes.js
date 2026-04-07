'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireHR } = require('../middleware/rbac');
const Holiday = require('../models/Holiday');

// Get all holidays (all authenticated users)
router.get('/', protect, async (req, res, next) => {
    try {
        const Holiday = req.tenantDb.model('Holiday');
        const { year } = req.query;
        const filter = {};
        if (year) filter.year = Number(year);
        const holidays = await Holiday.find(filter).sort({ date: 1 }).lean();
        res.json({ holidays });
    } catch (err) { next(err); }
});

// Create a holiday (admin / hr only)
router.post('/', protect, requireHR, async (req, res, next) => {
    try {
        const Holiday = req.tenantDb.model('Holiday');
        const { name, date, type, description } = req.body;
        if (!name || !date) return res.status(400).json({ error: 'Name and date are required' });
        const year = Number(date.slice(0, 4));
        const holiday = await Holiday.create({ name, date, type, description, year });
        res.status(201).json({ holiday });
    } catch (err) { next(err); }
});

// Update a holiday (admin / hr only)
router.put('/:id', protect, requireHR, async (req, res, next) => {
    try {
        const Holiday = req.tenantDb.model('Holiday');
        const { name, date, type, description } = req.body;
        const update = { name, date, type, description };
        if (date) update.year = Number(date.slice(0, 4));
        const holiday = await Holiday.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true }).lean();
        if (!holiday) return res.status(404).json({ error: 'Holiday not found' });
        res.json({ holiday });
    } catch (err) { next(err); }
});

// Delete a holiday (admin / hr only)
router.delete('/:id', protect, requireHR, async (req, res, next) => {
    try {
        const Holiday = req.tenantDb.model('Holiday');
        const holiday = await Holiday.findByIdAndDelete(req.params.id);
        if (!holiday) return res.status(404).json({ error: 'Holiday not found' });
        res.json({ message: 'Holiday deleted' });
    } catch (err) { next(err); }
});

module.exports = router;
