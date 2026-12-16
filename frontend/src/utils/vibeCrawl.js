const CLUJ_CENTER = { lat: 46.7690, lng: 23.5898 };
const WALK_SPEED_MPS = 1.35;

export const VIBE_CRAWL_SCENARIOS = [
  {
    id: 'coffee-lunch-cocktail',
    label: 'Cafea → Prânz → Cocktail',
    emoji: '☕🍽️🍸',
    steps: [
      { key: 'coffee', label: 'Cafea', types: ['cafe'], vibes: ['specialty', 'cozy', 'chill', 'aesthetic', 'study'] },
      { key: 'lunch', label: 'Prânz', types: ['restaurant'], vibes: ['fastcasual', 'healthy', 'traditional', 'business', 'terrace'] },
      { key: 'cocktail', label: 'Cocktail', types: ['restaurant', 'cafe'], vibes: ['cocktail', 'party', 'rooftop', 'jazzy', 'underground', 'lively'] }
    ]
  },
  {
    id: 'brunch-terrace-rooftop',
    label: 'Brunch → Terasă → Rooftop',
    emoji: '🥐🌿🌇',
    steps: [
      { key: 'brunch', label: 'Brunch', types: ['cafe', 'restaurant'], vibes: ['aesthetic', 'cozy', 'healthy', 'specialty'] },
      { key: 'terrace', label: 'Terasă', types: ['restaurant', 'cafe'], vibes: ['terrace', 'chill', 'family'] },
      { key: 'rooftop', label: 'Rooftop', types: ['restaurant', 'cafe'], vibes: ['rooftop', 'cocktail', 'party', 'lively'] }
    ]
  },
  {
    id: 'study-dinner-live',
    label: 'Study → Cină → Live',
    emoji: '📚🕯️🎷',
    steps: [
      { key: 'study', label: 'Study', types: ['cafe'], vibes: ['study', 'chill', 'specialty', 'peaceful'] },
      { key: 'dinner', label: 'Cină', types: ['restaurant'], vibes: ['romantic', 'luxury', 'traditional', 'cozy'] },
      { key: 'live', label: 'Live', types: ['restaurant', 'cafe'], vibes: ['jazzy', 'arty', 'artsy', 'underground', 'party'] }
    ]
  },
  {
    id: 'quick-bite-night',
    label: 'Street Food → Desert → Party',
    emoji: '⚡🍰🪩',
    steps: [
      { key: 'street', label: 'Street Food', types: ['restaurant', 'cafe'], vibes: ['fastcasual', 'lively', 'hyped'] },
      { key: 'sweet', label: 'Desert', types: ['cafe'], vibes: ['aesthetic', 'cozy', 'specialty', 'dreamy'] },
      { key: 'party', label: 'Party', types: ['restaurant', 'cafe'], vibes: ['party', 'cocktail', 'wild', 'karaoke', 'underground'] }
    ]
  }
];

