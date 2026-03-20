import React, { useState } from 'react';
import { createRoom, getMyRooms } from '../../api';
import useChatStore from '../../store/chatStore';

export default function CreateRoomModal({ onClose }) {
  const [form, setForm] = useState({ name: '', description: '', visibility: 'public' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { setMyRooms, addRoom, setActive } = useChatStore();

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const room = await createRoom(form);
      addRoom({ ...room, role: 'owner', member_count: 1 });
      setActive('room', room.id);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2 className="text-white font-medium mb-4">Create Room</h2>
        <form onSubmit={submit} className="space-y-3">
          {error && <div className="text-red-400 text-sm bg-red-900/20 border border-red-800 rounded px-3 py-2">{error}</div>}
          <div>
            <label className="block text-xs text-muted mb-1">Name</label>
            <input
              className="input"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              maxLength={100}
              required
              placeholder="my-room"
            />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Description</label>
            <input
              className="input"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              placeholder="Optional"
            />
          </div>
          <div>
            <label className="block text-xs text-muted mb-1">Visibility</label>
            <select
              className="input"
              value={form.visibility}
              onChange={e => setForm(f => ({ ...f, visibility: e.target.value }))}
            >
              <option value="public">Public — visible in catalog</option>
              <option value="private">Private — invite only</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
            <button type="submit" className="btn-primary" disabled={loading}>
              {loading ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
