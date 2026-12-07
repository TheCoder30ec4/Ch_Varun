import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Globe, ShieldCheck, Save, CheckCircle2, Loader2, FileText, Upload, Trash2, Download, Search, RefreshCw } from 'lucide-react';
import { api, resolveUrl, type SiteSettings } from '../../lib/api';
import { ADMIN_EMAIL, logout } from '../../lib/auth';
import { errMessage } from '../../lib/adminHelpers';
import { useTotpPrompt } from '../../components/admin/TotpPrompt';

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };

type Toast = { message: string; key: number };

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!checked)} style={{ width: 44, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer', background: checked ? 'var(--color-accent)' : 'rgba(255,255,255,0.12)', position: 'relative', transition: 'background 0.2s', flexShrink: 0 }}>
      <span style={{ position: 'absolute', top: 3, left: checked ? 23 : 3, width: 18, height: 18, borderRadius: '50%', background: checked ? '#000' : 'rgba(255,255,255,0.5)', transition: 'left 0.2s' }} />
    </button>
  );
}

function SettingRow({ label, description, children }: { label: string; description?: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: '14px 0', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: 13, fontWeight: 500, color: '#fff', margin: 0 }}>{label}</p>
        {description && <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>{description}</p>}
      </div>
      {children}
    </div>
  );
}

function SectionHeader({ icon: Icon, title, description }: { icon: React.ElementType; title: string; description: string }) {
  return (
    <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        <Icon style={{ width: 17, height: 17, color: 'var(--color-accent)' }} />
      </div>
      <div>
        <p style={{ fontSize: 14, fontWeight: 600, color: '#fff', margin: 0 }}>{title}</p>
        <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '2px 0 0' }}>{description}</p>
      </div>
    </div>
  );
}

const SaveButton = ({ busy, label }: { busy: boolean; label: string }) => (
  <button type="submit" disabled={busy} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: busy ? 'not-allowed' : 'pointer', opacity: busy ? 0.7 : 1 }}>
    {busy ? <Loader2 style={{ width: 13, height: 13, animation: 'spin 0.8s linear infinite' }} /> : <Save style={{ width: 13, height: 13 }} />}
    {label}
  </button>
);

