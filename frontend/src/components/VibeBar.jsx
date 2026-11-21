import React, { useState, useRef, useEffect } from 'react';
import { calculateVibeBreakdown } from '../vibesConfig.js';

export default function VibeBar(props = {}) {
  const { vibeVotes = {}, customVibes = {}, compact = false } = props || {};
  const breakdown = calculateVibeBreakdown(vibeVotes, customVibes);
  const [showOtherPopover, setShowOtherPopover] = useState(false);
  const popoverRef = useRef(null);

  // Close popover when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (popoverRef.current && !popoverRef.current.contains(event.target)) {
        setShowOtherPopover(false);
      }
    }
    if (showOtherPopover) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showOtherPopover]);

  if (breakdown.topVibes.length === 0) {
    return (
      <div className="vibe-breakdown-wrap empty">
        <span className="no-votes-text">Fără voturi de vibe încă</span>
      </div>
    );
  }

  const { topVibes, otherPercent, otherVotes, otherVibes, totalVotes } = breakdown;

  return (
    <div className={`vibe-breakdown-wrap ${compact ? 'compact' : ''}`} ref={popoverRef}>
      {/* Visual Stacked Multi-Color Segment Bar */}
      <div className="vibe-stacked-bar">
        {topVibes.map((item) => (
          <div
            key={item.vibe}
            className="vibe-bar-segment"
            style={{
              width: `${item.percent}%`,
              backgroundColor: item.color
            }}
            title={`${item.label}: ${item.percent}% (${item.votes} voturi)`}
          />
        ))}
        {otherPercent > 0 && (
          <div
            className="vibe-bar-segment other-segment interactive-segment"
            style={{
              width: `${otherPercent}%`,
              backgroundColor: '#475569',
              cursor: 'pointer'
            }}
            title={`Alte vibe-uri: ${otherPercent}% (Apasă sau ține cursorul pentru detalii)`}
            onMouseEnter={() => setShowOtherPopover(true)}
            onClick={(e) => {
              e.stopPropagation();
              setShowOtherPopover((prev) => !prev);
            }}
          />
        )}
      </div>

      {/* Breakdown Percentage Pills */}
      <div className="vibe-pills-row">
        {topVibes.map((item, idx) => (
          <span
            key={item.vibe}
            className={`vibe-pill-item rank-${idx + 1}`}
            style={{ borderColor: item.color }}
          >
            <span className="vibe-pill-emoji">{item.emoji}</span>
            <span className="vibe-pill-name">{item.label}</span>
            <strong className="vibe-pill-pct" style={{ color: item.color }}>
              {item.percent}%
            </strong>
            {item.isPending && (
              <span className="pending-badge" title="În verificare de admin/comunitate">⏳</span>
            )}
          </span>
        ))}

        {otherPercent > 0 && (
          <div className="other-pill-wrapper">
            <button
              type="button"
              className={`vibe-pill-item other-pill interactive ${showOtherPopover ? 'active' : ''}`}
              title="Apasă sau ține cursorul pentru a vedea celelalte vibe-uri votate"
              onMouseEnter={() => setShowOtherPopover(true)}
              onClick={(e) => {
                e.stopPropagation();
                setShowOtherPopover((prev) => !prev);
              }}
            >
              <span className="vibe-pill-name">Altele</span>
              <strong className="vibe-pill-pct">{otherPercent}%</strong>
              <span className="other-pill-hint">▾</span>
            </button>

            {/* Interactive Popover with Other Vibes list */}
            {showOtherPopover && (
              <div
                className="other-vibes-popover"
                onMouseEnter={() => setShowOtherPopover(true)}
                onMouseLeave={() => setShowOtherPopover(false)}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="popover-title-row">
                  <span className="popover-title">
                    ✨ Alte vibe-uri votate ({otherVotes} {otherVotes === 1 ? 'vot' : 'voturi'}):
                  </span>
                  <button
                    type="button"
                    className="popover-close-btn"
                    onClick={() => setShowOtherPopover(false)}
                  >
                    ✕
                  </button>
                </div>

                <div className="other-vibes-scroll-list">
                  {otherVibes && otherVibes.length > 0 ? (
                    otherVibes.map((ov) => (
                      <div key={ov.vibe} className="other-vibe-item-row">
                        <span className="ov-emoji">{ov.emoji}</span>
                        <div className="ov-info">
                          <span className="ov-label">{ov.label}</span>
                          {ov.desc && <span className="ov-desc">{ov.desc}</span>}
                        </div>
                        <div className="ov-meta">
                          <span className="ov-votes">{ov.votes} voturi</span>
                          <span className="ov-pct" style={{ color: ov.color || '#38bdf8' }}>
                            {ov.percent}%
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="no-other-vibes">Nu există alte vibe-uri votate.</div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {!compact && totalVotes > 0 && (
        <div className="vibe-votes-footnote">
          Total voturi de vibe: <strong>{totalVotes}</strong>
        </div>
      )}
    </div>
  );
}
