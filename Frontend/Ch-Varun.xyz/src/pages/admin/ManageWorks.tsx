import { useState } from 'react';
import { Plus, Edit2, Trash2, Link as LinkIcon, Image as ImageIcon } from 'lucide-react';

// Mock data structure matching existing works
const MOCK_WORKS = [
  { id: 1, title: 'Project Alpha', description: 'AI driven web app', year: '2025', image: '/mock1.jpg' },
  { id: 2, title: 'Beta E-commerce', description: 'Full stack store', year: '2024', image: '/mock2.jpg' },
];

export default function ManageWorks() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">Manage Works</h1>
          <p className="text-white/50">Add, edit, or remove your portfolio projects.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-[var(--color-accent)] hover:bg-[var(--color-accent)]/80 text-black font-semibold py-2.5 px-4 rounded-xl flex items-center gap-2 transition-all"
        >
          <Plus className="w-5 h-5" />
          Add New Project
        </button>
      </header>

      {/* Projects Table/List */}
      <div className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-sm text-white/70">
          <thead className="bg-white/[0.05] border-b border-white/10 text-white font-medium">
            <tr>
              <th className="px-6 py-4">Project Details</th>
              <th className="px-6 py-4">Year</th>
              <th className="px-6 py-4">Media</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {MOCK_WORKS.map((work) => (
              <tr key={work.id} className="hover:bg-white/[0.02] transition-colors">
                <td className="px-6 py-4">
                  <p className="font-semibold text-white text-base mb-1">{work.title}</p>
                  <p className="text-white/50 line-clamp-1">{work.description}</p>
                </td>
                <td className="px-6 py-4 font-medium">{work.year}</td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2 text-[var(--color-accent)]/80">
                    <ImageIcon className="w-4 h-4" />
                    <span>Configured</span>
                  </div>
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
          <div className="w-full max-w-2xl bg-[#111] border border-white/10 rounded-2xl p-6 relative">
            <h2 className="text-2xl font-bold mb-6">Add New Project</h2>
            
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); setIsModalOpen(false); }}>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Project Title</label>
                  <input type="text" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="e.g. NextGen AI" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Year</label>
                  <input type="text" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="2025" />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-white/70 mb-1.5">Short Description</label>
                <textarea rows={3} className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50 resize-none" placeholder="Brief summary of the project..." />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Live Link</label>
                  <div className="relative">
                    <LinkIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    <input type="url" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="https://" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-white/70 mb-1.5">Thumbnail URL / Path</label>
                  <div className="relative">
                    <ImageIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/40" />
                    <input type="text" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="/assets/image.jpg" />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 rounded-xl font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors">
                  Cancel
                </button>
                <button type="submit" className="bg-[var(--color-accent)] hover:bg-[var(--color-accent)]/80 text-black font-semibold px-6 py-2.5 rounded-xl transition-colors">
                  Save Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
