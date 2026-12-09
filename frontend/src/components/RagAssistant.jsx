import React, { useState, useRef, useEffect } from 'react';
import { getVibeConfig, formatHalfRating, formatHalfStars } from '../vibesConfig.js';

const STARTER_PROMPTS = [
  { icon: '🍷', label: 'Restaurant fancy & romantic 5★', query: 'Vreau un restaurant fancy și romantic pentru o cină specială, peste 4.5 stele' },
  { icon: '👻', label: 'Ceva horror, gotic sau misterios', query: 'Caut un local horror, scary, gotic sau misterios în Cluj cu recenzii faine' },
  { icon: '☕', label: 'Cafenea de lucrat cu bon verificat', query: 'Recomandă o cafenea liniștită cu cafea de specialitate de lucrat pe laptop, cu bon verificat' },
  { icon: '🌇', label: 'Rooftop sau cocktail bar cu jazz', query: 'Unde pot merge la un rooftop cu priveliște sau cocktail bar cu muzică jazz?' }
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
    onApplyAiFilters = () => {}
  } = props || {};

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [expandedTraceId, setExpandedTraceId] = useState(null);
  const [ragStatus, setRagStatus] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: 'Salut! Sunt **Cluj Vibe AI**, asistentul tău **Gemini + Agentic Hybrid RAG**. Poți vorbi natural cu mine despre **orice** (întrebări generale, cod, idei) sau mă poți întreba de localurile din Cluj (*fancy, horror, gotic, rooftop, cafea de specialitate*) și caut live în cele 398 de localuri și 1000+ recenzii reale!',
      recommendations: [],
      suggestedFollowUps: []
    }
  ]);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 120);
      fetch('/api/rag/status')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => { if (data) setRagStatus(data); })
        .catch(() => {});
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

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
    setIsLoading(true);

    try {
      const res = await fetch('/api/rag/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, topK: 4, history: recentHistory })
      });
      if (!res.ok) throw new Error('Backend RAG indisponibil');
      const data = await res.json();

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
      // Resilient client-side fallback if backend is offline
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
            ? `Am găsit **${recs.length} localuri** potrivite pentru căutarea ta (*mod offline fallback*).`
            : 'Nu am reușit să contactez motorul RAG backend. Pornește serverul Spring Boot pentru căutare vectorială completă!',
          recommendations: recs,
          trace: null,
          suggestedFollowUps: []
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setMessages([messages[0]]);
    setExpandedTraceId(null);
  };

  return (
    <>
      {/* Floating AI Launcher Button */}
      <button
        type="button"
        className={`rag-fab-btn ${isOpen ? 'open' : ''}`}
        onClick={onToggle}
        title="Deschide Cluj Vibe AI — Asistent RAG (Ctrl+K)"
      >
        <span className="rag-fab-sparkle">✨</span>
        <span className="rag-fab-label">Vibe AI</span>
        <span className="rag-fab-kbd">Ctrl+K</span>
      </button>

      {/* Slide-Over RAG Assistant Drawer */}
      {isOpen && (
        <div className="rag-drawer-panel" role="dialog" aria-label="Cluj Vibe AI Asistent RAG">
          {/* Header */}
          <div className="rag-drawer-header">
            <div className="rag-header-left">
              <div className="rag-avatar-orb">✨</div>
              <div>
                <div className="rag-title-row">
                  <h3>Cluj Vibe AI</h3>
                  <span className="rag-badge-live">RAG LIVE</span>
                </div>
                <p className="rag-subtitle">
                  {ragStatus
                    ? `${ragStatus.indexedVenues} localuri • ${ragStatus.indexedReviews} recenzii • ${ragStatus.geminiConfigured ? 'Gemini LLM' : 'Vector Engine'}`
                    : 'Hybrid TF-IDF Cosine + Vibe Ontology'}
                </p>
              </div>
            </div>

            <div className="rag-header-actions">
              <button
                type="button"
                className="rag-icon-btn"
                onClick={handleReset}
                title="Conversație nouă"
              >
                ↺
              </button>
              <button
                type="button"
                className="rag-icon-btn"
                onClick={onClose}
                title="Închide (Esc)"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Messages Stream */}
          <div className="rag-messages-body" ref={scrollRef}>
            {messages.map((msg, idx) => {
              const isLatest = idx === messages.length - 1;
              const traceOpen = expandedTraceId === msg.id;

              return (
                <div key={msg.id} className={`rag-message-row ${msg.role}`}>
                  <div className={`rag-bubble ${msg.role}`}>
                    {renderFormattedText(msg.text)}

                    {/* Action bar to sync detected filters with the map */}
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
                          🎯 Aplică pe hartă
                        </button>
                      </div>
                    )}

                    {/* Retrieved Venue Recommendation Cards */}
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
                                    — {rec.highlightedAuthor}
                                    {rec.highlightedTrusted && <span className="quote-trusted">🛡️ Verificat</span>}
                                  </span>
                                </div>
                              )}

                              <div className="rag-rec-actions">
                                <button
                                  type="button"
                                  className="rag-act-btn map"
                                  onClick={() => onSelectVenue(venueObj)}
                                >
                                  📍 Vezi pe hartă
                                </button>
                                <button
                                  type="button"
                                  className="rag-act-btn reviews"
                                  onClick={() => onOpenPinBoard(venueObj, 'board')}
                                >
                                  📌 Recenzii
                                </button>
                                <button
                                  type="button"
                                  className="rag-act-btn reserve"
                                  onClick={() => onOpenReservation(venueObj)}
                                >
                                  📅 Rezervă
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Expandable RAG Pipeline Trace (X-Ray Inspector) */}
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
                            {msg.trace.extractedKeywords?.length > 0 && (
                              <div className="trace-kv"><span>Tokeni:</span><code>{msg.trace.extractedKeywords.join(', ')}</code></div>
                            )}
                            {msg.recommendations?.length > 0 && (
                              <div className="trace-scores-table">
                                <div className="ts-head">
                                  <span>Local</span><span>Cosine</span><span>Vibe</span><span>Review</span>
                                </div>
                                {msg.recommendations.map((r) => (
                                  <div key={r.venueId} className="ts-row">
                                    <span className="ts-name">{r.name}</span>
                                    <span>{r.cosineScore}</span>
                                    <span>{r.vibeScore}</span>
                                    <span>{r.reviewScore}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Contextual Follow-Up Chips */}
                    {isLatest && msg.suggestedFollowUps && msg.suggestedFollowUps.length > 0 && (
                      <div className="rag-followups-row">
                        {msg.suggestedFollowUps.map((fu, fIdx) => (
                          <button
                            key={fIdx}
                            type="button"
                            className="rag-followup-chip"
                            onClick={() => handleSend(fu)}
                          >
                            {fu} →
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Starter Prompts (shown when only welcome message exists) */}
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
                  <span className="rag-loading-text">
                    {ragStatus?.geminiConfigured ? 'Gemini gândește & verifică datele...' : 'Caut vectorial prin localuri & recenzii...'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Input Composer */}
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
        </div>
      )}
    </>
  );
}
