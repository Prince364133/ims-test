'use strict';

const mongoose = require('mongoose');
const TenantPaymentService = require('../../services/finance/TenantPaymentService');
const AutomationService = require('../../services/automation.service');

// This handles incoming webhooks directed at a specific tenant.
// It requires the 'companyId' to be present either in the URL params or a custom header
// For Razorpay, we can dynamically append `?companyId=...` to the generated webhook URL
exports.handleWebhook = async (req, res, next) => {
    try {
        const providerName = req.params.provider;
        const companyId = req.query.companyId;

        if (!companyId) {
            console.error(`[Tenant Webhook] companyId missing from query parameters`);
            return res.status(400).send('companyId missing');
        }

        // We need to resolve the tenant database for the company manually
        // since this is a webhook with no `subdomain` available in the Host header usually
        const Company = require('../../models/superadmin/Company');
        const company = await Company.findById(companyId);

        if (!company || !company.databaseConfigured) {
            return res.status(404).send('Company database not configured');
        }

        let tenantDb;
        try {
            const connectTenantDB = require('../../middleware/tenant-db').connectTenantDB;
            tenantDb = await connectTenantDB(company.mongoUri);
        } catch (dbErr) {
            console.error(`[Tenant Webhook] DB connect error:`, dbErr.message);
            return res.status(500).send('Database connection failed');
        }

        const rawBody = req.rawBody || JSON.stringify(req.body);
        const signature = req.headers['x-razorpay-signature'] || req.headers['stripe-signature'];

        // 1. Verify Signature
        try {
            const providerAdapter = await TenantPaymentService.getActiveProvider(tenantDb);
            const isValid = await providerAdapter.verifyWebhookSignature(rawBody, signature);
            if (!isValid) return res.status(400).send('Invalid webhook signature');
        } catch (sigErr) {
            console.error(`[Tenant Webhook] signature error:`, sigErr.message);
            return res.status(400).send('Invalid signature or configuration missing');
        }

        // 2. Parse payload based on provider
        let eventType, payload;

        if (providerName === 'razorpay') {
            eventType = req.body.event;
            payload = req.body.payload;

            // Expected events: payment.paid, payment.captured, payment.authorized, payment_link.paid
            if (eventType === 'payment.captured' || eventType === 'payment.authorized' || eventType === 'payment_link.paid') {
                const entity = eventType === 'payment_link.paid' ? payload.payment.entity : payload.payment.entity;
                const paymentLink = payload.payment_link?.entity;
                const referenceId = entity.notes?.referenceId || paymentLink?.reference_id;

                const Invoice = tenantDb.model('Invoice');

                if (referenceId) {
                    const invoice = await Invoice.findById(referenceId);
                    if (invoice && invoice.status !== 'paid') {
                        invoice.status = 'paid';
                        invoice.paymentDetails = {
                            ...invoice.paymentDetails,
                            gatewayPaymentId: entity.id,
                            paidAt: new Date()
                        };
                        await invoice.save();

                        // Log Transaction
                        const TenantTransaction = tenantDb.model('TenantTransaction');
                        await TenantTransaction.create({
                            companyId: companyId,
                            type: 'inbound',
                            amount: entity.amount / 100,
                            currency: entity.currency,
                            status: 'completed',
                            provider: 'razorpay',
                            providerTransactionId: entity.id,
                            providerOrderId: entity.order_id,
                            referenceModel: 'Invoice',
                            referenceId: invoice._id
                        });

                        await AutomationService.trigger({
                            eventType: 'invoice_paid',
                            triggeredBy: null,
                            relatedItem: { itemId: invoice._id, itemModel: 'Invoice' },
                            description: `Invoice ${invoice.invoiceNumber || invoice._id} marked as paid via Razorpay.`
                        }, tenantDb);
                    }
                }
            } else if (eventType.startsWith('fund_account.validation.')) {
                const BankVerificationService = require('../../services/finance/BankVerificationService');
                await BankVerificationService.handleValidationWebhook(tenantDb, req.body);
            }
        } else if (providerName === 'stripe') {
            // Stripe provides the event object directly via signature verification in some adapters,
            // but here we manually parse the verified body
            const event = JSON.parse(rawBody);
            eventType = event.type;
            const session = event.data.object;

            if (eventType === 'checkout.session.completed' || eventType === 'payment_intent.succeeded') {
                const referenceId = session.client_reference_id || session.metadata?.referenceId;

                if (referenceId) {
                    const Invoice = tenantDb.model('Invoice');
                    const invoice = await Invoice.findById(referenceId);

                    if (invoice && invoice.status !== 'paid') {
                        invoice.status = 'paid';
                        invoice.paymentDetails = {
                            ...invoice.paymentDetails,
                            gatewayPaymentId: session.id || session.payment_intent,
                            paidAt: new Date()
                        };
                        await invoice.save();

                        // Log Transaction
                        const TenantTransaction = tenantDb.model('TenantTransaction');
                        await TenantTransaction.create({
                            companyId: companyId,
                            type: 'inbound',
                            amount: (session.amount_total || session.amount_received) / 100,
                            currency: session.currency,
                            status: 'completed',
                            provider: 'stripe',
                            providerTransactionId: session.id || session.payment_intent,
                            providerOrderId: session.payment_intent,
                            referenceModel: 'Invoice',
                            referenceId: invoice._id
                        });

                        await AutomationService.trigger({
                            eventType: 'invoice_paid',
                            triggeredBy: null,
                            relatedItem: { itemId: invoice._id, itemModel: 'Invoice' },
                            description: `Invoice ${invoice.invoiceNumber || invoice._id} marked as paid via Stripe.`
                        }, tenantDb);
                    }
                }
            }
        }

        // Return 200 to acknowledge receipt
        res.status(200).send('Webhook processed');
    } catch (err) {
        console.error(`[Tenant Webhook] Error:`, err);
        res.status(500).send('Webhook processing failed');
    }
};
