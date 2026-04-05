'use strict';
const TenantPaymentService = require('../services/finance/TenantPaymentService');
const PayoutService = require('../services/finance/PayoutService');
const BankVerificationService = require('../services/finance/BankVerificationService');
const ReminderService = require('../services/finance/ReminderService');
const PDFService = require('../services/finance/PDFService');
const AutomationService = require('../services/automation.service');

exports.getConfig = async (req, res, next) => {
    try {
        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        const config = await CompanyConfig.findOne();

        // Strip out the secure secrets entirely from GET response
        let publicConfig = { activeProvider: 'manual' };
        if (config?.tenantPaymentConfig) {
            publicConfig.activeProvider = config.tenantPaymentConfig.activeProvider;
            publicConfig.razorpay = { keyId: config.tenantPaymentConfig.razorpay?.keyId };
            publicConfig.stripe = { publicKey: config.tenantPaymentConfig.stripe?.publicKey };
            publicConfig.reminderSettings = config.tenantPaymentConfig.reminderSettings || { enabled: false, schedule: [3, 1, -7] };
        }

        res.json({ success: true, paymentConfig: publicConfig });
    } catch (err) { next(err); }
};

exports.updateConfig = async (req, res, next) => {
    try {
        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        const config = await CompanyConfig.findOne();
        if (config && req.body.tenantPaymentConfig) {
            const newConfig = req.body.tenantPaymentConfig;

            // Granular update to preserve existing secrets if not provided
            if (newConfig.activeProvider) {
                config.tenantPaymentConfig.activeProvider = newConfig.activeProvider;
            }
            if (newConfig.razorpay) {
                Object.assign(config.tenantPaymentConfig.razorpay, newConfig.razorpay);
            }
            if (newConfig.stripe) {
                Object.assign(config.tenantPaymentConfig.stripe, newConfig.stripe);
            }
            if (newConfig.reminderSettings) {
                Object.assign(config.tenantPaymentConfig.reminderSettings, newConfig.reminderSettings);
            }

            // Mark modified for deep objects if necessary (though Object.assign on subdocs usually works)
            config.markModified('tenantPaymentConfig');
            await config.save();

            await AutomationService.trigger({
                eventType: 'finance_config_updated',
                triggeredBy: req.user._id,
                description: 'Finance and payment settings were updated.',
                metadata: { provider: config.tenantPaymentConfig.activeProvider }
            }, req.tenantDb);
        }
        res.json({ success: true, message: 'Finance configuration updated securely' });
    } catch (err) { next(err); }
};

exports.generateInvoicePaymentLink = async (req, res, next) => {
    try {
        if (!req.params.id) return res.status(400).json({ error: 'Invoice ID required' });
        const Invoice = req.tenantDb.model('Invoice');
        const invoice = await Invoice.findById(req.params.id);

        if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
        if (invoice.status === 'paid') return res.status(400).json({ error: 'Invoice already paid' });

        const provider = await TenantPaymentService.getActiveProvider(req.tenantDb);
        const linkData = await provider.generatePaymentLink({
            amount: invoice.totalAmount,
            currency: 'INR',
            description: `Payment for Invoice ${invoice.invoiceNumber}`,
            referenceId: invoice._id.toString(),
            customerInfo: { name: invoice.clientName || 'Valued Client' }
        });

        invoice.paymentDetails = {
            paymentLink: linkData.paymentLinkUrl,
            gatewayOrderId: linkData.providerOrderId,
            provider: linkData.providerName,
            paidAt: null
        };
        await invoice.save();

        res.json({ success: true, linkData, message: 'Payment link generated successfully' });
    } catch (err) { next(err); }
};

