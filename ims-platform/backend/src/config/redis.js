'use strict';

const { Redis } = require('ioredis');

const REDIS_URL = process.env.REDIS_URL;

if (!REDIS_URL) {
    console.warn('⚠️  REDIS_URL not set — queue features will be disabled');
}

const redis = REDIS_URL
    ? new Redis(REDIS_URL, {
        maxRetriesPerRequest: null, // Required by BullMQ
        enableReadyCheck: false,
        enableOfflineQueue: false, // Don't hang requests if disconnected
        commandTimeout: 15000,     // Increase to 15s for stability
        tls: REDIS_URL.startsWith('rediss://') ? { rejectUnauthorized: false } : undefined,
        retryStrategy: (times) => {
            const delay = Math.min(times * 100, 5000);
            if (times > 10) {
                console.warn('[Redis] Connection failing after 10 attempts. Entering high-latency retry mode.');
                return 15000; // Keep trying but slowly
            }
            return delay;
        }
    })
    : null;

if (redis) {
    redis.on('connect', () => console.log('✅ Redis connection initialized'));
    redis.on('ready', () => console.log('✅ Redis is ready'));
    redis.on('reconnecting', (ms) => console.log(`🔄 Redis reconnecting in ${ms}ms...`));
    redis.on('end', () => console.warn('🔌 Redis connection ended. Redis-dependent features will fail.'));
    
    redis.on('error', (err) => {
        // Only log serious errors, ignore ECONNREFUSED if expected
        if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND') {
            console.warn(`⚠️  Redis Connection Warning: ${err.code}. Check REDIS_URL or connectivity.`);
            return;
        }
        console.error('❌ Redis error:', err.message);
    });
}

module.exports = { redis };
