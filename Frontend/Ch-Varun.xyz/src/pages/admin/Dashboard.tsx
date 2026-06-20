import { useEffect, useState } from 'react';
import { Users, Eye, MousePointerClick, TrendingUp, TrendingDown, Clock, ArrowUpRight, Loader2 } from 'lucide-react';
import { api, type AnalyticsSummary } from '../../lib/api';
import { errMessage } from '../../lib/adminHelpers';

// Pick a sensible icon for a stat card by its label.
function iconFor(label: string) {
  const l = label.toLowerCase();
  if (l.includes('visitor')) return Users;
  if (l.includes('bounce') || l.includes('click')) return MousePointerClick;
  if (l.includes('session') || l.includes('time') || l.includes('avg')) return Clock;
  return Eye;
}

const card: React.CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 16,
};

export default function Dashboard() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try { setData(await api.analytics.summary()); }
      catch (err) { setError(errMessage(err)); }
      finally { setLoading(false); }
    })();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Analytics Overview</h1>
        <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Welcome back, Varun. Here's how your portfolio is doing.</p>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 13 }}>{error}</div>
      )}
      {loading && (
        <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}><Loader2 style={{ width: 22, height: 22, animation: 'spin 0.8s linear infinite' }} /></div>
      )}

      {/* Stats */}
      {!loading && (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
        {(data?.stats ?? []).map((stat) => {
          const Icon = iconFor(stat.label);
          const isUp = stat.trend !== 'down';
          return (
            <div key={stat.label} style={{ ...card, padding: 20, position: 'relative', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
                <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon style={{ width: 18, height: 18, color: 'rgba(255,255,255,0.5)' }} />
                </div>
                {stat.change && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, fontWeight: 600, color: isUp ? '#4ade80' : '#f87171', background: isUp ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)', padding: '3px 8px', borderRadius: 20 }}>
                    {isUp ? <TrendingUp style={{ width: 11, height: 11 }} /> : <TrendingDown style={{ width: 11, height: 11 }} />}
                    {stat.change}
                  </span>
                )}
              </div>
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: '0 0 4px', fontWeight: 500 }}>{stat.label}</p>
              <p style={{ fontSize: 28, fontWeight: 700, color: '#fff', margin: 0 }}>{stat.value}</p>
            </div>
          );
        })}
      </div>
      )}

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
            {(data?.top_pages ?? []).length === 0 ? (
              <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.3)', textAlign: 'center', padding: '20px 0', margin: 0 }}>No page views recorded yet.</p>
            ) : (data?.top_pages ?? []).map((page, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid rgba(255,255,255,0.05)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace', width: 16, flexShrink: 0 }}>{i + 1}</span>
                  <span style={{ fontSize: 12, color: 'rgba(255,255,255,0.65)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{page.path}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, marginLeft: 8 }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-accent)' }}>{page.views.toLocaleString()}</span>
                  <ArrowUpRight style={{ width: 12, height: 12, color: 'rgba(255,255,255,0.15)' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
