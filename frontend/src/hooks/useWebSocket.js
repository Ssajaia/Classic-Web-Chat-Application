import { useEffect, useRef, useCallback } from 'react';
import useChatStore from '../store/chatStore';

const AFK_TIMEOUT = 60_000; // 1 minute

export function useWebSocket(userId) {
  const ws = useRef(null);
  const reconnectTimer = useRef(null);
  const afkTimer = useRef(null);
  const store = useChatStore();

  const connect = useCallback(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const socket = new WebSocket(`${protocol}://${window.location.host}`);
    ws.current = socket;

    socket.onopen = () => {
      resetAfkTimer();
    };

    socket.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data);
        handleMessage(msg);
      } catch {}
    };

    socket.onclose = () => {
      reconnectTimer.current = setTimeout(connect, 3000);
    };

    socket.onerror = () => {
      socket.close();
    };
  }, []);

  const handleMessage = (msg) => {
    const { activeType, activeId } = useChatStore.getState();

    switch (msg.type) {
      case 'presence':
        store.setPresence(msg.userId, msg.status);
        break;

      case 'new_message': {
        const key = `room:${msg.roomId}`;
        if (activeType === 'room' && activeId === msg.roomId) {
          store.appendMessage(key, msg.message);
        } else {
          store.incrementUnread(key);
        }
        break;
      }

      case 'new_dm': {
        const key = `dm:${msg.fromUserId}`;
        const { user } = (window.__authUser || {});
        if (activeType === 'dm' && activeId === msg.fromUserId) {
          store.appendMessage(key, msg.message);
        } else if (msg.fromUserId !== userId) {
          store.incrementUnread(key);
        }
        break;
      }

      case 'message_edited': {
        const key = msg.roomId ? `room:${msg.roomId}` : `dm:${msg.dmChannelId}`;
        store.updateMessage(key, msg.message);
        break;
      }

      case 'message_deleted': {
        const key = msg.roomId ? `room:${msg.roomId}` : `dm:${msg.dmChannelId}`;
        store.removeMessage(key, msg.messageId);
        break;
      }
    }
  };

  const resetAfkTimer = () => {
    clearTimeout(afkTimer.current);
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify({ type: 'active' }));
    }
    afkTimer.current = setTimeout(() => {
      if (ws.current?.readyState === WebSocket.OPEN) {
        ws.current.send(JSON.stringify({ type: 'mark_afk' }));
      }
    }, AFK_TIMEOUT);
  };

  useEffect(() => {
    if (!userId) return;

    connect();

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach(e => window.addEventListener(e, resetAfkTimer, { passive: true }));

    return () => {
      clearTimeout(reconnectTimer.current);
      clearTimeout(afkTimer.current);
      ws.current?.close();
      events.forEach(e => window.removeEventListener(e, resetAfkTimer));
    };
  }, [userId, connect]);

  const send = useCallback((data) => {
    if (ws.current?.readyState === WebSocket.OPEN) {
      ws.current.send(JSON.stringify(data));
    }
  }, []);

  return { send };
}
