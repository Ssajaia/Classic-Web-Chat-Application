import React, { useState, useRef, useCallback } from 'react';
import EmojiPicker from 'emoji-picker-react';
import { sendRoomMessage, sendDmMessage, uploadAttachment } from '../../api';
import useChatStore from '../../store/chatStore';

export default function MessageInput({ type, id, chatKey, bottomRef }) {
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]); // [{id, name}]
  const [sending, setSending] = useState(false);
  const fileRef = useRef(null);
  const appendMessage = useChatStore(s => s.appendMessage);

  const send = async () => {
    if (!text.trim() && pendingFiles.length === 0) return;
    setSending(true);
    try {
      const payload = {
        content: text.trim(),
        replyTo: replyTo?.id || null,
        attachmentIds: pendingFiles.map(f => f.id),
      };
      const msg = type === 'room'
        ? await sendRoomMessage(id, payload)
        : await sendDmMessage(id, payload);

      appendMessage(chatKey, msg);
      setText('');
      setPendingFiles([]);
      setReplyTo(null);
      setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to send');
    } finally {
      setSending(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };

  const handleFileChange = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;
    setUploading(true);
    try {
      for (const file of files) {
        const att = await uploadAttachment(file);
        setPendingFiles(prev => [...prev, { id: att.id, name: att.original_filename }]);
      }
    } catch (err) {
      alert(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handlePaste = useCallback(async (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const imageItem = items.find(i => i.type.startsWith('image/'));
    if (!imageItem) return;
    e.preventDefault();
    const file = imageItem.getAsFile();
    if (!file) return;
    setUploading(true);
    try {
      const att = await uploadAttachment(file);
      setPendingFiles(prev => [...prev, { id: att.id, name: att.original_filename || 'pasted-image' }]);
    } catch (err) {
      alert(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  }, []);

  return (
    <div className="flex-shrink-0 px-4 pb-4 pt-2 relative">
      {replyTo && (
        <div className="flex items-center gap-2 text-xs text-muted bg-surface-700 border border-surface-600 rounded-t px-3 py-1.5 border-b-0">
          <span>↩ Replying to <span className="text-white">{replyTo.sender_username}</span></span>
          <button onClick={() => setReplyTo(null)} className="ml-auto hover:text-white">✕</button>
        </div>
      )}

      {pendingFiles.length > 0 && (
        <div className="flex flex-wrap gap-1 bg-surface-700 border border-surface-600 border-b-0 px-3 py-1.5 rounded-t">
          {pendingFiles.map((f, i) => (
            <span key={f.id} className="flex items-center gap-1 bg-surface-600 rounded px-2 py-0.5 text-xs text-white">
              📎 {f.name}
              <button onClick={() => setPendingFiles(prev => prev.filter((_, j) => j !== i))} className="text-muted hover:text-red-400">✕</button>
            </span>
          ))}
        </div>
      )}

      <div className={`flex items-end gap-2 bg-surface-700 border border-surface-600 rounded ${replyTo || pendingFiles.length ? 'rounded-tl-none' : ''} px-3 py-2`}>
        <textarea
          className="flex-1 bg-transparent text-sm text-white placeholder-muted resize-none focus:outline-none leading-relaxed max-h-40"
          placeholder="Type a message…"
          rows={1}
          value={text}
          onChange={e => { setText(e.target.value); e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }}
          onKeyDown={handleKey}
          onPaste={handlePaste}
        />

        <div className="flex items-center gap-1 pb-0.5 flex-shrink-0">
          <button
            onClick={() => setShowEmoji(s => !s)}
            className="text-muted hover:text-white text-lg w-7 h-7 flex items-center justify-center rounded hover:bg-surface-600"
          >
            😊
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="text-muted hover:text-white text-sm w-7 h-7 flex items-center justify-center rounded hover:bg-surface-600"
            title="Attach file"
          >
            📎
          </button>
          <button
            onClick={send}
            disabled={sending || uploading || (!text.trim() && pendingFiles.length === 0)}
            className="btn-primary text-xs px-3 py-1.5"
          >
            {sending ? '…' : 'Send'}
          </button>
        </div>
      </div>

      {showEmoji && (
        <div className="absolute bottom-full right-4 mb-1 z-20">
          <EmojiPicker
            onEmojiClick={(e) => { setText(t => t + e.emoji); setShowEmoji(false); }}
            theme="dark"
            height={380}
            width={320}
          />
        </div>
      )}

      <input ref={fileRef} type="file" multiple className="hidden" onChange={handleFileChange} />
    </div>
  );
}
