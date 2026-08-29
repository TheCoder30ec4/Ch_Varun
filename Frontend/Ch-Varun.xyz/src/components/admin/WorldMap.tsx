// Visitor map for the admin dashboard.
//
// Real country geometry (world-atlas TopoJSON) projected with d3-geo. We use
// those libraries directly rather than react-simple-maps, which peer-caps at
// React 18 while this app is on 19.
//
// Note that CF-IPCity requires a paid Cloudflare add-on, so most real rows
// carry only a country — hence the location list beside the map, which labels
// every point whether or not it has a city.
import { useMemo, useState } from 'react';
import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import type { FeatureCollection, Geometry } from 'geojson';
import type { Topology } from 'topojson-specification';
import worldTopo from 'world-atlas/countries-110m.json';
import type { GeoPoint } from '../../lib/api';
import { flag, labelFor, metaFor } from './countryMeta';

export { labelFor };

const W = 900;
const H = 460;

// Natural Earth: the compromise projection atlases use — less polar distortion
// than Mercator, more familiar shapes than equal-area alternatives.
const projection = geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: 'Sphere' });
const path = geoPath(projection);

const world = worldTopo as unknown as Topology;
const countries = feature(world, world.objects.countries) as unknown as FeatureCollection<Geometry, { name: string }>;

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
  const [hovered, setHovered] = useState<string | null>(null);

  // Countries with traffic get highlighted fills, scaled by view share.
  const byCountryNum = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of points) {
      const meta = metaFor(p.country);
      if (meta) m.set(meta.num, (m.get(meta.num) ?? 0) + p.views);
    }
    return m;
  }, [points]);

  const maxCountry = Math.max(1, ...byCountryNum.values());

  const plotted = useMemo(
    () =>
      points
        .map((p) => {
          const meta = metaFor(p.country);
          if (!meta) return null;
          const xy = projection(meta.center);
          if (!xy) return null;
          return { ...p, x: xy[0], y: xy[1] };
        })
        .filter(Boolean) as (MapPoint & { x: number; y: number })[],
    [points],
  );

  const maxViews = Math.max(1, ...plotted.map((p) => p.views));
  const radius = (v: number) => 4 + Math.sqrt(v / maxViews) * 11;
  const unplaced = points.filter((p) => !metaFor(p.country));

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) 220px', gap: 18, alignItems: 'start' }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label="Visitor locations by country"
        onClick={() => onSelect(null)}
      >
        <defs>
          <radialGradient id="dotGlow">
            <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="0.5" />
            <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ocean */}
        <path d={path({ type: 'Sphere' }) ?? ''} fill="rgba(255,255,255,0.02)" />
        <path d={path(geoGraticule10()) ?? ''} fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth={0.5} />

        {/* Countries — visited ones tinted by traffic volume. */}
        {countries.features.map((f) => {
          const id = String(f.id).padStart(3, '0');
          const views = byCountryNum.get(id);
          const isHot = views !== undefined;
          const intensity = isHot ? 0.12 + (views / maxCountry) * 0.4 : 0;
          return (
            <path
              key={id}
              d={path(f) ?? ''}
              fill={isHot ? `rgba(212,175,55,${intensity})` : 'rgba(255,255,255,0.05)'}
              stroke={isHot ? 'rgba(212,175,55,0.5)' : 'rgba(255,255,255,0.1)'}
              strokeWidth={0.5}
            />
          );
        })}

        {/* Markers */}
        {plotted.map((p) => {
          const isSel = selected === p.key;
          const isHover = hovered === p.key;
          const r = radius(p.views);
          return (
            <g
              key={p.key}
              style={{ cursor: 'pointer' }}
              onClick={(e) => { e.stopPropagation(); onSelect(isSel ? null : p); }}
              onMouseEnter={() => setHovered(p.key)}
              onMouseLeave={() => setHovered(null)}
            >
              <circle cx={p.x} cy={p.y} r={r * 3.5} fill="url(#dotGlow)" opacity={isSel || isHover ? 1 : 0.65} />
              <circle cx={p.x} cy={p.y} r={r * 1.9} fill="none" stroke="var(--color-accent)" strokeWidth={0.8} opacity={0.5}>
                <animate attributeName="r" values={`${r};${r * 2.6};${r}`} dur="2.8s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.55;0;0.55" dur="2.8s" repeatCount="indefinite" />
              </circle>
              <circle
                cx={p.x} cy={p.y} r={r}
                fill="var(--color-accent)"
                stroke={isSel ? '#fff' : 'rgba(0,0,0,0.5)'}
                strokeWidth={isSel ? 2 : 1}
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
              onMouseEnter={() => setHovered(p.key)}
              onMouseLeave={() => setHovered(null)}
              style={{
                display: 'flex', alignItems: 'center', gap: 9, width: '100%',
                padding: '8px 10px', borderRadius: 9, cursor: 'pointer', textAlign: 'left',
                background: isSel ? 'rgba(212,175,55,0.12)' : 'rgba(255,255,255,0.03)',
                border: '1px solid ' + (isSel ? 'rgba(212,175,55,0.35)' : 'rgba(255,255,255,0.06)'),
                transition: 'background 0.15s, border-color 0.15s',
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
            missing from the lookup table.
          </p>
        )}
      </div>
    </div>
  );
}
