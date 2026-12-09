/**
 * Comprehensive dictionary of 40+ vibes, sentiments, and moods
 */
export const VIBES_CONFIG = {
  // ── Ambianță & Dining ──
  romantic:     { emoji: '🕯️', label: 'Romantic',     category: 'ambiance', color: '#f43f5e', desc: 'Date night & lumânări' },
  cozy:         { emoji: '🧸', label: 'Cozy',         category: 'ambiance', color: '#fb923c', desc: 'Călduros & fotolii moi' },
  chill:        { emoji: '😌', label: 'Chill',        category: 'ambiance', color: '#38bdf8', desc: 'Relaxat & lejer' },
  terrace:      { emoji: '🌿', label: 'Terasă',       category: 'ambiance', color: '#10b981', desc: 'Grădină de vară & aer liber' },
  luxury:       { emoji: '💎', label: 'Fine Dining',  category: 'ambiance', color: '#eab308', desc: 'Meniu degustare & somelier' },
  aesthetic:    { emoji: '📸', label: 'Aesthetic',    category: 'ambiance', color: '#ec4899', desc: 'Instagrammable & design pastel' },
  specialty:    { emoji: '☕', label: 'Specialty Coffee', category: 'dining', color: '#06b6d4', desc: 'Origini alese & V60' },
  fastcasual:   { emoji: '⚡', label: 'Street Food',  category: 'dining', color: '#ef4444', desc: 'Rapid, burger & pizza' },
  healthy:      { emoji: '🥗', label: 'Healthy & Bio',category: 'dining', color: '#84cc16', desc: 'Vegetarian & organic' },
  business:     { emoji: '💼', label: 'Business',     category: 'ambiance', color: '#3b82f6', desc: 'Întâlniri & laptop-friendly' },
  family:       { emoji: '👨‍👩‍👧', label: 'Family',       category: 'ambiance', color: '#14b8a6', desc: 'Meniu copii & spațios' },
  traditional:  { emoji: '🍲', label: 'Tradițional',  category: 'dining', color: '#b45309', desc: 'Bucate ca la mama acasă' },
  historic:     { emoji: '🏰', label: 'Boem & Istoric', category: 'ambiance', color: '#d97706', desc: 'Clădire de epocă din Clujul vechi' },
  study:        { emoji: '📚', label: 'Study Spot',   category: 'ambiance', color: '#a855f7', desc: 'Liniște & Wi-Fi rapid' },
  petfriendly:  { emoji: '🐾', label: 'Pet Friendly', category: 'ambiance', color: '#f59e0b', desc: 'Căței bineveniți' },
  artsy:        { emoji: '🎨', label: 'Artsy',        category: 'ambiance', color: '#db2777', desc: 'Expoziții & cafenea culturală' },
  lively:       { emoji: '✨', label: 'Lively',       category: 'nightlife', color: '#f97316', desc: 'Atmosferă vibrantă, socializare & energie' },

  // ── Nightlife & Evenimente ──
  party:        { emoji: '🪩', label: 'Party',        category: 'nightlife', color: '#8b5cf6', desc: 'Dans, cocktails & DJ' },
  cocktail:     { emoji: '🍸', label: 'Cocktail Bar', category: 'nightlife', color: '#6366f1', desc: 'Mixologie & băuturi artizanale' },
  underground:  { emoji: '🕶️', label: 'Underground',  category: 'nightlife', color: '#64748b', desc: 'Subsol, grunge & indie' },
  jazzy:        { emoji: '🎷', label: 'Jazzy & Live', category: 'nightlife', color: '#d97706', desc: 'Concerte acustice & jazz' },
  rooftop:      { emoji: '🌇', label: 'Rooftop',      category: 'nightlife', color: '#f97316', desc: 'Priveliște panoramică peste oraș' },
  karaoke:      { emoji: '🎤', label: 'Karaoke',      category: 'nightlife', color: '#ec4899', desc: 'Microfon deschis & distracție' },

  // ── Sentimente & Moods (Horror, Scary, Terrific, Sad, etc.) ──
  terrific:     { emoji: '🤩', label: 'Terrific',     category: 'mood', color: '#10b981', desc: 'Formidabil, uimitor, de neuitat' },
  scary:        { emoji: '👻', label: 'Scary',        category: 'mood', color: '#7c3aed', desc: 'Înfricoșător, misterios, bântuit' },
  horror:       { emoji: '🩸', label: 'Horror',       category: 'mood', color: '#991b1b', desc: 'Tematică gotică, macabră, escape' },
  sad:          { emoji: '🌧️', label: 'Sad & Rainy',  category: 'mood', color: '#475569', desc: 'Melancolic, ploios, loc de gândit' },
  mysterious:   { emoji: '🕵️', label: 'Mysterious',   category: 'mood', color: '#334155', desc: 'Intrare secretă, speakeasy, obscur' },
  euphoric:     { emoji: '✨', label: 'Euphoric',     category: 'mood', color: '#ec4899', desc: 'Extaz, lumină, fericire pură' },
  hyped:        { emoji: '🚀', label: 'Hyped',        category: 'mood', color: '#06b6d4', desc: 'Viral, cozi mari, senzația momentului' },
  wild:         { emoji: '🦁', label: 'Wild',         category: 'mood', color: '#ea580c', desc: 'Haos plăcut, neconvențional' },
  peaceful:     { emoji: '🧘', label: 'Peaceful',     category: 'mood', color: '#059669', desc: 'Zen, liniște totală, deconectare' },
  dramatic:     { emoji: '🎬', label: 'Dramatic',     category: 'mood', color: '#701a75', desc: 'Teatral, lumini dramatice, poveste' },
  gothic:       { emoji: '🦇', label: 'Gothic',       category: 'mood', color: '#18181b', desc: 'Cărămidă veche, candelabre & decor întunecat' },
  nostalgic:    { emoji: '📻', label: 'Nostalgic',    category: 'mood', color: '#b45309', desc: 'Retro, muzică pe vinil, amintiri' },
  intense:      { emoji: '🔥', label: 'Intense',      category: 'mood', color: '#dc2626', desc: 'Pasiune culinară, arome iuți, foc' },
  dreamy:       { emoji: '🌙', label: 'Dreamy',       category: 'mood', color: '#6366f1', desc: 'Oniric, basm, luminițe calde' },
  funny:        { emoji: '🤡', label: 'Funny',        category: 'mood', color: '#f59e0b', desc: 'Stand-up, jocuri de societate & râs' },
  quirky:       { emoji: '🎭', label: 'Quirky',       category: 'mood', color: '#d946ef', desc: 'Ciudat, excentric, original' },
  chaotic:      { emoji: '🌪️', label: 'Chaotic',      category: 'mood', color: '#e11d48', desc: 'Spontan, gălăgios, viu' }
};

