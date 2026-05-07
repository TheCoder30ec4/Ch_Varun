import { useState } from 'react';
import { Plus, Edit2, Trash2, Calendar, Building2 } from 'lucide-react';

// Mock data structure matching existing experiences
const MOCK_EXPERIENCES = [
  { id: 1, year: '2023–24', title: 'AI Engineer', role: 'Tech Startup', projects: 2 },
  { id: 2, year: '2022–23', title: 'Full Stack Dev', role: 'Digital Agency', projects: 1 },
];

export default function ManageExperience() {
  const [isModalOpen, setIsModalOpen] = useState(false);

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight mb-2">Manage Experience</h1>
          <p className="text-white/50">Update your timeline and experience details.</p>
        </div>
        <button 
          onClick={() => setIsModalOpen(true)}
          className="bg-[var(--color-accent)] hover:bg-[var(--color-accent)]/80 text-black font-semibold py-2.5 px-4 rounded-xl flex items-center gap-2 transition-all"
        >
          <Plus className="w-5 h-5" />
          Add Experience
        </button>
      </header>

      {/* Experience Table */}
      <div className="bg-white/[0.02] border border-white/10 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-sm text-white/70">
          <thead className="bg-white/[0.05] border-b border-white/10 text-white font-medium">
            <tr>
              <th className="px-6 py-4">Role & Company</th>
              <th className="px-6 py-4">Timeline</th>
              <th className="px-6 py-4">Linked Projects</th>
              <th className="px-6 py-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {MOCK_EXPERIENCES.map((exp) => (
              <tr key={exp.id} className="hover:bg-white/[0.02] transition-colors">
                <td className="px-6 py-4">
                  <p className="font-semibold text-white text-base mb-1">{exp.title}</p>
                  <div className="flex items-center gap-1.5 text-white/50">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{exp.role}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2 text-white/70 bg-white/5 px-2.5 py-1 w-max rounded-md">
                    <Calendar className="w-3.5 h-3.5" />
                    <span className="font-medium">{exp.year}</span>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span className="bg-[var(--color-accent)]/10 text-[var(--color-accent)] font-medium px-2.5 py-1 rounded-md">
                    {exp.projects} Details
                  </span>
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
          <div className="w-full max-w-2xl bg-[#111] border border-white/10 rounded-2xl p-6 relative max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold mb-6">Add Experience</h2>
            
            <form className="space-y-6" onSubmit={(e) => { e.preventDefault(); setIsModalOpen(false); }}>
              {/* Primary Info */}
              <div className="space-y-4">
                <h3 className="text-lg font-medium border-b border-white/10 pb-2">Timeline Entry</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Job Title</label>
                    <input type="text" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="e.g. Senior Developer" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Company / Role Type</label>
                    <input type="text" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="e.g. Acme Corp" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Year Range</label>
                    <input type="text" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2.5 px-4 text-white focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="e.g. 2023–24" />
                  </div>
                </div>
              </div>

              {/* Detailed Project Info inside Experience */}
              <div className="space-y-4 bg-white/[0.02] p-4 rounded-xl border border-white/5">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <h3 className="text-lg font-medium">Experience Details</h3>
                  <button type="button" className="text-xs font-medium text-[var(--color-accent)] hover:text-[var(--color-accent)]/80 flex items-center gap-1">
                    <Plus className="w-3 h-3" /> Add Detail Section
                  </button>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Detail Heading</label>
                    <input type="text" className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2 px-3 text-white text-sm focus:outline-none focus:border-[var(--color-accent)]/50" placeholder="What did you build/achieve?" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-white/70 mb-1.5">Description points (Markdown supported)</label>
                    <textarea rows={3} className="w-full bg-white/[0.03] border border-white/10 rounded-xl py-2 px-3 text-white text-sm focus:outline-none focus:border-[var(--color-accent)]/50 resize-none" placeholder="- Implemented X using Y..." />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 mt-8">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-5 py-2.5 rounded-xl font-medium text-white/70 hover:text-white hover:bg-white/5 transition-colors">
                  Cancel
                </button>
                <button type="submit" className="bg-[var(--color-accent)] hover:bg-[var(--color-accent)]/80 text-black font-semibold px-6 py-2.5 rounded-xl transition-colors">
                  Save Experience
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
