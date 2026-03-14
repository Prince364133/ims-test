'use strict';

const CompanyConfig = require('../models/CompanyConfig');

module.exports = async (req, res, next) => {
    try {
        if (!req.tenantDb) return next();

        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        let config = await CompanyConfig.findOne();
        
        if (!config) {
            // Create default if not found
            config = await CompanyConfig.create({});
        }
        
        req.companyConfig = config;
        next();
    } catch (err) {
        console.error('Error fetching company config:', err);
        next(); // Proceed regardless to avoid blocking the system
    }
};
