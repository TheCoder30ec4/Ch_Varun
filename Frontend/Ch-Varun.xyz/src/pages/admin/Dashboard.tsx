import { Users, Eye, MousePointerClick, TrendingUp, TrendingDown, Clock, ArrowUpRight } from 'lucide-react';

const STATS = [
  { label: 'Total Views', value: '124.5K', change: '+12%', trend: 'up', icon: Eye },
  { label: 'Unique Visitors', value: '45.2K', change: '+8%', trend: 'up', icon: Users },
  { label: 'Bounce Rate', value: '42.3%', change: '-2%', trend: 'down', icon: MousePointerClick },
  { label: 'Avg. Session', value: '2m 14s', change: '+15s', trend: 'up', icon: Clock },
];

const TOP_PAGES = [
  { path: '/works/project-alpha', views: '12.4K' },
  { path: '/about', views: '8.2K' },
  { path: '/blogs/ai-future', views: '6.5K' },
  { path: '/contact', views: '4.1K' },
];

const ACTIVITY = [
  { action: 'New visitor from India', time: '2m ago' },
  { action: 'Blog post viewed 50 times', time: '15m ago' },
  { action: 'Contact form submitted', time: '1h ago' },
  { action: 'Portfolio project clicked', time: '2h ago' },
];

const card: React.CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 16,
};

export default function Dashboard() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Analytics Overview</h1>
        <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Welcome back, Varun. Here's how your portfolio is doing.</p>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        {STATS.map((stat) => {
          const Icon = stat.icon;
          const isUp = stat.trend === 'up';
          return (
            <div key={stat.label} style={{ ...card, padding: 20, position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', right: -20, top: -20, width: 100, height: 100, background: 'rgba(212,175,55,0.06)', borderRadius: '50%', filter: 'blur(20px)' }} />
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon style={{ width: 18, height: 18, color: 'rgba(255,255,255,0.5)' }} />
                </div>
                <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, color: isUp ? '#4ade80' : '#f87171', background: isUp ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)', padding: '3px 8px', borderRadius: 20 }}>
                  {isUp ? <TrendingUp style={{ width: 11, height: 11 }} /> : <TrendingDown style={{ width: 11, height: 11 }} />}
                  {stat.change}
                </span>
              </div>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: '0 0 4px', fontWeight: 500 }}>{stat.label}</p>
              <p style={{ fontSize: 28, fontWeight: 700, color: '#fff', margin: 0 }}>{stat.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 20 }}>
        {/* Traffic */}
        <div style={card}>
          <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Traffic Overview</p>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>Visitors over the last 30 days</p>
            </div>
            <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', padding: '4px 10px', borderRadius: 20 }}>Last 30 days</span>
          </div>
          <div style={{ padding: 24, height: 220, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px dashed rgba(255,255,255,0.08)', margin: 20, borderRadius: 12, background: 'rgba(255,255,255,0.01)' }}>
            <div style={{ textAlign: 'center' }}>
              <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 12px' }}>
                <TrendingUp style={{ width: 20, height: 20, color: 'rgba(255,255,255,0.2)' }} />
              </div>
              <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.25)', margin: 0 }}>Connect Recharts or Chart.js</p>
              <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.15)', margin: '4px 0 0' }}>to display live traffic data</p>
            </div>
          </div>
        </div>

        {/* Top Pages */}
        <div style={card}>
          <div style={{ padding: '20px 20px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
            <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Top Pages</p>
            <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>Most visited this month</p>
          </div>
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {TOP_PAGES.map((page, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace', width: 16, flexShrink: 0 }}>{i + 1}</span>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{page.path}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, marginLeft: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-accent)' }}>{page.views}</span>
                  <ArrowUpRight style={{ width: 12, height: 12, color: 'rgba(255,255,255,0.15)' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div style={card}>
        <div style={{ padding: '20px 24px 16px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Recent Activity</p>
          <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>Latest interactions with your portfolio</p>
        </div>
        <div style={{ padding: '8px 8px' }}>
          {ACTIVITY.map((item, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', borderRadius: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--color-accent)', flexShrink: 0 }} />
                <span style={{ fontSize: 13, color: 'rgba(255,255,255,0.75)' }}>{item.action}</span>
              </div>
              <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.25)', flexShrink: 0 }}>{item.time}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
