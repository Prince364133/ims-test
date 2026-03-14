'use strict';

class FinancialAnalyticsService {
    /**
     * Generates a Profit & Loss (P&L) Report for a specific period.
     */
    static async getPLReport(tenantDb, startDate, endDate) {
        const Invoice = tenantDb.model('Invoice');
        const Expense = tenantDb.model('Expense');
        const Salary = tenantDb.model('Salary');

        const invoiceQuery = {
            issueDate: { $gte: new Date(startDate), $lte: new Date(endDate) }
        };

        const expenseQuery = {
            date: { $gte: new Date(startDate), $lte: new Date(endDate) }
        };

        // 1. Calculate Revenue (Sum of Paid Invoices)
        const revenueData = await Invoice.aggregate([
            { $match: { ...invoiceQuery, status: 'paid' } },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
        ]);
        const totalRevenue = revenueData[0]?.total || 0;

        // 2. Calculate Operating Expenses (Sum of Approved Expenses)
        const expenseData = await Expense.aggregate([
            { $match: { ...expenseQuery, status: 'approved' } },
            { $group: { _id: '$category', total: { $sum: '$amount' } } }
        ]);
        const totalExpenses = expenseData.reduce((sum, item) => sum + item.total, 0);

        // 3. Calculate Payroll (Sum of Paid Salaries)
        const salaryData = await Salary.aggregate([
            {
                $match: {
                    paidAt: { $gte: new Date(startDate), $lte: new Date(endDate) },
                    status: 'paid'
                }
            },
            { $group: { _id: null, total: { $sum: '$netSalary' } } }
        ]);
        const totalPayroll = salaryData[0]?.total || 0;

        const netProfit = totalRevenue - totalExpenses - totalPayroll;

        return {
            period: { startDate, endDate },
            revenue: totalRevenue,
            expenses: {
                operating: totalExpenses,
                payroll: totalPayroll,
                total: totalExpenses + totalPayroll
            },
            netProfit,
            margin: totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0,
            expenseBreakdown: expenseData
        };
    }

    /**
     * Predicts cash flow based on unpaid invoices and recurring expenses.
     */
    static async getCashFlowForecast(tenantDb) {
        const Invoice = tenantDb.model('Invoice');
        const Salary = tenantDb.model('Salary');

        // Projected Inflow (Sum of Sent/Overdue Invoices)
        const inflowData = await Invoice.aggregate([
            { $match: { status: { $in: ['sent', 'overdue'] } } },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
        ]);
        const projectedInflow = inflowData[0]?.total || 0;

        // Projected Outflow (Sum of Approved but Unpaid Salaries for current/next month)
        const outflowData = await Salary.aggregate([
            { $match: { status: { $in: ['pending', 'approved', 'hr_approved'] } } },
            { $group: { _id: null, total: { $sum: '$netSalary' } } }
        ]);
        const projectedOutflow = outflowData[0]?.total || 0;

        return {
            projectedInflow,
            projectedOutflow,
            netPosition: projectedInflow - projectedOutflow
        };
    }

    /**
     * Calculates profitability and budget performance for a specific project.
     */
    static async getProjectProfitability(tenantDb, projectId) {
        const Project = tenantDb.model('Project');
        const Invoice = tenantDb.model('Invoice');
        const Expense = tenantDb.model('Expense');

        const project = await Project.findById(projectId);
        if (!project) throw new Error('Project not found');

        // 1. Revenue from Invoices linked to this project
        const projectRevenue = await Invoice.aggregate([
            { $match: { projectId: project._id, status: 'paid' } },
            { $group: { _id: null, total: { $sum: '$totalAmount' } } }
        ]);
        const totalRevenue = projectRevenue[0]?.total || 0;

        // 2. Expenses linked to this project
        const projectExpenses = await Expense.aggregate([
            { $match: { projectId: project._id, status: 'approved' } },
            { $group: { _id: null, total: { $sum: '$amount' } } }
        ]);
        const totalExpenses = projectExpenses[0]?.total || 0;

        return {
            projectId,
            projectName: project.name,
            budget: project.budget || 0,
            revenue: totalRevenue,
            expenses: totalExpenses,
            netProfit: totalRevenue - totalExpenses,
            remainingBudget: (project.budget || 0) - totalExpenses,
            isOverBudget: totalExpenses > project.budget && project.budget > 0,
            margin: totalRevenue > 0 ? ((totalRevenue - totalExpenses) / totalRevenue) * 100 : 0
        };
    }
}

module.exports = FinancialAnalyticsService;
