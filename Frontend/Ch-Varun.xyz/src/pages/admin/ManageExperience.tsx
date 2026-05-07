import { useState } from 'react';
import { Plus, Edit2, Trash2, Building2, Calendar, Code2, X } from 'lucide-react';

type Exp = { id: number; title: string; company: string; year: string; type: string; bullets: string };

const MOCK: Exp[] = [
  { id: 1, title: 'AI Engineer', company: 'Tech Startup', year: '2023–24', type: 'Full-time', bullets: '- Built LLM pipelines\n- Led model fine-tuning\n- Reduced latency by 40%' },
  { id: 2, title: 'Full Stack Developer', company: 'Digital Agency', year: '2022–23', type: 'Contract', bullets: '- Developed React dashboards\n- REST API integration' },
  { id: 3, title: 'ML Research Intern', company: 'Research Lab', year: '2022', type: 'Internship', bullets: '- Published NLP paper\n- Implemented transformers' },
];

const TYPE_COLOR: Record<string, string> = { 'Full-time': '#4ade80', 'Contract': 'var(--color-accent)', 'Internship': '#60a5fa', 'Freelance': '#c084fc' };
const TYPE_BG: Record<string, string> = { 'Full-time': 'rgba(74,222,128,0.1)', 'Contract': 'rgba(212,175,55,0.1)', 'Internship': 'rgba(96,165,250,0.1)', 'Freelance': 'rgba(192,132,252,0.1)' };

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };

export default function ManageExperience() {
  const [exps, setExps] = useState<Exp[]>(MOCK);
  const [isOpen, setIsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Exp | null>(null);

  const openAdd = () => { setEditTarget(null); setIsOpen(true); };
  const openEdit = (e: Exp) => { setEditTarget(e); setIsOpen(true); };
  const handleDelete = (id: number) => setExps(exps.filter(e => e.id !== id));

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const entry = { id: editTarget?.id ?? Date.now(), title: fd.get('title') as string, company: fd.get('company') as string, year: fd.get('year') as string, type: fd.get('type') as string, bullets: fd.get('bullets') as string };
    setExps(prev => editTarget ? prev.map(x => x.id === editTarget.id ? entry : x) : [entry, ...prev]);
    setIsOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Manage Experience</h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Update your professional timeline.</p>
        </div>
        <button onClick={openAdd} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: 'var(--color-accent)', border: 'none', borderRadius: 10, color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: '0 4px 14px rgba(212,175,55,0.25)' }}>
          <Plus style={{ width: 15, height: 15 }} /> Add Experience
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        {[{ label: 'Total Roles', value: exps.length }, { label: 'Years Active', value: '3+' }, { label: 'Companies', value: new Set(exps.map(e => e.company)).size }].map(s => (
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

      {/* Timeline */}
      <div style={card}>
        <div style={{ padding: '18px 24px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Experience Timeline</p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>{exps.length} roles on your portfolio</p>
        </div>
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {exps.map((exp, i) => (
            <div key={exp.id} style={{ display: 'flex', gap: 16 }}>
              {/* Timeline line */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 4, flexShrink: 0 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--color-accent)', boxShadow: '0 0 0 3px rgba(212,175,55,0.15)', flexShrink: 0 }} />
                {i < exps.length - 1 && <div style={{ width: 1, flex: 1, background: 'rgba(255,255,255,0.08)', marginTop: 6 }} />}
              </div>
              {/* Card */}
              <div style={{ flex: 1, background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 12, padding: 16, marginBottom: i < exps.length - 1 ? 0 : 0 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <p style={{ fontWeight: 600, color: '#fff', margin: 0, fontSize: 14 }}>{exp.title}</p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 5 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
                        <Building2 style={{ width: 12, height: 12 }} />{exp.company}
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
                        <Calendar style={{ width: 12, height: 12 }} />{exp.year}
                      </span>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 20, color: TYPE_COLOR[exp.type] ?? '#fff', background: TYPE_BG[exp.type] ?? 'rgba(255,255,255,0.08)' }}>{exp.type}</span>
                    <button onClick={() => openEdit(exp)} style={{ width: 28, height: 28, borderRadius: 7, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Edit2 style={{ width: 12, height: 12 }} /></button>
                    <button onClick={() => handleDelete(exp.id)} style={{ width: 28, height: 28, borderRadius: 7, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 style={{ width: 12, height: 12 }} /></button>
                  </div>
                </div>
                {exp.bullets && (
                  <ul style={{ margin: '10px 0 0', padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
                    {exp.bullets.split('\n').filter(Boolean).map((b, j) => (
                      <li key={j} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, fontSize: 12, color: 'rgba(255,255,255,0.45)' }}>
                        <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'rgba(255,255,255,0.2)', flexShrink: 0, marginTop: 6 }} />
                        {b.replace(/^-\s*/, '')}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal */}
      {isOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 50, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(8px)' }} onClick={() => setIsOpen(false)}>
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
                <div><label style={lbl}>Company</label><input name="company" defaultValue={editTarget?.company} placeholder="Acme Corp" required style={inp} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Year Range</label><input name="year" defaultValue={editTarget?.year} placeholder="2023–24" required style={inp} /></div>
                <div>
                  <label style={lbl}>Employment Type</label>
                  <select name="type" defaultValue={editTarget?.type ?? 'Full-time'} style={{ ...inp, appearance: 'none' }}>
                    {['Full-time', 'Contract', 'Internship', 'Freelance'].map(t => <option key={t} value={t} style={{ background: '#111' }}>{t}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label style={lbl}>Key Achievements (one per line, start with -)</label>
                <textarea name="bullets" defaultValue={editTarget?.bullets} placeholder={"- Built an LLM pipeline\n- Led model fine-tuning"} rows={5} style={{ ...inp, height: 'auto', padding: '10px 14px', resize: 'none', fontFamily: 'monospace', fontSize: 12 }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <button type="button" onClick={() => setIsOpen(false)} style={{ padding: '9px 18px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.6)', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>{editTarget ? 'Update' : 'Save Experience'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
