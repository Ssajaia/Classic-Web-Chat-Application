import React, { useState } from 'react';
import { formatDistanceToNow, format } from 'date-fns';
import { editMessage, deleteMessage, getAttachmentUrl } from '../../api';
import useChatStore from '../../store/chatStore';

function Attachment({ att }) {
  const url = getAttachmentUrl(att.id);
  const isImage = att.mime_type?.startsWith('image/');
  return (
    <div className="mt-1.5">
      {isImage ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img
            src={url}
            alt={att.original_filename}
            className="max-w-xs max-h-48 rounded border border-surface-600 object-cover"
          />
        </a>
      ) : (
        <a
          href={url}
          download={att.original_filename}
          className="flex items-center gap-2 bg-surface-700 border border-surface-600 rounded px-3 py-2 text-sm hover:border-accent transition-colors max-w-xs"
        >
          <span className="text-muted">📎</span>
          <div className="min-w-0">
            <div className="text-white text-xs truncate">{att.original_filename}</div>
            <div className="text-muted text-xs">{(att.file_size / 1024).toFixed(1)} KB</div>
          </div>
        </a>
      )}
      {att.comment && <p className="text-xs text-muted mt-0.5">{att.comment}</p>}
    </div>
  );
}

function Message({ msg, currentUserId, roomRole, chatKey, onReply }) {
  const { updateMessage, removeMessage } = useChatStore();
  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState(msg.content || '');
  const [hovered, setHovered] = useState(false);

  const isOwn = msg.sender_id === currentUserId;
  const canDelete = isOwn || (roomRole === 'admin' || roomRole === 'owner');
  const canEdit = isOwn;

  const saveEdit = async () => {
    if (!editVal.trim()) return;
    const updated = await editMessage(msg.id, editVal);
    updateMessage(chatKey, updated);
    setEditing(false);
  };

  const doDelete = async () => {
    if (!confirm('Delete this message?')) return;
    await deleteMessage(msg.id);
    removeMessage(chatKey, msg.id);
  };

  const time = msg.created_at
    ? format(new Date(msg.created_at), 'HH:mm')
    : '';

  return (
    <div
      className={`group flex gap-3 px-4 py-1 hover:bg-surface-800/50 transition-colors relative`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Avatar */}
      <div className="w-8 h-8 rounded bg-surface-600 flex items-center justify-center text-xs font-medium text-muted flex-shrink-0 mt-0.5">
        {msg.sender_username?.[0]?.toUpperCase()}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 mb-0.5">
          <span className="text-sm font-medium text-white">{msg.sender_username}</span>
          <span className="text-xs text-muted">{time}</span>
          {msg.edited_at && <span className="text-xs text-muted italic">(edited)</span>}
        </div>

        {msg.reply_to && (
          <div className="text-xs text-muted border-l-2 border-surface-500 pl-2 mb-1 truncate">
            ↩ Reply
          </div>
        )}

        {msg.is_deleted ? (
          <span className="text-muted text-xs italic">Message deleted</span>
        ) : editing ? (
          <div className="flex gap-2">
            <input
              className="input text-sm py-1 flex-1"
              value={editVal}
              onChange={e => setEditVal(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveEdit(); } if (e.key === 'Escape') setEditing(false); }}
              autoFocus
            />
            <button onClick={saveEdit} className="btn-primary text-xs px-2">Save</button>
            <button onClick={() => setEditing(false)} className="btn-ghost text-xs px-2">Cancel</button>
          </div>
        ) : (
          <p className="text-sm text-gray-200 whitespace-pre-wrap break-words leading-relaxed">{msg.content}</p>
        )}

        {msg.attachments?.map(a => <Attachment key={a.id} att={a} />)}
      </div>

      {/* Actions */}
      {hovered && !msg.is_deleted && (
        <div className="absolute right-4 top-1 flex gap-1 bg-surface-700 border border-surface-600 rounded px-1 py-0.5">
          <button onClick={() => onReply(msg)} className="text-xs text-muted hover:text-white px-1">↩</button>
          {canEdit && <button onClick={() => { setEditing(true); setEditVal(msg.content || ''); }} className="text-xs text-muted hover:text-white px-1">Edit</button>}
          {canDelete && <button onClick={doDelete} className="text-xs text-red-400 hover:text-red-300 px-1">Del</button>}
        </div>
      )}
    </div>
  );
}

export default function MessageList({ messages, currentUserId, roomRole, chatKey }) {
  const [replyTo, setReplyTo] = useState(null);

  // Group consecutive messages by same sender
  return (
    <div className="flex-1 py-2">
      {messages.map(msg => (
        <Message
          key={msg.id}
          msg={msg}
          currentUserId={currentUserId}
          roomRole={roomRole}
          chatKey={chatKey}
          onReply={setReplyTo}
        />
      ))}
    </div>
  );
}