export function haversineMeters(aLat, aLng, bLat, bLng) {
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

function venueVibeScore(venue, preferredVibes = []) {
  if (!preferredVibes.length) return 0;
  const votes = venue.vibeVotes || {};
  let score = 0;
  preferredVibes.forEach((vibe) => {
    score += (votes[vibe] || 0) * 2;
    if (venue.dominantVibe === vibe || venue.vibe === vibe) score += 8;
    if (Array.isArray(venue.vibes) && venue.vibes.includes(vibe)) score += 4;
  });
  return score;
}

function matchesStep(venue, step) {
  const typeOk = !step.types?.length || step.types.includes(venue.type);
  if (!typeOk) return false;
  if (!step.vibes?.length) return true;
  return venueVibeScore(venue, step.vibes) > 0 || step.types.includes(venue.type);
}

function scoreCandidate(venue, step, origin, usedIds) {
  if (!venue || usedIds.has(venue.id)) return -Infinity;
  if (typeof venue.lat !== 'number' || typeof venue.lng !== 'number') return -Infinity;
  if (!matchesStep(venue, step)) return -Infinity;

  const dist = haversineMeters(origin.lat, origin.lng, venue.lat, venue.lng);
  const vibeScore = venueVibeScore(venue, step.vibes);
  const ratingBoost = (venue.rating || 0) * 12;
  const proximity = Math.max(0, 1800 - dist) / 18;
  return vibeScore * 3 + ratingBoost + proximity;
}

export function generateVibeCrawl(venues = [], scenario, origin = CLUJ_CENTER) {
  const steps = scenario?.steps || [];
  const usedIds = new Set();
  const picks = [];
  let cursor = { lat: origin.lat, lng: origin.lng };

  steps.forEach((step) => {
    let best = null;
    let bestScore = -Infinity;

    venues.forEach((venue) => {
      const score = scoreCandidate(venue, step, cursor, usedIds);
      if (score > bestScore) {
        bestScore = score;
        best = venue;
      }
    });

    if (!best) {
      venues.forEach((venue) => {
        if (usedIds.has(venue.id)) return;
        if (step.types?.length && !step.types.includes(venue.type)) return;
        const dist = haversineMeters(cursor.lat, cursor.lng, venue.lat, venue.lng);
        const score = (venue.rating || 0) * 10 + Math.max(0, 2000 - dist) / 20;
        if (score > bestScore) {
          bestScore = score;
          best = venue;
        }
      });
    }

    if (best) {
      usedIds.add(best.id);
      picks.push({ step, venue: best });
      cursor = { lat: best.lat, lng: best.lng };
    }
  });

  return picks;
}

function straightRouteGeoJson(stops) {
  const coordinates = stops.map((s) => [s.lng, s.lat]);
  let distance = 0;
  for (let i = 1; i < stops.length; i += 1) {
    distance += haversineMeters(stops[i - 1].lat, stops[i - 1].lng, stops[i].lat, stops[i].lng);
  }
  const duration = distance / WALK_SPEED_MPS;
  return {
    type: 'Feature',
    properties: {
      distance,
      duration,
      source: 'straight'
    },
    geometry: {
      type: 'LineString',
      coordinates
    }
  };
}

export async function fetchPedestrianRoute(stops = [], startPoint = null) {
  if (!stops || stops.length < 2) {
    return { feature: null, distance: 0, duration: 0, source: 'none' };
  }

  const waypoints = startPoint && typeof startPoint.lat === 'number' && typeof startPoint.lng === 'number'
    ? [startPoint, ...stops]
    : stops;

  const coords = waypoints.map((s) => `${s.lng},${s.lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/foot/${coords}?overview=full&geometries=geojson&steps=false`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error('osrm failed');
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) throw new Error('empty route');

    const feature = {
      type: 'Feature',
      properties: {
        distance: route.distance,
        duration: route.duration,
        source: 'osrm'
      },
      geometry: route.geometry
    };

    return {
      feature,
      distance: route.distance,
      duration: route.duration,
      source: 'osrm'
    };
  } catch {
    const feature = straightRouteGeoJson(waypoints);
    return {
      feature,
      distance: feature.properties.distance,
      duration: feature.properties.duration,
      source: 'straight'
    };
  } finally {
    clearTimeout(timeoutId);
  }
}

export function formatWalkDistance(meters) {
  if (!meters || meters < 0) return '0 m';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function formatWalkDuration(seconds) {
  if (!seconds || seconds < 0) return '0 min';
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) return `${mins} min`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function buildCrawlResult(venues, scenario, origin, routePayload) {
  const picks = generateVibeCrawl(venues, scenario, origin);
  return {
    scenario,
    stops: picks,
    distance: routePayload?.distance || 0,
    duration: routePayload?.duration || 0,
    source: routePayload?.source || 'none',
    feature: routePayload?.feature || null
  };
}
