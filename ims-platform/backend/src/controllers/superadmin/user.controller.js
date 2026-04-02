'use strict';
const User = require('../../models/User');
const Company = require('../../models/superadmin/Company');

exports.list = async (req, res) => {
    try {
        const { page = 1, limit = 50, search = '', role } = req.query;
        const companies = await Company.find({ databaseConfigured: true });
        let allUsers = [];

        // Simple aggregation for now
        for (const company of companies) {
            try {
                const uri = company.mongoUri;
                if (!uri) continue;

                // Create a temporary connection
                const conn = await require('mongoose').createConnection(uri, {
                    serverSelectionTimeoutMS: 5000,
                    connectTimeoutMS: 10000
                }).asPromise();
                
                // Use User directly since User.js exports the schema
                const TenantUser = conn.model('User', User);

                const filter = { deletedAt: null };
                if (search) {
                    filter.$or = [
                        { name: { $regex: search, $options: 'i' } },
                        { email: { $regex: search, $options: 'i' } }
                    ];
                }
                if (role) filter.role = role;

                const users = await TenantUser.find(filter)
                    .select('-password -refreshTokens')
                    .lean();

                // Add company context
                const usersWithContext = users.map(u => ({
                    ...u,
                    companyName: company.companyName,
                    companyId: company._id
                }));

                allUsers = allUsers.concat(usersWithContext);
                await conn.close();
            } catch (err) {
                console.error(`Error fetching users for company ${company.companyName}:`, err.message);
            }
        }

        // Sort by creation date descending
        allUsers.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        const total = allUsers.length;
        const paginatedUsers = allUsers.slice((page - 1) * limit, page * limit);

        res.json({ users: paginatedUsers, total });
    } catch (err) {
        console.error('SuperAdmin user list error:', err);
        res.status(500).json({ error: 'Failed to list users' });
    }
};

exports.suspend = async (req, res) => {
    try {
        const { companyId } = req.query;
        let TargetUser = User;
        let conn;

        if (companyId) {
            const company = await Company.findById(companyId);
            if (company && company.mongoUri) {
                conn = await require('mongoose').createConnection(company.mongoUri).asPromise();
                TargetUser = conn.model('User', User);
            }
        }

        await TargetUser.findByIdAndUpdate(req.params.id, { isActive: false });
        if (conn) await conn.close();

        res.json({ message: 'User suspended' });
    } catch (err) {
        console.error('Suspend error:', err);
        res.status(500).json({ error: 'Failed to suspend user' });
    }
};

exports.deleteUser = async (req, res) => {
    try {
        const { companyId } = req.query;
        let TargetUser = User;
        let conn;

        if (companyId) {
            const company = await Company.findById(companyId);
            if (company && company.mongoUri) {
                conn = await require('mongoose').createConnection(company.mongoUri).asPromise();
                TargetUser = conn.model('User', User);
            }
        }

        await TargetUser.findByIdAndDelete(req.params.id);
        if (conn) await conn.close();

        res.json({ message: 'User deleted' });
    } catch (err) {
        console.error('Delete error:', err);
        res.status(500).json({ error: 'Failed to delete user' });
    }
};
