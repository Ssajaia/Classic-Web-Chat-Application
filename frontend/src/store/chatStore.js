import { create } from 'zustand';

const useChatStore = create((set, get) => ({
  // Active view
  activeType: null,   // 'room' | 'dm'
  activeId: null,     // roomId or userId

  // Data
  myRooms: [],
  friends: [],
  friendRequests: [],
  messages: {},       // key: 'room:{id}' or 'dm:{userId}' -> array
  hasMore: {},        // same key -> bool
  unread: {},         // same key -> count
  presence: {},       // userId -> status

  setActive: (type, id) => set({ activeType: type, activeId: id }),

  setMyRooms: (rooms) => set({ myRooms: rooms }),
  setFriends: (friends) => set({ friends }),
  setFriendRequests: (reqs) => set({ friendRequests: reqs }),

  setPresence: (userId, status) =>
    set(s => ({ presence: { ...s.presence, [userId]: status } })),

  setMessages: (key, msgs, hasMore) =>
    set(s => ({
      messages: { ...s.messages, [key]: msgs },
      hasMore: { ...s.hasMore, [key]: hasMore },
    })),

  prependMessages: (key, msgs, hasMore) =>
    set(s => ({
      messages: { ...s.messages, [key]: [...msgs, ...(s.messages[key] || [])] },
      hasMore: { ...s.hasMore, [key]: hasMore },
    })),

  appendMessage: (key, msg) =>
    set(s => ({
      messages: { ...s.messages, [key]: [...(s.messages[key] || []), msg] },
    })),

  updateMessage: (key, msg) =>
    set(s => ({
      messages: {
        ...s.messages,
        [key]: (s.messages[key] || []).map(m => m.id === msg.id ? msg : m),
      },
    })),

  removeMessage: (key, msgId) =>
    set(s => ({
      messages: {
        ...s.messages,
        [key]: (s.messages[key] || []).map(m =>
          m.id === msgId ? { ...m, is_deleted: true, content: null } : m
        ),
      },
    })),

  incrementUnread: (key) =>
    set(s => ({ unread: { ...s.unread, [key]: (s.unread[key] || 0) + 1 } })),

  clearUnread: (key) =>
    set(s => ({ unread: { ...s.unread, [key]: 0 } })),

  addRoom: (room) =>
    set(s => ({ myRooms: [...s.myRooms, room] })),

  removeRoom: (roomId) =>
    set(s => ({ myRooms: s.myRooms.filter(r => r.id !== roomId) })),
}));

export default useChatStore;
