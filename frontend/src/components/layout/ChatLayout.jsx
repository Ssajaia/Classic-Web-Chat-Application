import React, { useEffect } from 'react';
import useAuthStore from '../../store/authStore';
import useChatStore from '../../store/chatStore';
import { useWebSocket } from '../../hooks/useWebSocket';
import { getMyRooms, getFriends, getFriendRequests } from '../../api';
import TopBar from './TopBar';
import Sidebar from './Sidebar';
import ChatPanel from '../chat/ChatPanel';
import WelcomePanel from './WelcomePanel';

export default function ChatLayout() {
  const user = useAuthStore(s => s.user);
  const { setMyRooms, setFriends, setFriendRequests, activeType, activeId } = useChatStore();

  useWebSocket(user?.id);

  useEffect(() => {
    if (!user) return;
    window.__authUser = { user };
    const load = async () => {
      const [rooms, friends, reqs] = await Promise.all([
        getMyRooms(), getFriends(), getFriendRequests(),
      ]);
      setMyRooms(rooms);
      setFriends(friends);
      setFriendRequests(reqs);
    };
    load();
  }, [user]);

  return (
    <div className="flex flex-col h-full bg-surface-900">
      <TopBar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 min-w-0 flex flex-col">
          {activeType && activeId ? (
            <ChatPanel type={activeType} id={activeId} />
          ) : (
            <WelcomePanel />
          )}
        </main>
      </div>
    </div>
  );
}
