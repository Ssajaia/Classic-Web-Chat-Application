import React, { useState } from 'react';
import { removeMember, unbanMember, setMemberRole, getRoomMembers } from '../../api';
import PresenceDot from './PresenceDot';
import useChatStore from '../../store/chatStore';

const ROLE_ORDER = { owner: 0, admin: 1, member: 2 };

export default function MembersPanel({ members, room, currentUserId, onMembersChange }) {
  const presence = useChatStore(s => s.presence);
  const [busy, setBusy] = useState(null);

  if (!room) return null;

  const myRole = members.find(m => m.id === currentUserId)?.role;
  const canManage = myRole === 'admin' || myRole === 'owner';

  const refresh = async () => {
    const updated = await getRoomMembers(room.id);
    onMembersChange(updated);
  };

  const doRemove = async (userId) => {
    if (!confirm('Remove and ban this user from the room?')) return;
    setBusy(userId);
    try {
      await removeMember(room.id, userId);
      await refresh();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed');
    } finally {
      setBusy(null);
    }
  };

  const toggleAdmin = async (member) => {
    const newRole = member.role === 'admin' ? 'member' : 'admin';
    setBusy(member.id);
    try {
      await setMemberRole(room.id, member.id, newRole);
      await refresh();
    } catch (err) {
      alert(err.response?.data?.error || 'Failed');
    } finally {
      setBusy(null);
    }
  };

  const sorted = [...members].sort((a, b) => (ROLE_ORDER[a.role] ?? 3) - (ROLE_ORDER[b.role] ?? 3));

  const groups = [
    { label: 'Owner', items: sorted.filter(m => m.role === 'owner') },
    { label: 'Admins', items: sorted.filter(m => m.role === 'admin') },
    { label: 'Members', items: sorted.filter(m => m.role === 'member') },
  ].filter(g => g.items.length > 0);

  return (
    <aside className="w-52 bg-surface-800 border-l border-surface-600 flex flex-col flex-shrink-0">
      <div className="px-3 py-3 border-b border-surface-600">
        <span className="text-xs text-muted font-medium uppercase tracking-wider">
          Members — {members.length}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {groups.map(group => (
          <div key={group.label} className="mb-3">
            <div className="px-3 py-1 text-xs text-muted font-medium uppercase tracking-wider">
              {group.label}
            </div>
            {group.items.map(member => {
              const status = presence[member.id] || member.presence || 'offline';
              const isMe = member.id === currentUserId;
              const canAct = canManage && !isMe && member.role !== 'owner';
              const canToggleAdmin = myRole === 'owner' && member.role !== 'owner' && !isMe;

              return (
                <div
                  key={member.id}
                  className="flex items-center gap-2 px-3 py-1.5 hover:bg-surface-700 group/member"
                >
                  <PresenceDot status={status} />
                  <span className="text-sm text-gray-300 flex-1 truncate">{member.username}</span>
                  {busy === member.id ? (
                    <span className="text-xs text-muted">…</span>
                  ) : (
                    <div className="hidden group-hover/member:flex gap-1">
                      {canToggleAdmin && (
                        <button
                          onClick={() => toggleAdmin(member)}
                          className="text-xs text-muted hover:text-accent px-1"
                          title={member.role === 'admin' ? 'Remove admin' : 'Make admin'}
                        >
                          {member.role === 'admin' ? '−A' : '+A'}
                        </button>
                      )}
                      {canAct && (
                        <button
                          onClick={() => doRemove(member.id)}
                          className="text-xs text-red-400 hover:text-red-300 px-1"
                          title="Remove from room"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </aside>
  );
}
