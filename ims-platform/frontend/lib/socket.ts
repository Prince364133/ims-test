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

export function updateSocketAuth(token: string) {
    if (socket) {
        console.log('[Socket] Updating auth token');
        socket.auth = { token };
        // If connected, we might need to disconnect and reconnect to enforce the new token
        // but socket.io often handles auth updates on reconnection.
        // To be safe, if it's currently disconnected due to auth error, this helps.
        if (socket.connected) {
            // Some versions of socket.io require manual reconnection to pick up auth changes
            // socket.disconnect().connect();
        }
    }
}
