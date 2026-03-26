// WebSocket 客户端工具

import type { WsMessage } from './ws-types';

export type { WsMessage };

interface WsOptions {
  path: string;
  onMessage: (msg: WsMessage) => void;
  onOpen?: () => void;
  onClose?: () => void;
  onError?: (error: Event) => void;
  reconnect?: boolean;
  heartbeatMs?: number;
}

export function createWsConnection(opts: WsOptions): {
  send: (msg: WsMessage) => void;
  close: () => void;
  isConnected: () => boolean;
} {
  const {
    path,
    onMessage,
    onOpen,
    onClose,
    onError,
    reconnect = true,
    heartbeatMs = 30000,
  } = opts;
  
  let ws: WebSocket;
  let heartbeatTimer: ReturnType<typeof setInterval>;
  let closed = false;
  let reconnectAttempts = 0;
  const maxReconnectAttempts = 5;

  function connect() {
    if (closed) return;
    
    try {
      const protocol = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = typeof window !== 'undefined' ? window.location.host : 'localhost:5000';
      ws = new WebSocket(`${protocol}//${host}${path}`);

      ws.onopen = () => {
        reconnectAttempts = 0;
        heartbeatTimer = setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping', payload: null }));
          }
        }, heartbeatMs);
        onOpen?.();
      };

      ws.onmessage = (e) => {
        try {
          const msg: WsMessage = JSON.parse(e.data);
          if (msg.type === 'pong') return;
          onMessage(msg);
        } catch (error) {
          console.error('Failed to parse WS message:', error);
        }
      };

      ws.onclose = () => {
        clearInterval(heartbeatTimer);
        onClose?.();
        
        if (reconnect && !closed && reconnectAttempts < maxReconnectAttempts) {
          reconnectAttempts++;
          setTimeout(connect, 1000 * reconnectAttempts);
        }
      };

      ws.onerror = (error) => {
        onError?.(error);
      };
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      if (reconnect && !closed && reconnectAttempts < maxReconnectAttempts) {
        reconnectAttempts++;
        setTimeout(connect, 1000 * reconnectAttempts);
      }
    }
  }

  connect();

  return {
    send: (msg) => {
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
      }
    },
    close: () => {
      closed = true;
      clearInterval(heartbeatTimer);
      if (ws) {
        ws.close();
      }
    },
    isConnected: () => ws && ws.readyState === WebSocket.OPEN,
  };
}
