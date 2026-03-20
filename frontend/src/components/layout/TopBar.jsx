import React, { useState } from 'react';
import useAuthStore from '../../store/authStore';
import useChatStore from '../../store/chatStore';
import SettingsModal from '../modals/SettingsModal';
import RoomBrowserModal from '../modals/RoomBrowserModal';

export default function TopBar() {
  const user = useAuthStore(s => s.user);
  const logout = useAuthStore(s => s.logout);
  const friendRequests = useChatStore(s => s.friendRequests);
  const [showSettings, setShowSettings] = useState(false);
  const [showRooms, setShowRooms] = useState(false);

  const pendingIn = friendRequests.filter(r => r.requester_id !== user?.id).length;

  return (
    <>
      <header className="h-12 bg-surface-800 border-b border-surface-600 flex items-center px-4 gap-3 flex-shrink-0 z-10">
        <span className="font-mono text-accent font-medium text-sm tracking-tight select-none">ChatApp</span>
        <div className="w-px h-4 bg-surface-600" />
        <button onClick={() => setShowRooms(true)} className="btn-ghost text-xs">
          Browse rooms
        </button>
        <div className="ml-auto flex items-center gap-2">
          {pendingIn > 0 && (
            <span className="bg-accent text-white text-xs rounded-full px-2 py-0.5 font-medium">
              {pendingIn} request{pendingIn > 1 ? 's' : ''}
            </span>
          )}
          <span className="text-muted text-sm">{user?.username}</span>
          <button onClick={() => setShowSettings(true)} className="btn-ghost text-xs">Settings</button>
          <button onClick={logout} className="btn-ghost text-xs text-red-400 hover:text-red-300">Sign out</button>
        </div>
      </header>
      {showSettings && <SettingsModal onClose={() => setShowSettings(false)} />}
      {showRooms && <RoomBrowserModal onClose={() => setShowRooms(false)} />}
    </>
  );
}
