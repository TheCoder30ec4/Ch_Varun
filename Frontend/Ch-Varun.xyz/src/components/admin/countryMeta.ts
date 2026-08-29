// Country lookup for the visitor map.
//
// Cloudflare reports alpha-2 codes; the world-atlas TopoJSON identifies
// countries by numeric ISO 3166-1. This table bridges the two and supplies
// display names and centroids for plotting.
//
// Extend as new visitor countries appear — anything missing still shows in the
// location list, just without a dot or a highlighted shape.

export interface CountryMeta {
  /** Numeric ISO 3166-1, matching world-atlas feature ids. */
  num: string;
  name: string;
  /** [lon, lat] used to place the marker. */
  center: [number, number];
}

export const COUNTRIES: Record<string, CountryMeta> = {
  AE: { num: '784', name: 'United Arab Emirates', center: [54.0, 24.0] },
  AR: { num: '032', name: 'Argentina', center: [-64.0, -34.0] },
  AT: { num: '040', name: 'Austria', center: [14.6, 47.6] },
  AU: { num: '036', name: 'Australia', center: [134.5, -25.7] },
  BD: { num: '050', name: 'Bangladesh', center: [90.4, 23.7] },
  BE: { num: '056', name: 'Belgium', center: [4.6, 50.6] },
  BR: { num: '076', name: 'Brazil', center: [-51.9, -14.2] },
  CA: { num: '124', name: 'Canada', center: [-106.3, 56.1] },
  CH: { num: '756', name: 'Switzerland', center: [8.2, 46.8] },
  CL: { num: '152', name: 'Chile', center: [-71.5, -35.7] },
  CN: { num: '156', name: 'China', center: [104.2, 35.9] },
  CO: { num: '170', name: 'Colombia', center: [-74.3, 4.6] },
  CZ: { num: '203', name: 'Czechia', center: [15.5, 49.8] },
  DE: { num: '276', name: 'Germany', center: [10.5, 51.2] },
  DK: { num: '208', name: 'Denmark', center: [9.5, 56.3] },
  EG: { num: '818', name: 'Egypt', center: [30.8, 26.8] },
  ES: { num: '724', name: 'Spain', center: [-3.7, 40.5] },
  FI: { num: '246', name: 'Finland', center: [25.7, 61.9] },
  FR: { num: '250', name: 'France', center: [2.2, 46.2] },
  GB: { num: '826', name: 'United Kingdom', center: [-2.4, 54.0] },
  GR: { num: '300', name: 'Greece', center: [21.8, 39.1] },
  HK: { num: '344', name: 'Hong Kong', center: [114.2, 22.3] },
  HU: { num: '348', name: 'Hungary', center: [19.5, 47.2] },
  ID: { num: '360', name: 'Indonesia', center: [113.9, -2.5] },
  IE: { num: '372', name: 'Ireland', center: [-8.2, 53.4] },
  IL: { num: '376', name: 'Israel', center: [34.9, 31.0] },
  IN: { num: '356', name: 'India', center: [79.0, 22.5] },
  IT: { num: '380', name: 'Italy', center: [12.6, 42.5] },
  JP: { num: '392', name: 'Japan', center: [138.3, 36.2] },
  KE: { num: '404', name: 'Kenya', center: [37.9, 0.2] },
  KR: { num: '410', name: 'South Korea', center: [127.8, 36.4] },
  LK: { num: '144', name: 'Sri Lanka', center: [80.8, 7.9] },
  MA: { num: '504', name: 'Morocco', center: [-7.1, 31.8] },
  MX: { num: '484', name: 'Mexico', center: [-102.6, 23.6] },
  MY: { num: '458', name: 'Malaysia', center: [102.0, 4.2] },
  NG: { num: '566', name: 'Nigeria', center: [8.7, 9.1] },
  NL: { num: '528', name: 'Netherlands', center: [5.3, 52.1] },
  NO: { num: '578', name: 'Norway', center: [9.0, 61.5] },
  NP: { num: '524', name: 'Nepal', center: [84.1, 28.4] },
  NZ: { num: '554', name: 'New Zealand', center: [172.5, -41.5] },
  PH: { num: '608', name: 'Philippines', center: [121.8, 12.9] },
  PK: { num: '586', name: 'Pakistan', center: [69.3, 30.4] },
  PL: { num: '616', name: 'Poland', center: [19.1, 51.9] },
  PT: { num: '620', name: 'Portugal', center: [-8.2, 39.6] },
  RO: { num: '642', name: 'Romania', center: [25.0, 45.9] },
  RS: { num: '688', name: 'Serbia', center: [21.0, 44.0] },
  RU: { num: '643', name: 'Russia', center: [95.0, 61.5] },
  SA: { num: '682', name: 'Saudi Arabia', center: [45.1, 23.9] },
  SE: { num: '752', name: 'Sweden', center: [16.5, 62.2] },
  SG: { num: '702', name: 'Singapore', center: [103.8, 1.35] },
  TH: { num: '764', name: 'Thailand', center: [101.0, 15.9] },
  TR: { num: '792', name: 'Turkey', center: [35.2, 39.0] },
  TW: { num: '158', name: 'Taiwan', center: [121.0, 23.7] },
  UA: { num: '804', name: 'Ukraine', center: [31.2, 48.4] },
  US: { num: '840', name: 'United States', center: [-98.5, 39.5] },
  VN: { num: '704', name: 'Vietnam', center: [106.3, 16.1] },
  ZA: { num: '710', name: 'South Africa', center: [24.7, -29.0] },
};

export const metaFor = (cc?: string | null): CountryMeta | undefined =>
  cc ? COUNTRIES[cc.toUpperCase()] : undefined;

/** "IN" → "🇮🇳" — regional-indicator letters, no image assets needed. */
export function flag(cc?: string | null): string {
  if (!cc || cc.length !== 2) return '🌐';
  const base = 0x1f1e6;
  return String.fromCodePoint(
    base + cc.toUpperCase().charCodeAt(0) - 65,
    base + cc.toUpperCase().charCodeAt(1) - 65,
  );
}

export function labelFor(p: {
  city?: string | null;
  region?: string | null;
  country?: string | null;
}) {
  const name = metaFor(p.country)?.name ?? p.country ?? null;
  return [p.city, p.region, name].filter(Boolean).join(', ') || 'Unknown location';
}
