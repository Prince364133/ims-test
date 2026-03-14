'use strict';

exports.getCompanyConfig = async (req, res, next) => {
    try {
        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        let config = await CompanyConfig.findOne();
        if (!config) {
            // Initialize with defaults if none exists
            config = await CompanyConfig.create({});
        }
        res.json({ config });
    } catch (err) { next(err); }
};

exports.updateCompanyConfig = async (req, res, next) => {
    try {
        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        let config = await CompanyConfig.findOne();
        if (!config) {
            config = await CompanyConfig.create(req.body);
        } else {
            // Update existing
            config = await CompanyConfig.findByIdAndUpdate(config._id, req.body, { new: true, runValidators: true });
        }
        res.json({ config, message: 'Company configuration updated successfully' });
    } catch (err) { next(err); }
};

exports.updateEnabledApps = async (req, res, next) => {
    try {
        const { apps } = req.body;
        if (!Array.isArray(apps)) return res.status(400).json({ error: 'Apps must be an array' });

        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        let config = await CompanyConfig.findOne();
        if (!config) config = await CompanyConfig.create({ enabledApps: apps });
        else {
            config.enabledApps = apps;
            await config.save();
        }
        res.json({ config, message: 'Apps updated successfully' });
    } catch (err) { next(err); }
};

exports.updateEnabledModules = async (req, res, next) => {
    try {
        const { modules } = req.body;
        if (!Array.isArray(modules)) return res.status(400).json({ error: 'Modules must be an array' });

        const CompanyConfig = req.tenantDb.model('CompanyConfig');
        let config = await CompanyConfig.findOne();
        if (!config) config = await CompanyConfig.create({ enabledModules: modules });
        else {
            config.enabledModules = modules;
            await config.save();
        }
        res.json({ config, message: 'Modules updated successfully' });
    } catch (err) { next(err); }
};
