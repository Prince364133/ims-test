const mongoose = require('mongoose');
const path = require('path');

// Mock EmailService before requiring ReminderService
const EmailService = {
    sendTransitionalEmail: async (email, subject, data) => {
        console.log(`[MOCK EMAIL] Sent to ${email}: ${subject}`);
        return { success: true };
    }
};

// Intercept require for EmailService in ReminderService
require.cache[require.resolve('./ims-platform/backend/src/services/email.service')] = {
    exports: EmailService
};

const ReminderService = require('./ims-platform/backend/src/services/finance/ReminderService');

// Mock req.tenantDb
const mockTenantDb = {
    model: (name) => {
        if (name === 'CompanyConfig') {
            return {
                findOne: () => ({
                    tenantPaymentConfig: {
                        reminderSettings: {
                            enabled: true,
                            schedule: [3, 1, -7]
                        }
                    }
                })
            };
        }
        if (name === 'Invoice') {
            return {
                find: () => ({
                    populate: () => ([
                        {
                            _id: '507f1f77bcf86cd799439011',
                            invoiceNumber: 'INV-001',
                            totalAmount: 1000,
                            dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // Due in 3 days
                            status: 'sent',
                            reminderHistory: [],
                            clientId: { name: 'Test Client', email: 'client@example.com' },
                            save: async function () { console.log('Saved invoice INV-001'); }
                        },
                        {
                            _id: '507f1f77bcf86cd799439012',
                            invoiceNumber: 'INV-002',
                            totalAmount: 500,
                            dueDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 7 days overdue
                            status: 'sent',
                            reminderHistory: [],
                            clientId: { name: 'Test Client', email: 'client@example.com' },
                            save: async function () { console.log('Saved invoice INV-002'); }
                        }
                    ])
                })
            };
        }
    }
};

async function testReminders() {
    console.log('Testing ReminderService...');
    try {
        const result = await ReminderService.processReminders(mockTenantDb);
        console.log('Result:', result);
    } catch (err) {
        console.error('Error:', err);
    }
}

testReminders();
