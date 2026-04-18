'use strict';

const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const dbManager = require('../utils/dbManager');

// Map userId → Set of socket IDs
const onlineUsers = new Map();

let ioInstance;

function initSocket(httpServer) {
    const io = new Server(httpServer, {
        cors: {
            origin: process.env.CLIENT_URL || '*',
            credentials: true,
        },
        pingTimeout: 60000,
    });

    ioInstance = io;

    // ── Auth middleware ──────────────────────────────────────────────────────────
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];
            if (!token) return next(new Error('Authentication required'));

            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            
            // Get tenant connection to find user
            const tenantDb = await dbManager.getTenantDb(decoded.companyId);
            const User = tenantDb.model('User');
            
            const user = await User.findById(decoded.id).lean();
            if (!user || !user.isActive) return next(new Error('User not found or inactive'));

            socket.userId = user._id.toString();
            socket.companyId = decoded.companyId;
            socket.user = user;
            next();
        } catch (err) {
            next(new Error('Invalid token'));
        }
    });

    io.on('connection', (socket) => {
        const userId = socket.userId;
        const companyId = socket.companyId;
        console.log(`[Socket] ${socket.user.name} connected (${socket.id}) to company ${companyId}`);

        // Track online users
        if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
        onlineUsers.get(userId).add(socket.id);

        // Join private user room for targeted notifications
        socket.join(`user:${userId}`);

        // Join company room for activity feed
        if (companyId) {
            socket.join(`company:${companyId}`);
        }

        // Broadcast online status to company room
        if (companyId) {
            io.to(`company:${companyId}`).emit('user:online', { userId, isOnline: true });
        }

        // ── Join chat room ───────────────────────────────────────────────────────
        socket.on('chat:join', ({ chatId }) => {
            // Still join chat rooms for typing indicators and room-specific logic
            socket.join(`chat:${chatId}`);
        });

        socket.on('chat:leave', ({ chatId }) => {
            socket.leave(`chat:${chatId}`);
        });

        // ── Send message ─────────────────────────────────────────────────────────
        socket.on('chat:message', async (data) => {
            try {
                const { chatId, content, attachmentUrl, attachmentType, replyTo, mentions } = data;
                console.log(`[Socket] Message from ${userId} to chat ${chatId}: ${content?.substring(0, 20)}...`);

                const tenantDb = await dbManager.getTenantDb(companyId);
                const Message = tenantDb.model('Message');
                const Chat = tenantDb.model('Chat');

                const msg = await Message.create({
                    chatId,
                    senderId: userId,
                    content,
                    attachmentUrl,
                    attachmentType,
                    replyTo: replyTo || null,
                    mentions: mentions || [],
                    readBy: [userId],
                });
                
                await msg.populate('senderId', 'name email photoUrl');
                if (msg.replyTo) {
                    await msg.populate({
                        path: 'replyTo',
                        populate: { path: 'senderId', select: 'name email photoUrl' }
                    });
                }
                if (msg.mentions && msg.mentions.length > 0) {
                    await msg.populate('mentions', 'name email');
                }

                // Broadcast to all members in the chat so their sidebars update even if chat is not active
                const chat = await Chat.findById(chatId).select('members').lean();
                if (chat && chat.members) {
                    console.log(`[Socket] Broadcasting message ${msg._id} to ${chat.members.length} members`);
                    chat.members.forEach(memberId => {
                        io.to(`user:${memberId}`).emit('chat:message', msg);
                    });
                } else {
                    // Fallback to room broadcast if chat members not found
                    io.to(`chat:${chatId}`).emit('chat:message', msg);
                }

                // Update chat lastActivity
                await Chat.findByIdAndUpdate(chatId, { lastMessage: msg._id, lastActivity: new Date() }).catch(e => {
                    console.error('[Socket] Update chat error:', e.message);
                });
            } catch (err) {
                console.error('[Socket] Chat message error:', err);
                socket.emit('error', { message: err.message });
            }
        });

        // ── Typing indicators ────────────────────────────────────────────────────
        socket.on('chat:typing', ({ chatId }) => {
            socket.to(`chat:${chatId}`).emit('chat:typing', { userId, chatId });
        });

        socket.on('chat:stop_typing', ({ chatId }) => {
            socket.to(`chat:${chatId}`).emit('chat:stop_typing', { userId, chatId });
        });

        // ── Mark messages read ───────────────────────────────────────────────────
        socket.on('chat:read', async ({ chatId }) => {
            try {
                const tenantDb = await dbManager.getTenantDb(companyId);
                const Message = tenantDb.model('Message');
                
                await Message.updateMany(
                    { chatId, readBy: { $ne: userId } },
                    { $addToSet: { readBy: userId } }
                );
                socket.to(`chat:${chatId}`).emit('chat:read', { userId, chatId });
            } catch (err) {
                console.error('[Socket] Mark read error:', err.message);
            }
        });

        // ── Call Signaling ───────────────────────────────────────────────────────
        socket.on('call:initiate', ({ recipientId, roomId, type, chatName }) => {
            const recipientSockets = onlineUsers.get(recipientId);
            if (recipientSockets && recipientSockets.size > 0) {
                recipientSockets.forEach(socketId => {
                    io.to(socketId).emit('call:request', {
                        callerId: userId,
                        callerName: socket.user.name,
                        callerPhoto: socket.user.photoUrl,
                        roomId,
                        type, // 'audio' or 'video'
                        chatName
                    });
                });
            } else {
                socket.emit('call:error', { message: 'User is offline' });
            }
        });

        socket.on('call:response', ({ callerId, roomId, accepted }) => {
            const callerSockets = onlineUsers.get(callerId);
            if (callerSockets && callerSockets.size > 0) {
                callerSockets.forEach(socketId => {
                    io.to(socketId).emit('call:response', {
                        recipientId: userId,
                        accepted,
                        roomId
                    });
                });
            }
        });

        // ── Disconnect ───────────────────────────────────────────────────────────
        socket.on('disconnect', () => {
            const sockets = onlineUsers.get(userId);
            if (sockets) {
                sockets.delete(socket.id);
                if (sockets.size === 0) {
                    onlineUsers.delete(userId);
                    if (companyId) {
                        io.to(`company:${companyId}`).emit('user:offline', { userId, isOnline: false });
                    }
                }
            }
            console.log(`[Socket] ${socket.user.name} disconnected`);
        });
    });

    return io;
}

/**
 * Get online status for a list of user IDs
 */
function isUserOnline(userId) {
    return onlineUsers.has(userId.toString()) && onlineUsers.get(userId.toString()).size > 0;
}

function getIo() {
    return ioInstance || null;
}

module.exports = { initSocket, isUserOnline, onlineUsers, getIo };
