'use strict';

const Sentry = require('../config/sentry');

/**
 * Global Express error handler.
 * MUST be last middleware registered in server.js (after Sentry).
 */
function errorHandler(err, req, res, next) {
    // Log to console in development
    if (process.env.NODE_ENV !== 'production') {
        console.error('[ErrorHandler]', err);
    }

    // Capture unhandled errors in Sentry (if not already captured)
    if (process.env.SENTRY_DSN && err.status !== 401 && err.status !== 403) {
        Sentry.captureException(err);
    }

    // Mongoose validation error
    if (err.name === 'ValidationError') {
        const fields = Object.keys(err.errors).join(', ');
        return res.status(400).json({
            error: `One or more fields are invalid (${fields}). Please check your input.`,
            details: Object.values(err.errors).map((e) => e.message)
        });
    }


    // Mongoose duplicate key
    if (err.code === 11000) {
        const field = Object.keys(err.keyValue || {})[0] || 'field';
        return res.status(409).json({ error: `This ${field} is already in use. Please try another one.` });
    }

    // Mongoose cast error (invalid ObjectId)
    if (err.name === 'CastError') {
        return res.status(400).json({ error: 'We couldn\'t find what you were looking for. The provided ID is invalid.' });
    }

    // JWT errors
    if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ error: 'Your session is invalid. Please sign in again.' });
    }
    if (err.name === 'TokenExpiredError') {
        return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
    }

    // Multer file size error
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'This file is too large. Please upload a file smaller than 5MB.' });
    }

    // Mongoose buffering timeout
    if (err.message && err.message.includes('buffering timed out')) {
        return res.status(503).json({
            error: 'We\'re having trouble connecting to your workspace data. Please try again in 30 seconds.',
            details: 'Connection timeout'
        });
    }

    const status = err.status || err.statusCode || 500;
    let message = err.message || 'An unexpected error occurred. Please try again or contact support.';

    if (status === 500) {
        message = 'An unexpected error occurred on our end. Please try again in a few moments.';
    }

    // Role-specific instruction suffix
    const role = req.user?.role;
    const companyName = req.company?.name || req.company?.companyName || 'your company';
    const instruction = (!role || role === 'admin' || role === 'superAdmin')
        ? ' Please contact support for assistance.'
        : ` Please contact ${companyName}'s administrator for assistance.`;

    // Only append instruction to relevant errors (400, 401, 403, 500)
    if (status === 400 || status === 401 || status === 403 || status === 500 || err.name === 'ValidationError') {
        message += instruction;
    }

    res.status(status).json({ error: message });
}

module.exports = errorHandler;
