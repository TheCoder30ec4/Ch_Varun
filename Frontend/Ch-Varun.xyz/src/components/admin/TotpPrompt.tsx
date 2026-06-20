// Re-usable step-up TOTP prompt. Call `ask(actionLabel)` to open the modal;
// it resolves with the 6-digit code the operator types, or null if cancelled.
import { useCallback, useRef, useState } from 'react';
import { KeyRound, X } from 'lucide-react';

type Resolver = (code: string | null) => void;

export function useTotpPrompt() {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [code, setCode] = useState('');
  const resolverRef = useRef<Resolver | null>(null);

  const ask = useCallback((actionLabel: string) => {
    setLabel(actionLabel);
    setCode('');
    setOpen(true);
    return new Promise<string | null>((resolve) => { resolverRef.current = resolve; });
  }, []);

  const finish = (value: string | null) => {
    setOpen(false);
    resolverRef.current?.(value);
    resolverRef.current = null;
  };

  const modal = open ? (
    <div
      style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }}
      onClick={() => finish(null)}
    >
      <form
        onClick={e => e.stopPropagation()}
        onSubmit={e => { e.preventDefault(); if (code.length === 6) finish(code); }}
        style={{ width: '100%', maxWidth: 380, background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, padding: 26 }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: 9, background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <KeyRound style={{ width: 16, height: 16, color: 'var(--color-accent)' }} />
            </div>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: '#fff', margin: 0 }}>Confirm with code</h2>
          </div>
          <button type="button" onClick={() => finish(null)} style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X style={{ width: 13, height: 13 }} /></button>
        </div>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', margin: '0 0 16px' }}>
          {label} affects your live site. Enter the current 6-digit code from your authenticator app.
        </p>
        <input
          autoFocus
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={6}
          value={code}
          onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="123456"
          style={{ width: '100%', boxSizing: 'border-box', height: 46, padding: '0 16px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 12, color: '#fff', fontSize: 18, letterSpacing: '0.3em', textAlign: 'center', outline: 'none' }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 18 }}>
          <button type="button" onClick={() => finish(null)} style={{ padding: '9px 18px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.6)', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
          <button type="submit" disabled={code.length !== 6} style={{ padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: code.length === 6 ? 'pointer' : 'not-allowed', opacity: code.length === 6 ? 1 : 0.5 }}>Confirm</button>
        </div>
      </form>
    </div>
  ) : null;

  return { ask, modal };
}
