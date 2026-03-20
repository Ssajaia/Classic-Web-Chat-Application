import React, { useState } from 'react';
import { sendFriendRequest, getFriends } from '../../api';
import useChatStore from '../../store/chatStore';

export default function AddFriendModal({ onClose }) {
  const [username, setUsername] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [isError, setIsError] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMsg('');
    setLoading(true);
    setIsError(false);
    try {
      await sendFriendRequest(username.trim());
      setMsg('Friend request sent!');
      setUsername('');
    } catch (err) {
      setIsError(true);
      setMsg(err.response?.data?.error || 'Failed to send request');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-medium">Add Friend</h2>
          <button onClick={onClose} className="text-muted hover:text-white">✕</button>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="block text-xs text-muted mb-1">Username</label>
            <input
              className="input"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Enter exact username"
              autoFocus
              required
            />
          </div>
          {msg && (
            <p className={`text-sm ${isError ? 'text-red-400' : 'text-emerald-400'}`}>{msg}</p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className="btn-ghost">Close</button>
            <button type="submit" className="btn-primary" disabled={loading || !username.trim()}>
              {loading ? 'Sending…' : 'Send Request'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
