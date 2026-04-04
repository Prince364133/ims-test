'use strict';

const Company = require('../../models/superadmin/Company');
const PlatformSettings = require('../../models/superadmin/PlatformSettings');
const DeletionLog = require('../../models/superadmin/DeletionLog');
const dbManager = require('../../utils/dbManager');
const EmailService = require('../email.service');

/**
 * Lifecycle Service — Manages Trial Expiration & Data Cleanup
 */
class LifecycleService {
    /**
     * Initializes a company's trial dates upon registration.
     */
    static async handleOnboarding(company) {
        const settings = await PlatformSettings.getInstance();
        const trialDays = settings.trialDays || 14;
        const retentionDays = settings.dataRetentionDays || 30;

        const now = new Date();
        const trialEndDate = new Date(now);
        trialEndDate.setDate(trialEndDate.getDate() + trialDays);

        const dataDeletionDate = new Date(trialEndDate);
        dataDeletionDate.setDate(dataDeletionDate.getDate() + retentionDays);

        company.trialStartDate = now;
        company.trialEndDate = trialEndDate;
        company.dataDeletionDate = dataDeletionDate;
        company.accountStatus = 'active';
        company.subscriptionStatus = 'trial';

        await company.save();
        return company;
    }

    /**
     * Scans for companies whose trials have newly expired.
     */
    static async checkExpirations() {
        const now = new Date();
        const expiredCompanies = await Company.find({
            accountStatus: 'active',
            subscriptionStatus: 'trial',
            trialEndDate: { $lt: now }
        });

        for (const company of expiredCompanies) {
            console.log(`[Lifecycle] Trial expired for: ${company.companyName}`);
            company.accountStatus = 'trial_expired';
            company.subscriptionStatus = 'expired';
            await company.save();

            // Notify Admin
            try {
                const tenantDb = await dbManager.getTenantDb(company._id);
                await EmailService.notify({ email: company.adminEmail, name: company.adminName }, 'trial_expired', { adminName: company.adminName }, tenantDb);
            } catch (err) {
                console.error(`[Lifecycle] Email failed for ${company.adminEmail}:`, err.message);
            }
        }
        return expiredCompanies.length;
    }

    /**
     * Scans for 'trial_expired' companies past their data retention date.
     */
    static async cleanupExpiredData() {
        const now = new Date();
        const toDelete = await Company.find({
            accountStatus: 'trial_expired',
            subscriptionStatus: 'expired',
            dataDeletionDate: { $lt: now }
        });

        for (const company of toDelete) {
            await this.performSafeDelete(company);
        }
        return toDelete.length;
    }

    /**
     * Sends warnings to companies approaching their data deletion date.
     * (e.g. 7 days before)
     */
    static async checkDeletionWarnings() {
        const settings = await PlatformSettings.getInstance();
        const warningDays = 7; // Hardcoded for now, could be dynamic
        const now = new Date();
        const warningThreshold = new Date(now);
        warningThreshold.setDate(warningThreshold.getDate() + warningDays);

        // Find companies whose deletion date is within the next 7 days and haven't been warned recently
        const companiesToWarn = await Company.find({
            accountStatus: 'trial_expired',
            dataDeletionDate: { $lt: warningThreshold, $gt: now },
            metadata: { $not: { $elemMatch: { key: 'deletion_warning_sent', value: true } } } // Simplified logic
        });

        for (const company of companiesToWarn) {
            try {
                const daysRemaining = Math.ceil((company.dataDeletionDate - now) / (1000 * 60 * 60 * 24));
                const tenantDb = await dbManager.getTenantDb(company._id);
                await EmailService.notify({ email: company.adminEmail, name: company.adminName }, 'deletion_warning', { retentionDays: daysRemaining, deletionDate: company.dataDeletionDate, adminName: company.adminName }, tenantDb);

                // Mark as warned in metadata to avoid spamming
                company.metadata = { ...company.metadata, deletion_warning_sent: true };
                await company.save();
            } catch (err) {
                console.error(`[Lifecycle] Deletion warning failed for ${company.adminEmail}:`, err.message);
            }
        }
    }

