import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
    if (!socket) {
        const token = typeof window !== 'undefined' ? localStorage.getItem('platform_auth_token') : null;
        const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL;

        if (!SOCKET_URL) {
            console.warn('NEXT_PUBLIC_SOCKET_URL is not defined. Real-time updates may fail.');
        }
        socket = io(SOCKET_URL, {
            auth: { token },
            autoConnect: true,
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 2000,
            transports: ['websocket'],
        });

        socket.on('connect', () => console.log('[Socket] Connected:', socket?.id));
        socket.on('disconnect', (reason) => console.log('[Socket] Disconnected:', reason));
        socket.on('connect_error', (err) => console.error('[Socket] Error:', err.message));
    }
    return socket;
}

export function disconnectSocket() {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
}

export function updateSocketAuth(token: string | null) {
    if (socket) {
        console.log('[Socket] Updating auth token:', token ? 'Token present' : 'Token cleared');
        socket.auth = { token };
        
        // Always force a reconnection to ensure the new token is used in the handshake
        if (socket.connected) {
            console.log('[Socket] Forcing reconnection with new token');
            socket.disconnect().connect();
        } else {
            console.log('[Socket] Connecting with new token');
            socket.connect();
        }
    } else if (token) {
        // If socket wasn't initialized yet but we have a token, initialize it
        getSocket();
    }
}
