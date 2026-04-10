'use strict';

const jwt = require('jsonwebtoken');

/**
 * Protect routes — verifies JWT Bearer token, attaches req.user
 */
async function protect(req, res, next) {
    if (process.env.DEBUG_AUTH === 'true') {
        console.log(`[Auth] PROTECT: ${req.method} ${req.url}`);
    }
    try {
        let token;
        const authHeader = req.headers.authorization;
        if (authHeader && authHeader.startsWith('Bearer ')) {
            token = authHeader.substring(7);
        } else if (req.query.token) {
            token = req.query.token;
        }

        if (!token) {
            return res.status(401).json({ error: 'Authentication required. Please log in.' });
        }

        const secret = process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET;
        const decoded = jwt.verify(token, secret);

        // Ensure multitenancy DB connection is established by proceeding middleware
        if (!req.tenantDb) {
            return res.status(500).json({ error: 'We couldn\'t identify your workspace connection. Please ensure your Company ID is correct.' });
        }

        const User = req.tenantDb.model('User');
        const user = await User.findById(decoded.id).select('+mfaSecret').lean();


        if (!user) {
            return res.status(401).json({ error: 'Your account could not be found. Please sign in again.' });
        }

        if (!user.isActive) {
            return res.status(401).json({ error: 'Your account has been deactivated. Please contact your administrator.' });
        }

        // Attach user and decoded companyId
        req.user = user;
        // Normalize role if missing (fallback to roles[0] or default)
        if (!req.user.role) {
            req.user.role = (user.roles && user.roles.length > 0) ? user.roles[0] : 'employee';
        }
        req.user.companyId = decoded.companyId || req.company?._id;
        next();
    } catch (err) {
        console.error(`[Auth] protect ERROR: ${err.name} - ${err.message}`);
        if (err.name === 'TokenExpiredError' || err.name === 'JsonWebTokenError' || err instanceof SyntaxError) {
            const message = err.name === 'TokenExpiredError' 
                ? 'Your session has expired. Please sign in again.' 
                : 'Your session is invalid. Please sign in again.';
            return res.status(401).json({ error: message });
        }
        next(err);
    }
}

/**
 * Sign an access token
 */
function signAccessToken(userId, companyId) {
    const secret = process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET;
    return jwt.sign({ id: userId, companyId }, secret, {
        expiresIn: `${process.env.ACCESS_TOKEN_EXPIRE_MINUTES || 15}m`,
    });
}

/**
 * Sign a refresh token
 */
function signRefreshToken(userId, companyId) {
    return jwt.sign({ id: userId, companyId }, process.env.JWT_REFRESH_SECRET, {
        expiresIn: `${process.env.REFRESH_TOKEN_EXPIRE_DAYS || 7}d`,
    });
}

/**
 * Authorize roles
 * @param  {...string} roles
 */
function authorize(...roles) {
    return (req, res, next) => {
        if (process.env.DEBUG_AUTH === 'true') {
            console.log(`[RBAC] User: ${req.user?.email}, Current Role: "${req.user?.role}", Allowed Roles: [${roles}]`);
        }

        if (!req.user || !roles.includes(req.user.role)) {
            if (process.env.DEBUG_AUTH === 'true') {
                console.log(`[RBAC] Access DENIED for ${req.user?.email}`);
            }
            return res.status(403).json({
                error: 'You don\'t have permission to perform this action. Please contact your administrator if you believe this is an error.'
            });
        }
        if (process.env.DEBUG_AUTH === 'true') {
            console.log(`[RBAC] Access GRANTED for ${req.user?.email}`);
        }
        next();
    };
}

/**
 * Require Admin or HR role
 */
function requireAdminOrHR(req, res, next) {
    if (req.user && ['admin', 'hr'].includes(req.user.role)) {
        return next();
    }
    return res.status(403).json({ error: 'You need Admin or HR permissions to access this area.' });
}

module.exports = { protect, authorize, signAccessToken, signRefreshToken, requireAdminOrHR };
