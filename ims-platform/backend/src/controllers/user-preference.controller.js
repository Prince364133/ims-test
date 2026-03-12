'use strict';

const UserPreference = require('../models/UserPreference');

/**
 * Get user preferences (Favorites & Recents)
 */
exports.getPreferences = async (req, res) => {
    try {
        let prefs = await UserPreference.findOne({ userId: req.user._id });
        if (!prefs) {
            prefs = await UserPreference.create({ userId: req.user._id, favorites: [], recentItems: [] });
        }
        res.json(prefs);
    } catch (error) {
        console.error('Get preferences error:', error);
        res.status(500).json({ error: 'Failed to fetch preferences' });
    }
};

/**
 * Toggle Favorite status
 */
exports.toggleFavorite = async (req, res) => {
    try {
        const { recordId, type, label, href, icon } = req.body;
        let prefs = await UserPreference.findOne({ userId: req.user._id });

        if (!prefs) {
            prefs = new UserPreference({ userId: req.user._id, favorites: [] });
        }

        const index = prefs.favorites.findIndex(f => f.recordId === recordId && f.type === type);

        if (index > -1) {
            // Remove from favorites
            prefs.favorites.splice(index, 1);
        } else {
            // Add to favorites
            prefs.favorites.push({ recordId, type, label, href, icon });
        }

        await prefs.save();
        res.json(prefs);
    } catch (error) {
        console.error('Toggle favorite error:', error);
        res.status(500).json({ error: 'Failed to update favorites' });
    }
};

/**
 * Add Recent Item
 */
exports.addRecentItem = async (req, res) => {
    try {
        const { recordId, type, label, href, icon } = req.body;
        let prefs = await UserPreference.findOne({ userId: req.user._id });

        if (!prefs) {
            prefs = new UserPreference({ userId: req.user._id, recentItems: [] });
        }

        // Remove if already exists to move it to top
        prefs.recentItems = prefs.recentItems.filter(r => r.recordId !== recordId);

        // Add to top
        prefs.recentItems.unshift({ recordId, type, label, href, icon, viewedAt: new Date() });

        // Slice to 20 handled by pre-save hook
        await prefs.save();
        res.json(prefs);
    } catch (error) {
        console.error('Add recent error:', error);
        res.status(500).json({ error: 'Failed to update recent items' });
    }
};
