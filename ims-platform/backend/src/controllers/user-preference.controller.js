'use strict';

exports.getPreferences = async (req, res, next) => {
    try {
        console.log(`[UserPreference] Fetching for user: ${req.user?._id} in tenant: ${req.tenantDb?.name}`);
        
        if (!req.tenantDb) {
            console.error('[UserPreference] No tenantDb on request');
            return res.status(500).json({ error: 'Tenant database connection not available.' });
        }
        
        const UserPreference = req.tenantDb.model('UserPreference');
        if (!UserPreference) {
            console.error('[UserPreference] Model not found');
            return res.status(500).json({ error: 'UserPreference model not found on tenant connection.' });
        }

        let prefs = await UserPreference.findOne({ userId: req.user._id });
        if (!prefs) {
            console.log(`[UserPreference] Creating new prefs for user: ${req.user._id}`);
            prefs = await UserPreference.create({ userId: req.user._id });
        }

        // Return the exact structure the frontend expects
        res.json({
            favorites: prefs.favorites || [],
            recentItems: prefs.recentItems || [],
            sidebarCollapsed: prefs.sidebarCollapsed || false
        });
    } catch (err) {
        console.error('[UserPreference Controller] error:', err);
        next(err);
    }
};

exports.updateFavorites = async (req, res, next) => {
    try {
        const { item, action } = req.body;
        const UserPreference = req.tenantDb.model('UserPreference');
        let prefs = await UserPreference.findOne({ userId: req.user._id });
        if (!prefs) prefs = await UserPreference.create({ userId: req.user._id });

        if (action === 'add') {
            const exists = prefs.favorites.find(f => f.recordId === item.recordId && f.type === item.type);
            if (!exists) prefs.favorites.push(item);
        } else {
            prefs.favorites = prefs.favorites.filter(f => !(f.recordId === item.recordId && f.type === item.type));
        }

        await prefs.save();
        res.json({ favorites: prefs.favorites });
    } catch (err) { next(err); }
};

exports.addRecentItem = async (req, res, next) => {
    try {
        const { item } = req.body;
        const UserPreference = req.tenantDb.model('UserPreference');
        let prefs = await UserPreference.findOne({ userId: req.user._id });
        if (!prefs) prefs = await UserPreference.create({ userId: req.user._id });

        // Remove if already exists (to move to top)
        prefs.recentItems = prefs.recentItems.filter(f => !(f.recordId === item.recordId && f.type === item.type));

        // Add to front
        prefs.recentItems.unshift({ ...item, viewedAt: new Date() });

        // Limit to 20
        if (prefs.recentItems.length > 20) {
            prefs.recentItems = prefs.recentItems.slice(0, 20);
        }

        await prefs.save();
        res.json({ recentItems: prefs.recentItems });
    } catch (err) { next(err); }
};

exports.toggleSidebar = async (req, res, next) => {
    try {
        const { collapsed } = req.body;
        const UserPreference = req.tenantDb.model('UserPreference');
        let prefs = await UserPreference.findOne({ userId: req.user._id });
        if (!prefs) prefs = await UserPreference.create({ userId: req.user._id });
        
        prefs.sidebarCollapsed = collapsed;
        await prefs.save();
        res.json({ sidebarCollapsed: prefs.sidebarCollapsed });
    } catch (err) { next(err); }
};
