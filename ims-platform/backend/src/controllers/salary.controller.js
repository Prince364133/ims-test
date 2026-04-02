'use strict';

const AnalyticsService = require('../services/analytics.service');
const EmailService = require('../services/email.service');

exports.getSalaries = async (req, res, next) => {
    try {
        const Salary = req.tenantDb.model('Salary');
        const { month, status, employeeId } = req.query;
        const query = { companyId: req.company._id };

        if (month) query.month = month;
        if (status) query.status = status;
        if (employeeId) query.employeeId = employeeId;

        const salaries = await Salary.find(query)
            .populate('employeeId', 'name email employeeId department position')
            .populate('generatedBy', 'name email')
            .sort({ month: -1, createdAt: -1 }).lean();
        res.json({ success: true, salaries });
    } catch (err) { next(err); }
};

exports.hrApproveSalary = async (req, res, next) => {
    try {
        const Salary = req.tenantDb.model('Salary');
        const { deductions, bonuses, notes } = req.body;
        const salary = await Salary.findOne({ _id: req.params.id, companyId: req.company._id }).populate('employeeId');
        if (!salary) return res.status(404).json({ error: 'Salary record not found' });
        
        if (['paid', 'approved'].includes(salary.status)) {
            return res.status(400).json({ error: `Cannot review salary in '${salary.status}' status` });
        }

        const base = salary.baseSalary || salary.employeeId?.salary || 0;
        const netSalary = Math.max(0, base - (deductions || 0) + (bonuses || 0));

        salary.status = 'hr_approved';
        salary.deductions = deductions || 0;
        salary.bonuses = bonuses || 0;
        salary.netSalary = netSalary;
        salary.notes = notes;
        await salary.save();

        res.json({ success: true, salary });
    } catch (err) { next(err); }
};

exports.getMySalaries = async (req, res, next) => {
    try {
        const Salary = req.tenantDb.model('Salary');
        const salaries = await Salary.find({
            employeeId: req.user._id,
            companyId: req.company._id
        }).sort({ month: -1 }).lean();
        res.json({ success: true, salaries });
    } catch (err) { next(err); }
};

exports.getSalaryPreview = async (req, res, next) => {
    try {
        const { employeeId, month } = req.query;
        if (!employeeId || !month) {
            return res.status(400).json({ error: 'employeeId and month are required' });
        }
        const PayrollService = require('../services/hr/payroll.service');
        const preview = await PayrollService.calculateMonthlySalary(employeeId, month, req.tenantDb);
        res.json({ success: true, preview });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

exports.generateSalary = async (req, res, next) => {
    try {
        const Salary = req.tenantDb.model('Salary');
        const { 
            employeeId, month, baseSalary, deductions = 0, bonuses = 0, notes, 
            totalDays, presentDays, halfDays, absentDays, paidLeaves, unpaidLeaves, perDaySalary 
        } = req.body;

        if (!employeeId || !month || !baseSalary) {
            return res.status(400).json({ error: 'employeeId, month, and baseSalary are required' });
        }

        const existing = await Salary.findOne({ employeeId, month, companyId: req.company._id });
        if (existing && ['paid', 'approved'].includes(existing.status)) {
            return res.status(400).json({ error: `Salary for this month is already ${existing.status} and cannot be regenerated.` });
        }

        const netSalary = Math.max(0, Number(baseSalary) - Number(deductions) + Number(bonuses));
        const salary = await Salary.findOneAndUpdate(
            { employeeId, month, companyId: req.company._id },
            { 
                baseSalary, deductions, bonuses, netSalary, notes, generatedBy: req.user._id, status: 'pending',
                totalDays, presentDays, halfDays, absentDays, paidLeaves, unpaidLeaves, perDaySalary
            },
            { upsert: true, new: true, runValidators: true }
        ).populate('employeeId', 'name email').lean();

        const AutomationService = require('../services/automation.service');
        await AutomationService.trigger({
            eventType: 'salary_generated',
            triggeredBy: req.user._id,
            targetUser: employeeId,
            relatedItem: { itemId: salary._id, itemModel: 'Salary' },
            description: `Salary for ${month} has been generated. Net Payable: ₹${netSalary.toLocaleString()}`,
            metadata: { month, netSalary }
        }, req.tenantDb);

        res.status(201).json({ success: true, salary });
    } catch (err) { next(err); }
};

exports.approveSalary = async (req, res, next) => {
    try {
        const Salary = req.tenantDb.model('Salary');
        const salary = await Salary.findOneAndUpdate(
            { _id: req.params.id, companyId: req.company._id },
            { status: 'approved' },
            { new: true }
        ).lean();
        if (!salary) return res.status(404).json({ error: 'Salary record not found' });
        res.json({ success: true, salary });
    } catch (err) { next(err); }
};

exports.markPaid = async (req, res, next) => {
    try {
        const Salary = req.tenantDb.model('Salary');
        const salary = await Salary.findOneAndUpdate(
            { _id: req.params.id, companyId: req.company._id },
            { status: 'paid', paidAt: new Date() },
            { new: true }
        ).populate('employeeId', 'name email').lean();

        if (!salary) return res.status(404).json({ error: 'Salary record not found' });

        // Generate and email Payslip
        try {
            await EmailService.sendEmail(salary.employeeId.email, 'Payslip Generated', 'salary_generated', {
                employeeName: salary.employeeId.name,
                month: salary.month,
                netSalary: salary.netSalary,
                dashboardUrl: process.env.CLIENT_URL || 'http://localhost:3000'
            }, req.tenantDb);
        } catch (emailErr) {
            console.error('Failed to send payslip email:', emailErr);
        }

        res.json({ success: true, salary });
    } catch (err) { next(err); }
};

exports.initiateSalaryPayout = async (req, res, next) => {
    try {
        const PayoutService = require('../services/finance/PayoutService');
        const result = await PayoutService.initiateSalaryPayout(req.tenantDb, req.params.id);
        res.json(result);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};
