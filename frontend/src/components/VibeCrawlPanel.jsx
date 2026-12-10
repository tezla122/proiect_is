import React, { useEffect, useMemo, useState } from 'react';
import {
  VIBE_CRAWL_SCENARIOS,
  generateVibeCrawl,
  fetchPedestrianRoute,
  formatWalkDistance,
  formatWalkDuration
} from '../utils/vibeCrawl.js';
import { getVibeConfig, formatHalfRating } from '../vibesConfig.js';
import {
  resolveOpeningHours,
  isVenueOpenNow,
  saveOpeningHoursOverride,
  loadOpeningHoursOverrides
} from '../utils/openingHours.js';

const CLUJ_CENTER = { lat: 46.7690, lng: 23.5898 };

export default function VibeCrawlPanel(props = {}) {
  const {
    isOpen = false,
    onClose = () => {},
    venues = [],
    customVibes = {},
    openNowOnly = false,
    onCrawlReady = () => {},
    onClearCrawl = () => {},
    onSelectVenue = () => {},
    onHoursUpdated = () => {}
  } = props;

  const [scenarioId, setScenarioId] = useState(VIBE_CRAWL_SCENARIOS[0].id);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [editingVenueId, setEditingVenueId] = useState(null);
  const [editHoursDraft, setEditHoursDraft] = useState('');
  const [overrides, setOverrides] = useState(() => loadOpeningHoursOverrides());

  const scenario = useMemo(
    () => VIBE_CRAWL_SCENARIOS.find((s) => s.id === scenarioId) || VIBE_CRAWL_SCENARIOS[0],
    [scenarioId]
  );

  const pool = useMemo(() => {
    if (!openNowOnly) return venues;
    return venues.filter((v) => isVenueOpenNow(v, overrides));
  }, [venues, openNowOnly, overrides]);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
  }, [isOpen, scenarioId]);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    setLoading(true);
    setError('');
    try {
      const picks = generateVibeCrawl(pool.length ? pool : venues, scenario, CLUJ_CENTER);
      if (picks.length < 2) {
        setError('Nu am găsit destule localuri pentru acest scenariu.');
        setResult(null);
        onClearCrawl();
        return;
      }

      const stops = picks.map((p) => p.venue);
      const route = await fetchPedestrianRoute(stops);
      const payload = {
        scenario,
        stops: picks,
        distance: route.distance,
        duration: route.duration,
        source: route.source,
        feature: route.feature
      };
      setResult(payload);
      onCrawlReady(payload);
    } catch {
      setError('Ruta nu a putut fi generată. Încearcă din nou.');
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setResult(null);
    setError('');
    onClearCrawl();
  };

  const startEditHours = (venue) => {
    setEditingVenueId(venue.id);
    setEditHoursDraft(resolveOpeningHours(venue, overrides));
  };

  const saveHours = (venueId) => {
    const next = saveOpeningHoursOverride(venueId, editHoursDraft);
    setOverrides(next);
    setEditingVenueId(null);
    onHoursUpdated(next);
  };

  return (
    <div className="vibe-crawl-panel">
      <div className="vibe-crawl-header">
        <div>
          <h3>🗺️ Vibe Crawl</h3>
          <p>Generator de trasee pietonale prin Cluj</p>
        </div>
        <button type="button" className="vibe-crawl-close" onClick={onClose} aria-label="Închide">
          ✕
        </button>
      </div>

      <div className="vibe-crawl-scenarios">
        {VIBE_CRAWL_SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`vibe-crawl-scenario ${scenarioId === s.id ? 'active' : ''}`}
            onClick={() => setScenarioId(s.id)}
          >
            <span className="vibe-crawl-scenario-emoji">{s.emoji}</span>
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      <div className="vibe-crawl-actions">
        <button
          type="button"
          className="vibe-crawl-primary"
          onClick={handleGenerate}
          disabled={loading}
        >
          {loading ? 'Calculez ruta…' : 'Propune 3 localuri'}
        </button>
        {result && (
          <button type="button" className="vibe-crawl-ghost" onClick={handleClear}>
            Șterge traseul
          </button>
        )}
      </div>

      {error && <div className="vibe-crawl-error">{error}</div>}

      {result && (
        <div className="vibe-crawl-result">
          <div className="vibe-crawl-stats">
            <div>
              <strong>{formatWalkDistance(result.distance)}</strong>
              <span>distanță</span>
            </div>
            <div>
              <strong>{formatWalkDuration(result.duration)}</strong>
              <span>mers pe jos</span>
            </div>
            <div>
              <strong>{result.stops.length}</strong>
              <span>stopuri</span>
            </div>
          </div>

          <ol className="vibe-crawl-stops">
            {result.stops.map(({ step, venue }, index) => {
              const vibe = getVibeConfig(venue.dominantVibe || venue.vibe, customVibes);
              const open = isVenueOpenNow(venue, overrides);
              const hours = resolveOpeningHours(venue, overrides);
              return (
                <li key={`${venue.id}-${step.key}`} className="vibe-crawl-stop">
                  <button
                    type="button"
                    className="vibe-crawl-stop-main"
                    onClick={() => onSelectVenue(venue)}
                  >
                    <span className="vibe-crawl-stop-index">{index + 1}</span>
                    <span className="vibe-crawl-stop-body">
                      <span className="vibe-crawl-stop-step">{step.label}</span>
                      <strong>{venue.name}</strong>
                      <span className="vibe-crawl-stop-meta">
                        {vibe.emoji} {vibe.label} · ★ {formatHalfRating(venue.rating)}
                        <span className={`vibe-crawl-open-pill ${open ? 'open' : 'closed'}`}>
                          {open ? 'Deschis' : 'Închis'}
                        </span>
                      </span>
                    </span>
                  </button>

                  {editingVenueId === venue.id ? (
                    <div className="vibe-crawl-hours-edit">
                      <input
                        value={editHoursDraft}
                        onChange={(e) => setEditHoursDraft(e.target.value)}
                        placeholder="Mo-Su 10:00-22:00"
                      />
                      <button type="button" onClick={() => saveHours(venue.id)}>Salvează</button>
                      <button type="button" onClick={() => setEditingVenueId(null)}>Anulează</button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="vibe-crawl-hours-btn"
                      onClick={() => startEditHours(venue)}
                      title="Editează program (fallback OSM)"
                    >
                      🕒 {hours}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
