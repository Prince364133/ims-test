'use strict';

const EmailService = require('../email.service');

/**
 * Service to handle automated payment reminders
 */
class ReminderService {
    /**
     * Process reminders for a specific tenant database
     */
    async processReminders(tenantDb) {
        try {
            // models from tenant connections
            const TenantCompanyConfig = tenantDb.model('CompanyConfig');
            const TenantInvoice = tenantDb.model('Invoice');

            const config = await TenantCompanyConfig.findOne();
            if (!config || !config.tenantPaymentConfig?.reminderSettings?.enabled) {
                return { success: true, message: 'Reminders disabled or not configured' };
            }

            const schedule = config.tenantPaymentConfig.reminderSettings.schedule || [3, 1, -7];
            const now = new Date();
            now.setHours(0, 0, 0, 0);

            // Find unpaid invoices (sent or overdue)
            const invoices = await TenantInvoice.find({
                status: { $in: ['sent', 'overdue'] }
            }).populate('clientId');

            let sentCount = 0;

            for (const invoice of invoices) {
                if (!invoice.dueDate || !invoice.clientId?.email) continue;

                const dueDate = new Date(invoice.dueDate);
                dueDate.setHours(0, 0, 0, 0);

                // Calculate the difference in days (positive = before due date, negative = after due date)
                const diffTime = dueDate.getTime() - now.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

                // Check if today matches any scheduled reminder offset
                if (schedule.includes(diffDays)) {
                    // Check if a reminder for this specific offset has already been sent
                    const alreadySent = invoice.reminderHistory.some(r => r.daysFromDue === diffDays);

                    if (!alreadySent) {
                        // Update status to 'overdue' if necessary
                        if (diffDays < 0 && invoice.status !== 'overdue') {
                            invoice.status = 'overdue';
                        }

                        // Send reminder email
                        const emailResult = await this.sendReminderEmail(invoice, diffDays, config, tenantDb);

                        if (emailResult.success) {
                            invoice.reminderHistory.push({
                                sentAt: new Date(),
                                daysFromDue: diffDays
                            });
                            await invoice.save();
                            sentCount++;
                        }
                    }
                }
            }

            return { success: true, processed: invoices.length, sent: sentCount };
        } catch (error) {
            console.error('[ReminderService] Error:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * Internal helper to send reminder email
     */
    async sendReminderEmail(invoice, daysFromDue, company, tenantDb) {
        const isOverdue = daysFromDue < 0;
        const absDays = Math.abs(daysFromDue);

        let subjectOffset = '';
        if (daysFromDue === 0) subjectOffset = 'is due today';
        else if (isOverdue) subjectOffset = `is ${absDays} day${absDays > 1 ? 's' : ''} overdue`;
        else subjectOffset = `is due in ${absDays} day${absDays > 1 ? 's' : ''}`;

        const subject = `Payment Reminder: Invoice #${invoice.invoiceNumber} ${subjectOffset}`;
        const amount = Number(invoice.totalAmount).toLocaleString('en-IN', { style: 'currency', currency: 'INR' });

        const data = {
            name: invoice.clientId.name || 'Valued Client',
            message: `This is a friendly reminder that payment for Invoice <strong>#${invoice.invoiceNumber}</strong> is ${isOverdue ? 'overdue' : 'upcoming'}.`,
            invoiceNumber: invoice.invoiceNumber,
            amount,
            dueDate: new Date(invoice.dueDate).toLocaleDateString(),
            ctaLink: `${process.env.CLIENT_URL}/pay/${invoice._id}`, // This should be updated based on system's payment link logic
            ctaText: 'View & Pay Invoice'
        };

        // Reuse transitional template if specific reminder template doesn't exist
        // Or build custom HTML here
        return EmailService.notify(invoice.clientId.email, 'invoice_reminder', {
            subject,
            message: `This is a friendly reminder that payment for Invoice <strong>#${invoice.invoiceNumber}</strong> is ${isOverdue ? 'overdue' : 'upcoming'}.`,
            invoiceNumber: invoice.invoiceNumber,
            amount,
            dueDate: new Date(invoice.dueDate).toLocaleDateString(),
            ctaLink: `${process.env.CLIENT_URL}/pay/${invoice._id}`,
            ctaText: 'View & Pay Invoice'
        }, tenantDb);
    }
}

module.exports = new ReminderService();
