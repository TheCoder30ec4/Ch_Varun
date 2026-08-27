import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserCircle, Image as ImageIcon, Save, CheckCircle2, Loader2, Upload } from 'lucide-react';
import { api, resolveUrl, type About } from '../../lib/api';
import { logout } from '../../lib/auth';
import { errMessage } from '../../lib/adminHelpers';

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', padding: '10px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };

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

export default function ManageAbout() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);

  const [about, setAbout] = useState<About | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'save' | 'photo' | ''>('');
  const [toast, setToast] = useState<string>('');

  const reauth = (msg: string) => { if (msg.includes('session expired')) { logout(); navigate('/admin/login'); } };
  const showToast = (message: string) => { setToast(message); setTimeout(() => setToast(''), 3000); };

  useEffect(() => {
    (async () => {
      try { setAbout(await api.about.get()); }
      catch (err) { setError(errMessage(err)); }
      finally { setLoading(false); }
    })();
  }, []);

  const saveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!about) return;
    setBusy('save'); setError('');
    try {
      setAbout(await api.about.update({ content: about.content }));
      showToast('About content saved');
    } catch (err) {
      const m = errMessage(err); setError(m); reauth(m);
    } finally { setBusy(''); }
  };

  const onPickPhoto = () => fileRef.current?.click();
  const onPhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy('photo'); setError('');
    try {
      setAbout(await api.about.uploadPhoto(file));
      showToast('Photo uploaded');
    } catch (err) {
      const m = errMessage(err); setError(m); reauth(m);
    } finally { setBusy(''); }
  };

  const photoUrl = about ? resolveUrl(about.photo) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 760 }}>
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>About</h1>
        <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Edit the about-page content and photo.</p>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 13 }}>{error}</div>
      )}

      {toast && (
        <div style={{ position: 'fixed', bottom: 28, right: 28, zIndex: 100, display: 'flex', alignItems: 'center', gap: 10, padding: '12px 18px', borderRadius: 12, background: 'rgba(10,10,10,0.95)', border: '1px solid rgba(212,175,55,0.3)', color: '#fff', fontSize: 13, fontWeight: 500, boxShadow: '0 8px 32px rgba(0,0,0,0.6)' }}>
          <CheckCircle2 style={{ width: 16, height: 16, color: 'var(--color-accent)', flexShrink: 0 }} />
          {toast}
        </div>
      )}

      {loading || !about ? (
        <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}><Loader2 style={{ width: 22, height: 22, animation: 'spin 0.8s linear infinite' }} /></div>
      ) : (
        <>
          {/* Photo */}
          <div style={card}>
            <SectionHeader icon={ImageIcon} title="Photo" description={`PNG, JPEG, GIF, WebP, SVG, or AVIF. Max 2MB.`} />
            <div style={{ padding: '18px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                <div style={{ width: 64, height: 64, borderRadius: 12, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, overflow: 'hidden' }}>
                  {photoUrl
                    ? <img src={photoUrl} alt="About" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <UserCircle style={{ width: 26, height: 26, color: 'rgba(255,255,255,0.25)' }} />}
                </div>
                <div style={{ minWidth: 0 }}>
                  <p style={{ fontSize: 13, fontWeight: 500, color: '#fff', margin: 0 }}>{photoUrl ? 'Photo uploaded' : 'No photo uploaded'}</p>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '2px 0 0' }}>{photoUrl ? 'Shown on the about page' : 'Upload a photo to display on the about page'}</p>
                </div>
              </div>
              <div style={{ flexShrink: 0 }}>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/avif" onChange={onPhotoSelected} style={{ display: 'none' }} />
                <button type="button" onClick={onPickPhoto} disabled={busy === 'photo'} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: busy === 'photo' ? 'not-allowed' : 'pointer', opacity: busy === 'photo' ? 0.7 : 1 }}>
                  {busy === 'photo' ? <Loader2 style={{ width: 13, height: 13, animation: 'spin 0.8s linear infinite' }} /> : <Upload style={{ width: 13, height: 13 }} />}
                  {photoUrl ? 'Replace' : 'Upload'}
                </button>
              </div>
            </div>
          </div>

          {/* Content */}
          <div style={card}>
            <SectionHeader icon={UserCircle} title="Content" description="Markdown. The first heading becomes the page's headline; the rest renders as the bio." />
            <form onSubmit={saveContent} style={{ padding: '18px 22px' }}>
              <div style={{ marginBottom: 18 }}>
                <label style={lbl}>About Text (Markdown)</label>
                <textarea
                  value={about.content}
                  onChange={e => setAbout(a => (a ? { ...a, content: e.target.value } : a))}
                  rows={10}
                  placeholder={'## I\'m Varun — an AI engineer\n\nShort tagline sentence.\n\nRest of the bio paragraph...'}
                  style={{ ...inp, resize: 'vertical', fontSize: 13, lineHeight: 1.6, fontFamily: 'var(--font-mono, monospace)' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" disabled={busy === 'save'} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: busy === 'save' ? 'not-allowed' : 'pointer', opacity: busy === 'save' ? 0.7 : 1 }}>
                  {busy === 'save' ? <Loader2 style={{ width: 13, height: 13, animation: 'spin 0.8s linear infinite' }} /> : <Save style={{ width: 13, height: 13 }} />}
                  Save Content
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
