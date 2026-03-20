import React, { useEffect, useRef, useState } from 'react';
import useChatStore from '../../store/chatStore';
import useAuthStore from '../../store/authStore';
import { getRoomMessages, getDmMessages, getRoomMembers, getRoom } from '../../api';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import MembersPanel from './MembersPanel';
import RoomHeaderActions from './RoomHeaderActions';
import PresenceDot from './PresenceDot';

export default function ChatPanel({ type, id }) {
  const user = useAuthStore(s => s.user);
  const { messages, hasMore, setMessages, prependMessages, clearUnread, friends, presence } = useChatStore();
  const key = `${type}:${id}`;
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [room, setRoom] = useState(null);
  const [members, setMembers] = useState([]);
  const [showMembers, setShowMembers] = useState(type === 'room');
  const bottomRef = useRef(null);
  const wasAtBottom = useRef(true);

  const msgs = messages[key] || [];

  useEffect(() => {
    clearUnread(key);
    setLoading(true);
    const fetch = type === 'room'
      ? getRoomMessages(id)
      : getDmMessages(id);

    fetch
      .then(data => {
        setMessages(key, data, data.length === 50);
        setTimeout(() => bottomRef.current?.scrollIntoView(), 50);
      })
      .finally(() => setLoading(false));

    if (type === 'room') {
      getRoom(id).then(setRoom).catch(() => {});
      getRoomMembers(id).then(setMembers).catch(() => {});
    }
  }, [type, id]);

  const loadMore = async () => {
    if (!hasMore[key] || loadingMore || msgs.length === 0) return;
    setLoadingMore(true);
    const oldest = msgs[0];
    const data = await (type === 'room'
      ? getRoomMessages(id, oldest.id)
      : getDmMessages(id, oldest.id));
    prependMessages(key, data, data.length === 50);
    setLoadingMore(false);
  };

  const dmFriend = type === 'dm' ? friends.find(f => f.id === id) : null;
  const dmPresence = dmFriend ? (presence[dmFriend.id] || dmFriend.presence || 'offline') : null;

  return (
    <div className="flex flex-1 min-h-0">
      <div className="flex flex-col flex-1 min-w-0 min-h-0">
        {/* Header */}
        <div className="h-12 bg-surface-800 border-b border-surface-600 flex items-center px-4 gap-3 flex-shrink-0">
          {type === 'room' ? (
            <>
              <span className="text-muted">#</span>
              <span className="font-medium text-white text-sm">{room?.name || '…'}</span>
              {room?.description && (
                <span className="text-muted text-xs truncate hidden sm:block">— {room.description}</span>
              )}
              <div className="ml-auto flex items-center gap-2">
                {room && <RoomHeaderActions room={room} members={members} setMembers={setMembers} />}
                <button
                  onClick={() => setShowMembers(s => !s)}
                  className={`btn-ghost text-xs ${showMembers ? 'text-accent' : ''}`}
                >
                  Members
                </button>
              </div>
            </>
          ) : (
            <>
              <PresenceDot status={dmPresence} />
              <span className="font-medium text-white text-sm">{dmFriend?.username || '…'}</span>
            </>
          )}
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto flex flex-col min-h-0">
          {loadingMore && <div className="text-xs text-muted text-center py-2">Loading…</div>}
          {hasMore[key] && !loadingMore && (
            <button onClick={loadMore} className="text-xs text-accent hover:underline text-center py-2">
              Load older messages
            </button>
          )}
          {loading ? (
            <div className="flex-1 flex items-center justify-center text-muted text-sm">Loading…</div>
          ) : (
            <MessageList
              messages={msgs}
              currentUserId={user.id}
              roomRole={room ? (members.find(m => m.id === user.id)?.role) : null}
              chatKey={key}
            />
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <MessageInput type={type} id={id} chatKey={key} bottomRef={bottomRef} />
      </div>

      {type === 'room' && showMembers && (
        <MembersPanel
          members={members}
          room={room}
          currentUserId={user.id}
          onMembersChange={setMembers}
        />
      )}
    </div>
  );
}
