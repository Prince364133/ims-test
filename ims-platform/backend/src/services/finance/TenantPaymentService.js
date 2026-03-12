'use strict';

class TenantPaymentService {
    static getProviderAdapter(providerName, config) {
        switch (providerName) {
            case 'razorpay':
                const RazorpayTenantProvider = require('./providers/RazorpayTenantProvider');
                return new RazorpayTenantProvider(config.razorpay);
            case 'stripe':
                const StripeTenantProvider = require('./providers/StripeTenantProvider');
                return new StripeTenantProvider(config.stripe);
            default:
                throw new Error(`Unsupported tenant payment provider: ${providerName}`);
        }
    }

    static async getActiveProvider(tenantDb) {
        const CompanyConfig = tenantDb.model('CompanyConfig');
        const config = await CompanyConfig.findOne();
        if (!config || !config.tenantPaymentConfig) {
            throw new Error('Tenant payment configuration not found');
        }

        const activeProvider = config.tenantPaymentConfig.activeProvider;
        if (activeProvider === 'manual' || !activeProvider) {
            throw new Error('Tenant payments are set to manual or unconfigured');
        }

        return this.getProviderAdapter(activeProvider, config.tenantPaymentConfig);
    }

    static async getWebhookSecret(tenantDb, providerName) {
        const CompanyConfig = tenantDb.model('CompanyConfig');
        const config = await CompanyConfig.findOne();
        if (!config || !config.tenantPaymentConfig) {
            throw new Error('Tenant payment configuration not found');
        }

        switch (providerName) {
            case 'razorpay':
                return config.tenantPaymentConfig.razorpay.webhookSecret;
            case 'stripe':
                return config.tenantPaymentConfig.stripe.webhookSecret;
            default:
                throw new Error(`Unsupported webhook provider: ${providerName}`);
        }
    }
}

module.exports = TenantPaymentService;
