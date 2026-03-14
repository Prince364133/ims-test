'use strict';

const TenantPaymentService = require('./TenantPaymentService');

class BankVerificationService {
    /**
     * Initiates bank account verification for a user.
     */
    static async verifyEmployeeAccount(tenantDb, userId) {
        const User = tenantDb.model('User');
        const user = await User.findById(userId).select('+bankDetails.accountNumber');

        if (!user) throw new Error('User not found');
        if (!user.bankDetails?.accountNumber || !user.bankDetails?.ifscCode) {
            throw new Error('Bank details are incomplete');
        }

        const provider = await TenantPaymentService.getActiveProvider(tenantDb);
        if (!provider.validateBankAccount) {
            throw new Error('Selected payment provider does not support bank verification');
        }

        const result = await provider.validateBankAccount({
            name: user.bankDetails.accountHolderName || user.name,
            email: user.email,
            contact: user.phone || '9999999999', // Fallback
            accountNumber: user.bankDetails.accountNumber,
            ifsc: user.bankDetails.ifscCode
        });

        // Update user status to pending
        user.bankDetails.verificationStatus = 'pending';
        user.bankDetails.verificationId = result.validationId;
        await user.save();

        return { success: true, validationId: result.validationId, status: 'pending' };
    }

    /**
     * Handles Razorpay fund_account.validation webhooks
     */
    static async handleValidationWebhook(tenantDb, payload) {
        const User = tenantDb.model('User');
        const validation = payload.payload?.fund_account?.validation;

        if (!validation) return;

        const statusMap = {
            'completed': 'verified',
            'failed': 'failed',
            'rejected': 'failed'
        };

        const newStatus = statusMap[validation.status];
        if (!newStatus) return;

        // Find user by verificationId
        const user = await User.findOne({ 'bankDetails.verificationId': validation.id });
        if (!user) {
            console.error(`User with verificationId ${validation.id} not found`);
            return;
        }

        user.bankDetails.verificationStatus = newStatus;
        await user.save();

        console.log(`Bank verification for user ${user._id} updated to ${newStatus}`);
    }
}

module.exports = BankVerificationService;
