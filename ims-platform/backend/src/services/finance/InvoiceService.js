'use strict';

const FraudDetectionService = require('./FraudDetectionService');

/**
 * Service to handle Invoice operations
 */
class InvoiceService {
    /**
     * Create a new invoice with built-in fraud detection
     * @param {Object} invoiceData - Data for the invoice
     * @param {Object} tenantDb - Tenant database connection
     * @param {Object} user - User creating the invoice
     * @returns {Promise<Object>} Created invoice
     */
    static async createInvoice(invoiceData, tenantDb, user) {
        const Invoice = tenantDb.model('Invoice');

        const data = {
            ...invoiceData,
            createdBy: user._id,
        };

        // Run Fraud Detection
        const { score, notes, fingerprint } = await FraudDetectionService.calculateRisk(data, tenantDb, 'invoice');
        data.riskScore = score;
        data.riskNotes = notes;
        data.fingerprint = fingerprint;

        const invoice = await Invoice.create(data);
        return invoice;
    }

    /**
     * Generate an invoice from a milestone
     * @param {Object} milestone - Milestone object
     * @param {Object} project - Project object
     * @param {Object} tenantDb - Tenant database connection
     * @param {Object} user - User triggering the completion
     * @returns {Promise<Object|null>} Created invoice or null
     */
    static async generateFromMilestone(milestone, project, tenantDb, user) {
        if (!milestone.autoInvoice || !milestone.invoiceAmount) return null;

        const CompanyConfig = tenantDb.model('CompanyConfig');
        const config = await CompanyConfig.findOne();
        if (!config) throw new Error('Company settings not found. Cannot generate invoice.');

        const invoiceNumber = `INV-${Date.now()}`; // Basic generation, model pre-save might override

        const invoiceData = {
            invoiceNumber,
            companyId: config._id,
            clientId: project.clientIds[0], // Assumes primary client
            projectId: project._id,
            issueDate: new Date(),
            dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days default
            status: 'draft',
            lineItems: [{
                description: milestone.invoiceDescription || `Milestone: ${milestone.title}`,
                quantity: 1,
                unitPrice: milestone.invoiceAmount,
                total: milestone.invoiceAmount
            }],
            totalAmount: milestone.invoiceAmount,
            taxPercent: 0,
            discount: 0
        };

        try {
            const invoice = await this.createInvoice(invoiceData, tenantDb, user);

            // Link invoice back to milestone
            milestone.invoiceId = invoice._id;
            await milestone.save();

            return invoice;
        } catch (error) {
            console.error('InvoiceService: Error generating from milestone:', error);
            throw error;
        }
    }
}

module.exports = InvoiceService;
