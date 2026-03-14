const TenantPaymentService = require('./TenantPaymentService');

class PayoutService {
    static async initiateSalaryPayout(tenantDb, salaryId) {
        const Salary = tenantDb.model('Salary');
        const TenantTransaction = tenantDb.model('TenantTransaction');

        const salary = await Salary.findById(salaryId).populate('employeeId');
        if (!salary) throw new Error('Salary record not found');
        if (salary.status === 'paid') throw new Error('Salary already paid');

        // Enforcement: Ensure bank account is verified
        if (salary.employeeId?.bankDetails?.verificationStatus !== 'verified') {
            throw new Error(`Employee bank account is not verified. Current status: ${salary.employeeId?.bankDetails?.verificationStatus || 'unverified'}`);
        }

        // Use the unified TenantPaymentService to get the active provider
        const provider = await TenantPaymentService.getActiveProvider(tenantDb);
        const amount = salary.netSalary || 0;

        // 1. Create a transaction record in 'pending' state
        const transaction = await TenantTransaction.create({
            companyId: salary.companyId,
            type: 'outbound',
            amount,
            status: 'pending',
            provider: provider.constructor.name,
            referenceModel: 'Salary',
            referenceId: salary._id,
            employeeId: salary.employeeId?._id, // Renamed from userId to match outbound context
            metadata: { month: salary.month }
        });

        // 2. Execute Payout via Provider adapter
        try {
            const result = await provider.payout({
                amount,
                currency: 'INR',
                purpose: 'salary',
                referenceId: transaction._id.toString(),
                recipientEmail: salary.employeeId?.email,
                recipientPhone: salary.employeeId?.phone,
                bankDetails: salary.employeeId?.bankDetails
            });

            // 3. Update transaction and salary
            transaction.status = 'completed';
            transaction.providerTransactionId = result.payoutId;
            await transaction.save();

            salary.status = 'paid';
            salary.paidAt = new Date();
            salary.payoutId = result.payoutId;
            salary.payoutStatus = result.status;
            await salary.save();

            return { success: true, transactionId: transaction._id, message: 'Payout completed successfully' };
        } catch (err) {
            transaction.status = 'failed';
            transaction.failureReason = err.message;
            await transaction.save();

            salary.status = 'failed';
            await salary.save();

            throw err;
        }
    }

    static async initiateVendorPayout(tenantDb, billId) {
        const VendorBill = tenantDb.model('VendorBill');
        const Vendor = tenantDb.model('Vendor');
        const TenantTransaction = tenantDb.model('TenantTransaction');

        const bill = await VendorBill.findById(billId).populate('vendorId');
        if (!bill) throw new Error('Vendor bill not found');
        if (bill.status === 'paid') throw new Error('Bill already paid');

        const vendor = bill.vendorId;
        if (!vendor) throw new Error('Vendor details not found');

        // Ensure vendor bank account is verified
        if (vendor.bankDetails?.verificationStatus !== 'verified') {
            throw new Error(`Vendor bank account is not verified. Current status: ${vendor.bankDetails?.verificationStatus || 'unverified'}`);
        }

        const provider = await TenantPaymentService.getActiveProvider(tenantDb);
        const amount = bill.amount || 0;

        // 1. Create a transaction record
        const transaction = await TenantTransaction.create({
            companyId: bill.companyId,
            type: 'outbound',
            amount,
            status: 'pending',
            provider: provider.constructor.name,
            referenceModel: 'VendorBill',
            referenceId: bill._id,
            metadata: { billNumber: bill.billNumber }
        });

        // 2. Execute Payout
        try {
            const result = await provider.payout({
                amount,
                currency: bill.currency || 'INR',
                purpose: 'vendor_payment',
                referenceId: transaction._id.toString(),
                recipientEmail: vendor.email,
                recipientPhone: vendor.phone,
                bankDetails: vendor.bankDetails
            });

            // 3. Update records
            transaction.status = 'completed';
            transaction.providerTransactionId = result.payoutId;
            await transaction.save();

            bill.status = 'paid';
            bill.paidAt = new Date();
            bill.payoutId = result.payoutId;
            bill.transactionId = transaction._id;
            await bill.save();

            return { success: true, transactionId: transaction._id, message: 'Vendor payout completed successfully' };
        } catch (err) {
            transaction.status = 'failed';
            transaction.failureReason = err.message;
            await transaction.save();

            // We don't mark the bill as failed, just let it stay pending/approved for retry
            throw err;
        }
    }
}

module.exports = PayoutService;
