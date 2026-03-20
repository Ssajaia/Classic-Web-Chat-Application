import React, { useState, useEffect } from 'react';
import { getPublicRooms, joinRoom, getMyRooms } from '../../api';
import useChatStore from '../../store/chatStore';

export default function RoomBrowserModal({ onClose }) {
  const [rooms, setRooms] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [joining, setJoining] = useState(null);
  const { myRooms, setMyRooms, addRoom, setActive } = useChatStore();

  const load = async (q) => {
    setLoading(true);
    try {
      const data = await getPublicRooms(q);
      setRooms(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(''); }, []);

  useEffect(() => {
    const t = setTimeout(() => load(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  const doJoin = async (room) => {
    setJoining(room.id);
    try {
      await joinRoom(room.id);
      addRoom({ ...room, role: 'member' });
      setActive('room', room.id);
      onClose();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to join');
    } finally {
      setJoining(null);
    }
  };

  const isMember = (roomId) => myRooms.some(r => r.id === roomId);

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal max-w-lg">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-medium">Browse Rooms</h2>
          <button onClick={onClose} className="text-muted hover:text-white">✕</button>
        </div>
        <input
          className="input mb-3"
          placeholder="Search rooms…"
          value={search}
          onChange={e => setSearch(e.target.value)}
          autoFocus
        />
        <div className="space-y-2 max-h-80 overflow-y-auto">
          {loading && <p className="text-muted text-sm text-center py-4">Loading…</p>}
          {!loading && rooms.length === 0 && (
            <p className="text-muted text-sm text-center py-4">No rooms found.</p>
          )}
          {rooms.map(room => (
            <div key={room.id} className="flex items-center gap-3 bg-surface-700 rounded px-3 py-2.5">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-white text-sm font-medium">#{room.name}</span>
                  <span className="text-xs text-muted">{room.member_count} members</span>
                </div>
                {room.description && (
                  <p className="text-xs text-muted truncate mt-0.5">{room.description}</p>
                )}
              </div>
              {isMember(room.id) ? (
                <button
                  onClick={() => { setActive('room', room.id); onClose(); }}
                  className="btn-ghost text-xs text-accent"
                >
                  Open
                </button>
              ) : (
                <button
                  onClick={() => doJoin(room)}
                  disabled={joining === room.id}
                  className="btn-primary text-xs px-3 py-1"
                >
                  {joining === room.id ? '…' : 'Join'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
