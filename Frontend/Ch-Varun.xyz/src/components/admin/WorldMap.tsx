// Visitor map for the admin dashboard.
//
// Inline SVG on an equirectangular projection rather than a mapping library —
// the dashboard needs country-level dots, so a dependency (and its tile
// fetches) would be more weight than the feature warrants.
//
// Cloudflare gives country/city names, not coordinates, so dots are placed
// from the centroid table below. Note that CF-IPCity needs a paid Cloudflare
// add-on, so most real rows carry only a country — hence the location list
// beside the map, which labels every point whether or not it has a city.
import type { GeoPoint } from '../../lib/api';

// [lon, lat] centroids, ISO 3166-1 alpha-2.
const CENTROIDS: Record<string, [number, number]> = {
  AE: [54.0, 24.0], AR: [-64.0, -34.0], AT: [13.3, 47.3], AU: [134.0, -25.0],
  BD: [90.4, 23.7], BE: [4.5, 50.6], BR: [-51.9, -14.2], CA: [-106.3, 56.1],
  CH: [8.2, 46.8], CL: [-71.5, -35.7], CN: [104.2, 35.9], CO: [-74.3, 4.6],
  CZ: [15.5, 49.8], DE: [10.5, 51.2], DK: [9.5, 56.3], EG: [30.8, 26.8],
  ES: [-3.7, 40.5], FI: [25.7, 61.9], FR: [2.2, 46.2], GB: [-3.4, 55.4],
  GR: [21.8, 39.1], HK: [114.2, 22.3], HU: [19.5, 47.2], ID: [113.9, -0.8],
  IE: [-8.2, 53.4], IL: [34.9, 31.0], IN: [78.96, 22.5], IT: [12.6, 41.9],
  JP: [138.3, 36.2], KE: [37.9, -0.02], KR: [127.8, 35.9], LK: [80.8, 7.9],
  MA: [-7.1, 31.8], MX: [-102.6, 23.6], MY: [101.98, 4.2], NG: [8.7, 9.1],
  NL: [5.3, 52.1], NO: [8.5, 60.5], NP: [84.1, 28.4], NZ: [174.9, -40.9],
  PH: [121.8, 12.9], PK: [69.3, 30.4], PL: [19.1, 51.9], PT: [-8.2, 39.4],
  RO: [24.97, 45.9], RS: [21.0, 44.0], RU: [95.0, 61.5], SA: [45.1, 23.9],
  SE: [18.6, 60.1], SG: [103.8, 1.35], TH: [100.99, 15.9], TR: [35.2, 38.96],
  TW: [121.0, 23.7], UA: [31.2, 48.4], US: [-98.5, 39.5], VN: [108.3, 14.06],
  ZA: [22.9, -30.6],
};

const COUNTRY_NAMES: Record<string, string> = {
  AE: 'United Arab Emirates', AR: 'Argentina', AT: 'Austria', AU: 'Australia',
  BD: 'Bangladesh', BE: 'Belgium', BR: 'Brazil', CA: 'Canada', CH: 'Switzerland',
  CL: 'Chile', CN: 'China', CO: 'Colombia', CZ: 'Czechia', DE: 'Germany',
  DK: 'Denmark', EG: 'Egypt', ES: 'Spain', FI: 'Finland', FR: 'France',
  GB: 'United Kingdom', GR: 'Greece', HK: 'Hong Kong', HU: 'Hungary',
  ID: 'Indonesia', IE: 'Ireland', IL: 'Israel', IN: 'India', IT: 'Italy',
  JP: 'Japan', KE: 'Kenya', KR: 'South Korea', LK: 'Sri Lanka', MA: 'Morocco',
  MX: 'Mexico', MY: 'Malaysia', NG: 'Nigeria', NL: 'Netherlands', NO: 'Norway',
  NP: 'Nepal', NZ: 'New Zealand', PH: 'Philippines', PK: 'Pakistan',
  PL: 'Poland', PT: 'Portugal', RO: 'Romania', RS: 'Serbia', RU: 'Russia',
  SA: 'Saudi Arabia', SE: 'Sweden', SG: 'Singapore', TH: 'Thailand',
  TR: 'Turkey', TW: 'Taiwan', UA: 'Ukraine', US: 'United States',
  VN: 'Vietnam', ZA: 'South Africa',
};

