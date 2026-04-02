'use strict';

require('dotenv').config();

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception thrown:', err);
});

// ─── Sentry must be initialized FIRST ────────────────────────────────────────
const Sentry = require('./src/config/sentry');

const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');

const { connectDB } = require('./src/config/db');
const { initSocket } = require('./src/sockets');
const { initQueues } = require('./src/services/queue.service');
const CronService = require('./src/services/cron.service');
const errorHandler = require('./src/middleware/error');

// ─── Route imports ────────────────────────────────────────────────────────────
const authRoutes = require('./src/routes/auth.routes');
const userRoutes = require('./src/routes/user.routes');
const projectRoutes = require('./src/routes/project.routes');
const taskRoutes = require('./src/routes/task.routes');
const clientRoutes = require('./src/routes/client.routes');
const attendanceRoutes = require('./src/routes/attendance.routes');
const hrmsRoutes = require('./src/routes/hrms.routes');
const chatRoutes = require('./src/routes/chat.routes');
const notificationRoutes = require('./src/routes/notification.routes');
const fileRoutes = require('./src/routes/file.routes');
const goalRoutes = require('./src/routes/goal.routes');
const jobRoutes = require('./src/routes/job.routes');
const applicationRoutes = require('./src/routes/application.routes');
const salaryRoutes = require('./src/routes/salary.routes');
const webhookRoutes = require('./src/routes/webhook.routes');
const healthRoutes = require('./src/routes/health.routes');
const aiRoutes = require('./src/routes/ai.routes');
const settingsRoutes = require('./src/routes/settings.routes');
const leaveRoutes = require('./src/routes/leave.routes');
const superAdminRoutes = require('./src/routes/superadmin.routes');
const supportRoutes = require('./src/routes/support.routes');
const billingRoutes = require('./src/routes/billing.routes');
const salesRoutes = require('./src/routes/sales.routes');
const analyticsRoutes = require('./src/routes/analytics.routes');
const subscriptionGuard = require('./src/middleware/subscription-guard');
const SubscriptionCronService = require('./src/services/subscriptionCron.service');

// ─── App setup ────────────────────────────────────────────────────────────────
const app = express();
const server = http.createServer(app);

// ─── JWT Hardening ──────────────────────────────────────────────────────────
const JWT_SECRET = process.env.JWT_SECRET || process.env.JWT_ACCESS_SECRET;
if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
    console.error('❌ FATAL: JWT_SECRET or JWT_ACCESS_SECRET must be defined in production.');
    process.exit(1);
}

// ─── Security middleware ───────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(compression());

// ─── CORS ─────────────────────────────────────────────────────────────────────
const allowedOrigins = process.env.CLIENT_URL 
    ? process.env.CLIENT_URL.split(',').map(item => item.trim()) 
    : [];

app.use(cors({
    origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        
        if (process.env.NODE_ENV === 'production') {
            if (allowedOrigins.indexOf(origin) !== -1) {
                callback(null, true);
            } else {
                console.warn(`[CORS] Blocked request from unauthorized origin: ${origin}`);
                callback(new Error('Not allowed by CORS'));
            }
        } else {
            // In development, allow all
            callback(null, true);
        }
    },
    credentials: true,
}));

// ─── Body parsing ─────────────────────────────────────────────────────────────
app.use(express.json({
    limit: '5mb',
    verify: (req, res, buf) => { req.rawBody = buf; }
}));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(mongoSanitize());
app.use('/uploads', express.static('uploads'));

// ─── Logging ──────────────────────────────────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
    // Only log in dev or if explicitly enabled to save I/O in production
    if (process.env.NODE_ENV === 'development') {
        app.use(morgan('dev'));
    } else if (process.env.ENABLE_ACCESS_LOGS === 'true') {
        app.use(morgan('combined'));
    }
}

// ─── Rate limiting ────────────────────────────────────────────────────────────
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 min
    max: 3000, // Increased for dev; will be handled by skip logic for localhost
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => {
        const host = req.headers.host || '';
        return host.includes('localhost') || host.includes('127.0.0.1');
    },
    message: { error: 'Too many requests, please try again later.' },
});
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50,
    message: { error: 'Too many auth attempts, please try again later.' },
});
app.use(globalLimiter);

// ─── Sentry request handler ───────────────────────────────────────────────────
app.use(Sentry.Handlers.requestHandler());

// ─── Multi-Tenant DB Middleware ────────────────────────────────────────────────
app.use(require('./src/middleware/tenant-db'));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/api', require('./src/routes/index.routes'));


// ─── Root ─────────────────────────────────────────────────────────────────────
app.get('/', (req, res) => {
    res.json({
        status: 'ok',
        message: '🚀 Platform API is running',
        environment: process.env.NODE_ENV,
        timestamp: new Date().toISOString(),
    });
});

// ─── Sentry error handler ─────────────────────────────────────────────────────
app.use(Sentry.Handlers.errorHandler());

// ─── Global error handler ─────────────────────────────────────────────────────
app.use(errorHandler);

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.url} not found` });
});

// ─── Bootstrap ───────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;

async function bootstrap() {
    try {
        await connectDB();
        initSocket(server);
        await initQueues();
        CronService.init(); // Initialize Scheduled Tasks
        SubscriptionCronService.start(); // Subscription expiry + reminder emails
        server.listen(PORT, () => {
            console.log(`\n🚀 Platform API running on port ${PORT}`);
            console.log(`📡 Environment: ${process.env.NODE_ENV}`);
            console.log(`🌐 CORS origin: ${allowedOrigins.join(', ')}\n`);
        });
    } catch (err) {
        console.error('❌ Bootstrap failed:', err);
        process.exit(1);
    }
}

bootstrap();

module.exports = app;
