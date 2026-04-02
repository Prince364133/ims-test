'use strict';

// NOTE: Do NOT import Job/Application at top-level — always use req.tenantDb.model() for tenant isolation
const Settings = require('../models/Settings');
const PlatformSettings = require('../models/superadmin/PlatformSettings');
const crypto = require('crypto');

/**
 * Get all open job postings (API Key protected)
 * SECURITY: Uses req.tenantDb to ensure complete tenant isolation
 */
exports.getPublicJobs = async (req, res, next) => {
    try {
        if (!req.tenantDb) {
            return res.status(400).json({ error: 'Workspace context is required. Please access via your workspace subdomain.' });
        }
        const Job = req.tenantDb.model('Job');
        const jobs = await Job.find({ status: 'open' })
            .select('title description department type location salaryRange requirements roleCategory openings customFields createdAt')
            .lean();

        const protocol = req.protocol;
        const host = req.get('host');

        const jobsWithLinks = jobs.map(job => ({
            ...job,
            applicationLink: `${protocol}://${host}/jobs/apply/${job._id}`
        }));

        res.json({ jobs: jobsWithLinks });
    } catch (err) {
        next(err);
    }
};

/**
 * Get a single job's details for the public application form
 * SECURITY: Uses req.tenantDb for tenant isolation
 */
exports.getPublicJobDetails = async (req, res, next) => {
    try {
        if (!req.tenantDb) {
            return res.status(400).json({ error: 'Workspace context is required. Please access via your workspace subdomain.' });
        }
        const { id } = req.params;
        const Job = req.tenantDb.model('Job');
        const job = await Job.findById(id)
            .select('title description department type location roleCategory customFields')
            .lean();

        if (!job || job.status === 'closed') {
            return res.status(404).json({ error: 'Job not found or already closed' });
        }

        res.json({ job });
    } catch (err) {
        next(err);
    }
};

/**
 * Submit a job application (Public)
 * SECURITY: Uses req.tenantDb for tenant isolation
 */
exports.submitApplication = async (req, res, next) => {
    try {
        if (!req.tenantDb) {
            return res.status(400).json({ error: 'Workspace context is required. Please access via your workspace subdomain.' });
        }
        const { jobId, applicantName, applicantEmail, phone, resumeUrl, coverLetter, customFields } = req.body;

        if (!jobId || !applicantName || !applicantEmail) {
            return res.status(400).json({ error: 'Missing required applicant fields' });
        }

        const Job = req.tenantDb.model('Job');
        const Application = req.tenantDb.model('Application');
        const job = await Job.findById(jobId);
        if (!job || job.status !== 'open') {
            return res.status(404).json({ error: 'Job is no longer open for applications' });
        }

        const application = await Application.create({
            jobId,
            applicantName,
            applicantEmail,
            phone,
            resumeUrl,
            coverLetter,
            customFields: customFields || {}
        });

        res.status(201).json({
            message: 'Application submitted successfully',
            applicationId: application._id
        });
    } catch (err) {
        next(err);
    }
};

/**
 * Manage API Key (Platform Internal)
 */
exports.getApiKey = async (req, res, next) => {
    try {
        const companyId = req.user?.companyId || req.company?._id;
        if (!companyId) return res.status(401).json({ error: 'Company context required' });

        const settings = await Settings.findOne({ companyId });
        res.json({ apiKey: settings?.recruitmentApiKey || '' });
    } catch (err) {
        next(err);
    }
};

exports.generateApiKey = async (req, res, next) => {
    try {
        const companyId = req.user?.companyId || req.company?._id;
        if (!companyId) return res.status(401).json({ error: 'Company context required' });

        const newKey = crypto.randomBytes(32).toString('hex');
        await Settings.findOneAndUpdate({ companyId }, { recruitmentApiKey: newKey }, { upsert: true });
        res.json({ apiKey: newKey });
    } catch (err) {
        next(err);
    }
};
/**
 * Get Platform Branding (Public)
 */
exports.getBranding = async (req, res, next) => {
    try {
        // CVE-3 Fix: Use subdomain from tenant-db middleware first, then query param
        const workspace = req.subdomain || req.query.workspace || null;
        const ps = await PlatformSettings.getInstance();

        // Base branding from Platform (Superadmin)
        let branding = {
            name: ps.platformName || 'IMS',
            logo: ps.logoUrl || '',
            favicon: ps.faviconUrl || '',
            email: ps.supportEmail || '',
            phone: ps.companyPhone || '',
            currency: ps.currency || 'USD',
            themeColor: ps.themeColor || '#4f46e5',
            tagline: ps.brandingTagline || 'Management System',
            address: ps.companyAddress || '',
            website: ps.companyWebsite || '',
            legalName: ps.companyLegalName || '',
            isTenant: false
        };

        // If workspace (slug) is provided, attempt to fetch Company Branding
        if (workspace) {
            const Company = require('../models/superadmin/Company');
            const company = await Company.findOne({ slug: workspace.toLowerCase() });

            if (company && company.databaseConfigured) {
                const dbManager = require('../utils/dbManager');
                const tenantDb = await dbManager.getTenantConnection(company._id, company.mongoUri);
                const CompanyConfig = tenantDb.model('CompanyConfig');
                const config = await CompanyConfig.findOne();

                if (config) {
                    branding = {
                        ...branding,
                        name: config.companyName || branding.name,
                        logo: config.companyLogo || branding.logo,
                        tagline: config.tagline || branding.tagline,
                        themeColor: config.brandColor || branding.themeColor,
                        phone: config.phoneNumber || branding.phone,
                        email: config.companyEmail || config.supportEmail || branding.email,
                        address: config.address ? `${config.address}, ${config.city}, ${config.state}, ${config.country}` : branding.address,
                        website: config.websiteUrl || branding.website,
                        isTenant: true
                    };
                }
            }
        }

        res.json(branding);
    } catch (err) {
        next(err);
    }
};
