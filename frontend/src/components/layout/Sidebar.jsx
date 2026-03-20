import React, { useState } from 'react';
import useChatStore from '../../store/chatStore';
import useAuthStore from '../../store/authStore';
import { joinRoom, getMyRooms, getFriends } from '../../api';
import CreateRoomModal from '../modals/CreateRoomModal';
import AddFriendModal from '../modals/AddFriendModal';
import FriendRequestsModal from '../modals/FriendRequestsModal';
import PresenceDot from '../chat/PresenceDot';

export default function Sidebar() {
  const user = useAuthStore(s => s.user);
  const { myRooms, friends, friendRequests, unread, presence, activeType, activeId, setActive } = useChatStore();
  const [tab, setTab] = useState('rooms'); // 'rooms' | 'contacts'
  const [showCreateRoom, setShowCreateRoom] = useState(false);
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [showRequests, setShowRequests] = useState(false);

  const pendingIn = friendRequests.filter(r => r.requester_id !== user?.id).length;

  return (
    <>
      <aside className="w-60 bg-surface-800 border-r border-surface-600 flex flex-col flex-shrink-0">
        {/* Tab switcher */}
        <div className="flex border-b border-surface-600">
          {['rooms', 'contacts'].map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-2.5 text-xs font-medium capitalize transition-colors
                ${tab === t ? 'text-white border-b-2 border-accent -mb-px' : 'text-muted hover:text-white'}`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === 'rooms' ? (
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between px-3 pt-3 pb-1">
              <span className="text-xs text-muted font-medium uppercase tracking-wider">Rooms</span>
              <button onClick={() => setShowCreateRoom(true)} className="text-muted hover:text-white text-lg leading-none" title="Create room">+</button>
            </div>
            <div className="flex-1 overflow-y-auto px-1 pb-2">
              {myRooms.length === 0 && (
                <p className="text-xs text-muted px-2 py-2">No rooms yet. Create or browse.</p>
              )}
              {myRooms.map(room => {
                const key = `room:${room.id}`;
                const cnt = unread[key] || 0;
                const active = activeType === 'room' && activeId === room.id;
                return (
                  <button
                    key={room.id}
                    onClick={() => setActive('room', room.id)}
                    className={`w-full text-left px-2 py-1.5 rounded text-sm flex items-center justify-between gap-2 transition-colors
                      ${active ? 'bg-surface-600 text-white' : 'text-muted hover:bg-surface-700 hover:text-white'}`}
                  >
                    <span className="truncate">
                      <span className="text-surface-500 mr-1">#</span>{room.name}
                    </span>
                    {cnt > 0 && (
                      <span className="bg-accent text-white text-xs rounded-full px-1.5 py-0.5 min-w-[1.2rem] text-center flex-shrink-0">
                        {cnt > 99 ? '99+' : cnt}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between px-3 pt-3 pb-1 gap-1">
              <span className="text-xs text-muted font-medium uppercase tracking-wider">Contacts</span>
              <div className="flex gap-1">
                {pendingIn > 0 && (
                  <button
                    onClick={() => setShowRequests(true)}
                    className="text-xs bg-accent text-white rounded-full px-1.5 py-0.5"
                  >
                    {pendingIn}
                  </button>
                )}
                <button onClick={() => setShowAddFriend(true)} className="text-muted hover:text-white text-lg leading-none" title="Add friend">+</button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto px-1 pb-2">
              {friends.length === 0 && (
                <p className="text-xs text-muted px-2 py-2">No contacts yet.</p>
              )}
              {friends.map(friend => {
                const key = `dm:${friend.id}`;
                const cnt = unread[key] || 0;
                const status = presence[friend.id] || friend.presence || 'offline';
                const active = activeType === 'dm' && activeId === friend.id;
                return (
                  <button
                    key={friend.id}
                    onClick={() => setActive('dm', friend.id)}
                    className={`w-full text-left px-2 py-1.5 rounded text-sm flex items-center gap-2 transition-colors
                      ${active ? 'bg-surface-600 text-white' : 'text-muted hover:bg-surface-700 hover:text-white'}`}
                  >
                    <PresenceDot status={status} />
                    <span className="truncate flex-1">{friend.username}</span>
                    {cnt > 0 && (
                      <span className="bg-accent text-white text-xs rounded-full px-1.5 py-0.5 min-w-[1.2rem] text-center flex-shrink-0">
                        {cnt > 99 ? '99+' : cnt}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </aside>

      {showCreateRoom && <CreateRoomModal onClose={() => setShowCreateRoom(false)} />}
      {showAddFriend && <AddFriendModal onClose={() => setShowAddFriend(false)} />}
      {showRequests && <FriendRequestsModal onClose={() => setShowRequests(false)} />}
    </>
  );
}