export default function Settings() {
  const navigate = useNavigate();
  const { ask, modal } = useTotpPrompt();
  const fileRef = useRef<HTMLInputElement>(null);

  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string>(''); // which action is in flight
  const [toast, setToast] = useState<Toast | null>(null);
  const [sitemapInfo, setSitemapInfo] = useState<string>('');

  const reauth = (msg: string) => { if (msg.includes('session expired')) { logout(); navigate('/admin/login'); } };

  useEffect(() => {
    (async () => {
      try { setSettings(await api.settings.get()); }
      catch (err) { setError(errMessage(err)); }
      finally { setLoading(false); }
    })();
  }, []);

  const showToast = (message: string) => {
    const key = Date.now();
    setToast({ message, key });
    setTimeout(() => setToast(null), 3000);
  };

  const patch = (changes: Partial<SiteSettings>) => setSettings(s => (s ? { ...s, ...changes } : s));

  // Run a TOTP-gated action: prompt for a fresh code, then run `fn(code)`.
  const guarded = async (actionLabel: string, busyKey: string, fn: (code: string) => Promise<SiteSettings | void>, successMsg: string) => {
    const code = await ask(actionLabel);
    if (!code) return; // cancelled
    setBusy(busyKey); setError('');
    try {
      const result = await fn(code);
      if (result) setSettings(result);
      showToast(successMsg);
    } catch (err) {
      const m = errMessage(err); setError(m); reauth(m);
    } finally { setBusy(''); }
  };

  const saveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const { display_name, tagline, location } = settings;
    guarded('Updating your profile', 'profile', code => api.settings.update({ display_name, tagline, location }, code), 'Profile saved');
  };

  const saveSite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const { site_title, site_description, open_to_work, show_blog_count, maintenance_mode, maintenance_message } = settings;
    guarded('Updating site configuration', 'site', code => api.settings.update({ site_title, site_description, open_to_work, show_blog_count, maintenance_mode, maintenance_message }, code), 'Site configuration saved');
  };

  const onPickResume = () => fileRef.current?.click();
  const onResumeSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-selecting same file
    if (!file) return;
    if (file.type !== 'application/pdf') { setError('Resume must be a PDF.'); return; }
    guarded('Uploading your resume', 'resume', code => api.settings.uploadResume(file, code), 'Resume uploaded');
  };
  const removeResume = () => guarded('Removing your resume', 'resume', code => api.settings.removeResume(code), 'Resume removed');

  const regenerateSitemap = () =>
    guarded('Regenerating the sitemap', 'sitemap', async code => {
      const res = await api.settings.regenerateSitemap(code);
      const s = res.sitemap;
      const llms = res.llms ? ` · llms.txt (${res.llms.bytes.toLocaleString()} bytes)` : '';
      setSitemapInfo(`${s.pages} pages · ${s.blogs} blogs · ${s.experience} experience entries${llms} — ${new Date(s.generated_at).toLocaleString()}`);
      // sitemap endpoint doesn't return settings; keep current
      return undefined;
    }, 'Sitemap regenerated');

  const resumeUrl = settings ? resolveUrl(settings.resume_url) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 760 }}>
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Settings</h1>
        <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Manage your profile, resume, site config, and search indexing.</p>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 13 }}>{error}</div>
      )}

      {toast && (
        <div key={toast.key} style={{ position: 'fixed', bottom: 28, right: 28, zIndex: 100, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderRadius: 12, background: 'rgba(10,10,10,0.95)', border: '1px solid rgba(212,175,55,0.3)', color: '#fff', fontSize: 13, fontWeight: 500, boxShadow: '0 8px 32px rgba(0,0,0,0.6)', animation: 'slideIn 0.2s ease' }}>
          <CheckCircle2 style={{ width: 16, height: 16, color: 'var(--color-accent)', flexShrink: 0 }} />
          {toast.message}
        </div>
      )}

      {loading || !settings ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}><Loader2 style={{ width: 22, height: 22, animation: 'spin 0.8s linear infinite' }} /></div>
      ) : (
        <>
          {/* Profile */}
          <div style={card}>
            <SectionHeader icon={User} title="Profile" description="Update your public-facing information." />
            <form onSubmit={saveProfile} style={{ padding: '18px 22px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 14 }}>
                <div>
                  <label style={lbl}>Display Name</label>
                  <input value={settings.display_name} onChange={e => patch({ display_name: e.target.value })} style={inp} />
                </div>
                <div>
                  <label style={lbl}>Location</label>
                  <input value={settings.location} onChange={e => patch({ location: e.target.value })} placeholder="City, Country" style={inp} />
                </div>
              </div>
              <div style={{ marginBottom: 14 }}>
                <label style={lbl}>Tagline</label>
                <input value={settings.tagline} onChange={e => patch({ tagline: e.target.value })} placeholder="Your short bio or title" style={inp} />
              </div>
              <div style={{ marginBottom: 18 }}>
                <label style={lbl}>Email Address</label>
                <input value={ADMIN_EMAIL || 'Set at login'} disabled style={{ ...inp, color: 'rgba(255,255,255,0.3)', cursor: 'not-allowed' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <SaveButton busy={busy === 'profile'} label="Save Profile" />
              </div>
            </form>
          </div>

          {/* Resume */}
          <div style={card}>
            <SectionHeader icon={FileText} title="Resume" description="Upload a PDF. It replaces the 'Available' badge in the site's top-right corner with a download link." />
            <div style={{ padding: '18px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <FileText style={{ width: 18, height: 18, color: resumeUrl ? 'var(--color-accent)' : 'rgba(255,255,255,0.3)' }} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: 13, fontWeight: 500, color: '#fff', margin: 0 }}>{resumeUrl ? 'Resume uploaded' : 'No resume uploaded'}</p>
                  {resumeUrl
                    ? <a href={resumeUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: 'var(--color-accent)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 4 }}><Download style={{ width: 11, height: 11 }} /> View current PDF</a>
                    : <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '2px 0 0' }}>Visitors won't see a resume link until you upload one.</p>}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <input ref={fileRef} type="file" accept="application/pdf" onChange={onResumeSelected} style={{ display: 'none' }} />
                <button type="button" onClick={onPickResume} disabled={busy === 'resume'} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: busy === 'resume' ? 'not-allowed' : 'pointer', opacity: busy === 'resume' ? 0.7 : 1 }}>
                  {busy === 'resume' ? <Loader2 style={{ width: 13, height: 13, animation: 'spin 0.8s linear infinite' }} /> : <Upload style={{ width: 13, height: 13 }} />}
                  {resumeUrl ? 'Replace' : 'Upload'}
                </button>
                {resumeUrl && (
                  <button type="button" onClick={removeResume} disabled={busy === 'resume'} style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 style={{ width: 14, height: 14 }} /></button>
                )}
              </div>
            </div>
          </div>

          {/* Site Config */}
          <div style={card}>
            <SectionHeader icon={Globe} title="Site Configuration" description="Control how your portfolio looks and behaves." />
            <form onSubmit={saveSite} style={{ padding: '18px 22px' }}>
              <div style={{ marginBottom: 14 }}>
                <label style={lbl}>Site Title</label>
                <input value={settings.site_title} onChange={e => patch({ site_title: e.target.value })} style={inp} />
              </div>
              <div style={{ marginBottom: 18 }}>
                <label style={lbl}>Meta Description</label>
                <textarea value={settings.site_description} onChange={e => patch({ site_description: e.target.value })} rows={3} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'none', fontSize: 13 }} />
              </div>
              <div style={{ paddingTop: 4 }}>
                <SettingRow label="Open to Work" description="Show 'Open to Work' badge (only when no resume is uploaded)">
                  <Toggle checked={settings.open_to_work} onChange={v => patch({ open_to_work: v })} />
                </SettingRow>
                <SettingRow label="Show Blog Post Count" description="Display total post count on the blogs page">
                  <Toggle checked={settings.show_blog_count} onChange={v => patch({ show_blog_count: v })} />
                </SettingRow>
                <SettingRow label="Maintenance Mode" description="Replace the public site with an 'updating' screen (admin stays accessible)">
                  <Toggle checked={settings.maintenance_mode} onChange={v => patch({ maintenance_mode: v })} />
                </SettingRow>
              </div>
              {settings.maintenance_mode && (
                <div style={{ marginTop: 16 }}>
                  <label style={lbl}>Maintenance Message</label>
                  <textarea
                    value={settings.maintenance_message}
                    onChange={e => patch({ maintenance_message: e.target.value })}
                    rows={2}
                    placeholder="We're currently updating the site. Please check back shortly."
                    style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'none', fontSize: 13 }}
                  />
                  <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: '6px 0 0' }}>Shown to visitors while the site is in maintenance mode. Save to apply.</p>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 18 }}>
                <SaveButton busy={busy === 'site'} label="Save Configuration" />
              </div>
            </form>
          </div>

          {/* Search Indexing */}
          <div style={card}>
            <SectionHeader icon={Search} title="Search Indexing" description="Regenerate the sitemap and llms.txt from your live content so search engines and AI crawlers find new pages." />
            <div style={{ padding: '18px 22px' }}>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', margin: '0 0 14px', lineHeight: 1.6 }}>
                This rebuilds <code style={{ color: 'var(--color-accent)' }}>sitemap.xml</code> and <code style={{ color: 'var(--color-accent)' }}>llms.txt</code> (a structured summary for AI crawlers) from your current works, blogs, and experience, then notifies search engines.
                Google and Bing no longer accept on-demand "index this page" requests, so new content is picked up on their next crawl (submit the sitemap once in Search Console to speed this up).
              </p>
              {sitemapInfo && (
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: '0 0 14px' }}>Last run: {sitemapInfo}</p>
              )}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" onClick={regenerateSitemap} disabled={busy === 'sitemap'} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 18px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: busy === 'sitemap' ? 'not-allowed' : 'pointer', opacity: busy === 'sitemap' ? 0.7 : 1 }}>
                  {busy === 'sitemap' ? <Loader2 style={{ width: 13, height: 13, animation: 'spin 0.8s linear infinite' }} /> : <RefreshCw style={{ width: 13, height: 13 }} />}
                  Regenerate Sitemap
                </button>
              </div>
            </div>
          </div>

          {/* Security (informational — auth is TOTP) */}
          <div style={card}>
            <SectionHeader icon={ShieldCheck} title="Security" description="How admin access is protected." />
            <div style={{ padding: '18px 22px', fontSize: 13, color: 'rgba(255,255,255,0.55)', lineHeight: 1.6 }}>
              This account signs in with a <strong style={{ color: '#fff' }}>time-based one-time code (TOTP)</strong> from your
              authenticator app — there is no password to manage. Changes that affect the public site ask you to re-enter a fresh code before saving.
            </div>
          </div>
        </>
      )}

      {modal}
      <style>{`@keyframes slideIn { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } } @keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
