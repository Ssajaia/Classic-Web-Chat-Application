import React, { useState, useEffect } from 'react';
import { changePassword, deleteAccount, getSessions, revokeSession } from '../../api/auth';
import useAuthStore from '../../store/authStore';

function PasswordTab() {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setMsg('');
    setLoading(true);
    setIsError(false);
    try {
      await changePassword(form);
      setMsg('Password changed successfully.');
      setForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setIsError(true);
      setMsg(err.response?.data?.error || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <div>
        <label className="block text-xs text-muted mb-1">Current Password</label>
        <input className="input" type="password" value={form.currentPassword}
          onChange={e => setForm(f => ({ ...f, currentPassword: e.target.value }))} required />
      </div>
      <div>
        <label className="block text-xs text-muted mb-1">New Password</label>
        <input className="input" type="password" value={form.newPassword}
          onChange={e => setForm(f => ({ ...f, newPassword: e.target.value }))} minLength={6} required />
      </div>
      {msg && <p className={`text-sm ${isError ? 'text-red-400' : 'text-emerald-400'}`}>{msg}</p>}
      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? 'Saving…' : 'Change Password'}
      </button>
    </form>
  );
}

function SessionsTab() {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState(null);

  const load = async () => {
    try {
      const data = await getSessions();
      setSessions(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const doRevoke = async (sid) => {
    setRevoking(sid);
    try {
      await revokeSession(sid);
      setSessions(s => s.filter(x => x.sid !== sid));
    } finally {
      setRevoking(null);
    }
  };

  if (loading) return <p className="text-muted text-sm">Loading…</p>;

  return (
    <div className="space-y-2 max-h-64 overflow-y-auto">
      {sessions.map(s => (
        <div key={s.sid} className="bg-surface-700 rounded px-3 py-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-white truncate max-w-xs">{s.user_agent?.slice(0, 60) || 'Unknown browser'}</span>
              {s.current && <span className="text-xs bg-accent/20 text-accent px-1.5 rounded">Current</span>}
            </div>
            <div className="text-xs text-muted mt-0.5">
              {s.ip_address} · {s.created_at ? new Date(s.created_at).toLocaleDateString() : ''}
            </div>
          </div>
          {!s.current && (
            <button
              onClick={() => doRevoke(s.sid)}
              disabled={revoking === s.sid}
              className="text-xs text-red-400 hover:text-red-300 flex-shrink-0"
            >
              Revoke
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function DangerTab() {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const logout = useAuthStore(s => s.logout);

  const submit = async (e) => {
    e.preventDefault();
    if (!confirm('This will permanently delete your account. Are you sure?')) return;
    setLoading(true);
    setError('');
    try {
      await deleteAccount({ password });
      logout();
    } catch (err) {
      setError(err.response?.data?.error || 'Failed');
      setLoading(false);
    }
  };

  return (
    <div>
      <p className="text-sm text-muted mb-3">
        Deleting your account removes all your data, owned rooms, and messages permanently.
      </p>
      <form onSubmit={submit} className="space-y-3">
        <div>
          <label className="block text-xs text-muted mb-1">Confirm Password</label>
          <input className="input" type="password" value={password}
            onChange={e => setPassword(e.target.value)} required />
        </div>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <button type="submit" className="btn-danger" disabled={loading}>
          {loading ? 'Deleting…' : 'Delete My Account'}
        </button>
      </form>
    </div>
  );
}

export default function SettingsModal({ onClose }) {
  const [tab, setTab] = useState('password');
  const tabs = ['password', 'sessions', 'danger'];

  return (
    <div className="modal-backdrop" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal max-w-lg">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-white font-medium">Settings</h2>
          <button onClick={onClose} className="text-muted hover:text-white">✕</button>
        </div>

        <div className="flex border-b border-surface-600 mb-4 gap-1">
          {tabs.map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-2 text-xs capitalize transition-colors border-b-2 -mb-px
                ${tab === t ? 'border-accent text-white' : 'border-transparent text-muted hover:text-white'}`}
            >
              {t === 'danger' ? '⚠ Delete Account' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'password' && <PasswordTab />}
        {tab === 'sessions' && <SessionsTab />}
        {tab === 'danger' && <DangerTab />}
      </div>
    </div>
  );
}
