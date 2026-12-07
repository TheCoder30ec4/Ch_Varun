import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, Building2, Calendar, Code2, X, Loader2 } from 'lucide-react';
import { api, type Experience, type ExperienceProject } from '../../lib/api';
import { slugify, errMessage } from '../../lib/adminHelpers';
import { logout } from '../../lib/auth';

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };

// Projects are edited as "Name: description" lines and round-tripped to the API.
function parseProjects(text: string): ExperienceProject[] {
  return text.split('\n').map(l => l.trim()).filter(Boolean).map(line => {
    const idx = line.indexOf(':');
    if (idx === -1) return { name: line, description: '' };
    return { name: line.slice(0, idx).trim(), description: line.slice(idx + 1).trim() };
  });
}
function projectsToText(projects: ExperienceProject[]): string {
  return projects.map(p => `${p.name}: ${p.description}`).join('\n');
}

export default function ManageExperience() {
  const navigate = useNavigate();
  const [exps, setExps] = useState<Experience[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Experience | null>(null);
  const [saving, setSaving] = useState(false);

  const reauth = (msg: string) => { if (msg.includes('session expired')) { logout(); navigate('/admin/login'); } };

  useEffect(() => {
    let alive = true;
    api.experiences.list()
      .then(rows => { if (alive) setExps(rows); })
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
  const openEdit = (e: Experience) => { setEditTarget(e); setIsOpen(true); };

  const handleDelete = async (e: Experience) => {
    if (!confirm(`Delete "${e.title}"? This cannot be undone.`)) return;
    const prev = exps;
    setExps(exps.filter(x => x.id !== e.id));
    try { await api.experiences.remove(e.id); }
    catch (err) { setExps(prev); const m = errMessage(err); setError(m); reauth(m); }
  };

  const handleSubmit = async (ev: React.FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    setSaving(true); setError('');
    const fd = new FormData(ev.currentTarget);
    const title = (fd.get('title') as string).trim();
    const payload = {
      slug: (fd.get('slug') as string).trim() || slugify(title),
      title,
      role: (fd.get('role') as string).trim(),
      year: (fd.get('year') as string).trim(),
      location: (fd.get('location') as string).trim() || null,
      industry: (fd.get('industry') as string).trim() || null,
      website: (fd.get('website') as string).trim() || null,
      description: (fd.get('description') as string).trim() || null,
      projects: parseProjects(fd.get('projects') as string),
      sort_order: Number(fd.get('sort_order')) || 0,
    };
    try {
      if (editTarget) {
        const updated = await api.experiences.update(editTarget.id, payload);
        setExps(exps.map(x => x.id === updated.id ? updated : x));
      } else {
        const created = await api.experiences.create(payload);
        setExps([created, ...exps]);
      }
      setIsOpen(false);
    } catch (err) { const m = errMessage(err); setError(m); reauth(m); }
    finally { setSaving(false); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Manage Experience</h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Update your professional timeline.</p>
        </div>
        <button onClick={openAdd} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: 'var(--color-accent)', border: 'none', borderRadius: 10, color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: '0 4px 14px rgba(212,175,55,0.25)' }}>
          <Plus style={{ width: 15, height: 15 }} /> Add Experience
        </button>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 13 }}>{error}</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        {[{ label: 'Total Roles', value: exps.length }, { label: 'Companies', value: new Set(exps.map(e => e.role)).size }, { label: 'Projects', value: exps.reduce((n, e) => n + e.projects.length, 0) }].map(s => (
          <div key={s.label} style={{ ...card, padding: 18, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Code2 style={{ width: 18, height: 18, color: 'var(--color-accent)' }} />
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
          <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Experience Timeline</p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>{exps.length} roles on your portfolio</p>
        </div>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}><Loader2 style={{ width: 20, height: 20, animation: 'spin 0.8s linear infinite' }} /></div>
        ) : exps.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.3)', fontSize: 13 }}>No experience entries yet.</div>
        ) : (
          <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {exps.map((exp, i) => (
              <div key={exp.id} style={{ display: 'flex', gap: 16 }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 4, flexShrink: 0 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-accent)', boxShadow: '0 0 0 3px rgba(212,175,55,0.15)', flexShrink: 0 }} />
                  {i < exps.length - 1 && <div style={{ width: 1, flex: 1, background: 'rgba(255,255,255,0.08)', marginTop: 6 }} />}
                </div>
                <div style={{ flex: 1, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12, padding: 16 }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                    <div>
                      <p style={{ fontWeight: 600, color: '#fff', margin: 0, fontSize: 14 }}>{exp.title}</p>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 5 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
                          <Building2 style={{ width: 12, height: 12 }} />{exp.role}
                        </span>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
                          <Calendar style={{ width: 12, height: 12 }} />{exp.year}
                        </span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <button onClick={() => openEdit(exp)} style={{ width: 28, height: 28, borderRadius: 7, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Edit2 style={{ width: 12, height: 12 }} /></button>
                      <button onClick={() => handleDelete(exp)} style={{ width: 28, height: 28, borderRadius: 7, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 style={{ width: 12, height: 12 }} /></button>
                    </div>
                  </div>
                  {exp.projects.length > 0 && (
                    <ul style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
                      {exp.projects.map((p, j) => (
                        <li key={j} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
                          <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', flexShrink: 0, marginTop: 6 }} />
                          <span><strong style={{ color: 'rgba(255,255,255,0.7)' }}>{p.name}</strong>{p.description ? ` — ${p.description}` : ''}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {isOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }} onClick={() => !saving && setIsOpen(false)}>
          <div style={{ width: '100%', maxWidth: 560, background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, padding: 28, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: '#fff', margin: 0 }}>{editTarget ? 'Edit Experience' : 'Add Experience'}</h2>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '4px 0 0' }}>Fill in your role details below.</p>
              </div>
              <button onClick={() => setIsOpen(false)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X style={{ width: 14, height: 14 }} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Job Title</label><input name="title" defaultValue={editTarget?.title} placeholder="Senior AI Engineer" required style={inp} /></div>
                <div><label style={lbl}>Company / Org</label><input name="role" defaultValue={editTarget?.role} placeholder="Acme Corp" required style={inp} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Year Range</label><input name="year" defaultValue={editTarget?.year} placeholder="2023–24" required style={inp} /></div>
                <div><label style={lbl}>Slug (optional)</label><input name="slug" defaultValue={editTarget?.slug} placeholder="auto" style={inp} /></div>
                <div><label style={lbl}>Sort Order</label><input name="sort_order" type="number" defaultValue={editTarget?.sort_order ?? 0} style={inp} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Location</label><input name="location" defaultValue={editTarget?.location ?? ''} placeholder="Bengaluru, IN" style={inp} /></div>
                <div><label style={lbl}>Industry</label><input name="industry" defaultValue={editTarget?.industry ?? ''} placeholder="AI Consulting" style={inp} /></div>
                <div><label style={lbl}>Website</label><input name="website" defaultValue={editTarget?.website ?? ''} placeholder="www.example.com" style={inp} /></div>
              </div>
              <div><label style={lbl}>Description</label><textarea name="description" defaultValue={editTarget?.description ?? ''} placeholder="What you did in this role..." rows={3} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'none' }} /></div>
              <div>
                <label style={lbl}>Projects (one per line, "Name: description")</label>
                <textarea name="projects" defaultValue={editTarget ? projectsToText(editTarget.projects) : ''} placeholder={'AI Chat Assistant: Context-aware chatbot for 10k users\nRAG Pipeline: Cut support tickets by 40%'} rows={5} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'vertical', fontFamily: 'monospace', fontSize: 12 }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <button type="button" onClick={() => setIsOpen(false)} disabled={saving} style={{ padding: '9px 18px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.6)', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" disabled={saving} style={{ padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: saving ? 'not-allowed' : 'pointer', opacity: saving ? 0.7 : 1, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {saving && <Loader2 style={{ width: 14, height: 14, animation: 'spin 0.8s linear infinite' }} />}
                  {editTarget ? 'Update' : 'Save Experience'}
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
