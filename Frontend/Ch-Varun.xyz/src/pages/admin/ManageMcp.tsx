// MCP server: on/off switch, connection details and API keys.
import { useEffect, useState } from 'react';
import { Plug, KeyRound, Copy, Check, Trash2, Plus, Loader2, AlertTriangle } from 'lucide-react';
import { api, ApiError, type McpStatus } from '../../lib/api';
import { errMessage } from '../../lib/adminHelpers';
import { useTotpPrompt } from '../../components/admin/TotpPrompt';

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { flex: 1, minWidth: 0, boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const btn: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 7, padding: '9px 18px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' };
const code: React.CSSProperties = { display: 'block', padding: '10px 12px', background: 'rgba(0,0,0,0.4)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, color: 'rgba(255,255,255,0.85)', fontSize: 12, fontFamily: 'var(--font-mono, monospace)', whiteSpace: 'pre-wrap', wordBreak: 'break-all' };

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : 'never');

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    await navigator.clipboard.writeText(text);
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <button type="button" onClick={copy} aria-label={`${label} to clipboard`} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 12px', minHeight: 36, borderRadius: 9, background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontSize: 12, cursor: 'pointer', flexShrink: 0 }}>
      {done ? <Check style={{ width: 13, height: 13 }} /> : <Copy style={{ width: 13, height: 13 }} />}
      {done ? 'Copied' : label}
    </button>
  );
}

function Section({ icon: Icon, title, description, children }: { icon: React.ElementType; title: string; description: string; children: React.ReactNode }) {
  return (
    <section style={card}>
      <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          <Icon style={{ width: 17, height: 17, color: 'var(--color-accent)' }} />
        </div>
        <div>
          <h2 style={{ fontSize: 14, fontWeight: 600, color: '#fff', margin: 0 }}>{title}</h2>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: '2px 0 0' }}>{description}</p>
        </div>
      </div>
      <div style={{ padding: '18px 22px' }}>{children}</div>
    </section>
  );
}

