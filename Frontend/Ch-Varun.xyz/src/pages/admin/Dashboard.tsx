import { useEffect, useMemo, useState } from 'react';
import {
  Users, Eye, Globe2, Clock, ArrowUpRight, Loader2, X, MapPin, RefreshCw, MessageSquare, Download,
} from 'lucide-react';
import { api, type AnalyticsSummary, type ChatMessageLog, type VisitorLog } from '../../lib/api';
import { errMessage } from '../../lib/adminHelpers';
import WorldMap, { type MapPoint } from '../../components/admin/WorldMap';
import { labelFor } from '../../components/admin/countryMeta';

function iconFor(label: string) {
  const l = label.toLowerCase();
  if (l.includes('download') || l.includes('resume')) return Download;
  if (l.includes('visitor')) return Users;
  if (l.includes('countr')) return Globe2;
  if (l.includes('session') || l.includes('time') || l.includes('avg')) return Clock;
  return Eye;
}

const card: React.CSSProperties = {
  background: 'rgba(255,255,255,0.03)',
  border: '1px solid rgba(255,255,255,0.08)',
  borderRadius: 16,
};

const th: React.CSSProperties = {
  padding: '10px 14px', textAlign: 'left', fontSize: 11, fontWeight: 500,
  color: 'rgba(255,255,255,0.35)', letterSpacing: '0.06em', textTransform: 'uppercase',
  whiteSpace: 'nowrap',
};
const td: React.CSSProperties = {
  padding: '11px 14px', fontSize: 12, color: 'rgba(255,255,255,0.7)', whiteSpace: 'nowrap',
};

const place = labelFor;

