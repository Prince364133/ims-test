const DocumentPage = require('../models/DocumentPage');
const googleSheetsService = require('../services/google-sheets.service');

exports.getDocuments = async (req, res, next) => {
    try {
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();

        let documents = [];

        if (settings && settings.googleSheetsId) {
            console.log('[Docs Controller] Fetching from Google Sheets...');
            const sheetDocs = await googleSheetsService.getDocumentation(settings);
            if (sheetDocs && sheetDocs.length > 0) {
                documents = sheetDocs.map(doc => ({
                    ...doc,
                    slug: doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, ''),
                    published: doc.isPublished
                }));
            }
        }

        if (documents.length === 0) {
            console.log('[Docs Controller] Falling back to MongoDB...');
            const docs = await DocumentPage.find({ published: true }).select('title slug category updatedAt createdAt');
            documents = docs;
        }

        // Group by category
        const groupedDocs = documents.reduce((acc, doc) => {
            if (!acc[doc.category]) {
                acc[doc.category] = [];
            }
            acc[doc.category].push(doc);
            return acc;
        }, {});

        res.json({ success: true, documents: groupedDocs });
    } catch (error) {
        next(error);
    }
};

exports.getDocumentBySlug = async (req, res, next) => {
    try {
        const Settings = req.tenantDb.model('Settings');
        const settings = await Settings.findOne();

        if (settings && settings.googleSheetsId) {
            const sheetDocs = await googleSheetsService.getDocumentation(settings);
            const sheetDoc = sheetDocs.find(d => 
                d.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') === req.params.slug
            );

            if (sheetDoc) {
                return res.json({ 
                    success: true, 
                    document: {
                        ...sheetDoc,
                        slug: req.params.slug,
                        published: sheetDoc.isPublished,
                        createdBy: { name: 'System' }
                    } 
                });
            }
        }

        const doc = await DocumentPage.findOne({ slug: req.params.slug, published: true }).populate('createdBy', 'name');
        if (!doc) {
            return res.status(404).json({ success: false, error: 'Document not found' });
        }
        res.json({ success: true, document: doc });
    } catch (error) {
        next(error);
    }
};

exports.createDocument = async (req, res, next) => {
    try {
        const { title, content, category, published } = req.body;
        const doc = await DocumentPage.create({
            title,
            content,
            category,
            published,
            createdBy: req.user._id
        });
        res.status(201).json({ success: true, document: doc });
    } catch (error) {
        next(error);
    }
};

exports.updateDocument = async (req, res, next) => {
    try {
        let doc = await DocumentPage.findById(req.params.id);
        if (!doc) {
            return res.status(404).json({ success: false, error: 'Document not found' });
        }

        doc = await DocumentPage.findByIdAndUpdate(req.params.id, {
            ...req.body,
            updatedBy: req.user._id
        }, { new: true, runValidators: true });

        res.json({ success: true, document: doc });
    } catch (error) {
        next(error);
    }
};

exports.deleteDocument = async (req, res, next) => {
    try {
        const doc = await DocumentPage.findById(req.params.id);
        if (!doc) {
            return res.status(404).json({ success: false, error: 'Document not found' });
        }
        await doc.deleteOne();
        res.json({ success: true, data: {} });
    } catch (error) {
        next(error);
    }
};
