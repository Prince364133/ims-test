const path = require('path');

// Mock EmailService
const EmailService = {
    sendTransitionalEmail: async (email, subject, data) => {
        console.log(`[MOCK EMAIL] Sent to ${email}: ${subject}`);
        return { success: true };
    }
};

// Intercept require for EmailService
require.cache[require.resolve('./src/services/email.service')] = {
    exports: EmailService
};

// Mock TenantPaymentService to return a mock provider
const TenantPaymentService = {
    getActiveProvider: async () => ({
        constructor: { name: 'MockProvider' },
        payout: async (params) => {
            console.log(`[MOCK PAYOUT] Executing payout for: ${params.recipientEmail}, Amount: ${params.amount}`);
            return { payoutId: 'PO_MOCK_123', status: 'processed' };
        }
    })
};
require.cache[require.resolve('./src/services/finance/TenantPaymentService')] = {
    exports: TenantPaymentService
};

const PayoutService = require('./src/services/finance/PayoutService');

// Mock req.tenantDb
const mockTenantDb = {
    model: (name) => {
        if (name === 'VendorBill') {
            return {
                findById: (id) => ({
                    _id: id,
                    companyId: '507f1f77bcf86cd799439011',
                    billNumber: 'BILL-001',
                    amount: 5000,
                    currency: 'INR',
                    status: 'approved',
                    populate: () => ({
                        _id: id,
                        companyId: '507f1f77bcf86cd799439011',
                        billNumber: 'BILL-001',
                        amount: 5000,
                        currency: 'INR',
                        status: 'approved',
                        vendorId: {
                            _id: 'VEND_123',
                            name: 'Test Vendor',
                            email: 'vendor@example.com',
                            phone: '1234567890',
                            bankDetails: {
                                verificationStatus: 'verified',
                                accountNumber: '12345678',
                                ifsc: 'IFSC001'
                            }
                        },
                        save: async function () { console.log('Saved VendorBill BILL-001'); }
                    })
                })
            };
        }
        if (name === 'TenantTransaction') {
            return {
                create: async (data) => ({
                    ...data,
                    _id: 'TX_123',
                    save: async function () { console.log('Saved TenantTransaction TX_123'); }
                })
            };
        }
    }
};

async function testVendorPayout() {
    console.log('Testing Vendor Payout Logic...');
    try {
        const result = await PayoutService.initiateVendorPayout(mockTenantDb, 'BILL_ID_123');
        console.log('Result:', result);
    } catch (err) {
        console.error('Error:', err);
    }
}

testVendorPayout();
