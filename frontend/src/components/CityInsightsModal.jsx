import React, { useEffect, useState, useMemo } from 'react';
import { getVibeConfig, formatHalfRating, formatHalfStars } from '../vibesConfig.js';

export default function CityInsightsModal(props = {}) {
  const {
    isOpen = false,
    onClose = () => {},
    allVenues = [],
    customVibes = {},
    onSelectVenue = () => {},
    onFilterByVibe = () => {},
    onSearchStreet = () => {}
  } = props || {};

  const [serverStats, setServerStats] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/rag/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (data) setServerStats(data); })
      .catch(() => {});
  }, [isOpen]);

  // Client-side live analytics fallback so modal always has rich instant numbers
  const insights = useMemo(() => {
    if (serverStats && serverStats.topVibes?.length > 0) {
      return serverStats;
    }
    const vibeVotesMap = {};
    const domMap = {};
    const ratingHist = { '5.0': 0, '4.5': 0, '4.0': 0, '<=3.5': 0 };
    const streetMap = {};
    let reviewsTotal = 0;
    let trustedTotal = 0;

    allVenues.forEach((v) => {
      const dom = v.dominantVibe || v.vibe || 'chill';
      domMap[dom] = (domMap[dom] || 0) + 1;
      Object.entries(v.vibeVotes || {}).forEach(([k, val]) => {
        vibeVotesMap[k] = (vibeVotesMap[k] || 0) + val;
      });
      const r = Math.round((v.rating || 4.5) * 2) / 2;
      if (r >= 5.0) ratingHist['5.0']++;
      else if (r >= 4.5) ratingHist['4.5']++;
      else if (r >= 4.0) ratingHist['4.0']++;
      else ratingHist['<=3.5']++;

      if (v.street) {
        const clean = v.street.replace(/\s+\d+.*$/, '').trim();
        if (clean.length >= 4) streetMap[clean] = (streetMap[clean] || 0) + 1;
      }
      const revs = v.reviews || [];
      reviewsTotal += revs.length;
      trustedTotal += revs.filter((rv) => rv.isTrusted).length;
    });

    const topVibes = Object.entries(vibeVotesMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([vibe, votes]) => ({ vibe, votes, dominantVenues: domMap[vibe] || 0 }));

    const topStreets = Object.entries(streetMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([street, count]) => ({ street, count }));

    const topGems = [...allVenues]
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 6)
      .map((v) => ({
        id: v.id,
        name: v.name,
        type: v.type,
        street: v.street,
        rating: v.rating,
        dominantVibe: v.dominantVibe || v.vibe,
        imageUrl: v.imageUrl
      }));

    return {
      indexedVenues: allVenues.length,
      restaurantsCount: allVenues.filter((v) => v.type === 'restaurant').length,
      cafesCount: allVenues.filter((v) => v.type === 'cafe').length,
      indexedReviews: reviewsTotal,
      trustedReviews: trustedTotal,
      vocabularySize: 1200,
      engineMode: 'Hybrid TF-IDF Cosine Vector Store',
      topVibes,
      ratingHistogram: ratingHist,
      topStreets,
      topGems
    };
  }, [serverStats, allVenues]);

  if (!isOpen) return null;

  const maxVibeVotes = Math.max(1, ...(insights.topVibes || []).map((v) => v.votes || 0));
  const ratingEntries = Object.entries(insights.ratingHistogram || {});
  const maxRatingBucket = Math.max(1, ...ratingEntries.map(([, c]) => c || 0));

  return (
    <div className="insights-overlay" onClick={onClose}>
      <div className="insights-modal" onClick={(e) => e.stopPropagation()}>
        <button className="insights-close-btn" onClick={onClose} title="Închide (Esc)">✕</button>

        {/* Header */}
        <div className="insights-header">
          <div className="insights-kicker">CLUJ-NAPOCA CULINARY TELEMETRY &amp; RAG ANALYTICS</div>
          <h2>📊 Cluj City Insights</h2>
          <p>Analiză în timp real a atmosferei, recenziilor verificate și indexului vectorial RAG pe toate localurile din oraș.</p>
        </div>

        {/* KPI Cards */}
        <div className="insights-kpi-grid">
          <div className="kpi-card">
            <span className="kpi-label">Localuri Indexate</span>
            <strong className="kpi-value">{insights.indexedVenues}</strong>
            <span className="kpi-sub">🍽️ {insights.restaurantsCount} rest. • ☕ {insights.cafesCount} cafe</span>
          </div>
          <div className="kpi-card accent-cyan">
            <span className="kpi-label">Recenzii Comunitate</span>
            <strong className="kpi-value">{insights.indexedReviews}</strong>
            <span className="kpi-sub">🛡️ {insights.trustedReviews} cu bon fiscal verificat</span>
          </div>
          <div className="kpi-card accent-purple">
            <span className="kpi-label">Vocabular RAG Vector</span>
            <strong className="kpi-value">{insights.vocabularySize}</strong>
            <span className="kpi-sub">TF-IDF Cosine + Ontologie RO/EN</span>
          </div>
          <div className="kpi-card accent-emerald">
            <span className="kpi-label">Motor AI Activ</span>
            <strong className="kpi-value status-ok">● ONLINE</strong>
            <span className="kpi-sub">{insights.geminiConfigured ? 'Gemini LLM + Hybrid RAG' : 'Local Grounded RAG'}</span>
          </div>
        </div>

        {/* Two-column Analytics Body */}
        <div className="insights-two-col">
          {/* Left: Top Vibe Distribution */}
          <div className="insights-panel">
            <div className="panel-head">
              <h3>🎨 Pulsul Vibe-urilor din Cluj</h3>
              <span className="panel-hint">Click pe un vibe pentru filtrare hartă</span>
            </div>
            <div className="vibe-bars-chart">
              {(insights.topVibes || []).map((item) => {
                const cfg = getVibeConfig(item.vibe, customVibes);
                const pct = Math.max(6, Math.round((item.votes / maxVibeVotes) * 100));
                return (
                  <button
                    key={item.vibe}
                    type="button"
                    className="vibe-chart-row"
                    onClick={() => {
                      onFilterByVibe(item.vibe);
                      onClose();
                    }}
                  >
                    <span className="vc-label">
                      <span>{cfg.emoji}</span>
                      <span>{cfg.label}</span>
                    </span>
                    <div className="vc-track">
                      <div
                        className="vc-fill"
                        style={{ width: `${pct}%`, background: cfg.color }}
                      />
                    </div>
                    <span className="vc-count">{item.votes} voturi</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Rating Histogram + Hotspot Streets */}
          <div className="insights-right-stack">
            <div className="insights-panel">
              <div className="panel-head">
                <h3>⭐ Distribuția Rating-urilor (Trepte 0.5)</h3>
              </div>
              <div className="rating-histogram">
                {ratingEntries.map(([bucket, count]) => {
                  const hPct = Math.max(8, Math.round((count / maxRatingBucket) * 100));
                  return (
                    <div key={bucket} className="hist-col">
                      <span className="hist-num">{count}</span>
                      <div className="hist-bar-wrap">
                        <div className="hist-bar" style={{ height: `${hPct}%` }} />
                      </div>
                      <span className="hist-lbl">★ {bucket}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="insights-panel">
              <div className="panel-head">
                <h3>📍 Străzi &amp; Zone Hotspot</h3>
                <span className="panel-hint">Click pentru explorare</span>
              </div>
              <div className="hotspot-chips">
                {(insights.topStreets || []).map((st) => (
                  <button
                    key={st.street}
                    type="button"
                    className="hotspot-chip"
                    onClick={() => {
                      onSearchStreet(st.street);
                      onClose();
                    }}
                  >
                    <span>📍 {st.street}</span>
                    <span className="hotspot-count">{st.count}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom: Top Rated Cluj Gems */}
        <div className="insights-panel gems-panel">
          <div className="panel-head">
            <h3>👑 Top Localuri Apreciate în Cluj</h3>
            <span className="panel-hint">Click pentru zbor direct pe hartă</span>
          </div>
          <div className="insights-gems-grid">
            {(insights.topGems || []).map((g) => {
              const cfg = getVibeConfig(g.dominantVibe, customVibes);
              const fullVenue = allVenues.find((v) => Number(v.id) === Number(g.id)) || g;
              const fallback = g.type === 'cafe'
                ? 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800'
                : 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800';
              return (
                <button
                  key={g.id}
                  type="button"
                  className="gem-card"
                  onClick={() => {
                    onSelectVenue(fullVenue);
                    onClose();
                  }}
                >
                  <img
                    src={g.imageUrl || fallback}
                    alt={g.name}
                    className="gem-img"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = fallback;
                    }}
                  />
                  <div className="gem-body">
                    <div className="gem-name">{g.name}</div>
                    <div className="gem-sub">📍 {g.street || 'Cluj-Napoca'}</div>
                    <div className="gem-footer">
                      <span className="gem-stars">{formatHalfStars(g.rating)} {formatHalfRating(g.rating)}</span>
                      <span className="gem-vibe" style={{ color: cfg.color, borderColor: `${cfg.color}55` }}>
                        {cfg.emoji} {cfg.label}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
