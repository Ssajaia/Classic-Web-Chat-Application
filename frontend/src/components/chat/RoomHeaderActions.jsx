import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { leaveRoom, deleteRoom, inviteToRoom } from '../../api';
import useChatStore from '../../store/chatStore';

export default function RoomHeaderActions({ room, members }) {
  const { removeRoom, setActive } = useChatStore();
  const [showInvite, setShowInvite] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');
  const [inviteMsg, setInviteMsg] = useState('');

  const myRole = members?.find(m => m.id)?.role;

  const doLeave = async () => {
    if (!confirm(`Leave #${room.name}?`)) return;
    try {
      await leaveRoom(room.id);
      removeRoom(room.id);
      setActive(null, null);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to leave');
    }
  };

  const doDelete = async () => {
    if (!confirm(`Permanently delete #${room.name} and all messages?`)) return;
    try {
      await deleteRoom(room.id);
      removeRoom(room.id);
      setActive(null, null);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to delete');
    }
  };

  const doInvite = async (e) => {
    e.preventDefault();
    setInviteMsg('');
    try {
      await inviteToRoom(room.id, inviteUsername.trim());
      setInviteMsg('Invite sent!');
      setInviteUsername('');
    } catch (err) {
      setInviteMsg(err.response?.data?.error || 'Failed');
    }
  };

  return (
    <div className="flex items-center gap-1 relative">
      {room.visibility === 'private' && (
        <div className="relative">
          <button
            onClick={() => setShowInvite(s => !s)}
            className="btn-ghost text-xs"
          >
            Invite
          </button>
          {showInvite && (
            <div className="absolute right-0 top-8 bg-surface-800 border border-surface-600 rounded shadow-xl p-3 z-30 w-56">
              <p className="text-xs text-muted mb-2">Invite by username</p>
              <form onSubmit={doInvite} className="flex gap-1">
                <input
                  className="input text-xs py-1 flex-1"
                  placeholder="Username"
                  value={inviteUsername}
                  onChange={e => setInviteUsername(e.target.value)}
                  autoFocus
                />
                <button type="submit" className="btn-primary text-xs px-2">Send</button>
              </form>
              {inviteMsg && <p className="text-xs mt-1 text-muted">{inviteMsg}</p>}
            </div>
          )}
        </div>
      )}

      {room.my_role !== 'owner' && (
        <button onClick={doLeave} className="btn-ghost text-xs text-muted hover:text-red-400">
          Leave
        </button>
      )}
      {room.my_role === 'owner' && (
        <button onClick={doDelete} className="btn-ghost text-xs text-muted hover:text-red-400">
          Delete
        </button>
      )}
    </div>
  );
}
