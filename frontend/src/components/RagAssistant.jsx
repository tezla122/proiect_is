import React, { useState, useRef, useEffect, useMemo } from 'react';
import { getVibeConfig, formatHalfRating, formatHalfStars, calculateVibeBreakdown } from '../vibesConfig.js';

const STARTER_PROMPTS = [
  { icon: '🍷', label: 'Restaurant fancy & romantic 5★', query: 'Vreau un restaurant fancy și romantic pentru o cină specială, peste 4.5 stele' },
  { icon: '👻', label: 'Ceva horror, gotic sau misterios', query: 'Caut un local horror, scary, gotic sau misterios în Cluj cu recenzii faine' },
  { icon: '☕', label: 'Cafenea de lucrat cu bon verificat', query: 'Recomandă o cafenea liniștită cu cafea de specialitate de lucrat pe laptop, cu bon verificat' },
  { icon: '🌇', label: 'Rooftop sau cocktail bar cu jazz', query: 'Unde pot merge la un rooftop cu priveliște sau cocktail bar cu muzică jazz?' }
];

const COMPARE_PRESETS = [
  { label: 'Lucru de pe laptop', question: 'Unde e mai bine să lucrez de pe laptop?' },
  { label: 'Date romantic', question: 'Unde e mai potrivit pentru un date romantic?' },
  { label: 'Ieșit cu gașca', question: 'Unde e mai bine să ies cu gașca?' },
  { label: 'Cafea de specialitate', question: 'Unde e mai bună cafeaua de specialitate?' }
];

function renderInlineTokens(line) {
  const tokens = line.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return tokens.map((tok, tIdx) => {
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length >= 2) {
      return <code key={tIdx} className="rag-inline-code">{tok.slice(1, -1)}</code>;
    }
    if (tok.startsWith('**') && tok.endsWith('**') && tok.length >= 4) {
      return <strong key={tIdx}>{tok.slice(2, -2)}</strong>;
    }
    if (tok.startsWith('*') && tok.endsWith('*') && tok.length >= 2) {
      return <em key={tIdx}>{tok.slice(1, -1)}</em>;
    }
    return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
  });
}

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard?.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }).catch(() => {});
  };
  return (
    <div className="rag-code-wrap">
      <div className="rag-code-header">
        <span>{lang || 'code'}</span>
        <button type="button" className="rag-code-copy" onClick={handleCopy}>
          {copied ? '✓ Copiat' : 'Copiază'}
        </button>
      </div>
      <pre className="rag-code-block"><code>{code}</code></pre>
    </div>
  );
}

