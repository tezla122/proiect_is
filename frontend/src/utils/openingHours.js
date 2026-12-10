const DAY_INDEX = { mo: 0, tu: 1, we: 2, th: 3, fr: 4, sa: 5, su: 6 };
const DAY_NAMES = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const STORAGE_KEY = 'cluj_opening_hours_overrides';

const CAFE_FALLBACKS = [
  'Mo-Fr 07:30-20:00; Sa-Su 09:00-21:00',
  'Mo-Su 08:00-22:00',
  'Mo-Fr 07:00-19:00; Sa 08:00-20:00; Su off',
  'Mo-Su 07:30-21:30',
  'Mo-Fr 08:00-18:00; Sa-Su 09:00-17:00',
  'Mo-Th 08:00-22:00; Fr-Sa 08:00-23:00; Su 09:00-20:00'
];

const RESTAURANT_FALLBACKS = [
  'Mo-Su 12:00-23:00',
  'Mo-Th 12:00-22:00; Fr-Sa 12:00-00:00; Su 12:00-21:00',
  'Tu-Su 11:30-23:00; Mo off',
  'Mo-Su 11:00-00:00',
  'Mo-Th 12:00-22:30; Fr-Sa 12:00-01:00; Su 12:00-22:00',
  'Mo-Su 10:00-23:00',
  'We-Su 13:00-23:30; Mo-Tu off'
];

const NIGHTLIFE_FALLBACKS = [
  'Mo-Th 17:00-01:00; Fr-Sa 17:00-03:00; Su 17:00-00:00',
  'Tu-Su 18:00-02:00; Mo off',
  'Mo-Su 16:00-02:00',
  'We-Sa 19:00-03:00; Su-Tu 19:00-00:00'
];

export function loadOpeningHoursOverrides() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveOpeningHoursOverride(venueId, openingHours) {
  const all = loadOpeningHoursOverrides();
  if (!openingHours || !String(openingHours).trim()) {
    delete all[String(venueId)];
  } else {
    all[String(venueId)] = String(openingHours).trim();
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
  return all;
}

function isNightlifeVenue(venue) {
  const votes = venue.vibeVotes || {};
  const vibes = [
    venue.dominantVibe,
    venue.vibe,
    ...(Array.isArray(venue.vibes) ? venue.vibes : []),
    ...Object.keys(votes)
  ]
    .filter(Boolean)
    .map((v) => String(v).toLowerCase());
  return vibes.some((v) =>
    ['cocktail', 'party', 'rooftop', 'underground', 'jazzy', 'karaoke', 'lively'].includes(v)
  );
}

export function defaultOpeningHours(venue) {
  if (!venue) return 'Mo-Su 10:00-22:00';
  if (isNightlifeVenue(venue)) {
    return NIGHTLIFE_FALLBACKS[Math.abs(Number(venue.id) || 0) % NIGHTLIFE_FALLBACKS.length];
  }
  if (venue.type === 'cafe') {
    return CAFE_FALLBACKS[Math.abs(Number(venue.id) || 0) % CAFE_FALLBACKS.length];
  }
  return RESTAURANT_FALLBACKS[Math.abs(Number(venue.id) || 0) % RESTAURANT_FALLBACKS.length];
}

export function resolveOpeningHours(venue, overrides = null) {
  if (!venue) return 'Mo-Su 10:00-22:00';
  const map = overrides || loadOpeningHoursOverrides();
  const override = map[String(venue.id)] || map[venue.id];
  if (override) return override;
  return venue.openingHours || venue.opening_hours || defaultOpeningHours(venue);
}

function expandDayRange(token) {
  const parts = token.toLowerCase().split('-').map((p) => p.trim());
  if (parts.length === 1) {
    return DAY_INDEX[parts[0]] !== undefined ? [DAY_INDEX[parts[0]]] : [];
  }
  const start = DAY_INDEX[parts[0]];
  const end = DAY_INDEX[parts[1]];
  if (start === undefined || end === undefined) return [];
  const days = [];
  let i = start;
  for (let guard = 0; guard < 7; guard += 1) {
    days.push(i);
    if (i === end) break;
    i = (i + 1) % 7;
  }
  return days;
}

function parseTimeToMinutes(value) {
  const m = String(value).trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 24 || min > 59) return null;
  if (h === 24 && min === 0) return 24 * 60;
  return h * 60 + min;
}

function parseRuleChunk(chunk) {
  const cleaned = chunk.trim();
  if (!cleaned) return [];
  const offMatch = cleaned.match(/^([A-Za-z]{2}(?:-[A-Za-z]{2})?(?:,[A-Za-z]{2}(?:-[A-Za-z]{2})?)*)\s+off$/i);
  if (offMatch) {
    const days = offMatch[1].split(',').flatMap(expandDayRange);
    return days.map((day) => ({ day, off: true }));
  }

  const match = cleaned.match(
    /^([A-Za-z]{2}(?:-[A-Za-z]{2})?(?:,[A-Za-z]{2}(?:-[A-Za-z]{2})?)*)\s+(\d{1,2}:\d{2})-(\d{1,2}:\d{2})$/i
  );
  if (!match) return [];
  const days = match[1].split(',').flatMap(expandDayRange);
  const open = parseTimeToMinutes(match[2]);
  const close = parseTimeToMinutes(match[3]);
  if (open === null || close === null) return [];
  return days.map((day) => ({ day, open, close, off: false }));
}

export function parseOpeningHours(spec) {
  if (!spec || typeof spec !== 'string') return [];
  return spec
    .split(';')
    .flatMap((chunk) => parseRuleChunk(chunk))
    .filter(Boolean);
}

function isWithinInterval(minutes, open, close) {
  if (open === close) return true;
  if (close > open) return minutes >= open && minutes < close;
  return minutes >= open || minutes < close;
}

export function isOpenAt(spec, date = new Date()) {
  const rules = parseOpeningHours(spec);
  if (rules.length === 0) return true;

  const day = date.getDay() === 0 ? 6 : date.getDay() - 1;
  const minutes = date.getHours() * 60 + date.getMinutes();
  const prevDay = (day + 6) % 7;

  const todayRules = rules.filter((r) => r.day === day);
  const prevRules = rules.filter((r) => r.day === prevDay && !r.off && r.close <= r.open);

  if (todayRules.some((r) => r.off) && todayRules.every((r) => r.off)) {
    const overnightFromPrev = prevRules.some((r) => minutes < r.close);
    return overnightFromPrev;
  }

  if (todayRules.some((r) => !r.off && isWithinInterval(minutes, r.open, r.close))) {
    return true;
  }

  if (prevRules.some((r) => minutes < r.close)) {
    return true;
  }

  if (todayRules.length === 0 && prevRules.length === 0) {
    return false;
  }

  return false;
}

export function isVenueOpenNow(venue, overrides = null, date = new Date()) {
  return isOpenAt(resolveOpeningHours(venue, overrides), date);
}

export function formatOpeningHoursLabel(spec) {
  if (!spec) return 'Program necunoscut';
  return spec
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .join(' · ');
}

export function suggestEditableTemplate(venue) {
  return resolveOpeningHours(venue);
}

export { DAY_NAMES };
