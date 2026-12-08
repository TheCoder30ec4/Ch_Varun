import { useState } from 'react';
import { resolveUrl } from '../../lib/api';

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

// Photo when avatar_url is set, otherwise an initials monogram.
export default function Avatar({ name, url, size = 48 }: { name: string; url: string | null; size?: number }) {
  const [failed, setFailed] = useState<string | null>(null);
  const box: React.CSSProperties = { width: size, height: size, borderRadius: '50%', flexShrink: 0 };
  if (url && failed !== url) {
    // /blog-images/... paths are served by the API origin.
    const src = url.startsWith('/') ? resolveUrl(url) ?? url : url;
    return <img src={src} alt="" loading="lazy" onError={() => setFailed(url)} style={{ ...box, objectFit: 'cover' }} />;
  }
  return (
    <div
      aria-hidden="true"
      style={{
        ...box, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.3)',
        color: 'var(--color-accent)', fontWeight: 700, fontSize: size * 0.36,
      }}
    >
      {initials(name)}
    </div>
  );
}
