'use strict';

const multer = require('multer');
const { uploadToCloudinary } = require('../config/cloudinary');
const googleDriveService = require('../services/google-drive.service');
const fs = require('fs');
const path = require('path');

// In-memory storage — we primarily upload to cloud
const storage = multer.memoryStorage();

const upload = multer({
    storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    fileFilter: (req, file, cb) => {
        const allowed = [
            'image/jpeg', 'image/png', 'image/gif', 'image/webp',
            'application/pdf', 'application/msword',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            'application/vnd.ms-excel',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'text/plain', 'text/csv',
        ];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error(`File type '${file.mimetype}' not allowed`), false);
        }
    },
});

/**
 * Middleware to handle file uploads to preferred storage mode
 * Multi-tenant aware: fetches settings from req.tenantDb
 */
function handleUpload(folder = 'general') {
    return async (req, res, next) => {
        if (!req.file) return next();

        // Ensure tenantDb is present
        if (!req.tenantDb) {
            console.error('[Upload Middleware] tenantDb not found. Check if tenant-db middleware is correctly applied.');
            return res.status(500).json({ error: 'Tenant context missing for upload' });
        }

        try {
            const Settings = req.tenantDb.model('Settings');
            const settings = await Settings.findOne({}).lean();
            const preferredMode = settings?.storageMode || 'google_drive';

            let result = null;

            // Attempt Preferred Storage
            if (preferredMode === 'google_drive') {
                try {
                    const driveResult = await googleDriveService.uploadFile(req.file.buffer, {
                        name: req.file.originalname,
                        mimeType: req.file.mimetype,
                    }, settings);

                    result = {
                        fileUrl: driveResult.webViewLink || driveResult.webContentLink,
                        fileId: driveResult.id,
                        storageType: 'google_drive'
                    };
                } catch (err) {
                    console.warn('[Upload Middleware] Google Drive upload failed, falling back:', err.message);
                }
            } else if (preferredMode === 'cloudinary') {
                try {
                    const cloudResult = await uploadToCloudinary(req.file.buffer, {
                        folder: `ims/${folder}`,
                        resourceType: req.file.mimetype.startsWith('image') ? 'image' : 'raw',
                        config: {
                            cloudName: settings.cloudinaryCloudName,
                            apiKey: settings.cloudinaryApiKey,
                            apiSecret: settings.cloudinaryApiSecret
                        }
                    });
                    result = {
                        fileUrl: cloudResult.secure_url,
                        fileId: cloudResult.public_id,
                        storageType: 'cloudinary'
                    };
                } catch (err) {
                    console.warn('[Upload Middleware] Cloudinary upload failed, falling back:', err.message);
                }
            }

            // Fallback to Local Storage if preferred failed
            if (!result) {
                const uploadDir = path.join(process.cwd(), 'uploads');
                if (!fs.existsSync(uploadDir)) {
                    fs.mkdirSync(uploadDir, { recursive: true });
                }

                const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
                const fileName = uniqueSuffix + '-' + req.file.originalname;
                const filePath = path.join(uploadDir, fileName);

                fs.writeFileSync(filePath, req.file.buffer);

                const protocol = req.protocol;
                const host = req.get('host');
                const fileUrl = `${protocol}://${host}/uploads/${fileName}`;

                result = {
                    fileUrl,
                    fileId: fileName,
                    storageType: 'local',
                    isFallback: true,
                    localPath: filePath
                };
            }

            req.storageResult = result;
            next();
        } catch (err) {
            console.error('[Upload Middleware] Fatal error:', err);
            next(err);
        }
    };
}

module.exports = { upload, handleUpload };
