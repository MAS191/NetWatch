import { useState, useEffect, useRef, useCallback } from 'react';
import { SnapshotPayload } from './types';

const WS_URL = 'ws://127.0.0.1:8000/ws';

export function useNetworkMonitor() {
    const [data, setData] = useState<SnapshotPayload | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const wsRef = useRef<WebSocket | null>(null);

    const connect = useCallback(() => {
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
            console.log('Connected to backend');
            setIsConnected(true);
        };

        ws.onmessage = (event) => {
            try {
                const payload: SnapshotPayload = JSON.parse(event.data);
                setData(payload);
            } catch (e) {
                console.error('Failed to parse WS message', e);
            }
        };

        ws.onclose = () => {
            console.log('Disconnected');
            setIsConnected(false);
            // Reconnect with backoff
            setTimeout(connect, 3000);
        };

        ws.onerror = (err) => {
            console.error('WS Error', err);
            ws.close();
        };
    }, []);

    useEffect(() => {
        connect();
        return () => {
            wsRef.current?.close();
        };
    }, [connect]);

    return { data, isConnected };
}