/** "IN" → "🇮🇳" — regional-indicator letters, no image assets needed. */
function flag(cc?: string | null): string {
  if (!cc || cc.length !== 2) return '🌐';
  const base = 0x1f1e6;
  return String.fromCodePoint(
    base + cc.toUpperCase().charCodeAt(0) - 65,
    base + cc.toUpperCase().charCodeAt(1) - 65,
  );
}

export function labelFor(p: { city?: string | null; region?: string | null; country?: string | null }) {
  const country = p.country ? COUNTRY_NAMES[p.country.toUpperCase()] ?? p.country : null;
  return [p.city, p.region, country].filter(Boolean).join(', ') || 'Unknown location';
}

const W = 1000;
const H = 500;

// Equirectangular: lon/lat map linearly to x/y.
const project = (lon: number, lat: number): [number, number] => [
  ((lon + 180) / 360) * W,
  ((90 - lat) / 180) * H,
];

export interface MapPoint extends GeoPoint {
  key: string;
}

export default function WorldMap({
  points,
  selected,
  onSelect,
}: {
  points: MapPoint[];
  selected: string | null;
  onSelect: (p: MapPoint | null) => void;
}) {
  const plotted = points
    .map((p) => {
      const c = p.country ? CENTROIDS[p.country.toUpperCase()] : undefined;
      if (!c) return null;
      // Nudge multiple cities in one country apart so dots don't stack.
      const jitter = p.city ? ((p.city.charCodeAt(0) % 7) - 3) * 1.6 : 0;
      const [x, y] = project(c[0] + jitter, c[1] + jitter * 0.5);
      return { ...p, x, y };
    })
    .filter(Boolean) as (MapPoint & { x: number; y: number })[];

  const max = Math.max(1, ...plotted.map((p) => p.views));
  const radius = (v: number) => 5 + Math.sqrt(v / max) * 13;
  const unplaced = points.filter((p) => !p.country || !CENTROIDS[p.country.toUpperCase()]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 230px', gap: 18, alignItems: 'start' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 12, background: 'rgba(255,255,255,0.015)' }}
        role="img"
        aria-label="Visitor locations"
        onClick={() => onSelect(null)}
      >
        {/* Graticule — gives the dots a frame of reference. */}
        <g stroke="rgba(255,255,255,0.05)" strokeWidth="0.5">
          {[-60, -30, 0, 30, 60].map((lat) => (
            <line key={lat} x1={0} x2={W} y1={project(0, lat)[1]} y2={project(0, lat)[1]} />
          ))}
          {[-120, -60, 0, 60, 120].map((lon) => (
            <line key={lon} y1={0} y2={H} x1={project(lon, 0)[0]} x2={project(lon, 0)[0]} />
          ))}
        </g>

        <g fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.16)" strokeWidth="0.7">
          {/* North America */}
          <path d="M43,78 L96,72 L150,70 L205,74 L232,92 L228,116 L206,128 L192,150 L178,168 L168,190 L150,196 L132,182 L118,160 L104,150 L86,140 L70,126 L54,108 Z" />
          {/* Central America + Caribbean */}
          <path d="M168,190 L186,200 L200,214 L208,228 L196,232 L180,220 L168,206 Z" />
          {/* South America */}
          <path d="M214,238 L242,232 L262,244 L272,266 L276,296 L268,330 L256,360 L242,386 L228,404 L216,392 L212,362 L206,330 L204,300 L206,270 Z" />
          {/* Greenland */}
          <path d="M258,44 L296,38 L318,52 L310,72 L286,84 L264,72 Z" />
          {/* Europe */}
          <path d="M470,86 L512,80 L546,86 L556,104 L548,120 L534,132 L512,140 L492,134 L476,120 L466,104 Z" />
          {/* Africa */}
          <path d="M470,152 L520,146 L556,152 L570,172 L580,200 L586,232 L578,266 L562,296 L544,318 L524,332 L508,320 L496,296 L488,266 L480,232 L472,196 Z" />
          {/* Asia */}
          <path d="M556,74 L620,66 L700,64 L780,70 L840,82 L880,98 L890,120 L868,138 L836,146 L800,150 L764,146 L730,152 L700,164 L672,160 L644,148 L612,140 L584,128 L566,110 Z" />
          {/* India */}
          <path d="M700,164 L724,162 L736,178 L730,200 L718,218 L706,206 L698,184 Z" />
          {/* SE Asia + Indonesia */}
          <path d="M760,182 L790,178 L812,190 L836,196 L860,204 L848,220 L816,224 L788,216 L764,204 Z" />
          {/* Australia */}
          <path d="M832,300 L878,292 L910,300 L922,322 L914,348 L888,362 L856,356 L836,336 L828,316 Z" />
          {/* New Zealand */}
          <path d="M944,352 L958,346 L964,362 L954,376 L942,368 Z" />
        </g>

        {plotted.map((p) => {
          const isSel = selected === p.key;
          return (
            <g
              key={p.key}
              style={{ cursor: 'pointer' }}
              onClick={(e) => { e.stopPropagation(); onSelect(isSel ? null : p); }}
            >
              <circle cx={p.x} cy={p.y} r={radius(p.views) * 2.4} fill="var(--color-accent)" opacity={isSel ? 0.25 : 0.12}>
                <animate attributeName="opacity" values="0.07;0.2;0.07" dur="2.6s" repeatCount="indefinite" />
              </circle>
              <circle
                cx={p.x} cy={p.y} r={radius(p.views)}
                fill="var(--color-accent)" fillOpacity={isSel ? 1 : 0.8}
                stroke={isSel ? '#fff' : 'rgba(0,0,0,0.45)'} strokeWidth={isSel ? 2 : 1}
              />
              <title>{labelFor(p)} — {p.views} views, {p.unique_visitors} unique</title>
            </g>
          );
        })}
      </svg>

      {/* Location list — the reliable read, since most rows have no city. */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {points.map((p) => {
          const isSel = selected === p.key;
          return (
            <button
              key={p.key}
              onClick={() => onSelect(isSel ? null : p)}
              style={{
                display: 'flex', alignItems: 'center', gap: 9, width: '100%',
                padding: '8px 10px', borderRadius: 9, cursor: 'pointer', textAlign: 'left',
                background: isSel ? 'rgba(212,175,55,0.12)' : 'rgba(255,255,255,0.03)',
                border: '1px solid ' + (isSel ? 'rgba(212,175,55,0.35)' : 'rgba(255,255,255,0.06)'),
              }}
            >
              <span style={{ fontSize: 15, lineHeight: 1, flexShrink: 0 }}>{flag(p.country)}</span>
              <span style={{ minWidth: 0, flex: 1 }}>
                <span style={{ display: 'block', fontSize: 12, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {labelFor(p)}
                </span>
                {p.ip && (
                  <span style={{ display: 'block', fontSize: 10, fontFamily: 'monospace', color: 'rgba(255,255,255,0.3)' }}>
                    {p.ip}
                  </span>
                )}
              </span>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-accent)', flexShrink: 0 }}>{p.views}</span>
            </button>
          );
        })}

        {unplaced.length > 0 && (
          <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.25)', margin: '4px 0 0', lineHeight: 1.5 }}>
            {unplaced.length} location{unplaced.length > 1 ? 's' : ''} listed but not plotted — country
            missing from the coordinate table.
          </p>
        )}
      </div>
    </div>
  );
}
