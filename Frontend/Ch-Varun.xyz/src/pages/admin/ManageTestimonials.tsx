import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, X, Loader2, Eye, EyeOff } from 'lucide-react';
import { api, ApiError, type Testimonial, type TestimonialInput } from '../../lib/api';
import { errMessage } from '../../lib/adminHelpers';
import { logout } from '../../lib/auth';
import Avatar from '../../components/ui/Avatar';

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };
const iconBtn: React.CSSProperties = { width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' };

const toInput = (t: Testimonial): TestimonialInput => ({
  name: t.name, role: t.role, company: t.company, quote: t.quote,
  avatar_url: t.avatar_url, link_url: t.link_url, sort_order: t.sort_order, published: t.published,
});

export default function ManageTestimonials() {
  const navigate = useNavigate();
  const [items, setItems] = useState<Testimonial[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Testimonial | null>(null);
  const [saving, setSaving] = useState(false);

  const reauth = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) { logout(); navigate('/admin/login'); }
  };

  useEffect(() => {
    let alive = true;
    api.testimonials.listAll()
      .then(rows => { if (alive) setItems(rows); })
      .catch(err => {
        if (!alive) return;
        setError(errMessage(err));
        if (err instanceof ApiError && err.status === 401) { logout(); navigate('/admin/login'); }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [navigate]);

  const dialogRef = useRef<HTMLDivElement>(null);
  const savingRef = useRef(false);
  useEffect(() => { savingRef.current = saving; }, [saving]);
  // Esc closes; Tab cycles inside the dialog; focus returns to the opener on close.
  useEffect(() => {
    if (!isOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    const dlg = dialogRef.current;
    dlg?.querySelector<HTMLElement>('input, textarea, button')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { if (!savingRef.current) setIsOpen(false); return; }
      if (e.key !== 'Tab' || !dlg) return;
      const f = [...dlg.querySelectorAll<HTMLElement>('input, textarea, button')].filter(el => !el.hasAttribute('disabled'));
      if (f.length === 0) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !dlg.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !dlg.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); opener?.focus(); };
  }, [isOpen]);

  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);
  const openAdd = () => { setEditTarget(null); setIsOpen(true); };
  const openEdit = (t: Testimonial) => { setEditTarget(t); setIsOpen(true); };

  const handleDelete = async (t: Testimonial) => {
    if (!confirm(`Delete testimonial from "${t.name}"? This cannot be undone.`)) return;
    const prev = items;
    setItems(cur => cur.filter(x => x.id !== t.id));
    try {
      await api.testimonials.remove(t.id);
    } catch (err) {
      setItems(prev); setError(errMessage(err)); reauth(err);
    }
  };

  const togglePublished = async (t: Testimonial) => {
    setError('');
    try {
      const updated = await api.testimonials.update(t.id, { ...toInput(t), published: !t.published });
      setItems(cur => cur.map(x => x.id === updated.id ? updated : x));
    } catch (err) {
      setError(errMessage(err)); reauth(err);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true); setError('');
    const fd = new FormData(e.currentTarget);
    const str = (k: string) => (fd.get(k) as string).trim();
    const opt = (k: string) => str(k) || null;
    const payload: TestimonialInput = {
      name: str('name'),
      role: opt('role'),
      company: opt('company'),
      quote: str('quote'),
      avatar_url: opt('avatar_url'),
      link_url: opt('link_url'),
      sort_order: Number(fd.get('sort_order')) || 0,
      published: fd.get('published') === 'on',
    };
    try {
      if (editTarget) {
        const updated = await api.testimonials.update(editTarget.id, payload);
        setItems(cur => cur.map(x => x.id === updated.id ? updated : x));
      } else {
        const created = await api.testimonials.create(payload);
        setItems(cur => [...cur, created]);
      }
      setIsOpen(false);
    } catch (err) {
      setError(errMessage(err)); reauth(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Manage Testimonials</h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Only published entries appear on the site.</p>
        </div>
        <button onClick={openAdd} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: 'var(--color-accent)', border: 'none', borderRadius: 10, color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>
          <Plus style={{ width: 15, height: 15 }} /> Add Testimonial
        </button>
      </div>

      {error && (
        <div role="alert" style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 13 }}>{error}</div>
      )}

      <div style={card}>
        <div style={{ padding: '18px 24px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>All Testimonials</p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>{items.length} total, {items.filter(i => i.published).length} published</p>
        </div>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}><Loader2 style={{ width: 20, height: 20, animation: 'spin 0.8s linear infinite' }} /></div>
        ) : sorted.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 13 }}>No testimonials yet.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  {['Person', 'Quote', 'Order', 'Status', 'Actions'].map((h, i) => (
                    <th key={h} style={{ padding: '14px 20px', textAlign: i === 4 ? 'right' : 'left', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sorted.map(t => (
                  <tr key={t.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '14px 20px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Avatar name={t.name} url={t.avatar_url} size={36} />
                        <div>
                          <p style={{ fontWeight: 600, color: '#fff', margin: 0 }}>{t.name}</p>
                          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '2px 0 0' }}>{[t.role, t.company].filter(Boolean).join(' · ')}</p>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding: '14px 20px', color: 'rgba(255,255,255,0.6)', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.quote}</td>
                    <td style={{ padding: '14px 20px', color: 'rgba(255,255,255,0.6)' }}>{t.sort_order}</td>
                    <td style={{ padding: '14px 20px', color: t.published ? '#4ade80' : 'rgba(255,255,255,0.4)' }}>{t.published ? 'Published' : 'Draft'}</td>
                    <td style={{ padding: '14px 20px' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <button onClick={() => togglePublished(t)} aria-label={t.published ? 'Unpublish' : 'Publish'} title={t.published ? 'Unpublish' : 'Publish'} style={iconBtn}>
                          {t.published ? <EyeOff style={{ width: 13, height: 13 }} /> : <Eye style={{ width: 13, height: 13 }} />}
                        </button>
                        <button onClick={() => openEdit(t)} aria-label={`Edit ${t.name}`} style={iconBtn}><Edit2 style={{ width: 13, height: 13 }} /></button>
                        <button onClick={() => handleDelete(t)} aria-label={`Delete ${t.name}`} style={{ ...iconBtn, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#f87171' }}><Trash2 style={{ width: 13, height: 13 }} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }} onClick={() => !saving && setIsOpen(false)}>
          <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={editTarget ? 'Edit testimonial' : 'Add testimonial'} style={{ width: '100%', maxWidth: 560, background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, padding: 28, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#fff', margin: 0 }}>{editTarget ? 'Edit Testimonial' : 'Add Testimonial'}</h2>
              <button onClick={() => setIsOpen(false)} aria-label="Close" style={{ ...iconBtn, border: 'none' }}><X style={{ width: 14, height: 14 }} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><label style={lbl} htmlFor="t-name">Name</label><input id="t-name" name="name" defaultValue={editTarget?.name} required maxLength={120} style={inp} /></div>
                <div><label style={lbl} htmlFor="t-role">Role</label><input id="t-role" name="role" defaultValue={editTarget?.role ?? ''} maxLength={160} placeholder="Engineering Manager" style={inp} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14 }}>
                <div><label style={lbl} htmlFor="t-company">Company</label><input id="t-company" name="company" defaultValue={editTarget?.company ?? ''} maxLength={160} style={inp} /></div>
                <div><label style={lbl} htmlFor="t-order">Sort Order</label><input id="t-order" name="sort_order" type="number" defaultValue={editTarget?.sort_order ?? 0} style={inp} /></div>
              </div>
              <div><label style={lbl} htmlFor="t-quote">Quote</label><textarea id="t-quote" name="quote" defaultValue={editTarget?.quote} required maxLength={1200} rows={5} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'vertical' }} /></div>
              <div><label style={lbl} htmlFor="t-avatar">Avatar URL (https or /blog-images/...)</label><input id="t-avatar" name="avatar_url" defaultValue={editTarget?.avatar_url ?? ''} maxLength={700} placeholder="optional, initials shown if empty" style={inp} /></div>
              <div><label style={lbl} htmlFor="t-link">Link URL (https)</label><input id="t-link" name="link_url" type="url" defaultValue={editTarget?.link_url ?? ''} maxLength={700} placeholder="https://" style={inp} /></div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>
                <input name="published" type="checkbox" defaultChecked={editTarget?.published ?? false} /> Published
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <button type="button" onClick={() => setIsOpen(false)} disabled={saving} style={{ padding: '9px 18px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.6)', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={saving} style={{ padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {saving && <Loader2 style={{ width: 14, height: 14, animation: 'spin 0.8s linear infinite' }} />}
                  {editTarget ? 'Update' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
