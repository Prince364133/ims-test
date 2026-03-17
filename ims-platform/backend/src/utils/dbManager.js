const mongoose = require('mongoose');
const Company = require('../models/superadmin/Company');

/**
 * Helper to get tenant DB connection by ID.
 * Fetches company from superadmin DB to get mongoUri.
 */
exports.getTenantDb = async (tenantId) => {
    if (!tenantId) return null;
    const company = await Company.findById(tenantId);
    if (!company || !company.mongoUri) {
        throw new Error(`Tenant DB connection failed: Company ${tenantId} not found or URI missing`);
    }
    return exports.getTenantConnection(company._id, company.mongoUri);
};

// Cache of tenant connections to avoid exhausting connection pools
// Structure: { [tenantIdStr]: { db: mongoose.Connection, lastAccessed: number } }
const tenantConnections = {};

// Background task to evict idle tenant DB connections
const IDLE_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes
setInterval(async () => {
    const now = Date.now();
    for (const [tenantIdStr, data] of Object.entries(tenantConnections)) {
        if (now - data.lastAccessed > IDLE_TIMEOUT_MS) {
            console.log(`[DB Manager] Evicting idle connection for tenant: ${tenantIdStr}`);
            try {
                if (data.db.readyState !== 0) {
                    await data.db.close();
                }
            } catch (err) {
                console.error(`[DB Manager] Error closing idle connection ${tenantIdStr}:`, err);
            }
            delete tenantConnections[tenantIdStr];
        }
    }
}, 5 * 60 * 1000); // Check every 5 minutes

/**
 * Gets or creates a Mongoose database connection for a specific tenant.
 * @param {String} companyId - The ID of the tenant's company.
 * @param {String} mongoUri - The MongoDB connection string for the tenant.
 * @returns {mongoose.Connection} The tenant's isolated database connection.
 */
exports.getTenantConnection = async (companyId, mongoUri) => {
    if (!companyId || !mongoUri) {
        throw new Error('companyId and mongoUri are required to get tenant connection');
    }

    const tenantIdStr = companyId.toString();

    // Return cached connection if it exists and is open
    if (tenantConnections[tenantIdStr] && tenantConnections[tenantIdStr].db.readyState === 1) {
        tenantConnections[tenantIdStr].lastAccessed = Date.now();
        return tenantConnections[tenantIdStr].db;
    }

    // Create a new isolated connection
    console.log(`[DB Manager] Creating new connection for tenant: ${tenantIdStr}`);

    const db = mongoose.createConnection(mongoUri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 30000,
        socketTimeoutMS: 45000,
    });

    // Handle connection errors
    db.on('error', (err) => {
        console.error(`[DB Manager] Tenant DB connection error (${tenantIdStr}):`, err);
    });

    // Await successful connection
    console.log(`[DB Manager] Waiting for connection to open for ${tenantIdStr}...`);
    await new Promise((resolve, reject) => {
        db.once('open', () => {
            console.log(`[DB Manager] Connection OPENED for ${tenantIdStr}`);
            resolve();
        });
        db.once('error', (err) => {
            console.error(`[DB Manager] Connection FAILED for ${tenantIdStr}:`, err.message);
            reject(err);
        });
    });

    // Load models into this specific connection
    exports.loadTenantModels(db);
    db.companyId = companyId; // Attach for service usage

    tenantConnections[tenantIdStr] = { db, lastAccessed: Date.now() };
    return db;
};

/**
 * Destroys a tenant connection (e.g., if their subscription ends or they are deleted).
 */
exports.destroyTenantConnection = async (companyId) => {
    const tenantIdStr = companyId.toString();
    if (tenantConnections[tenantIdStr]) {
        console.log(`[DB Manager] Closing connection for tenant: ${tenantIdStr}`);
        await tenantConnections[tenantIdStr].db.close();
        delete tenantConnections[tenantIdStr];
    }
};

/**
 * Injects all schemas into the tenant connection.
 */
exports.loadTenantModels = (conn) => {
    const schemas = exports.getTenantSchemas();
    for (const [name, schema] of Object.entries(schemas)) {
        if (!conn.models[name]) {
            conn.model(name, schema);
        }
    }
};

/**
 * Returns a mapping of all tenant model names to their schemas.
 */
exports.getTenantSchemas = () => {
    const jobModels = require('../models/Job');
    const chatModels = require('../models/Chat');
    const getS = (mod) => mod.schema || mod;

    return {
        'User': getS(require('../models/User')),
        'Project': getS(require('../models/Project')),
        'Task': getS(require('../models/Task')),
        'Client': getS(require('../models/Client')),
        'Attendance': getS(require('../models/Attendance')),
        'Leave': getS(require('../models/Leave')),
        'Job': getS(jobModels.Job),
        'Application': getS(jobModels.Application),
        'Settings': getS(require('../models/Settings')),
        'Document': getS(require('../models/Document')),
        'Notification': getS(require('../models/Notification')),
        'Chat': getS(chatModels.Chat),
        'Message': getS(chatModels.Message),
        'AutomationLog': getS(require('../models/AutomationLog')),
        'EmailLog': getS(require('../models/EmailLog')),
        'AuditLog': getS(require('../models/AuditLog')),
        'Salary': getS(require('../models/Salary')),
        'Expense': getS(require('../models/Expense')),
        'Invoice': getS(require('../models/Invoice')),
        'Review': getS(require('../models/Review')),
        'CalendarEvent': getS(require('../models/CalendarEvent')),
        'Asset': getS(require('../models/Asset')),
        'Category': getS(require('../models/Category')),
        'Milestone': getS(require('../models/Milestone')),
        'TimeLog': getS(require('../models/TimeLog')),
        'MeetingLog': getS(require('../models/MeetingLog')),
        'CompanyConfig': getS(require('../models/CompanyConfig')),
        'Onboarding': getS(require('../models/Onboarding')),
        'DocumentPage': getS(require('../models/DocumentPage')),
        'TenantTransaction': getS(require('../models/TenantTransaction')),
        'UserPreference': getS(require('../models/UserPreference')),
        'Holiday': getS(require('../models/Holiday')),
        'Goal': getS(require('../models/Goal')),
        'Lead': getS(require('../models/crm/Lead')),
        'Account': getS(require('../models/crm/Account')),
        'Contact': getS(require('../models/crm/Contact')),
        'Opportunity': getS(require('../models/crm/Opportunity')),
        'Quote': getS(require('../models/crm/Quote')),
        'SalesActivity': getS(require('../models/crm/SalesActivity')),
        'SalesTask': getS(require('../models/crm/SalesTask')),
        'SalesForecast': getS(require('../models/crm/SalesForecast')),
        'Vendor': getS(require('../models/Vendor')),
        'VendorBill': getS(require('../models/VendorBill')),
        'Note': getS(require('../models/Note')),
        'ContentCalendar': getS(require('../models/ContentCalendar')),
        'CalendarContentPiece': getS(require('../models/CalendarContentPiece')),
        'CalendarTemplate': getS(require('../models/CalendarTemplate')),
        'AiRequestLog': getS(require('../models/AiRequestLog')),
    };
};

