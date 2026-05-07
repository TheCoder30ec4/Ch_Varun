import { Users, Eye, MousePointerClick, TrendingUp, Clock } from 'lucide-react';

const STATS = [
  { label: 'Total Views', value: '124.5K', change: '+12%', icon: Eye, trend: 'up' },
  { label: 'Unique Visitors', value: '45.2K', change: '+8%', icon: Users, trend: 'up' },
  { label: 'Bounce Rate', value: '42.3%', change: '-2%', icon: MousePointerClick, trend: 'down' },
  { label: 'Avg. Time', value: '2m 14s', change: '+15s', icon: Clock, trend: 'up' },
];

export default function Dashboard() {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <header>
        <h1 className="text-3xl font-bold tracking-tight mb-2">Analytics Overview</h1>
        <p className="text-white/50">Welcome back! Here's how your portfolio is performing.</p>
      </header>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {STATS.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <div key={index} className="bg-white/[0.02] border border-white/10 rounded-2xl p-6 relative overflow-hidden group hover:bg-white/[0.04] transition-colors">
              <div className="absolute -right-4 -top-4 w-24 h-24 bg-[var(--color-accent)]/5 rounded-full blur-2xl group-hover:bg-[var(--color-accent)]/10 transition-colors" />
              
              <div className="flex items-center justify-between mb-4 relative z-10">
                <div className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/10 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-white/70" />
                </div>
                <div className={`flex items-center gap-1 text-sm font-medium ${stat.trend === 'up' ? 'text-[var(--color-accent)]' : 'text-red-400'}`}>
                  {stat.trend === 'up' ? <TrendingUp className="w-4 h-4" /> : <TrendingUp className="w-4 h-4 rotate-180" />}
                  {stat.change}
                </div>
              </div>
              
              <div className="relative z-10">
                <p className="text-white/50 text-sm font-medium mb-1">{stat.label}</p>
                <h3 className="text-3xl font-bold">{stat.value}</h3>
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-8">
        {/* Placeholder for Main Chart */}
        <div className="lg:col-span-2 bg-white/[0.02] border border-white/10 rounded-2xl p-6 h-[400px] flex flex-col">
          <h3 className="text-lg font-semibold mb-6">Traffic Sources</h3>
          <div className="flex-1 flex items-center justify-center border border-white/5 border-dashed rounded-xl bg-white/[0.01]">
            <p className="text-white/30 text-sm">Chart integration goes here (e.g., Recharts)</p>
          </div>
        </div>

        {/* Top Pages List */}
        <div className="bg-white/[0.02] border border-white/10 rounded-2xl p-6 flex flex-col">
          <h3 className="text-lg font-semibold mb-6">Top Pages</h3>
          <div className="space-y-4 flex-1">
            {[
              { path: '/works/project-alpha', views: '12.4K' },
              { path: '/about', views: '8.2K' },
              { path: '/blogs/ai-future', views: '6.5K' },
              { path: '/contact', views: '4.1K' },
            ].map((page, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-white/[0.02] border border-white/5">
                <span className="text-sm text-white/80 truncate pr-4">{page.path}</span>
                <span className="text-sm font-medium text-[var(--color-accent)]">{page.views}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
