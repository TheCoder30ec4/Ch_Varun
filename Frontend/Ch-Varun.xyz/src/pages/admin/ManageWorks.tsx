import { useState } from 'react';
import { Plus, Edit2, Trash2, Link as LinkIcon, Image as ImageIcon, Briefcase, X } from 'lucide-react';

type Work = { id: number; title: string; description: string; year: string; tech: string; image: string };

const MOCK: Work[] = [
  { id: 1, title: 'Project Alpha', description: 'AI-driven web app with LLM integration', year: '2025', tech: 'React, Python, LangChain', image: '/mock1.jpg' },
  { id: 2, title: 'Beta E-commerce', description: 'Full stack store with real-time inventory', year: '2024', tech: 'Next.js, Node, Postgres', image: '/mock2.jpg' },
  { id: 3, title: 'ML Pipeline', description: 'Automated data processing and model training', year: '2024', tech: 'Python, FastAPI, Docker', image: '/mock3.jpg' },
];

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };

export default function ManageWorks() {
  const [works, setWorks] = useState<Work[]>(MOCK);
  const [isOpen, setIsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Work | null>(null);

  const openAdd = () => { setEditTarget(null); setIsOpen(true); };
  const openEdit = (w: Work) => { setEditTarget(w); setIsOpen(true); };
  const handleDelete = (id: number) => setWorks(works.filter(w => w.id !== id));

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const entry = { id: editTarget?.id ?? Date.now(), title: fd.get('title') as string, description: fd.get('description') as string, year: fd.get('year') as string, tech: fd.get('tech') as string, image: fd.get('image') as string };
    setWorks(prev => editTarget ? prev.map(w => w.id === editTarget.id ? entry : w) : [entry, ...prev]);
    setIsOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Manage Works</h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Add, edit, or remove portfolio projects.</p>
        </div>
        <button onClick={openAdd} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: 'var(--color-accent)', border: 'none', borderRadius: 10, color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: '0 4px 14px rgba(212,175,55,0.25)' }}>
          <Plus style={{ width: 15, height: 15 }} /> Add Project
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        {[{ label: 'Total Projects', value: works.length }, { label: 'This Year', value: works.filter(w => w.year === '2025').length }, { label: 'Featured', value: 2 }].map(s => (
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

      {/* Table */}
      <div style={card}>
        <div style={{ padding: '18px 24px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>All Projects</p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>{works.length} projects in your portfolio</p>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {['Project', 'Tech Stack', 'Year', 'Actions'].map((h, i) => (
                  <th key={h} style={{ padding: '14px 20px', textAlign: i === 3 ? 'right' : 'left', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {works.map(w => (
                <tr key={w.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                  <td style={{ padding: '16px 20px' }}>
                    <p style={{ fontWeight: 600, color: '#fff', margin: 0 }}>{w.title}</p>
                    <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 260 }}>{w.description}</p>
                  </td>
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {w.tech.split(', ').slice(0, 2).map(t => (
                        <span key={t} style={{ fontSize: 11, padding: '3px 8px', borderRadius: 6, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)' }}>{t}</span>
                      ))}
                    </div>
                  </td>
                  <td style={{ padding: '16px 20px' }}>
                    <span style={{ fontSize: 12, padding: '4px 10px', borderRadius: 20, border: '1px solid rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.6)' }}>{w.year}</span>
                  </td>
                  <td style={{ padding: '16px 20px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                      <button onClick={() => openEdit(w)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Edit2 style={{ width: 13, height: 13 }} />
                      </button>
                      <button onClick={() => handleDelete(w.id)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Trash2 style={{ width: 13, height: 13 }} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {isOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }} onClick={() => setIsOpen(false)}>
          <div style={{ width: '100%', maxWidth: 560, background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, padding: 28, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: '#fff', margin: 0 }}>{editTarget ? 'Edit Project' : 'Add New Project'}</h2>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '4px 0 0' }}>Fill in the project details below.</p>
              </div>
              <button onClick={() => setIsOpen(false)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X style={{ width: 14, height: 14 }} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Title</label><input name="title" defaultValue={editTarget?.title} placeholder="NextGen AI" required style={inp} /></div>
                <div><label style={lbl}>Year</label><input name="year" defaultValue={editTarget?.year} placeholder="2025" required style={inp} /></div>
              </div>
              <div><label style={lbl}>Description</label><textarea name="description" defaultValue={editTarget?.description} placeholder="Brief summary..." rows={3} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'none' }} /></div>
              <div><label style={lbl}>Tech Stack</label><input name="tech" defaultValue={editTarget?.tech} placeholder="React, Python, LangChain" style={inp} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><label style={lbl}><LinkIcon style={{ display: 'inline', width: 11, height: 11, marginRight: 4 }} />Live Link</label><input name="liveLink" placeholder="https://" type="url" style={inp} /></div>
                <div><label style={lbl}><ImageIcon style={{ display: 'inline', width: 11, height: 11, marginRight: 4 }} />Thumbnail</label><input name="image" defaultValue={editTarget?.image} placeholder="/assets/image.jpg" style={inp} /></div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <button type="button" onClick={() => setIsOpen(false)} style={{ padding: '9px 18px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.6)', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>{editTarget ? 'Update Project' : 'Save Project'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