function renderFormattedText(text) {
  if (!text) return null;
  const segments = text.split(/(```[\w+-]*\n[\s\S]*?```)/g);
  return segments.map((seg, sIdx) => {
    if (seg.startsWith('```') && seg.endsWith('```')) {
      const firstNewline = seg.indexOf('\n');
      const lang = firstNewline > 3 ? seg.slice(3, firstNewline).trim() : '';
      const code = (firstNewline >= 0 ? seg.slice(firstNewline + 1, -3) : seg.slice(3, -3)).replace(/\n$/, '');
      return <CodeBlock key={`cb-${sIdx}`} lang={lang} code={code} />;
    }

    const lines = seg.split('\n').filter((l) => l.trim().length > 0);
    return lines.map((line, lIdx) => {
      const trimmed = line.trim();
      if (/^#{1,4}\s+/.test(trimmed)) {
        return (
          <div key={`h-${sIdx}-${lIdx}`} className="rag-msg-heading">
            {renderInlineTokens(trimmed.replace(/^#{1,4}\s+/, ''))}
          </div>
        );
      }
      if (/^[-*•]\s+/.test(trimmed)) {
        return (
          <div key={`li-${sIdx}-${lIdx}`} className="rag-msg-list-item">
            <span className="rag-list-dot">•</span>
            <span>{renderInlineTokens(trimmed.replace(/^[-*•]\s+/, ''))}</span>
          </div>
        );
      }
      return (
        <p key={`p-${sIdx}-${lIdx}`} className="rag-msg-paragraph">
          {renderInlineTokens(trimmed)}
        </p>
      );
    });
  });
}

function VenueSearchSelect({ label, value, onChange, venues, excludeId }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const selected = venues.find((v) => Number(v.id) === Number(value));

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return venues
      .filter((v) => Number(v.id) !== Number(excludeId))
      .filter((v) => {
        if (!query) return true;
        const blob = `${v.name} ${v.street || ''} ${v.type || ''}`.toLowerCase();
        return blob.includes(query);
      })
      .slice(0, 12);
  }, [venues, q, excludeId]);

  return (
    <div className="rag-compare-select">
      <label>{label}</label>
      <button
        type="button"
        className={`rag-compare-select-btn ${selected ? 'has-value' : ''}`}
        onClick={() => setOpen((o) => !o)}
      >
        {selected ? (
          <span>
            <strong>{selected.name}</strong>
            <em>{selected.street || selected.type}</em>
          </span>
        ) : (
          <span className="placeholder">Caută un local…</span>
        )}
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="rag-compare-dropdown">
          <input
            type="search"
            value={q}
            autoFocus
            placeholder="Tastează nume / stradă…"
            onChange={(e) => setQ(e.target.value)}
          />
          <ul>
            {filtered.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(v.id);
                    setOpen(false);
                    setQ('');
                  }}
                >
                  <strong>{v.name}</strong>
                  <span>{v.type === 'cafe' ? '☕' : '🍽️'} {v.street || 'Cluj'}</span>
                </button>
              </li>
            ))}
            {filtered.length === 0 && <li className="empty">Niciun local găsit</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

const QUESTION_VIBES = [
  { keys: ['laptop', 'lucru', 'lucrat', 'studiu', 'wifi', 'work', 'remote'], vibes: ['study', 'specialty', 'peaceful', 'business', 'quiet'] },
  { keys: ['romantic', 'date', 'intalnire', 'cuplu'], vibes: ['romantic', 'cozy', 'intimate'] },
  { keys: ['gasca', 'prieteni', 'party', 'petrecere', 'iesit'], vibes: ['lively', 'party', 'cocktail', 'jazzy'] },
  { keys: ['cafea', 'coffee', 'espresso', 'brunch', 'breakfast'], vibes: ['specialty', 'cozy', 'chill'] },
  { keys: ['terasa', 'afara', 'rooftop', 'outdoor'], vibes: ['terrace', 'rooftop', 'outdoor'] }
];

function venueTopVibes(venue, customVibes) {
  const breakdown = calculateVibeBreakdown(venue?.vibeVotes || {}, customVibes);
  if (breakdown.topVibes?.length) {
    return breakdown.topVibes.map((tv) => ({
      vibe: tv.vibe,
      label: tv.label,
      percent: tv.percent
    }));
  }
  const key = venue?.dominantVibe || venue?.vibe;
  if (!key) return [];
  const cfg = getVibeConfig(key, customVibes);
  return [{ vibe: key, label: cfg.label, percent: 100 }];
}

function reviewText(review) {
  return (review?.comment || review?.text || '').trim();
}

function questionFit(venue, question, customVibes) {
  const q = (question || '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
  const reviews = venue?.reviews || [];
  const blob = [
    venue?.name,
    venue?.cuisine,
    venue?.dominantVibe,
    venue?.vibe,
    ...(venue?.vibes || []),
    ...reviews.map(reviewText)
  ].join(' ').toLowerCase();
  let score = 0;
  const wanted = new Set();
  QUESTION_VIBES.forEach((rule) => {
    if (rule.keys.some((k) => q.includes(k))) rule.vibes.forEach((v) => wanted.add(v));
  });
  q.split(/[^a-z0-9]+/).filter((w) => w.length >= 4).forEach((w) => {
    if (blob.includes(w)) score += 0.12;
  });
  const votes = venue?.vibeVotes || {};
  const total = Object.values(votes).reduce((s, n) => s + Number(n || 0), 0);
  wanted.forEach((vibe) => {
    const count = Number(votes[vibe] || 0);
    if (total > 0 && count > 0) score += count / total;
    else if (blob.includes(vibe)) score += 0.25;
  });
  if (!q && !wanted.size) score = Number(venue?.rating || 0) / 5;
  return Math.min(1, score);
}

function buildLocalCompare(venueA, venueB, question, customVibes) {
  const sideOf = (venue) => {
    const reviews = venue.reviews || [];
    const trusted = reviews.filter((r) => r.isTrusted || r.trusted).length;
    const quotes = reviews
      .map(reviewText)
      .filter((c) => c.length >= 8)
      .slice(0, 2)
      .map((c) => (c.length > 140 ? `${c.slice(0, 137)}...` : c));
    return {
      venueId: venue.id,
      name: venue.name,
      type: venue.type,
      street: venue.street,
      rating: Number(venue.rating) || 0,
      reviewCount: reviews.length,
      imageUrl: venue.imageUrl,
      dominantVibe: venue.dominantVibe || venue.vibe,
      lat: venue.lat,
      lng: venue.lng,
      verifiedPercent: reviews.length ? Math.round((trusted * 100) / reviews.length) : 0,
      topVibes: venueTopVibes(venue, customVibes),
      relevantQuotes: quotes
    };
  };

  const sideA = sideOf(venueA);
  const sideB = sideOf(venueB);
  const fitA = questionFit(venueA, question, customVibes);
  const fitB = questionFit(venueB, question, customVibes);
  const ratingA = sideA.rating + Math.min(0.4, sideA.reviewCount * 0.02);
  const ratingB = sideB.rating + Math.min(0.4, sideB.reviewCount * 0.02);
  const atmA = (sideA.topVibes[0]?.percent || 30) / 100;
  const atmB = (sideB.topVibes[0]?.percent || 30) / 100;
  const winner = (a, b, eps = 0.05) => (Math.abs(a - b) <= eps ? 'Egal' : a > b ? 'A' : 'B');

  const criteriaBreakdown = [
    {
      criterion: 'Potrivit pentru întrebare',
      winner: winner(fitA, fitB, 0.04),
      scoreA: Math.round(fitA * 1000) / 1000,
      scoreB: Math.round(fitB * 1000) / 1000,
      note: question ? question : 'Fără întrebare — scor după rating'
    },
    {
      criterion: 'Raport rating / recenzii',
      winner: winner(ratingA, ratingB),
      scoreA: ratingA,
      scoreB: ratingB,
      note: `★ ${formatHalfRating(sideA.rating)} (${sideA.reviewCount}) vs ★ ${formatHalfRating(sideB.rating)} (${sideB.reviewCount})`
    },
    {
      criterion: 'Atmosferă',
      winner: winner(atmA, atmB),
      scoreA: atmA,
      scoreB: atmB,
      note: 'Consens pe vibe-ul principal'
    },
    {
      criterion: 'Bonuri verificate',
      winner: winner(sideA.verifiedPercent, sideB.verifiedPercent, 2),
      scoreA: sideA.verifiedPercent / 100,
      scoreB: sideB.verifiedPercent / 100,
      note: `${sideA.verifiedPercent}% vs ${sideB.verifiedPercent}%`
    }
  ];

  const prosOf = (side) => {
    const vibe = side.topVibes[0];
    const items = [
      `★ ${formatHalfRating(side.rating)} din ${side.reviewCount} recenzii`,
      vibe ? `${vibe.label} ${vibe.percent}%` : null,
      side.street || null,
      side.relevantQuotes[0] ? `„${side.relevantQuotes[0]}”` : null
    ];
    return items.filter(Boolean).slice(0, 3);
  };

  let winsA = 0;
  let winsB = 0;
  criteriaBreakdown.forEach((c) => {
    if (c.winner === 'A') winsA += 1;
    if (c.winner === 'B') winsB += 1;
  });
  const leadA = winsA > winsB || (winsA === winsB && sideA.rating >= sideB.rating);
  const winnerSide = leadA ? sideA : sideB;
  const quote = winnerSide.relevantQuotes[0];
  const verdict = `${question ? `Pentru „${question}”, recomand` : 'Pe ansamblu,'} **${winnerSide.name}** (${winsA}-${winsB} pe criterii)${quote ? `. Clienții spun: *„${quote}”*` : ''}.`;

  return {
    summary: `**${sideA.name}** vs **${sideB.name}**: ★ ${formatHalfRating(sideA.rating)} (${sideA.reviewCount} recenzii) vs ★ ${formatHalfRating(sideB.rating)} (${sideB.reviewCount} recenzii).`,
    sideA,
    sideB,
    criteriaBreakdown,
    prosA: prosOf(sideA),
    prosB: prosOf(sideB),
    verdict,
    source: 'LOCAL_SYNTHESIZER',
    trace: { latencyMs: 1 }
  };
}

function CompareResultView({ result, customVibes, onSelectVenue, allVenues }) {
  if (!result) return null;
  const { sideA, sideB, summary, criteriaBreakdown = [], prosA = [], prosB = [], verdict, source, trace } = result;

  const findVenue = (side) => {
    if (!side) return null;
    return allVenues.find((v) => Number(v.id) === Number(side.venueId)) || {
      id: side.venueId,
      name: side.name,
      type: side.type,
      street: side.street,
      rating: side.rating,
      lat: side.lat,
      lng: side.lng,
      imageUrl: side.imageUrl,
      dominantVibe: side.dominantVibe,
      vibeVotes: side.vibeVotes || {}
    };
  };

  const vibeBar = (side) => {
    const top = side?.topVibes || [];
    if (!top.length) return null;
    return (
      <div className="rag-compare-vibe-bars">
        {top.map((tv) => {
          const cfg = getVibeConfig(tv.vibe, customVibes);
          return (
            <div key={tv.vibe} className="rag-compare-vibe-row">
              <span>{cfg.emoji} {tv.label || cfg.label}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${tv.percent || 0}%`, background: cfg.color }} />
              </div>
              <em>{tv.percent || 0}%</em>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="rag-compare-result">
      <div className="rag-compare-summary">{renderFormattedText(summary)}</div>

      <div className="rag-compare-sides">
        {[sideA, sideB].map((side, idx) => {
          if (!side) return null;
          const letter = idx === 0 ? 'A' : 'B';
          const pros = idx === 0 ? prosA : prosB;
          const venueObj = findVenue(side);
          return (
            <div key={letter} className="rag-compare-col">
              <div className="rag-compare-col-head">
                <span className="letter">{letter}</span>
                <div>
                  <h4>{side.name}</h4>
                  <p>★ {formatHalfRating(side.rating)} · {side.reviewCount} recenzii · {side.verifiedPercent}% bon</p>
                </div>
              </div>
              {vibeBar(side)}
              <ul className="rag-compare-pros">
                {pros.map((p, i) => <li key={i}>{p}</li>)}
              </ul>
              <button type="button" className="rag-act-btn map" onClick={() => onSelectVenue(venueObj)}>
                📍 Vezi pe hartă
              </button>
            </div>
          );
        })}
      </div>

      {criteriaBreakdown.length > 0 && (
        <div className="rag-compare-criteria">
          <div className="rag-compare-criteria-title">Câștigător pe criterii</div>
          {criteriaBreakdown.map((c, i) => (
            <div key={i} className="rag-compare-criterion">
              <span className="crit-name">{c.criterion}</span>
              <span className={`crit-winner ${c.winner === 'Egal' ? 'tie' : ''}`}>
                {c.winner === 'A' ? sideA?.name : c.winner === 'B' ? sideB?.name : 'Egal'}
              </span>
              <span className="crit-note">{c.note}</span>
            </div>
          ))}
        </div>
      )}

      <div className="rag-compare-verdict">
        <div className="verdict-label">Verdict</div>
        <div>{renderFormattedText(verdict)}</div>
        <div className="verdict-meta">
          {source === 'GEMINI' ? 'Gemini' : 'Local RAG'} · {trace?.latencyMs || '—'}ms
        </div>
      </div>
    </div>
  );
}

export default function RagAssistant(props = {}) {
  const {
    isOpen = false,
    onToggle = () => {},
    onClose = () => {},
    allVenues = [],
    customVibes = {},
    onSelectVenue = () => {},
    onOpenPinBoard = () => {},
    onOpenReservation = () => {},
    onApplyAiFilters = () => {},
    compareSeed = null,
    onConsumeCompareSeed = () => {},
    onOpenAuth = () => {}
  } = props || {};

  const [mode, setMode] = useState('chat'); // 'chat' | 'compare'
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [expandedTraceId, setExpandedTraceId] = useState(null);
  const [ragStatus, setRagStatus] = useState(null);
  const [weatherCtx, setWeatherCtx] = useState(null);
  const [useContext, setUseContext] = useState(true);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Întreabă-mă despre localurile din Cluj: fancy, horror, gotic, rooftop sau cafea de specialitate. Caut în localuri și recenzii.',
      recommendations: [],
      suggestedFollowUps: []
    }
  ]);

  const [compareA, setCompareA] = useState(null);
  const [compareB, setCompareB] = useState(null);
  const [compareQuestion, setCompareQuestion] = useState('');
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareResult, setCompareResult] = useState(null);
  const [compareError, setCompareError] = useState(null);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const compareSlotsRef = useRef({ a: null, b: null });

  useEffect(() => {
    if (!isOpen) return;
    setTimeout(() => inputRef.current?.focus(), 120);
    fetch('/api/rag/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setRagStatus(data);
          if (data.weatherContext) setWeatherCtx(data.weatherContext);
        }
      })
      .catch(() => {});
    fetch('/api/rag/context')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data) setWeatherCtx(data); })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading, mode, compareResult]);

  const assignCompareSlot = (id, prefer) => {
    const nextId = Number(id);
    const slots = compareSlotsRef.current;
    let nextA = slots.a;
    let nextB = slots.b;
    if (prefer === 'B' || (nextA != null && nextB == null && Number(nextA) !== nextId)) {
      if (Number(nextA) === nextId) nextA = null;
      nextB = nextId;
    } else if (nextA == null || Number(nextB) === nextId) {
      nextA = nextId;
    } else if (nextB == null && Number(nextA) !== nextId) {
      nextB = nextId;
    } else {
      nextA = nextId;
    }
    compareSlotsRef.current = { a: nextA, b: nextB };
    setCompareA(nextA);
    setCompareB(nextB);
    setCompareResult(null);
    setCompareError(null);
    setMode('compare');
  };

  useEffect(() => {
    if (!compareSeed || !compareSeed.venueId) return;
    assignCompareSlot(compareSeed.venueId, compareSeed.slot);
    onConsumeCompareSeed();
  }, [compareSeed]); // eslint-disable-line react-hooks/exhaustive-deps

  const findVenueObject = (rec) => {
    return allVenues.find((v) => Number(v.id) === Number(rec.venueId)) || {
      id: rec.venueId,
      name: rec.name,
      type: rec.type,
      street: rec.street,
      cuisine: rec.cuisine,
      rating: rec.rating,
      lat: rec.lat,
      lng: rec.lng,
      imageUrl: rec.imageUrl,
      dominantVibe: rec.dominantVibe,
      vibe: rec.dominantVibe,
      vibeVotes: rec.vibeVotes || {},
      reviews: []
    };
  };

  // Chat and compare need a logged-in account: the token is read at call time so a fresh login counts
  const authJsonHeaders = () => {
    const token = localStorage.getItem('cluj_auth_token');
    return token
      ? { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
      : null;
  };

  const handleSend = async (customText) => {
    const query = (customText !== undefined ? customText : input).trim();
    if (!query || isLoading) return;

    const userMsg = { id: 'u-' + Date.now(), role: 'user', text: query };
    const recentHistory = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({
        role: m.role,
        text: m.text,
        recommendedVenueIds: (m.recommendations || []).map((r) => r.venueId),
        detectedVibes: m.trace?.detectedVibes || [],
        detectedType: m.trace?.detectedType || null
      }));

    setMessages((prev) => [...prev, userMsg]);
    if (customText === undefined) setInput('');
    const headers = authJsonHeaders();
    if (!headers) {
      setMessages((prev) => [
        ...prev,
        {
          id: 'a-' + Date.now(),
          role: 'assistant',
          text: 'Autentifică-te ca să folosești Cluj Vibe AI.',
          recommendations: [],
          trace: null,
          suggestedFollowUps: []
        }
      ]);
      onOpenAuth();
      return;
    }
    setIsLoading(true);

    try {
      const res = await fetch('/api/rag/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify({ query, topK: 4, history: recentHistory, useContext })
      });
      if ([400, 401, 403, 429].includes(res.status)) {
        // Not logged in, banned, rate limited or query too long: show the server's message, not offline results
        if (res.status === 401) onOpenAuth();
        const err = await res.json().catch(() => ({}));
        setMessages((prev) => [
          ...prev,
          {
            id: 'a-' + Date.now(),
            role: 'assistant',
            text: err.error || 'Cererea nu a putut fi procesată. Încearcă din nou puțin mai târziu.',
            recommendations: [],
            trace: null,
            suggestedFollowUps: []
          }
        ]);
        return;
      }
      if (!res.ok) throw new Error('Backend RAG indisponibil');
      const data = await res.json();

      if (data.trace?.weatherContext) setWeatherCtx(data.trace.weatherContext);

      const aiMsg = {
        id: 'a-' + Date.now(),
        role: 'assistant',
        text: data.answer,
        recommendations: data.recommendations || [],
        trace: data.trace || null,
        suggestedFollowUps: data.suggestedFollowUps || []
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch {
      const q = query.toLowerCase();
      const matches = allVenues
        .filter((v) => {
          const blob = `${v.name} ${v.street || ''} ${v.cuisine || ''} ${v.dominantVibe || ''} ${v.review || ''} ${Object.keys(v.vibeVotes || {}).join(' ')}`.toLowerCase();
          return q.split(/\s+/).some((w) => w.length >= 3 && blob.includes(w));
        })
        .slice(0, 4);

      const recs = matches.map((v) => ({
        venueId: v.id,
        name: v.name,
        type: v.type,
        street: v.street,
        cuisine: v.cuisine,
        rating: v.rating,
        lat: v.lat,
        lng: v.lng,
        imageUrl: v.imageUrl,
        dominantVibe: v.dominantVibe || v.vibe,
        vibeVotes: v.vibeVotes,
        matchPercent: 84,
        cosineScore: 0.42,
        vibeScore: 0.65,
        reviewScore: 0.4,
        contextBoostApplied: 0,
        matchedReasons: [getVibeConfig(v.dominantVibe || v.vibe, customVibes).label, `⭐ Rating ${formatHalfRating(v.rating)}/5`],
        highlightedQuote: v.review || 'Local apreciat din Cluj-Napoca.',
        highlightedAuthor: 'Explorator Cluj',
        highlightedTrusted: false
      }));

      setMessages((prev) => [
        ...prev,
        {
          id: 'a-' + Date.now(),
          role: 'assistant',
          text: recs.length > 0
            ? `Am găsit **${recs.length} localuri** potrivite pentru căutarea ta (*offline*).`
            : 'Nu am reușit să contactez motorul RAG backend. Pornește serverul Spring Boot pentru căutarea completă.',
          recommendations: recs,
          trace: null,
          suggestedFollowUps: []
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCompare = async () => {
    if (!compareA || !compareB || compareLoading) return;
    const headers = authJsonHeaders();
    if (!headers) {
      setCompareResult(null);
      setCompareError('Autentifică-te ca să folosești Cluj Vibe AI.');
      onOpenAuth();
      return;
    }
    setCompareLoading(true);
    setCompareError(null);
    setCompareResult(null);
    const venueA = allVenues.find((v) => Number(v.id) === Number(compareA));
    const venueB = allVenues.find((v) => Number(v.id) === Number(compareB));
    const local = venueA && venueB
      ? buildLocalCompare(venueA, venueB, compareQuestion.trim(), customVibes)
      : null;
    try {
      const res = await fetch('/api/rag/compare', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          venueIdA: Number(compareA),
          venueIdB: Number(compareB),
          question: compareQuestion.trim() || null
        })
      });
      const data = await res.json().catch(() => ({}));
      if ([400, 401, 403, 404, 429].includes(res.status)) {
        if (res.status === 401) onOpenAuth();
        setCompareError(data?.error || 'Comparația a eșuat');
        return;
      }
      if (!res.ok || !data?.sideA || !data?.sideB) {
        if (!local) throw new Error(data?.error || 'Comparația a eșuat');
        setCompareResult(local);
        return;
      }
      setCompareResult(data);
    } catch (err) {
      if (local) setCompareResult(local);
      else setCompareError(err.message || 'Nu am putut compara localurile.');
    } finally {
      setCompareLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([messages[0]]);
    setExpandedTraceId(null);
    setCompareResult(null);
    setCompareError(null);
  };

  const weatherBadge = weatherCtx?.badge || (weatherCtx
    ? `${weatherCtx.weatherEmoji || '☁️'} ${Math.round(weatherCtx.temperatureC)}°C · Mod ${weatherCtx.modeLabel || 'Blând'}`
    : null);

  return (
    <>
      <button
        type="button"
        className={`rag-fab-btn ${isOpen ? 'open' : ''}`}
        onClick={onToggle}
        title="Deschide Cluj Vibe AI (Ctrl+K)"
      >
        <span className="rag-fab-label">Vibe AI</span>
        <span className="rag-fab-kbd">Ctrl+K</span>
      </button>

      {isOpen && (
        <div className="rag-drawer-panel" role="dialog" aria-label="Cluj Vibe AI">
          <div className="rag-drawer-header">
            <div className="rag-header-left">
              <div className="rag-avatar-orb" aria-hidden="true">✨</div>
              <div>
                <div className="rag-title-row">
                  <h3>Cluj Vibe AI</h3>
                  {weatherBadge && useContext && (
                    <span className="rag-weather-badge" title={weatherCtx?.weatherSummaryRo || ''}>
                      {weatherBadge}
                    </span>
                  )}
                </div>
                <p className="rag-subtitle">
                  {ragStatus
                    ? `${ragStatus.indexedVenues} localuri, ${ragStatus.indexedReviews} recenzii`
                    : 'Recomandări localuri Cluj'}
                </p>
              </div>
            </div>

            <div className="rag-header-actions">
              <label className="rag-ctx-toggle" title="Recomandări în funcție de vreme & oră">
                <input
                  type="checkbox"
                  checked={useContext}
                  onChange={(e) => setUseContext(e.target.checked)}
                />
                <span>Context</span>
              </label>
              <button type="button" className="rag-icon-btn" onClick={handleReset} title="Conversație nouă">↺</button>
              <button type="button" className="rag-icon-btn" onClick={onClose} title="Închide (Esc)">✕</button>
            </div>
          </div>

          <div className="rag-mode-tabs">
            <button
              type="button"
              className={mode === 'chat' ? 'active' : ''}
              onClick={() => setMode('chat')}
            >
              💬 Chat
            </button>
            <button
              type="button"
              className={mode === 'compare' ? 'active' : ''}
              onClick={() => setMode('compare')}
            >
              ⚖️ Compară A vs. B
            </button>
          </div>

          {mode === 'chat' ? (
            <>
              <div className="rag-messages-body" ref={scrollRef}>
                {messages.map((msg, idx) => {
                  const isLatest = idx === messages.length - 1;
                  const traceOpen = expandedTraceId === msg.id;

                  return (
                    <div key={msg.id} className={`rag-message-row ${msg.role}`}>
                      <div className={`rag-bubble ${msg.role}`}>
                        {renderFormattedText(msg.text)}

                        {msg.trace && (msg.trace.detectedVibes?.length > 0 || msg.trace.detectedType) && (
                          <div className="rag-filter-sync-bar">
                            <div className="rag-detected-pills">
                              {msg.trace.detectedType && (
                                <span className="rag-intent-chip type">
                                  {msg.trace.detectedType === 'cafe' ? '☕ Cafenea' : '🍽️ Restaurant'}
                                </span>
                              )}
                              {msg.trace.detectedVibes?.map((vb) => {
                                const cfg = getVibeConfig(vb, customVibes);
                                return (
                                  <span
                                    key={vb}
                                    className="rag-intent-chip"
                                    style={{ borderColor: cfg.color, color: cfg.color }}
                                  >
                                    {cfg.emoji} {cfg.label}
                                  </span>
                                );
                              })}
                              {msg.trace.detectedMinRating && (
                                <span className="rag-intent-chip rating">
                                  ★ {msg.trace.detectedMinRating}+
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              className="rag-apply-map-btn"
                              onClick={() => onApplyAiFilters(msg.trace)}
                            >
                              Aplică pe hartă
                            </button>
                          </div>
                        )}

                        {msg.recommendations && msg.recommendations.length > 0 && (
                          <div className="rag-recs-list">
                            {msg.recommendations.map((rec) => {
                              const domCfg = getVibeConfig(rec.dominantVibe, customVibes);
                              const venueObj = findVenueObject(rec);
                              const fallbackImg = rec.type === 'cafe'
                                ? 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800'
                                : 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800';

                              return (
                                <div
                                  key={rec.venueId}
                                  className="rag-rec-card"
                                  style={{ borderLeftColor: domCfg.color }}
                                >
                                  <div className="rag-rec-top">
                                    <img
                                      src={rec.imageUrl || fallbackImg}
                                      alt={rec.name}
                                      className="rag-rec-thumb"
                                      onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = fallbackImg;
                                      }}
                                    />
                                    <div className="rag-rec-info">
                                      <div className="rag-rec-title-row">
                                        <h4>{rec.name}</h4>
                                        <span className="rag-match-pill">{rec.matchPercent}% match</span>
                                      </div>
                                      <div className="rag-rec-meta">
                                        <span className="rag-rec-stars">
                                          {formatHalfStars(rec.rating)} {formatHalfRating(rec.rating)}
                                        </span>
                                        <span>•</span>
                                        <span className="rag-rec-street">📍 {rec.street || 'Cluj-Napoca'}</span>
                                      </div>
                                      <div className="rag-rec-reasons">
                                        {(rec.matchedReasons || []).map((reason, rIdx) => (
                                          <span key={rIdx} className="rag-reason-tag">{reason}</span>
                                        ))}
                                      </div>
                                    </div>
                                  </div>

                                  {rec.highlightedQuote && (
                                    <div className="rag-rec-quote">
                                      <span className="quote-text">&ldquo;{rec.highlightedQuote}&rdquo;</span>
                                      <span className="quote-author">
                                        {rec.highlightedAuthor}
                                        {rec.highlightedTrusted && <span className="quote-trusted">🛡️ Verificat</span>}
                                      </span>
                                    </div>
                                  )}

                                  <div className="rag-rec-actions">
                                    <button type="button" className="rag-act-btn map" onClick={() => onSelectVenue(venueObj)}>
                                      📍 Vezi pe hartă
                                    </button>
                                    <button type="button" className="rag-act-btn reviews" onClick={() => onOpenPinBoard(venueObj, 'board')}>
                                      📌 Recenzii
                                    </button>
                                    <button type="button" className="rag-act-btn reserve" onClick={() => onOpenReservation(venueObj)}>
                                      📅 Rezervă
                                    </button>
                                    <button
                                      type="button"
                                      className="rag-act-btn compare"
                                      onClick={() => assignCompareSlot(rec.venueId)}
                                    >
                                      Compară
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {msg.trace && (
                          <div className="rag-trace-wrap">
                            <button
                              type="button"
                              className="rag-trace-toggle"
                              onClick={() => setExpandedTraceId(traceOpen ? null : msg.id)}
                            >
                              <span>🔬 RAG Trace • {msg.trace.latencyMs}ms • {msg.trace.vocabularySize} vector terms</span>
                              <span>{traceOpen ? '▲' : '▾'}</span>
                            </button>

                            {traceOpen && (
                              <div className="rag-trace-details">
                                <div className="trace-kv"><span>Engine:</span><strong>{msg.trace.engine}</strong></div>
                                {msg.trace.intent && (
                                  <div className="trace-kv"><span>Intent:</span><code>{msg.trace.intent}</code></div>
                                )}
                                <div className="trace-kv"><span>Corpus:</span><strong>{msg.trace.indexedVenues} localuri / {msg.trace.indexedReviews} recenzii</strong></div>
                                {msg.trace.useContext != null && (
                                  <div className="trace-kv"><span>useContext:</span><strong>{String(msg.trace.useContext)}</strong></div>
                                )}
                                {msg.trace.timeSlot && (
                                  <div className="trace-kv"><span>timeSlot:</span><code>{msg.trace.timeSlot}</code></div>
                                )}
                                {msg.trace.weatherContext && (
                                  <div className="trace-kv">
                                    <span>weatherContext:</span>
                                    <code>
                                      {msg.trace.weatherContext.weatherState} · {msg.trace.weatherContext.temperatureC}°C
                                      {msg.trace.weatherContext.fromLiveApi === false ? ' (fallback)' : ''}
                                    </code>
                                  </div>
                                )}
                                {msg.trace.extractedKeywords?.length > 0 && (
                                  <div className="trace-kv"><span>Tokeni:</span><code>{msg.trace.extractedKeywords.join(', ')}</code></div>
                                )}
                                {msg.recommendations?.length > 0 && (
                                  <div className="trace-scores-table">
                                    <div className="ts-head ts-head-ctx">
                                      <span>Local</span><span>Cosine</span><span>Vibe</span><span>Review</span><span>Ctx+</span>
                                    </div>
                                    {msg.recommendations.map((r) => (
                                      <div key={r.venueId} className="ts-row ts-row-ctx">
                                        <span className="ts-name">{r.name}</span>
                                        <span>{r.cosineScore}</span>
                                        <span>{r.vibeScore}</span>
                                        <span>{r.reviewScore}</span>
                                        <span className={r.contextBoostApplied > 0 ? 'ctx-boost' : ''}>
                                          {r.contextBoostApplied != null ? r.contextBoostApplied : '0'}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {isLatest && msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                          <div className="rag-followups-row">
                            {msg.suggestedFollowUps.map((fu, fIdx) => (
                              <button
                                key={fIdx}
                                type="button"
                                className="rag-followup-chip"
                                onClick={() => handleSend(fu)}
                              >
                                {fu}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {messages.length === 1 && !isLoading && (
                  <div className="rag-starters-grid">
                    <div className="rag-starters-title">Încearcă o întrebare rapidă:</div>
                    {STARTER_PROMPTS.map((sp, i) => (
                      <button
                        key={i}
                        type="button"
                        className="rag-starter-card"
                        onClick={() => handleSend(sp.query)}
                      >
                        <span className="starter-icon">{sp.icon}</span>
                        <span className="starter-label">{sp.label}</span>
                      </button>
                    ))}
                  </div>
                )}

                {isLoading && (
                  <div className="rag-message-row assistant">
                    <div className="rag-bubble assistant loading">
                      <div className="rag-typing-dots">
                        <span /><span /><span />
                      </div>
                      <span className="rag-loading-text">Se caută...</span>
                    </div>
                  </div>
                )}
              </div>

              <form
                className="rag-composer"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
              >
                <input
                  ref={inputRef}
                  type="text"
                  className="rag-input"
                  placeholder="Întreabă-mă orice sau caută un local în Cluj (horror, fancy, cafea...)"
                  value={input}
                  maxLength={500}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={isLoading}
                />
                <button
                  type="submit"
                  className="rag-send-btn"
                  disabled={!input.trim() || isLoading}
                  title="Trimite (Enter)"
                >
                  ➤
                </button>
              </form>
            </>
          ) : (
            <div className="rag-compare-panel">
              <div className="rag-compare-selectors">
                <VenueSearchSelect
                  label="Local A"
                  value={compareA}
                  onChange={(id) => {
                    compareSlotsRef.current = { ...compareSlotsRef.current, a: id };
                    setCompareA(id);
                    setCompareResult(null);
                  }}
                  venues={allVenues}
                  excludeId={compareB}
                />
                <VenueSearchSelect
                  label="Local B"
                  value={compareB}
                  onChange={(id) => {
                    compareSlotsRef.current = { ...compareSlotsRef.current, b: id };
                    setCompareB(id);
                    setCompareResult(null);
                  }}
                  venues={allVenues}
                  excludeId={compareA}
                />
              </div>

              <div className="rag-compare-presets">
                {COMPARE_PRESETS.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    className={`rag-followup-chip ${compareQuestion === p.question ? 'active' : ''}`}
                    onClick={() => setCompareQuestion(p.question)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <input
                type="text"
                className="rag-input rag-compare-q"
                placeholder="Întrebare opțională (ex: Unde e mai bine să lucrez de pe laptop?)"
                value={compareQuestion}
                maxLength={300}
                onChange={(e) => setCompareQuestion(e.target.value)}
              />

              <button
                type="button"
                className="rag-compare-run"
                disabled={!compareA || !compareB || compareLoading || Number(compareA) === Number(compareB)}
                onClick={handleCompare}
              >
                {compareLoading ? 'Se compară…' : '⚖️ Compară acum'}
              </button>

              {compareError && <div className="rag-compare-error">{compareError}</div>}

              <div className="rag-compare-scroll">
                <CompareResultView
                  result={compareResult}
                  customVibes={customVibes}
                  onSelectVenue={onSelectVenue}
                  allVenues={allVenues}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
