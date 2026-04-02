'use strict';


const { createNotification } = require('../utils/notify');

exports.getExpenses = async (req, res, next) => {
    try {
        const Expense = req.tenantDb.model('Expense');
        const { status, employeeId, projectId, clientId } = req.query;
        const filter = {};

        if (req.user.role === 'employee') filter.employeeId = req.user._id;
        else if (employeeId) filter.employeeId = employeeId;

        if (status) filter.status = status;
        if (projectId) filter.projectId = projectId;
        if (clientId) filter.clientId = clientId;

        const expenses = await Expense.find(filter)
            .populate('employeeId', 'name email department')
            .populate('reviewedBy', 'name')
            .populate('projectId', 'name')
            .populate('clientId', 'name company')
            .sort({ createdAt: -1 }).lean();

        const totalAmount = expenses.reduce((s, e) => s + (e.amount || 0), 0);
        res.json({ success: true, expenses, totalAmount });
    } catch (err) { next(err); }
};

const CategorizationService = require('../services/finance/CategorizationService');

exports.createExpense = async (req, res, next) => {
    try {
        const Expense = req.tenantDb.model('Expense');
        const expenseData = {
            ...req.body,
            employeeId: req.user._id,
            companyId: req.company._id
        };

        // Validation
        if (!expenseData.title || !expenseData.amount || !expenseData.date) {
            return res.status(400).json({ error: 'Title, amount, and date are required' });
        }
        
        const amount = parseFloat(expenseData.amount);
        if (isNaN(amount) || amount <= 0) {
            return res.status(400).json({ error: 'Amount must be a positive number' });
        }
        expenseData.amount = amount;

        // Auto-categorization logic
        if (!expenseData.category || expenseData.category === 'other') {
            const suggested = CategorizationService.suggestCategory(expenseData.title);
            if (suggested) expenseData.category = suggested;
        }

        const expense = await Expense.create(expenseData);
        res.status(201).json({ success: true, expense });
    } catch (err) { next(err); }
};

exports.reviewExpense = async (req, res, next) => {
    try {
        const Expense = req.tenantDb.model('Expense');
        const { status, reviewNote } = req.body;
        if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid status' });

        const expense = await Expense.findByIdAndUpdate(
            req.params.id,
            { status, reviewedBy: req.user._id, reviewedAt: new Date(), reviewNote },
            { new: true }
        ).populate('employeeId', 'name email').lean();

        if (!expense) return res.status(404).json({ error: 'Not found' });

        // Notify employee
        try {
            await createNotification({
                userId: expense.employeeId._id,
                type: 'alert',
                title: `Expense ${status === 'approved' ? 'Approved ✅' : 'Rejected ❌'}`,
                message: `Your expense claim "${expense.title}" (₹${expense.amount}) was ${status}.`,
                actionUrl: '/dashboard/expenses',
                io: require('../sockets').getIo(),
            });
        } catch (e) { /* swallow */ }

        res.json({ success: true, expense });
    } catch (err) { next(err); }
};

exports.deleteExpense = async (req, res, next) => {
    try {
        const Expense = req.tenantDb.model('Expense');
        const expense = await Expense.findById(req.params.id);
        if (!expense) return res.status(404).json({ error: 'Not found' });

        if (expense.employeeId.toString() !== req.user._id.toString() && !['admin', 'hr'].includes(req.user.role)) {
            return res.status(403).json({ error: 'Not authorized' });
        }

        await expense.deleteOne();
        res.json({ success: true, message: 'Deleted' });
    } catch (err) { next(err); }
};

exports.uploadReceipt = async (req, res) => {
    if (!req.storageResult) {
        return res.status(400).json({ error: 'No file uploaded or upload failed' });
    }
    res.json({
        success: true,
        fileUrl: req.storageResult.fileUrl,
        storageType: req.storageResult.storageType,
        fileId: req.storageResult.fileId
    });
};