exports.downloadInvoicePDF = async (req, res, next) => {
    try {
        if (!req.params.id) return res.status(400).json({ error: 'Invoice ID required' });

        const Invoice = req.tenantDb.model('Invoice');
        const CompanyConfig = req.tenantDb.model('CompanyConfig');

        const [invoice, company] = await Promise.all([
            Invoice.findById(req.params.id),
            CompanyConfig.findOne()
        ]);

        if (!invoice) return res.status(404).json({ error: 'Invoice not found' });
        if (!company) return res.status(404).json({ error: 'Company configuration not found' });

        const pdfBuffer = await PDFService.generateInvoicePDF(invoice, company);

        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename=Invoice-${invoice.invoiceNumber}.pdf`,
            'Content-Length': pdfBuffer.length
        });

        res.send(pdfBuffer);
    } catch (err) { next(err); }
};

exports.initiateSalaryPayout = async (req, res, next) => {
    try {
        if (!req.params.id) return res.status(400).json({ error: 'Salary ID required' });
        const result = await PayoutService.initiateSalaryPayout(req.tenantDb, req.params.id);

        await AutomationService.trigger({
            eventType: 'salary_payout_initiated',
            triggeredBy: req.user._id,
            relatedItem: { itemId: req.params.id, itemModel: 'Salary' },
            description: `Salary payout initiated for record ${req.params.id}.`
        }, req.tenantDb);

        res.json(result);
    } catch (err) { next(err); }
};

exports.verifyBankAccount = async (req, res, next) => {
    try {
        // Can be an employee verifying their own account or Admin verifying on behalf
        const userIdToVerify = req.body.userId || req.user._id;
        const result = await BankVerificationService.verifyEmployeeAccount(req.tenantDb, userIdToVerify);
        res.json(result);
    } catch (err) { next(err); }
};

exports.triggerReminders = async (req, res, next) => {
    try {
        const result = await ReminderService.processReminders(req.tenantDb);
        res.json(result);
    } catch (err) { next(err); }
};

exports.getTransactions = async (req, res, next) => {
    try {
        const TenantTransaction = req.tenantDb.model('TenantTransaction');
        const { type, status, page = 1, limit = 20 } = req.query;
        const query = {};
        if (type) query.type = type;
        if (status) query.status = status;

        const skip = (Number(page) - 1) * Number(limit);
        const [transactions, total] = await Promise.all([
            TenantTransaction.find(query)
                .populate('userId', 'name email')
                .populate('clientId', 'name email company')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(Number(limit))
                .lean(),
            TenantTransaction.countDocuments(query)
        ]);

        res.json({ success: true, transactions, total, page: Number(page), totalPages: Math.ceil(total / limit) });
    } catch (err) { next(err); }
};

exports.getDashboardStats = async (req, res, next) => {
    try {
        const Invoice = req.tenantDb.model('Invoice');
        const Salary = req.tenantDb.model('Salary');
        const Expense = req.tenantDb.model('Expense');
        const User = req.tenantDb.model('User');

        const [revenueRes, salaryRes, expenseRes, pendingInvoices, unverifiedBanks] = await Promise.all([
            Invoice.aggregate([
                { $match: { status: 'paid' } },
                { $group: { _id: null, total: { $sum: '$totalAmount' } } }
            ]),
            Salary.aggregate([
                { $match: { status: 'paid' } },
                { $group: { _id: null, total: { $sum: '$netSalary' } } }
            ]),
            Expense.aggregate([
                { $match: { status: 'approved' } },
                { $group: { _id: null, total: { $sum: '$amount' } } }
            ]),
            Invoice.countDocuments({ status: { $in: ['sent', 'overdue'] } }),
            User.countDocuments({ 'bankDetails.verificationStatus': { $ne: 'verified' }, role: { $ne: 'client' } })
        ]);

        const totalRevenue = revenueRes[0]?.total || 0;
        const totalPayouts = (salaryRes[0]?.total || 0) + (expenseRes[0]?.total || 0);

        res.json({
            success: true,
            stats: {
                totalRevenue,
                totalPayouts,
                pendingInvoices,
                unverifiedBanks,
                netBalance: totalRevenue - totalPayouts
            }
        });
    } catch (err) { next(err); }
};
