import { useState } from 'react';
import { Plus, Edit2, Trash2, Eye, EyeOff } from 'lucide-react';

// Mock data structure matching existing blogs
const MOCK_BLOGS = [
  { id: 1, title: 'The Future of AI in Web Development', date: '2025-10-15', isPublished: true },
  { id: 2, title: 'Mastering Framer Motion in React', date: '2025-09-02', isPublished: true },
  { id: 3, title: 'Draft: My Journey as a Developer', date: '2025-08-20', isPublished: false },
];

export default function ManageBlogs() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [blogs, setBlogs] = useState(MOCK_BLOGS);

  const togglePublish = (id: number) => {
    setBlogs(blogs.map(blog => 
      blog.id === id ? { ...blog, isPublished: !blog.isPublished } : blog
    ));
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">Manage Blogs</h1>
          <p className="text-white/50">Write, edit, and publish your articles.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-[var(--color-accent)] hover:bg-[var(--color-accent)]/80 text-black font-semibold py-2.5 px-4 rounded-xl flex items-center gap-2 transition-all"
        >
          <Plus className="w-5 h-5" />
          Write New Post
        </button>
      </header>

      {/* Blogs Table */}
      <div className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-sm text-white/70">
          <thead className="bg-white/[0.05] border-b border-white/10 text-white font-medium">
            <tr>
              <th className="px-6 py-4">Title</th>
              <th className="px-6 py-4">Date</th>
              <th className="px-6 py-4">Visibility</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {blogs.map((blog) => (
              <tr key={blog.id} className={`hover:bg-white/[0.02] transition-colors ${!blog.isPublished ? 'opacity-60' : ''}`}>
                <td className="px-6 py-4 font-medium text-white text-base">
                  {blog.title}
                </td>
                <td className="px-6 py-4">{blog.date}</td>
                <td className="px-6 py-4">
                  <button 
                    onClick={() => togglePublish(blog.id)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors border ${
                      blog.isPublished 
                        ? 'bg-[var(--color-accent)]/10 text-[var(--color-accent)] border-[var(--color-accent)]/20 hover:bg-[var(--color-accent)]/20' 
                        : 'bg-white/5 text-white/50 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    {blog.isPublished ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    {blog.isPublished ? 'Published' : 'Hidden'}
                  </button>
                </td>
                <td className="px-6 py-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <button className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button className="p-2 hover:bg-red-500/10 rounded-lg text-white/70 hover:text-red-400 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal (UI only) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-4xl bg-[#111] border border-white/10 rounded-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-6">Write Blog Post</h2>
            
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setIsModalOpen(false); }}>
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Title</label>
                  <input type="text" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="Catchy title here..." />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Date</label>
                  <input type="date" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-white/70 mb-1.5">Excerpt / Short Description</label>
                <textarea rows={2} className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50 resize-none" placeholder="Brief summary for the blog card..." />
              </div>

              <div>
                <label className="block text-sm font-medium text-white/70 mb-1.5">Main Content (Markdown)</label>
                <textarea rows={12} className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50 resize-y font-mono text-sm" placeholder="# Heading 1&#10;&#10;Write your post content here..." />
              </div>

              <div className="flex items-center gap-3 bg-white/[0.02] border border-white/5 p-4 rounded-xl">
                <input type="checkbox" id="publish" className="w-4 h-4 rounded border-white/10 bg-white/5 text-[var(--color-accent)] focus:ring-[var(--color-accent)]/50" />
                <label htmlFor="publish" className="text-sm font-medium text-white">Publish immediately? (Will be visible on the main website)</label>
              </div>

              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 rounded-xl font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors">
                  Cancel
                </button>
                <button type="submit" className="bg-[var(--color-accent)] hover:bg-[var(--color-accent)]/80 text-black font-semibold px-6 py-2.5 rounded-xl transition-colors">
                  Save Post
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
