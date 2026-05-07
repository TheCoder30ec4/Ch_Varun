import { useState } from 'react';
import { Plus, Edit2, Trash2, Eye, EyeOff, FileText, Hash, X } from 'lucide-react';

type Blog = { id: number; title: string; excerpt: string; date: string; tags: string; content: string; isPublished: boolean };

const MOCK: Blog[] = [
  { id: 1, title: 'The Future of AI in Web Development', excerpt: 'How LLMs are changing the way we build.', date: '2025-10-15', tags: 'AI, Web', content: '', isPublished: true },
  { id: 2, title: 'Mastering Framer Motion in React', excerpt: 'Deep dive into animation patterns.', date: '2025-09-02', tags: 'React, Animation', content: '', isPublished: true },
  { id: 3, title: 'Draft: My Journey as a Developer', excerpt: 'Personal reflections on growth.', date: '2025-08-20', tags: 'Personal', content: '', isPublished: false },
];

const card: React.CSSProperties = { background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 16 };
const inp: React.CSSProperties = { width: '100%', boxSizing: 'border-box', height: 42, padding: '0 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', fontSize: 13, outline: 'none' };
const lbl: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.45)', marginBottom: 6, letterSpacing: '0.05em', textTransform: 'uppercase' };

export default function ManageBlogs() {
  const [blogs, setBlogs] = useState<Blog[]>(MOCK);
  const [isOpen, setIsOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Blog | null>(null);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');

  const openAdd = () => { setEditTarget(null); setIsOpen(true); };
  const openEdit = (b: Blog) => { setEditTarget(b); setIsOpen(true); };
  const handleDelete = (id: number) => setBlogs(blogs.filter(b => b.id !== id));
  const togglePublish = (id: number) => setBlogs(blogs.map(b => b.id === id ? { ...b, isPublished: !b.isPublished } : b));

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const entry: Blog = { id: editTarget?.id ?? Date.now(), title: fd.get('title') as string, excerpt: fd.get('excerpt') as string, date: fd.get('date') as string, tags: fd.get('tags') as string, content: fd.get('content') as string, isPublished: editTarget?.isPublished ?? false };
    setBlogs(prev => editTarget ? prev.map(b => b.id === editTarget.id ? entry : b) : [entry, ...prev]);
    setIsOpen(false);
  };

  const filtered = filter === 'published' ? blogs.filter(b => b.isPublished) : filter === 'draft' ? blogs.filter(b => !b.isPublished) : blogs;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Manage Blogs</h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Write, edit, and publish your articles.</p>
        </div>
        <button onClick={openAdd} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', background: 'var(--color-accent)', border: 'none', borderRadius: 10, color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer', boxShadow: '0 4px 14px rgba(212,175,55,0.25)' }}>
          <Plus style={{ width: 15, height: 15 }} /> Write Post
        </button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 }}>
        {[{ label: 'Total Posts', value: blogs.length }, { label: 'Published', value: blogs.filter(b => b.isPublished).length }, { label: 'Drafts', value: blogs.filter(b => !b.isPublished).length }].map(s => (
          <div key={s.label} style={{ ...card, padding: 18, display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: 'rgba(212,175,55,0.1)', border: '1px solid rgba(212,175,55,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <FileText style={{ width: 18, height: 18, color: 'var(--color-accent)' }} />
            </div>
            <div>
              <p style={{ fontSize: 24, fontWeight: 700, color: '#fff', margin: 0 }}>{s.value}</p>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)', margin: '2px 0 0' }}>{s.label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table with filter */}
      <div style={card}>
        <div style={{ padding: '18px 20px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>All Posts</p>
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>{filtered.length} posts shown</p>
          </div>
          <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 10, padding: 4 }}>
            {(['all', 'published', 'draft'] as const).map(f => (
              <button key={f} onClick={() => setFilter(f)} style={{ padding: '5px 14px', borderRadius: 7, border: 'none', background: filter === f ? 'rgba(255,255,255,0.1)' : 'transparent', color: filter === f ? '#fff' : 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: filter === f ? 600 : 400, cursor: 'pointer', textTransform: 'capitalize' }}>{f}</button>
            ))}
          </div>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                {['Post', 'Tags', 'Date', 'Status', 'Actions'].map((h, i) => (
                  <th key={h} style={{ padding: '12px 18px', textAlign: i === 4 ? 'right' : 'left', fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map(blog => (
                <tr key={blog.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)', opacity: blog.isPublished ? 1 : 0.6 }}>
                  <td style={{ padding: '14px 18px', maxWidth: 280 }}>
                    <p style={{ fontWeight: 600, color: '#fff', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{blog.title}</p>
                    <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: '3px 0 0', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{blog.excerpt}</p>
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                      {blog.tags.split(', ').map(tag => (
                        <span key={tag} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, padding: '3px 8px', borderRadius: 6, border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.55)' }}>
                          <Hash style={{ width: 9, height: 9 }} />{tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td style={{ padding: '14px 18px', fontSize: 12, color: 'rgba(255,255,255,0.35)', whiteSpace: 'nowrap' }}>{blog.date}</td>
                  <td style={{ padding: '14px 18px' }}>
                    <button onClick={() => togglePublish(blog.id)} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 12px', borderRadius: 20, border: blog.isPublished ? '1px solid rgba(212,175,55,0.25)' : '1px solid rgba(255,255,255,0.1)', background: blog.isPublished ? 'rgba(212,175,55,0.1)' : 'rgba(255,255,255,0.04)', color: blog.isPublished ? 'var(--color-accent)' : 'rgba(255,255,255,0.35)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                      {blog.isPublished ? <Eye style={{ width: 12, height: 12 }} /> : <EyeOff style={{ width: 12, height: 12 }} />}
                      {blog.isPublished ? 'Live' : 'Draft'}
                    </button>
                  </td>
                  <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                      <button onClick={() => openEdit(blog)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.6)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Edit2 style={{ width: 13, height: 13 }} /></button>
                      <button onClick={() => handleDelete(blog.id)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.15)', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Trash2 style={{ width: 13, height: 13 }} /></button>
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
          <div style={{ width: '100%', maxWidth: 640, background: '#0f0f0f', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 20, padding: 28, maxHeight: '90vh', overflowY: 'auto' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
              <div>
                <h2 style={{ fontSize: 18, fontWeight: 700, color: '#fff', margin: 0 }}>{editTarget ? 'Edit Post' : 'Write New Post'}</h2>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '4px 0 0' }}>Markdown is supported in the content field.</p>
              </div>
              <button onClick={() => setIsOpen(false)} style={{ width: 32, height: 32, borderRadius: 8, background: 'rgba(255,255,255,0.06)', border: 'none', color: 'rgba(255,255,255,0.5)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><X style={{ width: 14, height: 14 }} /></button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Title</label><input name="title" defaultValue={editTarget?.title} placeholder="Catchy title here..." required style={inp} /></div>
                <div><label style={lbl}>Date</label><input name="date" type="date" defaultValue={editTarget?.date} required style={inp} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div><label style={lbl}>Excerpt</label><input name="excerpt" defaultValue={editTarget?.excerpt} placeholder="Short summary..." style={inp} /></div>
                <div>
                  <label style={lbl}><Hash style={{ display: 'inline', width: 10, height: 10, marginRight: 3 }} />Tags</label>
                  <input name="tags" defaultValue={editTarget?.tags} placeholder="AI, React, Python" style={inp} />
                </div>
              </div>
              <div>
                <label style={lbl}>Content (Markdown)</label>
                <textarea name="content" defaultValue={editTarget?.content} placeholder={"# Heading\n\nStart writing your post here..."} rows={10} style={{ ...inp, height: 'auto', padding: '12px 14px', resize: 'vertical', fontFamily: 'monospace', fontSize: 12 }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6, paddingTop: 16, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
                <button type="button" onClick={() => setIsOpen(false)} style={{ padding: '9px 18px', borderRadius: 10, background: 'transparent', border: '1px solid rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.6)', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                <button type="submit" style={{ padding: '9px 20px', borderRadius: 10, background: 'var(--color-accent)', border: 'none', color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>{editTarget ? 'Update Post' : 'Save Draft'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