export default function ManageMcp() {
  const { ask, modal } = useTotpPrompt();
  const [status, setStatus] = useState<McpStatus | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [name, setName] = useState('');
  const [newKey, setNewKey] = useState<{ name: string; key: string } | null>(null);

  useEffect(() => {
    api.mcp.status().then(setStatus).catch(err => setError(errMessage(err)));
  }, []);

  // 401 on a code-gated call usually means a wrong or reused code, not an expired session.
  const fail = (err: unknown) =>
    setError(err instanceof ApiError && err.status === 401 ? 'The code was not accepted (or your session expired). Try again with a fresh code.' : errMessage(err));

  const run = async (key: string, fn: () => Promise<void>) => {
    setBusy(key); setError('');
    try { await fn(); } catch (err) { fail(err); } finally { setBusy(''); }
  };

  const toggle = async () => {
    if (!status) return;
    if (status.enabled) {
      if (!confirm('Turn the MCP server off? Every key stops working until you turn it back on.')) return;
      return run('toggle', async () => setStatus(await api.mcp.disable()));
    }
    const totp = await ask('Turning on the MCP server');
    if (totp) await run('toggle', async () => setStatus(await api.mcp.enable(totp)));
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const label = name.trim();
    if (!label) return;
    const totp = await ask('Creating an API key with full content access');
    if (!totp) return;
    await run('create', async () => {
      const created = await api.mcp.createKey(label, totp);
      setNewKey({ name: created.name, key: created.key });
      setName('');
      setStatus(await api.mcp.status());
    });
  };

  const revoke = (id: string, keyName: string) => {
    if (!confirm(`Revoke "${keyName}"? Anything using it loses access immediately.`)) return;
    run(`revoke-${id}`, async () => {
      await api.mcp.revokeKey(id);
      setStatus(s => (s ? { ...s, keys: s.keys.filter(k => k.id !== id) } : s));
    });
  };

  const endpoint = status?.endpoint ?? '';
  const keyText = newKey?.key ?? '<your API key>';
  const claudeCmd = `claude mcp add --transport http ch-varun ${endpoint} --header "Authorization: Bearer ${keyText}"`;
  const jsonCfg = JSON.stringify({ mcpServers: { 'ch-varun': { type: 'http', url: endpoint, headers: { Authorization: `Bearer ${keyText}` } } } }, null, 2);

  return (
    <div style={{ maxWidth: 820, display: 'flex', flexDirection: 'column', gap: 20 }}>
      {modal}
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: '#fff', margin: 0 }}>MCP &amp; API keys</h1>
        <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.45)', margin: '6px 0 0', lineHeight: 1.6 }}>
          Let an AI assistant manage this site: write and publish blogs, edit experience, works, testimonials, About and settings, and refresh the sitemap.
          Blogs it writes are saved as drafts unless it is asked to publish.
        </p>
      </div>

      {error && (
        <p role="alert" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5', fontSize: 13 }}>
          <AlertTriangle style={{ width: 14, height: 14, flexShrink: 0 }} /> {error}
        </p>
      )}

      {!status && !error && <Loader2 style={{ width: 18, height: 18, color: 'rgba(255,255,255,0.4)', animation: 'spin 0.8s linear infinite' }} />}

      {status && (
        <>
          <Section icon={Plug} title="MCP server" description="Streamable HTTP endpoint. Every request needs an API key.">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginBottom: 16 }}>
              <div>
                <p style={{ fontSize: 13, fontWeight: 500, color: '#fff', margin: 0 }}>{status.enabled ? 'On' : 'Off'}</p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: '3px 0 0' }}>
                  {status.enabled ? 'Keys below can connect.' : 'All keys are refused until you turn it on.'}
                </p>
              </div>
              <button type="button" role="switch" aria-checked={status.enabled} aria-label="MCP server on or off" onClick={toggle} disabled={busy === 'toggle'}
                style={{ width: 48, height: 28, borderRadius: 14, border: 'none', cursor: 'pointer', background: status.enabled ? 'var(--color-accent)' : 'rgba(255,255,255,0.12)', position: 'relative', flexShrink: 0 }}>
                <span style={{ position: 'absolute', top: 4, left: status.enabled ? 24 : 4, width: 20, height: 20, borderRadius: '50%', background: status.enabled ? '#000' : 'rgba(255,255,255,0.5)', transition: 'left 0.2s' }} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <code style={{ ...code, flex: 1 }}>{endpoint}</code>
              <CopyButton text={endpoint} />
            </div>
          </Section>

          <Section icon={KeyRound} title="API keys" description="Each key has full access to site content. Create one per tool so you can revoke them separately.">
            {newKey && (
              <div style={{ marginBottom: 18, padding: 14, borderRadius: 12, background: 'rgba(212,175,55,0.08)', border: '1px solid rgba(212,175,55,0.3)' }}>
                <p style={{ fontSize: 13, color: '#fff', margin: '0 0 10px' }}>
                  Key <strong>{newKey.name}</strong> created. Copy it now: it is not stored and will not be shown again.
                </p>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <code style={{ ...code, flex: 1 }}>{newKey.key}</code>
                  <CopyButton text={newKey.key} />
                </div>
              </div>
            )}

            <form onSubmit={create} style={{ display: 'flex', gap: 10, marginBottom: 18 }}>
              <label htmlFor="mcp-key-name" style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Key name</label>
              <input id="mcp-key-name" value={name} onChange={e => setName(e.target.value)} maxLength={80} placeholder="Name, e.g. Claude Code on laptop" style={inp} />
              <button type="submit" disabled={!name.trim() || busy === 'create'} style={{ ...btn, opacity: !name.trim() || busy === 'create' ? 0.6 : 1 }}>
                {busy === 'create' ? <Loader2 style={{ width: 13, height: 13, animation: 'spin 0.8s linear infinite' }} /> : <Plus style={{ width: 13, height: 13 }} />}
                Create key
              </button>
            </form>

            {status.keys.length === 0 ? (
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', margin: 0 }}>No keys yet. Nothing can connect until you create one.</p>
            ) : (
              <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                {status.keys.map(k => (
                  <li key={k.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '12px 0', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize: 13, fontWeight: 500, color: '#fff', margin: 0 }}>{k.name} <span style={{ color: 'rgba(255,255,255,0.35)', fontFamily: 'var(--font-mono, monospace)', fontSize: 12 }}>{k.prefix}…</span></p>
                      <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: '3px 0 0' }}>Created {when(k.created_at)} · last used {when(k.last_used_at)}</p>
                    </div>
                    <button type="button" onClick={() => revoke(k.id, k.name)} disabled={busy === `revoke-${k.id}`} aria-label={`Revoke ${k.name}`}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '7px 12px', minHeight: 36, borderRadius: 9, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#fca5a5', fontSize: 12, cursor: 'pointer', flexShrink: 0 }}>
                      <Trash2 style={{ width: 13, height: 13 }} /> Revoke
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section icon={Plug} title="Connect an assistant" description="Paste one of these into the tool you want to use.">
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', margin: '0 0 8px' }}>Claude Code</p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 16 }}>
              <code style={{ ...code, flex: 1 }}>{claudeCmd}</code>
              <CopyButton text={claudeCmd} />
            </div>
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)', margin: '0 0 8px' }}>JSON config (Claude Desktop, Cursor and other MCP clients)</p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <code style={{ ...code, flex: 1 }}>{jsonCfg}</code>
              <CopyButton text={jsonCfg} />
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
