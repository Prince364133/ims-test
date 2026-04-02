const DocumentPage = require('../models/DocumentPage');

exports.getDocuments = async (req, res, next) => {
    try {
        const documents = await DocumentPage.find({ published: true }).select('title slug category updatedAt createdAt');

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
