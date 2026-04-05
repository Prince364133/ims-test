'use strict';

// GET all assets with filtering
exports.getAssets = async (req, res, next) => {
    try {
        if (!req.tenantDb) {
            return res.status(500).json({ error: 'Tenant database connection missing' });
        }
        const Asset = req.tenantDb.model('Asset');
        const { type, status, search } = req.query;
// ...
        let query = {};

        if (type) query.type = type;
        if (status) query.status = status;
        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { provider: { $regex: search, $options: 'i' } }
            ];
        }

        const assets = await Asset.find(query)
            .populate('owner', 'name')
            .sort('-createdAt');

        res.json({ assets });
    } catch (err) { next(err); }
};

// GET asset stats for dashboard
exports.getAssetStats = async (req, res, next) => {
    try {
        if (!req.tenantDb) {
            return res.status(500).json({ error: 'Tenant database connection missing' });
        }
        const Asset = req.tenantDb.model('Asset');

        const stats = await Asset.aggregate([
            {
                $group: {
                    _id: '$type',
                    count: { $sum: 1 },
                    totalCost: { $sum: '$cost' }
                }
            }
        ]);

        const activeIntegrationsCount = await Asset.countDocuments({
            type: { $in: ['api', 'service'] },
            status: 'active'
        });

        res.json({ stats, activeIntegrationsCount });
    } catch (err) { next(err); }
};

// GET single asset
exports.getAssetById = async (req, res, next) => {
    try {
        const Asset = req.tenantDb.model('Asset');
        const asset = await Asset.findById(req.params.id).populate('owner', 'name');
        if (!asset) return res.status(404).json({ error: 'Asset not found' });
        res.json({ asset });
    } catch (err) { next(err); }
};

// CREATE asset
exports.createAsset = async (req, res, next) => {
    try {
        if (!req.tenantDb) {
            return res.status(500).json({ error: 'Tenant database connection missing' });
        }
        const Asset = req.tenantDb.model('Asset');
        
        // Basic required field validation before DB interaction
        if (!req.body.name || !req.body.type) {
            return res.status(400).json({ error: 'Asset name and type are required' });
        }

        const assetData = {
            ...req.body,
            createdBy: req.user._id
        };

        const asset = await Asset.create(assetData);
        
        res.status(201).json({ 
            success: true,
            message: 'Asset created successfully',
            asset 
        });
    } catch (err) { 
        console.error('[Asset Controller] Create Error:', err);
        
        if (err.name === 'ValidationError') {
            return res.status(400).json({ 
                error: 'The data provided is invalid. Please check the fields.', 
                details: Object.values(err.errors).map(e => e.message) 
            });
        }
        
        res.status(500).json({ 
            error: 'An unexpected error occurred while creating the asset. Please try again later.' 
        });
    }
};

// UPDATE asset
exports.updateAsset = async (req, res, next) => {
    try {
        const Asset = req.tenantDb.model('Asset');
        const asset = await Asset.findByIdAndUpdate(
            req.params.id,
            { ...req.body, updatedAt: Date.now() },
            { new: true, runValidators: true }
        );
        if (!asset) return res.status(404).json({ error: 'Asset not found' });
        res.json({ asset });
    } catch (err) { next(err); }
};

// DELETE asset
exports.deleteAsset = async (req, res, next) => {
    try {
        const Asset = req.tenantDb.model('Asset');
        const asset = await Asset.findByIdAndDelete(req.params.id);
        if (!asset) return res.status(404).json({ error: 'Asset not found' });
        res.json({ success: true, message: 'Asset deleted successfully' });
    } catch (err) { next(err); }
};
