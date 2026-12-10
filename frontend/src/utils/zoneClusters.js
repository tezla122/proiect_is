import { calculateVibeBreakdown, getVibeConfig } from '../vibesConfig.js';

export const CLUSTER_ZOOM_THRESHOLD = 14.2;

const NAMED_ZONES = [
  { id: 'piata-muzeului', label: 'Piața Muzeului', patterns: [/pia[tț]a\s*muzeului/i], center: [23.5899, 46.7712] },
  { id: 'piezisa', label: 'Piezișă', patterns: [/piezi[sș][aă]/i], center: [23.5915, 46.7678] },
  { id: 'piata-unirii', label: 'Piața Unirii', patterns: [/pia[tț]a\s*unirii/i], center: [23.5897, 46.7697] },
  { id: 'eroilor', label: 'Eroilor', patterns: [/eroilor/i], center: [23.5908, 46.7684] },
  { id: 'napoca', label: 'Str. Napoca', patterns: [/\bnapoca\b/i], center: [23.5883, 46.7683] },
  { id: 'memorandumului', label: 'Memorandumului', patterns: [/memorandumului/i], center: [23.5868, 46.7702] },
  { id: 'horea', label: 'Horea', patterns: [/\bhorea\b/i], center: [23.5862, 46.7751] },
  { id: 'dorobantilor', label: 'Dorobanților', patterns: [/doroban[tț]ilor/i], center: [23.5975, 46.7718] },
  { id: 'clinicilor', label: 'Clinicilor', patterns: [/clinicilor/i], center: [23.5845, 46.7648] },
  { id: 'republicii', label: 'Republicii', patterns: [/republicii/i], center: [23.5958, 46.7689] },
  { id: 'brancusi', label: 'Brâncuși', patterns: [/br[aâ]ncu[sș]i/i], center: [23.5788, 46.7655] },
  { id: 'maniu', label: 'Iuliu Maniu', patterns: [/iuliu\s*maniu/i], center: [23.5902, 46.7708] },
  { id: 'baritiu', label: 'George Barițiu', patterns: [/bari[tț]iu/i], center: [23.5889, 46.7716] },
  { id: 'emilisac', label: 'Emil Isac', patterns: [/emil\s*isac/i], center: [23.5874, 46.7709] },
  { id: 'babes', label: 'Victor Babeș', patterns: [/babe[sș]/i], center: [23.5849, 46.7672] },
  { id: 'turzii', label: 'Calea Turzii', patterns: [/calea\s*turzii/i], center: [23.5988, 46.7605] },
  { id: 'motilor', label: 'Moților', patterns: [/mo[tț]ilor/i], center: [23.5821, 46.7714] },
  { id: '21dec', label: '21 Decembrie', patterns: [/21\s*decembrie/i], center: [23.5951, 46.7742] }
];

function stripHouseNumber(street) {
  if (!street) return '';
  return String(street)
    .replace(/\s+\d+[A-Za-z]?(?:\s*[-–]\s*\d+[A-Za-z]?)?$/u, '')
    .trim();
}

function haversineMeters(aLat, aLng, bLat, bLng) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function resolveZoneForVenue(venue) {
  const street = venue?.street || '';
  for (const zone of NAMED_ZONES) {
    if (zone.patterns.some((re) => re.test(street))) {
      return { id: zone.id, label: zone.label };
    }
  }

  const base = stripHouseNumber(street);
  if (base) {
    const id = `street-${base.toLowerCase().replace(/[^a-z0-9ăâîșț]+/gi, '-')}`;
    return { id, label: base };
  }

  let best = null;
  let bestDist = Infinity;
  for (const zone of NAMED_ZONES) {
    const dist = haversineMeters(venue.lat, venue.lng, zone.center[1], zone.center[0]);
    if (dist < bestDist) {
      bestDist = dist;
      best = zone;
    }
  }

  if (best && bestDist <= 450) {
    return { id: best.id, label: best.label };
  }

  const cellLat = Math.round(venue.lat * 220) / 220;
  const cellLng = Math.round(venue.lng * 220) / 220;
  return {
    id: `grid-${cellLat}-${cellLng}`,
    label: 'Zonă Cluj'
  };
}

export function buildZoneClusters(venues = [], customVibes = {}) {
  const buckets = new Map();

  venues.forEach((venue) => {
    if (!venue || typeof venue.lat !== 'number' || typeof venue.lng !== 'number') return;
    const zone = resolveZoneForVenue(venue);
    if (!buckets.has(zone.id)) {
      buckets.set(zone.id, {
        id: zone.id,
        label: zone.label,
        venues: [],
        latSum: 0,
        lngSum: 0
      });
    }
    const bucket = buckets.get(zone.id);
    bucket.venues.push(venue);
    bucket.latSum += venue.lat;
    bucket.lngSum += venue.lng;
  });

  return Array.from(buckets.values())
    .filter((b) => b.venues.length > 0)
    .map((bucket) => {
      const mergedVotes = {};
      bucket.venues.forEach((v) => {
        Object.entries(v.vibeVotes || {}).forEach(([key, count]) => {
          mergedVotes[key] = (mergedVotes[key] || 0) + count;
        });
        const fallback = v.dominantVibe || v.vibe;
        if (fallback && !Object.keys(v.vibeVotes || {}).length) {
          mergedVotes[fallback] = (mergedVotes[fallback] || 0) + 1;
        }
      });

      const breakdown = calculateVibeBreakdown(mergedVotes, customVibes);
      const dominantKey = breakdown.dominantVibe || 'chill';
      const cfg = getVibeConfig(dominantKey, customVibes);

      return {
        id: bucket.id,
        label: bucket.label,
        count: bucket.venues.length,
        lat: bucket.latSum / bucket.venues.length,
        lng: bucket.lngSum / bucket.venues.length,
        venues: bucket.venues,
        dominantVibe: dominantKey,
        dominantEmoji: cfg.emoji,
        dominantLabel: cfg.label,
        dominantColor: cfg.color,
        breakdown
      };
    })
    .sort((a, b) => b.count - a.count);
}
