'use strict';

const express = require('express');
const router = express.Router();

// Enhanced health endpoint — reports DB, Redis and Queue status
router.get('/', async (req, res) => {
    const mongoose = require('mongoose');
    const { getRedis, getEmailQueue, getNotificationQueue, getAutomationQueue } = require('../services/queue.service');

    const dbState = ['disconnected', 'connected', 'connecting', 'disconnecting'];

    let redisConnected = false;
    let queuesStatus = 'disabled';

    try {
        const redis = getRedis();
        if (redis) {
            redisConnected = redis.status === 'ready';
            queuesStatus = 'active';

            // Basic queue health check (optional, just presence here)
            const eQ = getEmailQueue();
            const nQ = getNotificationQueue();
            const aQ = getAutomationQueue();
            if (!eQ || !nQ || !aQ) queuesStatus = 'degraded';
        }
    } catch (err) {
        redisConnected = false;
    }

    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        environment: process.env.NODE_ENV,
        database: dbState[mongoose.connection.readyState] || 'unknown',
        redis: redisConnected ? 'connected' : 'disconnected',
        queues: queuesStatus,
        version: require('../../package.json').version,
    });
});

module.exports = router;