export const VIBE_CATEGORIES = [
  { id: 'all', label: 'Toate Categoriile' },
  { id: 'ambiance', label: 'Ambianță & Decor' },
  { id: 'dining', label: 'Specific & Gust' },
  { id: 'nightlife', label: 'Nightlife & Muzică' },
  { id: 'mood', label: 'Sentimente & Moods' },
  { id: 'custom', label: 'Propuși de Comunitate ⏳' }
];

export const NOTE_COLORS = {
  yellow: { bg: '#fef9c3', border: '#facc15', text: '#713f12', pin: '#dc2626' },
  pink:   { bg: '#fce7f3', border: '#f472b6', text: '#831843', pin: '#2563eb' },
  green:  { bg: '#dcfce7', border: '#86efac', text: '#14532d', pin: '#eab308' },
  blue:   { bg: '#e0f2fe', border: '#7dd3fc', text: '#0c4a6e', pin: '#16a34a' },
  purple: { bg: '#f3e8ff', border: '#d8b4fe', text: '#581c87', pin: '#d97706' },
  orange: { bg: '#ffedd5', border: '#fdba74', text: '#7c2d12', pin: '#9333ea' }
};

/**
 * Helper to retrieve vibe metadata, including support for custom/unverified user vibes
 */
export function getVibeConfig(vibeKey, customVibes = {}) {
  if (!vibeKey) return { emoji: '✨', label: 'Special', color: '#38bdf8', category: 'ambiance' };
  const key = vibeKey.toLowerCase().trim();

  if (VIBES_CONFIG[key]) {
    return VIBES_CONFIG[key];
  }

  if (customVibes && customVibes[key]) {
    return customVibes[key];
  }

  // Fallback for custom user created vibes
  return {
    emoji: '🏷️',
    label: vibeKey.charAt(0).toUpperCase() + vibeKey.slice(1),
    color: '#94a3b8',
    category: 'custom',
    isPending: true,
    desc: 'Vibe propus de comunitate (în verificare)'
  };
}

