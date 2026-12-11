import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, Link as LinkIcon, Briefcase, Image as ImageIcon, Upload, X, Loader2, Camera } from 'lucide-react';
import { api, type Work } from '../../lib/api';
import { slugify, errMessage, parseList } from '../../lib/adminHelpers';
import { logout } from '../../lib/auth';

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };

export default function ManageWorks() {
  const navigate = useNavigate();
  const [works, setWorks] = useState<Work[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Work | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageFileRef = useRef<HTMLInputElement>(null);

  const reauth = (msg: string) => {
    if (msg.includes('session expired')) { logout(); navigate('/admin/login'); }
  };

  useEffect(() => {
    let alive = true;
    api.works.list()
      .then(rows => { if (alive) setWorks(rows); })
      .catch(err => {
        if (!alive) return;
        const m = errMessage(err);
        setError(m);
        if (m.includes('session expired')) { logout(); navigate('/admin/login'); }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [navigate]);

  const openAdd = () => { setEditTarget(null); setIsOpen(true); };
  const openEdit = (w: Work) => { setEditTarget(w); setIsOpen(true); };

  const handleDelete = async (w: Work) => {
    if (!confirm(`Delete "${w.title}"? This cannot be undone.`)) return;
    const prev = works;
    setWorks(works.filter(x => x.id !== w.id)); // optimistic
    try {
      await api.works.remove(w.id);
    } catch (err) {
      setWorks(prev); const m = errMessage(err); setError(m); reauth(m);
    }
  };

  const onPickImage = () => imageFileRef.current?.click();
  const onImageSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editTarget) return;
    setUploadingImage(true); setError('');
    try {
      const updated = await api.works.uploadImage(editTarget.id, file);
      setWorks(works.map(w => w.id === updated.id ? updated : w));
      setEditTarget(updated);
    } catch (err) {
      const m = errMessage(err); setError(m); reauth(m);
    } finally {
      setUploadingImage(false);
    }
  };

  const refreshPreview = async () => {
    if (!editTarget) return;
    if (editTarget.image && !confirm('Replace the current image with a screenshot of the project\'s landing page?')) return;
    setUploadingImage(true); setError('');
    try {
      const updated = await api.works.refreshPreview(editTarget.id);
      setWorks(works.map(w => w.id === updated.id ? updated : w));
      setEditTarget(updated);
    } catch (err) {
      const m = errMessage(err); setError(m); reauth(m);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSaving(true); setError('');
    const fd = new FormData(e.currentTarget);
    const title = (fd.get('title') as string).trim();
    const payload = {
      slug: (fd.get('slug') as string).trim() || slugify(title),
      title,
      role: (fd.get('role') as string).trim(),
      description: (fd.get('description') as string).trim() || null,
      bullets: parseList(fd.get('bullets') as string),
      tags: parseList(fd.get('tags') as string),
      link: (fd.get('link') as string).trim() || null,
      sort_order: Number(fd.get('sort_order')) || 0,
    };
    try {
      if (editTarget) {
        const updated = await api.works.update(editTarget.id, payload);
        setWorks(works.map(w => w.id === updated.id ? updated : w));
      } else {
        const created = await api.works.create(payload);
        setWorks([created, ...works]);
      }
      setIsOpen(false);
    } catch (err) {
      const m = errMessage(err); setError(m); reauth(m);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Manage Works</h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Add, edit, or remove portfolio projects.</p>
        </div>
        <button onClick={openAdd} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: 'var(--color-accent)', border: 'none', borderRadius: 10, color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: '0 4px 14px rgba(212,175,55,0.25)' }}>
          <Plus style={{ width: 15, height: 15 }} /> Add Project
        </button>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 13 }}>{error}</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        {[{ label: 'Total Projects', value: works.length }, { label: 'With Live Link', value: works.filter(w => w.link).length }, { label: 'Tags Used', value: new Set(works.flatMap(w => w.tags)).size }].map(s => (
          <div key={s.label} style={{ ...card, padding: 18, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Briefcase style={{ width: 18, height: 18, color: 'var(--color-accent)' }} />
            </div>
            <div>
              <p style={{ fontSize: 24, fontWeight: 700, color: '#fff', margin: 0 }}>{s.value}</p>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', margin: '2px 0 0' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      <div style={card}>
        <div style={{ padding: '18px 24px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>All Projects</p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>{works.length} projects in your portfolio</p>
        </div>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}><Loader2 className="spin" style={{ width: 20, height: 20, animation: 'spin 0.8s linear infinite' }} /></div>
        ) : works.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 13 }}>No projects yet. Add your first one.</div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                  {['', 'Project', 'Tags', 'Role', 'Actions'].map((h, i) => (
                    <th key={h || 'thumb'} style={{ padding: '14px 20px', textAlign: i === 4 ? 'right' : 'left', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {works.map(w => (
                  <tr key={w.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                    <td style={{ padding: '16px 0 16px 20px' }}>
                      <div style={{ width: 44, height: 44, borderRadius: 8, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                        {w.image
                          ? <img src={w.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          : <ImageIcon style={{ width: 16, height: 16, color: 'rgba(255,255,255,0.2)' }} />}
                      </div>
                    </td>
                    <td style={{ padding: '16px 20px' }}>
                      <p style={{ fontWeight: 600, color: '#fff', margin: 0 }}>{w.title}</p>
                      <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 260 }}>{w.description}</p>
                    </td>
                    <td style={{ padding: '16px 20px' }}>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {w.tags.slice(0, 3).map(t => (
                          <span key={t} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)' }}>{t}</span>
                        ))}
                      </div>
                    </td>
                    <td style={{ padding: '16px 20px' }}>
                      <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>{w.role}</span>
                    </td>
                    <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                        <button onClick={() => openEdit(w)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Edit2 style={{ width: 13, height: 13 }} />
                        </button>
                        <button onClick={() => handleDelete(w)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Trash2 style={{ width: 13, height: 13 }} />
                        </button>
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
          <div style={{ width: '100%', maxWidth: 560, background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, padding: 28, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: '#fff', margin: 0 }}>{editTarget ? 'Edit Project' : 'Add New Project'}</h2>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '4px 0 0' }}>Fill in the project details below.</p>
              </div>
              <button onClick={() => setIsOpen(false)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X style={{ width: 14, height: 14 }} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {!editTarget && (
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: 0 }}>Add a link and save: a screenshot of the landing page becomes the preview. You can upload your own image afterwards.</p>
              )}
              {editTarget && (
                <div>
                  <label style={lbl}>Preview Image</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 64, height: 64, borderRadius: 10, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                      {editTarget.image
                        ? <img src={editTarget.image} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        : <ImageIcon style={{ width: 22, height: 22, color: 'rgba(255,255,255,0.2)' }} />}
                    </div>
                    <input ref={imageFileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml,image/avif" onChange={onImageSelected} style={{ display: 'none' }} />
                    <button type="button" onClick={onPickImage} disabled={uploadingImage} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontWeight: 600, fontSize: 13, cursor: uploadingImage ? 'not-allowed' : 'pointer', opacity: uploadingImage ? 0.7 : 1 }}>
                      {uploadingImage ? <Loader2 style={{ width: 13, height: 13, animation: 'spin 0.8s linear infinite' }} /> : <Upload style={{ width: 13, height: 13 }} />}
                      {editTarget.image ? 'Replace' : 'Upload'}
                    </button>
                    {editTarget.link && (
                      <button type="button" onClick={refreshPreview} disabled={uploadingImage} title="Screenshot the project's landing page" style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: '#fff', fontWeight: 600, fontSize: 13, cursor: uploadingImage ? 'not-allowed' : 'pointer', opacity: uploadingImage ? 0.7 : 1 }}>
                        <Camera style={{ width: 13, height: 13 }} />
                        Screenshot site
                      </button>
                    )}
                    <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)' }}>PNG, JPEG, GIF, WebP, SVG, AVIF — max 2MB. With a link and no image, a landing-page screenshot is added automatically.</span>
                  </div>
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Title</label><input name="title" defaultValue={editTarget?.title} placeholder="NextGen AI" required style={inp} /></div>
                <div><label style={lbl}>Role</label><input name="role" defaultValue={editTarget?.role} placeholder="Company or project type" required style={inp} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Slug (optional)</label><input name="slug" defaultValue={editTarget?.slug} placeholder="auto from title" style={inp} /></div>
                <div><label style={lbl}>Sort Order</label><input name="sort_order" type="number" defaultValue={editTarget?.sort_order ?? 0} style={inp} /></div>
              </div>
              <div><label style={lbl}>Description</label><textarea name="description" defaultValue={editTarget?.description ?? ''} placeholder="Brief summary..." rows={3} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'none' }} /></div>
              <div><label style={lbl}>Bullets (comma-separated)</label><input name="bullets" defaultValue={editTarget?.bullets.join(', ')} placeholder="Built X, Shipped Y" style={inp} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Tags (comma-separated)</label><input name="tags" defaultValue={editTarget?.tags.join(', ')} placeholder="React, Python" style={inp} /></div>
                <div><label style={lbl}><LinkIcon style={{ display: 'inline', width: 11, height: 11, marginRight: 4 }} />Live Link</label><input name="link" defaultValue={editTarget?.link ?? ''} placeholder="https://" type="url" style={inp} /></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <button type="button" onClick={() => setIsOpen(false)} disabled={saving} style={{ padding: '9px 18px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.6)', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={saving} style={{ padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {saving && <Loader2 style={{ width: 14, height: 14, animation: 'spin 0.8s linear infinite' }} />}
                  {editTarget ? 'Update Project' : 'Save Project'}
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
