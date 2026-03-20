import React from 'react';

export default function WelcomePanel() {
  return (
    <div className="flex-1 flex items-center justify-center text-center">
      <div>
        <div className="font-mono text-4xl text-surface-600 mb-3">⌨</div>
        <p className="text-muted text-sm">Select a room or contact to start chatting.</p>
      </div>
    </div>
  );
}