/**
 * Formats rating to integer or half-step (1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5)
 */
export function formatHalfRating(val) {
  if (val === null || val === undefined || isNaN(val)) return '4.5';
  const num = Number(val);
  const rounded = Math.round(num * 2) / 2;
  const clamped = Math.max(1, Math.min(5, rounded));
  return clamped % 1 === 0 ? clamped.toString() : clamped.toFixed(1);
}

export function formatHalfStars(val) {
  const num = Number(formatHalfRating(val));
  const full = Math.floor(num);
  const half = num % 1 >= 0.5 ? '½' : '';
  return '★'.repeat(full) + half;
}

/**
 * Calculates top 3 vibes + "Altele" percentages, ensuring exact 100% total
 */
export function calculateVibeBreakdown(vibeVotes = {}, customVibes = {}) {
  const entries = Object.entries(vibeVotes).filter(([_, count]) => count > 0);

  if (entries.length === 0) {
    return {
      topVibes: [],
      dominantVibe: 'chill',
      otherPercent: 0,
      otherVotes: 0,
      otherVibes: [],
      totalVotes: 0
    };
  }

  // Sort descending by vote count
  entries.sort((a, b) => b[1] - a[1]);
  const totalVotes = entries.reduce((acc, [_, count]) => acc + count, 0);

  // Take top 3
  const top3 = entries.slice(0, 3);
  const remaining = entries.slice(3);

  let allocatedPercent = 0;
  const topVibes = top3.map(([vibeId, count]) => {
    const rawPercent = Math.round((count / totalVotes) * 100);
    allocatedPercent += rawPercent;
    const cfg = getVibeConfig(vibeId, customVibes);
    return {
      vibe: vibeId,
      votes: count,
      percent: rawPercent,
      emoji: cfg.emoji,
      label: cfg.label,
      color: cfg.color,
      isPending: cfg.isPending || false
    };
  });

  const otherVotes = remaining.reduce((acc, [_, count]) => acc + count, 0);
  let otherPercent = otherVotes > 0 ? Math.max(0, 100 - allocatedPercent) : 0;

  // Exact 100% normalization
  const currentTotal = topVibes.reduce((acc, v) => acc + v.percent, 0) + otherPercent;
  if (currentTotal !== 100 && topVibes.length > 0) {
    topVibes[0].percent += (100 - currentTotal);
  }

  // Detailed breakdown of remaining other vibes for popover / hover
  const otherVibes = remaining.map(([vibeId, count]) => {
    const rawPercent = Math.round((count / totalVotes) * 100);
    const cfg = getVibeConfig(vibeId, customVibes);
    return {
      vibe: vibeId,
      votes: count,
      percent: rawPercent,
      emoji: cfg.emoji,
      label: cfg.label,
      color: cfg.color,
      desc: cfg.desc
    };
  });

  return {
    topVibes,
    dominantVibe: topVibes[0]?.vibe || 'chill',
    dominantColor: topVibes[0]?.color || '#38bdf8',
    dominantEmoji: topVibes[0]?.emoji || '✨',
    otherPercent,
    otherVotes,
    otherVibes,
    totalVotes
  };
}
