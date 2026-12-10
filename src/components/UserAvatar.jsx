import { useState } from 'react';
import { apiUrl } from '../utils/apiUrl.js';

function getInitials(name) {
  return String(name || 'Z')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export default function UserAvatar({ name, avatarUrl, size = 40, radius = 12 }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (avatarUrl && !imgFailed) {
    return (
      <img
        src={apiUrl(avatarUrl)}
        alt={name || 'Zoho User'}
        onError={() => setImgFailed(true)}
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          objectFit: 'cover',
          border: '1px solid var(--border-strong)',
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div
      aria-label={name || 'Zoho User'}
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        background: 'var(--primary-soft)',
        color: 'var(--primary)',
        border: '1px solid var(--primary-border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: Math.max(11, Math.round(size * 0.36)),
        flexShrink: 0,
      }}
    >
      {getInitials(name)}
    </div>
  );
}