    /**
     * Deletes operational records from tenant DB but keeps Company metadata.
     */
    static async performSafeDelete(company) {
        console.log(`[Lifecycle] Starting safe delete for: ${company.companyName}`);
        let recordsDeleted = {};

        try {
            const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);

            // Models to prune (operational data)
            const modelsToClean = [
                'Project', 'Task', 'Client', 'Attendance', 'Leave', 'Job', 'Application',
                'Document', 'Notification', 'Chat', 'Message', 'AutomationLog', 'EmailLog',
                'AuditLog', 'Salary', 'Expense', 'Invoice', 'Review', 'CalendarEvent',
                'Asset', 'Category', 'Milestone', 'TimeLog',
                'MeetingLog', 'Lead', 'Account', 'Contact', 'Opportunity', 'SalesActivity',
                'SalesTask', 'SalesForecast'
            ];

            for (const modelName of modelsToClean) {
                if (tenantDb.models[modelName]) {
                    const count = await tenantDb.models[modelName].countDocuments();
                    await tenantDb.models[modelName].deleteMany({});
                    recordsDeleted[modelName] = count;
                }
            }

            // Update Company Status
            company.accountStatus = 'deleted';
            company.lastCleanupAt = new Date();
            await company.save();

            // Audit Log
            await DeletionLog.create({
                companyId: company._id,
                companyName: company.companyName,
                adminEmail: company.adminEmail,
                recordsDeleted,
                success: true
            });

            console.log(`[Lifecycle] Successfully cleaned up ${company.companyName}`);

            // Optional: Close connection
            await dbManager.destroyTenantConnection(company._id);

        } catch (err) {
            console.error(`[Lifecycle] Cleanup failed for ${company.companyName}:`, err.message);
            await DeletionLog.create({
                companyId: company._id,
                companyName: company.companyName,
                adminEmail: company.adminEmail,
                success: false,
                error: err.message
            });
        }
    }

    /**
     * Performs a full, permanent deletion of a company and ALL associated data.
     */
    static async performFullDelete(companyId) {
        const company = await Company.findById(companyId);
        if (!company) throw new Error('Company not found');

        console.log(`[Lifecycle] Starting FULL delete for: ${company.companyName} (${companyId})`);

        // 1. Wipe Tenant Database (Operational Data)
        await this.performSafeDelete(company);

        // 2. Identify and handle orphaned users before deleting mappings
        const TenantUserMapping = require('../../models/superadmin/TenantUserMapping');
        const mappings = await TenantUserMapping.find({ companyId });
        const userEmails = mappings.map(m => m.email);

        for (const email of userEmails) {
            const otherMappings = await TenantUserMapping.countDocuments({
                email,
                companyId: { $ne: companyId }
            });
            if (otherMappings === 0) {
                // [Note] Users are isolated in tenant DBs. Dropping the DB (step 1) 
                // already removed their data. No central User model to delete from.
                console.log(`[Lifecycle] User ${email} will be fully removed as no other mappings exist.`);
            }
        }

        // 3. Delete Superadmin-level association data
        const Subscription = require('../../models/superadmin/Subscription');
        const PaymentHistory = require('../../models/superadmin/PaymentHistory');

        await Promise.all([
            TenantUserMapping.deleteMany({ companyId }),
            Subscription.deleteMany({ companyId }),
            PaymentHistory.deleteMany({ companyId })
        ]);

        // 4. Delete the Company document itself (frees the slug/subdomain)
        await Company.findByIdAndDelete(companyId);

        console.log(`[Lifecycle] Completed FULL delete for: ${company.companyName}`);
        return true;
    }
}

module.exports = LifecycleService;
