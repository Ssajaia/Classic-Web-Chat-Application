import React from 'react';

export default function PresenceDot({ status }) {
  const cls = {
    online: 'presence-online',
    afk: 'presence-afk',
    offline: 'presence-offline',
  }[status] || 'presence-offline';

  return <span className={`presence-dot ${cls}`} title={status} />;
}
