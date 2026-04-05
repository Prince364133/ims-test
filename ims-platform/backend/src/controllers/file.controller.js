'use strict';

const googleDriveService = require('../services/google-drive.service');
const AutomationService = require('../services/automation.service');
const AIAutomationService = require('../services/ai-automation.service');

exports.uploadFile = async (req, res, next) => {
    try {
        if (!req.storageResult) {
            return res.status(400).json({ error: 'File upload failed — Storage not configured' });
        }

        const Document = req.tenantDb.model('Document');
        const Project = req.tenantDb.model('Project');
        const Settings = req.tenantDb.model('Settings');

        let taggedUsers = [];
        try {
            if (req.body.taggedUsers) {
                taggedUsers = typeof req.body.taggedUsers === 'string' ? JSON.parse(req.body.taggedUsers) : req.body.taggedUsers;
            }
        } catch (e) {
            console.error('Error parsing taggedUsers in uploadFile:', e);
        }

        const { name, relatedId, relatedModel, description, tags, isConfidential, folder: bodyFolder } = req.body;

        // Tags parsing
        let tagList = [];
        try {
            if (tags) {
                tagList = typeof tags === 'string' ? JSON.parse(tags) : tags;
            }
        } catch (e) {
            console.error('Error parsing tags in uploadFile:', e);
        }

        // Hierarchical Organization
        let hierarchicalFolder = bodyFolder || 'company/general';
        if (relatedModel === 'Project' && relatedId) {
            const project = await Project.findById(relatedId).lean();
            if (project) {
                const clientId = project.clientIds && project.clientIds.length > 0 ? project.clientIds[0] : 'public';
                hierarchicalFolder = `company/clients/${clientId}/${project._id}/documents`;
            }
        }

        const doc = await Document.create({
            name: name || req.file.originalname,
            fileUrl: req.storageResult.fileUrl,
            fileId: req.storageResult.fileId,
            storageType: req.storageResult.storageType,
            fileType: req.file.mimetype,
            fileSize: req.file.size,
            folder: hierarchicalFolder,
            uploadedBy: req.user._id,
            relatedId: relatedId || null,
            relatedModel: relatedModel || '',
            description: description || '',
            tags: tagList,
            isConfidential: isConfidential === 'true' || isConfidential === true,
            isLinkOnly: false
        });

        // Trigger Automation for file upload
        await AutomationService.trigger({
            eventType: 'document_uploaded',
            triggeredBy: req.user._id,
            relatedItem: { itemId: doc._id, itemModel: 'Document' },
            description: `Document "${doc.name}" was uploaded to: ${doc.folder}`,
            metadata: { fileName: doc.name, folder: doc.folder, fileUrl: doc.fileUrl }
        }, req.tenantDb);

        // Trigger AI classification (Async)
        (async () => {
            try {
                const settings = await Settings.findOne().lean();
                const aiResult = await AIAutomationService.classifyDocument(doc.description || doc.name, settings);
                if (aiResult.category && aiResult.category !== 'General') {
                    await Document.findByIdAndUpdate(doc._id, { category: aiResult.category });
                }
            } catch (e) {
                console.error('AI Classification Error:', e.message);
            }
        })();

        // Handle tagged users
        if (taggedUsers.length > 0) {
            for (const userId of taggedUsers) {
                await AutomationService.trigger({
                    eventType: 'document_shared',
                    triggeredBy: req.user._id,
                    targetUser: userId,
                    relatedItem: { itemId: doc._id, itemModel: 'Document' },
                    description: `${req.user.name} shared a document with you: ${doc.name}`,
                    metadata: { fileName: doc.name, fileUrl: doc.fileUrl }
                }, req.tenantDb);
            }
        }

        const storageMsg = req.storageResult.isFallback
            ? `NOTE: Cloud storage unavailable. File stored securely on local system: ${req.storageResult.fileId}`
            : `File stored successfully on ${req.storageResult.storageType === 'google_drive' ? 'Google Drive' : 'Cloudinary'}`;

        res.status(201).json({
            document: doc,
            url: doc.fileUrl,
            message: storageMsg
        });
    } catch (err) { next(err); }
};

exports.addFileLink = async (req, res, next) => {
    try {
        const Document = req.tenantDb.model('Document');
        const { name, fileUrl, folder = 'general', relatedId, relatedModel, description, tags, isConfidential, category = 'General' } = req.body;
        if (!fileUrl) return res.status(400).json({ error: 'File URL is required' });

        const doc = await Document.create({
            name,
            fileUrl,
            fileId: '',
            storageType: 'external',
            fileType: 'link',
            fileSize: 0,
            folder,
            category,
            uploadedBy: req.user._id,
            relatedId: relatedId || null,
            relatedModel: relatedModel || '',
            description: description || '',
            tags: tags || [],
            isConfidential: !!isConfidential,
            isLinkOnly: true
        });
        res.status(201).json({ document: doc });
    } catch (err) { next(err); }
};

exports.getFiles = async (req, res, next) => {
    try {
        const Document = req.tenantDb.model('Document');
        const { folder, relatedId, relatedModel, tags, search } = req.query;
        const query = { deletedAt: null };

        if (folder) query.folder = folder;
        if (relatedId) query.relatedId = relatedId;
        if (relatedModel) query.relatedModel = relatedModel;

        if (tags) {
            const tagList = Array.isArray(tags) ? tags : tags.split(',');
            query.tags = { $in: tagList };
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } }
            ];
        }

        // RBAC: Non-admin/finance users shouldn't see confidential docs
        const authUser = req.user;
        const hasFullAccess = authUser.roles && (authUser.roles.includes('admin') || authUser.roles.includes('finance'));
        const isSelf = authUser.role === 'admin' || authUser.role === 'finance'; // Simplification if user object has .role

        if (!hasFullAccess && authUser.role !== 'admin' && authUser.role !== 'finance') {
            query.isConfidential = { $ne: true };
        }

        const files = await Document.find(query)
            .populate('uploadedBy', 'name email')
            .sort({ createdAt: -1 }).lean();
        res.json({ files });
    } catch (err) { next(err); }
};

exports.deleteFile = async (req, res, next) => {
    try {
        const Document = req.tenantDb.model('Document');
        const Settings = req.tenantDb.model('Settings');

        const doc = await Document.findById(req.params.id);
        if (!doc) return res.status(404).json({ error: 'File not found' });

        if (doc.storageType === 'google_drive') {
            try {
                const settings = await Settings.findOne().lean();
                await googleDriveService.deleteFile(doc.fileId, settings);
            } catch (err) {
                console.warn('Failed to delete from Google Drive:', err.message);
            }
        } else if (doc.storageType === 'cloudinary') {
            // Cloudinary deletion usually requires specific config too
            // If the global config works, that's fine, but tenant-specific is safer
        }

        await Document.findByIdAndUpdate(req.params.id, { deletedAt: new Date() });
        res.json({ message: 'File deleted successfully' });
    } catch (err) { next(err); }
};

exports.signFile = async (req, res, next) => {
    try {
        const Document = req.tenantDb.model('Document');
        const doc = await Document.findById(req.params.id);
        if (!doc) return res.status(404).json({ error: 'Document not found' });

        await AutomationService.trigger({
            eventType: 'document_signed',
            triggeredBy: req.user._id,
            relatedItem: { itemId: doc._id, itemModel: 'Document' },
            description: `Document "${doc.name}" has been signed by ${req.user.name}.`,
            metadata: { fileName: doc.name, signer: req.user.name }
        }, req.tenantDb);

        res.json({ message: 'Document signed successfully', document: doc });
    } catch (err) { next(err); }
};