const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.floor(s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

export default function Dashboard() {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [visits, setVisits] = useState<VisitorLog[]>([]);
  const [chats, setChats] = useState<ChatMessageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState('');
  const [error, setError] = useState('');
  const [days, setDays] = useState(30);

  // Active log filter — set by clicking a map dot or an IP in the table.
  const [filter, setFilter] = useState<{ ip?: string; city?: string; country?: string; label: string } | null>(null);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);

  // Bumped by the refresh button to refetch with the current filters.
  const [reloadTick, setReloadTick] = useState(0);

  // The visit log is loading whenever the last completed fetch was for a different query.
  const logKey = JSON.stringify([days, filter?.ip, filter?.city, filter?.country, reloadTick]);
  const logLoading = loadedKey !== logKey;

  useEffect(() => {
    let alive = true;
    api.analytics.summary(days)
      .then(d => { if (alive) setData(d); })
      .catch(err => { if (alive) setError(errMessage(err)); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [days, reloadTick]);

  useEffect(() => {
    let alive = true;
    api.analytics.visits({ days, ip: filter?.ip, city: filter?.city, country: filter?.country, limit: 200 })
      .then(v => { if (alive) { setVisits(v); setError(''); } })
      .catch(err => { if (alive) setError(errMessage(err)); })
      .finally(() => { if (alive) setLoadedKey(logKey); });
    return () => { alive = false; };
  }, [days, filter, reloadTick, logKey]);

  // Transcripts follow the same filter as the visit log, so clicking an IP
  // shows both what that visitor read and what they asked the assistant.
  useEffect(() => {
    let alive = true;
    api.analytics.chats({ days, ip: filter?.ip, limit: 200 })
      .then(c => { if (alive) setChats(c); })
      .catch(() => { /* chat logging is optional; never break the dashboard */ });
    return () => { alive = false; };
  }, [days, filter, reloadTick]);

  const points: MapPoint[] = useMemo(
    () => (data?.geo ?? []).map((g, i) => ({ ...g, key: `${g.country}-${g.city ?? i}` })),
    [data],
  );

  const onSelect = (p: MapPoint | null) => {
    if (!p) { setSelectedKey(null); setFilter(null); return; }
    setSelectedKey(p.key);
    setFilter({
      city: p.city ?? undefined,
      country: p.country ?? undefined,
      label: place(p),
    });
  };

  const filterByIp = (ip: string) => {
    setSelectedKey(null);
    setFilter({ ip, label: ip });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 700, color: '#fff', margin: 0, letterSpacing: '-0.02em' }}>Analytics Overview</h1>
          <p style={{ fontSize: 14, color: 'rgba(255,255,255,0.4)', margin: '6px 0 0' }}>Where your visitors are, and what they read.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {[7, 30, 90].map(d => (
            <button
              key={d}
              onClick={() => setDays(d)}
              style={{
                padding: '7px 13px', borderRadius: 9, fontSize: 12, cursor: 'pointer',
                background: days === d ? 'var(--color-accent)' : 'rgba(255,255,255,0.05)',
                color: days === d ? '#000' : 'rgba(255,255,255,0.6)',
                fontWeight: days === d ? 700 : 400,
                border: '1px solid ' + (days === d ? 'transparent' : 'rgba(255,255,255,0.1)'),
              }}
            >
              {d}d
            </button>
          ))}
          <button
            onClick={() => setReloadTick(t => t + 1)}
            title="Refresh"
            style={{
              width: 32, height: 32, borderRadius: 9, cursor: 'pointer',
              background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
              color: 'rgba(255,255,255,0.6)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}
          >
            <RefreshCw style={{ width: 14, height: 14 }} />
          </button>
        </div>
      </div>

      {error && (
        <div style={{ padding: '10px 14px', borderRadius: 10, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', color: '#f87171', fontSize: 13 }}>{error}</div>
      )}

      {loading ? (
        <div style={{ padding: 60, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
          <Loader2 style={{ width: 22, height: 22, animation: 'spin 0.8s linear infinite' }} />
        </div>
      ) : (
        <>
          {/* Stats */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
            {(data?.stats ?? []).map((stat) => {
              const Icon = iconFor(stat.label);
              return (
                <div key={stat.label} style={{ ...card, padding: 20 }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                    <Icon style={{ width: 18, height: 18, color: 'rgba(255,255,255,0.5)' }} />
                  </div>
                  <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', margin: '0 0 4px', fontWeight: 500 }}>{stat.label}</p>
                  <p style={{ fontSize: 28, fontWeight: 700, color: '#fff', margin: 0 }}>{stat.value}</p>
                </div>
              );
            })}
          </div>

          {/* Map + top pages */}
          <div style={{ display: 'grid', gridTemplateColumns: '3fr 1fr', gap: 20 }}>
            <div style={card}>
              <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Visitor Map</p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>
                  Click a location to filter the log below. Dot size scales with views.
                </p>
              </div>
              <div style={{ padding: 18 }}>
                {points.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '48px 16px' }}>
                    <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.35)', margin: 0 }}>
                      {(data?.total_views ?? 0) > 0
                        ? 'Visits recorded, but without location data.'
                        : 'No visits recorded yet.'}
                    </p>
                    <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.22)', margin: '6px 0 0' }}>
                      {(data?.total_views ?? 0) > 0
                        ? 'Location comes from Cloudflare, so it is only resolved on the deployed site — local visits never appear here.'
                        : 'Visits appear once someone browses the site and accepts the cookie banner.'}
                    </p>
                  </div>
                ) : (
                  <WorldMap points={points} selected={selectedKey} onSelect={onSelect} />
                )}
              </div>
            </div>

            <div style={card}>
              <div style={{ padding: '18px 20px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Top Pages</p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>Most visited</p>
              </div>
              <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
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

          {/* Chat transcripts */}
          <div style={card}>
            <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <MessageSquare style={{ width: 16, height: 16, color: 'var(--color-accent)' }} />
              <div>
                <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Assistant Conversations</p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>
                  {filter?.ip ? `What ${filter.ip} asked` : 'What visitors asked the AI assistant'} · last {days} days
                </p>
              </div>
            </div>

            {chats.length === 0 ? (
              <p style={{ padding: 32, textAlign: 'center', fontSize: 13, color: 'rgba(255,255,255,0.3)', margin: 0 }}>
                {filter?.ip ? 'This visitor has not used the assistant.' : 'No conversations yet.'}
              </p>
            ) : (
              <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 460, overflowY: 'auto' }}>
                {/* Oldest first so an exchange reads top-to-bottom. */}
                {[...chats].reverse().map((m) => (
                  <div
                    key={m.id}
                    style={{
                      alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                      maxWidth: '78%',
                      padding: '9px 13px',
                      borderRadius: 12,
                      background: m.role === 'user' ? 'rgba(212,175,55,0.12)' : 'rgba(255,255,255,0.04)',
                      border: '1px solid ' + (m.role === 'user' ? 'rgba(212,175,55,0.25)' : 'rgba(255,255,255,0.07)'),
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                      <span style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.06em', color: m.role === 'user' ? 'var(--color-accent)' : 'rgba(255,255,255,0.35)' }}>
                        {m.role === 'user' ? 'Visitor' : 'Assistant'}
                      </span>
                      {!filter?.ip && m.ip && (
                        <button
                          onClick={() => filterByIp(m.ip!)}
                          title="Filter by this IP"
                          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontFamily: 'monospace', fontSize: 10, color: 'rgba(255,255,255,0.3)' }}
                        >
                          {m.ip}
                        </button>
                      )}
                      <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)' }}>{ago(m.created_at)}</span>
                    </div>
                    <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.8)', margin: 0, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                      {m.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Visit log */}
          <div style={card}>
            <div style={{ padding: '18px 22px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <div>
                <p style={{ fontSize: 15, fontWeight: 600, color: '#fff', margin: 0 }}>Visit Log</p>
                <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: '3px 0 0' }}>
                  {visits.length} most recent {filter ? 'matching' : ''} view{visits.length === 1 ? '' : 's'} · last {days} days
                </p>
              </div>
              {filter && (
                <button
                  onClick={() => { setFilter(null); setSelectedKey(null); }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 7, padding: '6px 12px',
                    borderRadius: 20, fontSize: 12, cursor: 'pointer',
                    background: 'rgba(212,175,55,0.12)', border: '1px solid rgba(212,175,55,0.3)',
                    color: 'var(--color-accent)',
                  }}
                >
                  <MapPin style={{ width: 12, height: 12 }} />
                  {filter.label}
                  <X style={{ width: 12, height: 12 }} />
                </button>
              )}
            </div>

            {logLoading ? (
              <div style={{ padding: 40, textAlign: 'center', color: 'rgba(255,255,255,0.4)' }}>
                <Loader2 style={{ width: 20, height: 20, animation: 'spin 0.8s linear infinite' }} />
              </div>
            ) : visits.length === 0 ? (
              <p style={{ padding: 40, textAlign: 'center', fontSize: 13, color: 'rgba(255,255,255,0.3)', margin: 0 }}>
                No visits {filter ? 'match this filter' : 'recorded yet'}.
              </p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                      <th style={th}>When</th>
                      <th style={th}>Page</th>
                      <th style={th}>IP</th>
                      <th style={th}>Location</th>
                      <th style={th}>ISP</th>
                      <th style={th}>Referrer</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visits.map((v) => (
                      <tr key={v.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.04)' }}>
                        <td style={{ ...td, color: 'rgba(255,255,255,0.4)' }} title={new Date(v.created_at).toLocaleString()}>
                          {ago(v.created_at)}
                        </td>
                        <td style={{ ...td, color: '#fff' }}>{v.path}</td>
                        <td style={td}>
                          {v.ip ? (
                            <button
                              onClick={() => filterByIp(v.ip!)}
                              title="Filter by this IP"
                              style={{
                                background: 'none', border: 'none', padding: 0, cursor: 'pointer',
                                fontFamily: 'monospace', fontSize: 12, color: 'var(--color-accent)',
                              }}
                            >
                              {v.ip}
                            </button>
                          ) : '—'}
                        </td>
                        <td style={td}>{place(v)}</td>
                        <td style={{ ...td, color: 'rgba(255,255,255,0.45)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.isp ?? '—'}</td>
                        <td style={{ ...td, color: 'rgba(255,255,255,0.45)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis' }}>{v.referrer ?? 'direct'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
