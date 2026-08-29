// Visitor map for the admin dashboard.
//
// Inline SVG on an equirectangular projection rather than a mapping library —
// the dashboard only needs country-level dots, so a dependency (and its tile
// fetches) would be more weight than the feature warrants.
//
// Cloudflare gives us country/city names, not coordinates, so dots are placed
// from the country centroid table below. Countries absent from the table are
// still listed in the log; they just don't get a dot.
import type { GeoPoint } from '../../lib/api';

// [lon, lat] centroids, ISO 3166-1 alpha-2. Extend as new visitors appear.
const CENTROIDS: Record<string, [number, number]> = {
  AE: [54.0, 24.0], AR: [-64.0, -34.0], AT: [13.3, 47.3], AU: [134.0, -25.0],
  BD: [90.4, 23.7], BE: [4.5, 50.6], BR: [-51.9, -14.2], CA: [-106.3, 56.1],
  CH: [8.2, 46.8], CL: [-71.5, -35.7], CN: [104.2, 35.9], CO: [-74.3, 4.6],
  CZ: [15.5, 49.8], DE: [10.5, 51.2], DK: [9.5, 56.3], EG: [30.8, 26.8],
  ES: [-3.7, 40.5], FI: [25.7, 61.9], FR: [2.2, 46.2], GB: [-3.4, 55.4],
  GR: [21.8, 39.1], HK: [114.2, 22.3], HU: [19.5, 47.2], ID: [113.9, -0.8],
  IE: [-8.2, 53.4], IL: [34.9, 31.0], IN: [78.96, 20.59], IT: [12.6, 41.9],
  JP: [138.3, 36.2], KE: [37.9, -0.02], KR: [127.8, 35.9], LK: [80.8, 7.9],
  MA: [-7.1, 31.8], MX: [-102.6, 23.6], MY: [101.98, 4.2], NG: [8.7, 9.1],
  NL: [5.3, 52.1], NO: [8.5, 60.5], NP: [84.1, 28.4], NZ: [174.9, -40.9],
  PH: [121.8, 12.9], PK: [69.3, 30.4], PL: [19.1, 51.9], PT: [-8.2, 39.4],
  RO: [24.97, 45.9], RS: [21.0, 44.0], RU: [105.3, 61.5], SA: [45.1, 23.9],
  SE: [18.6, 60.1], SG: [103.8, 1.35], TH: [100.99, 15.9], TR: [35.2, 38.96],
  TW: [121.0, 23.7], UA: [31.2, 48.4], US: [-95.7, 37.1], VN: [108.3, 14.06],
  ZA: [22.9, -30.6],
};

// Simplified land outlines (equirectangular, lon/lat degrees).
const LAND =
  'M-168,65 L-160,71 L-140,70 L-125,60 L-124,48 L-117,32 L-105,22 L-97,16 L-84,10 L-77,8 L-70,12 L-61,10 L-55,6 L-50,-2 L-42,-6 L-35,-8 L-38,-14 L-48,-25 L-58,-35 L-63,-42 L-70,-52 L-75,-50 L-72,-40 L-71,-30 L-72,-20 L-79,-8 L-82,0 L-84,10 M-95,30 L-88,22 L-80,25 L-76,20 L-82,15 L-90,20 Z M-10,36 L0,36 L10,37 L20,40 L28,41 L35,37 L43,40 L50,30 L52,25 L58,23 L60,25 L57,10 L50,12 L45,12 L43,4 L40,-2 L35,-8 L30,-15 L25,-25 L20,-35 L18,-34 L12,-6 L8,4 L2,6 L-5,5 L-12,8 L-17,15 L-16,22 L-10,30 Z M-10,36 L-9,43 L0,44 L10,45 L20,46 L30,47 L40,50 L55,55 L70,55 L80,50 L90,45 L100,40 L110,40 L120,40 L130,45 L140,50 L150,60 L160,68 L170,68 L179,66 L179,70 L150,72 L120,73 L90,75 L60,70 L40,68 L20,65 L5,60 L-5,58 L-10,50 Z M95,20 L105,15 L110,5 L115,0 L120,-5 L125,-8 L130,-3 L140,-5 L150,-10 L145,-20 L140,-30 L135,-35 L125,-33 L115,-35 L112,-25 L118,-20 L110,-12 L100,-5 L95,5 Z M165,-38 L172,-35 L178,-40 L175,-46 L168,-45 Z';

const W = 900;
const H = 460;

// Equirectangular: linear in both axes, so a lon/lat maps straight to x/y.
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
      // Nudge cities within a country apart so they don't stack on one dot.
      const spread = p.city
        ? ((p.city.charCodeAt(0) % 7) - 3) * 1.4
        : 0;
      const [x, y] = project(c[0] + spread, c[1] + spread * 0.5);
      return { ...p, x, y };
    })
    .filter(Boolean) as (MapPoint & { x: number; y: number })[];

  const max = Math.max(1, ...plotted.map((p) => p.views));
  const radius = (views: number) => 4 + Math.sqrt(views / max) * 12;

  const unplaced = points.length - plotted.length;

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Visitor locations"
        onClick={() => onSelect(null)}
      >
        <rect width={W} height={H} fill="rgba(255,255,255,0.02)" rx={12} />
        <path d={LAND} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.12)" strokeWidth={0.8} />

        {plotted.map((p) => {
          const isSel = selected === p.key;
          return (
            <g
              key={p.key}
              style={{ cursor: 'pointer' }}
              onClick={(e) => {
                e.stopPropagation();
                onSelect(isSel ? null : p);
              }}
            >
              <circle cx={p.x} cy={p.y} r={radius(p.views) * 2.2} fill="var(--color-accent)" opacity={isSel ? 0.22 : 0.1}>
                <animate attributeName="opacity" values="0.06;0.18;0.06" dur="2.4s" repeatCount="indefinite" />
              </circle>
              <circle
                cx={p.x}
                cy={p.y}
                r={radius(p.views)}
                fill="var(--color-accent)"
                fillOpacity={isSel ? 1 : 0.75}
                stroke={isSel ? '#fff' : 'rgba(0,0,0,0.4)'}
                strokeWidth={isSel ? 2 : 1}
              />
              <title>
                {[p.city, p.region, p.country].filter(Boolean).join(', ')} — {p.views} views,{' '}
                {p.unique_visitors} unique
              </title>
            </g>
          );
        })}
      </svg>

      {unplaced > 0 && (
        <p style={{ fontSize: 11, color: 'rgba(255,255,255,0.3)', margin: '8px 0 0' }}>
          {unplaced} location{unplaced > 1 ? 's' : ''} not shown on the map (country not in the
          coordinate table) — still listed in the log below.
        </p>
      )}
    </div>
  );
}
