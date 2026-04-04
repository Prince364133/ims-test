'use strict';

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const { requireHR, requireManager, requireEmployee } = require('../middleware/rbac');
const { upload, handleUpload } = require('../middleware/upload');
const ctrl = require('../controllers/client.controller');

router.get('/', protect, requireEmployee, ctrl.getClients);
router.post('/', protect, requireHR, ctrl.createClient);
router.get('/:id', protect, ctrl.getClientById);
router.put('/:id', protect, requireHR, upload.single('logo'), handleUpload('logos', { isLogo: true }), ctrl.updateClient);
router.delete('/:id', protect, requireHR, ctrl.deleteClient);

module.exports = router;
