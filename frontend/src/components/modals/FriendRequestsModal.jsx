import React, { useEffect, useState } from 'react';
import { respondFriendRequest, getFriendRequests, getFriends } from '../../api';
import useChatStore from '../../store/chatStore';
import useAuthStore from '../../store/authStore';

export default function FriendRequestsModal({ onClose }) {
  const user = useAuthStore(s => s.user);
  const { friendRequests, setFriendRequests, setFriends } = useChatStore();
  const [busy, setBusy] = useState(null);

  const incoming = friendRequests.filter(r => r.requester_id !== user.id);
  const outgoing = friendRequests.filter(r => r.requester_id === user.id);

  const respond = async (id, action) => {
    setBusy(id);
    try {
      await respondFriendRequest(id, action);
      const [reqs, friends] = await Promise.all([getFriendRequests(), getFriends()]);
      setFriendRequests(reqs);
      setFriends(friends);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-medium">Friend Requests</h2>
          <button onClick={onClose} className="text-muted hover:text-white">✕</button>
        </div>

        {incoming.length > 0 && (
          <div className="mb-4">
            <p className="text-xs text-muted font-medium uppercase tracking-wider mb-2">Incoming</p>
            <div className="space-y-2">
              {incoming.map(r => (
                <div key={r.id} className="flex items-center gap-3 bg-surface-700 rounded px-3 py-2">
                  <span className="text-white text-sm flex-1">{r.username}</span>
                  <button
                    onClick={() => respond(r.id, 'accept')}
                    disabled={busy === r.id}
                    className="btn-primary text-xs px-2 py-1"
                  >
                    Accept
                  </button>
                  <button
                    onClick={() => respond(r.id, 'decline')}
                    disabled={busy === r.id}
                    className="btn-ghost text-xs px-2 py-1 text-red-400 hover:text-red-300"
                  >
                    Decline
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {outgoing.length > 0 && (
          <div>
            <p className="text-xs text-muted font-medium uppercase tracking-wider mb-2">Sent</p>
            <div className="space-y-2">
              {outgoing.map(r => (
                <div key={r.id} className="flex items-center gap-3 bg-surface-700 rounded px-3 py-2">
                  <span className="text-white text-sm flex-1">{r.username}</span>
                  <span className="text-xs text-muted">Pending</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {incoming.length === 0 && outgoing.length === 0 && (
          <p className="text-muted text-sm text-center py-4">No pending requests.</p>
        )}

        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="btn-ghost">Close</button>
        </div>
      </div>
    </div>
  );
}
