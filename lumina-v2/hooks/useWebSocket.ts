"use client";
import { useEffect, useRef, useCallback } from 'react';

type WebSocketMessage = {
  type: string;
  [key: string]: any;
};

// We use BroadcastChannel to simulate WebSocket behavior across tabs
// since we don't have a real backend server running in this demo environment.
const broadcastChannel = new BroadcastChannel('lumina_live_simulation');

export const useWebSocket = (
  token: string | null,
  onMessage: (data: WebSocketMessage) => void
) => {
  const ws = useRef<WebSocket | null>(null);
  const reconnectTimeout = useRef<any>(null);

  // Function to send messages (tries WS first, falls back to Broadcast for simulation)
  const sendMessage = useCallback((message: WebSocketMessage) => {
    // 1. Try sending to real server
    if (ws.current && ws.current.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(message));
    }
    
    // 2. Always broadcast to other tabs for the "Real-time Simulation" requirement
    broadcastChannel.postMessage(message);
  }, []);

  useEffect(() => {
    if (!token) return;

    // Listener for Simulated Events (BroadcastChannel)
    const handleBroadcast = (event: MessageEvent) => {
       // We only process the message, we don't re-broadcast it to avoid loops
       onMessage(event.data);
    };
    broadcastChannel.addEventListener('message', handleBroadcast);

    const connect = () => {
      // Connect to the backend WebSocket server (Simulated connection attempt)
      // In a real app, this would be process.env.REACT_APP_WS_URL
      try {
          ws.current = new WebSocket('ws://localhost:3000');

          ws.current.onopen = () => {
            console.log('WS Connected');
            ws.current?.send(JSON.stringify({ type: 'authenticate', token }));
          };

          ws.current.onmessage = (event) => {
            try {
              const data = JSON.parse(event.data);
              onMessage(data);
            } catch (err) {
              console.error('WS Message Parse Error:', err);
            }
          };

          ws.current.onerror = (error) => {
            // Silence errors for demo since localhost:3000 likely doesn't exist
            // console.error('WS Error:', error);
          };

          ws.current.onclose = () => {
             // connection closed
          };
      } catch (e) {
          // Ignore connection errors for simulation mode
      }
    };

    connect();

    return () => {
      if (ws.current) {
        ws.current.close();
      }
      broadcastChannel.removeEventListener('message', handleBroadcast);
      if (reconnectTimeout.current) {
        clearTimeout(reconnectTimeout.current);
      }
    };
  }, [token, onMessage]);

  return { sendMessage, ws: ws.current };
};