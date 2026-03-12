'use strict';

const express = require('express');
const router = express.Router();
const docController = require('../controllers/doc.controller');
const { protect, authorize } = require('../middleware/auth');

// Publicly readable docs for authenticated users:
router.get('/', protect, docController.getDocuments);
router.get('/:slug', protect, docController.getDocumentBySlug);

// Admin / HR only write operations
router.use(protect);
router.use(authorize('admin', 'hr'));

router.post('/', docController.createDocument);
router.put('/:id', docController.updateDocument);
router.delete('/:id', docController.deleteDocument);

module.exports = router;
