const mongoose = require('mongoose');
const Company = require('../models/superadmin/Company');

/**
 * Helper to get tenant DB connection by ID.
 * Fetches company from superadmin DB to get mongoUri.
 */
exports.getTenantDb = async (tenantId) => {
    if (!tenantId) return null;
    
    // Prevent CastError if tenantId is not a valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
        console.error(`[DB Manager] Invalid tenantId attempted: "${tenantId}"`);
        throw new Error(`Tenant DB connection failed: Invalid workspace identifier "${tenantId}"`);
    }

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
 * Helper to extract schema from a required module or model object.
 */
const getS = (obj) => (obj && (obj.schema || obj));

/**
 * Injects all schemas into the tenant connection.
 */
exports.loadTenantModels = (conn) => {
    const schemas = exports.getTenantSchemas();
    for (const [name, schemaData] of Object.entries(schemas)) {
        if (!conn.models[name]) {
            const schema = getS(schemaData);
            if (!schema) {
                console.error(`[DB Manager] ERROR: No schema found for model "${name}"`);
                continue;
            }
            conn.model(name, schema);
        }
    }
};

/**
 * Returns a mapping of all tenant model names to their schemas.
 */
exports.getTenantSchemas = () => {
    const schemas = {};
    const modelPaths = {
        'User': '../models/User',
        'Project': '../models/Project',
        'Task': '../models/Task',
        'Client': '../models/Client',
        'Attendance': '../models/Attendance',
        'Leave': '../models/Leave',
        'Settings': '../models/Settings',
        'Document': '../models/Document',
        'Notification': '../models/Notification',
        'AutomationLog': '../models/AutomationLog',
        'EmailLog': '../models/EmailLog',
        'AuditLog': '../models/AuditLog',
        'Salary': '../models/Salary',
        'Expense': '../models/Expense',
        'Invoice': '../models/Invoice',
        'Review': '../models/Review',
        'CalendarEvent': '../models/CalendarEvent',
        'Asset': '../models/Asset',
        'Category': '../models/Category',
        'Milestone': '../models/Milestone',
        'TimeLog': '../models/TimeLog',
        'MeetingLog': '../models/MeetingLog',
        'CompanyConfig': '../models/CompanyConfig',
        'Onboarding': '../models/Onboarding',
        'TenantTransaction': '../models/TenantTransaction',
        'UserPreference': '../models/UserPreference',
        'Holiday': '../models/Holiday',
        'Goal': '../models/Goal',
        'Lead': '../models/crm/Lead',
        'Account': '../models/crm/Account',
        'Contact': '../models/crm/Contact',
        'Opportunity': '../models/crm/Opportunity',
        'Quote': '../models/crm/Quote',
        'SalesActivity': '../models/crm/SalesActivity',
        'SalesTask': '../models/crm/SalesTask',
        'SalesForecast': '../models/crm/SalesForecast',
        'Vendor': '../models/Vendor',
        'VendorBill': '../models/VendorBill',
        'Note': '../models/Note',
        'ContentCalendar': '../models/ContentCalendar',
        'CalendarContentPiece': '../models/CalendarContentPiece',
        'CalendarTemplate': '../models/CalendarTemplate',
        'AiRequestLog': '../models/AiRequestLog',
    };

    for (const [name, path] of Object.entries(modelPaths)) {
        try {
            schemas[name] = require(path);
        } catch (err) {
            console.error(`[DB Manager] ERROR: Failed to require model "${name}" from ${path}:`, err.message);
        }
    }

    // Special cases for multi-schema files
    try {
        const jobModels = require('../models/Job');
        schemas['Job'] = jobModels.Job;
        schemas['Application'] = jobModels.Application;
        
        const chatModels = require('../models/Chat');
        schemas['Chat'] = chatModels.Chat;
        schemas['Message'] = chatModels.Message;
    } catch (err) {
        console.error(`[DB Manager] ERROR: Failed to load multi-schema models:`, err.message);
    }

    return schemas;
};


