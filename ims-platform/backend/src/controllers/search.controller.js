'use strict';

exports.globalSearch = async (req, res) => {
    try {
        const { q } = req.query;
        if (!q || q.length < 2) {
            return res.json({
                leads: [],
                opportunities: [],
                projects: [],
                tasks: [],
                clients: [],
                invoices: [],
                users: []
            });
        }

        const searchRegex = new RegExp(q, 'i');
        const limit = 5;

        // Use tenant-specific models
        const Lead = req.tenantDb.model('Lead');
        const Opportunity = req.tenantDb.model('Opportunity');
        const Project = req.tenantDb.model('Project');
        const Task = req.tenantDb.model('Task');
        const Client = req.tenantDb.model('Client');
        const Invoice = req.tenantDb.model('Invoice');
        const User = req.tenantDb.model('User');

        // Perform parallel searches
        const [
            leads,
            opportunities,
            projects,
            tasks,
            clients,
            invoices,
            users
        ] = await Promise.all([
            Lead.find({
                $or: [{ name: searchRegex }, { company: searchRegex }, { email: searchRegex }]
            }).limit(limit).select('name company status'),

            Opportunity.find({
                title: searchRegex
            }).limit(limit).select('title stage value'),

            Project.find({
                $or: [{ name: searchRegex }, { description: searchRegex }]
            }).limit(limit).select('name status progress'),

            Task.find({
                $or: [{ title: searchRegex }, { description: searchRegex }]
            }).limit(limit).select('title status priority'),

            Client.find({
                $or: [{ name: searchRegex }, { company: searchRegex }, { email: searchRegex }]
            }).limit(limit).select('name company email'),

            Invoice.find({
                invoiceNumber: searchRegex
            }).limit(limit).select('invoiceNumber totalAmount status'),

            User.find({
                $or: [{ name: searchRegex }, { email: searchRegex }]
            }).limit(limit).select('name email role photoUrl')
        ]);


        res.json({
            leads,
            opportunities,
            projects,
            tasks,
            clients,
            invoices,
            users
        });
    } catch (error) {
        console.error('Global search error:', error);
        res.status(500).json({ error: 'Failed to perform global search' });
    }
};
