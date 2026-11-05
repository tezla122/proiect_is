import React from 'react';
import { calculateVibeBreakdown, getVibeConfig } from '../vibesConfig.js';

export default function VibeBar(props = {}) {
  const { vibeVotes = {}, customVibes = {}, compact = false } = props || {};
  const breakdown = calculateVibeBreakdown(vibeVotes, customVibes);

  if (breakdown.topVibes.length === 0) {
    return (
      <div className="vibe-breakdown-wrap empty">
        <span className="no-votes-text">Fără voturi de vibe încă</span>
      </div>
    );
  }

  const { topVibes, otherPercent, totalVotes } = breakdown;

  return (
    <div className={`vibe-breakdown-wrap ${compact ? 'compact' : ''}`}>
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
            className="vibe-bar-segment other-segment"
            style={{
              width: `${otherPercent}%`,
              backgroundColor: '#475569'
            }}
            title={`Alte vibe-uri: ${otherPercent}%`}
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
          <span className="vibe-pill-item other-pill">
            <span className="vibe-pill-name">Altele</span>
            <strong className="vibe-pill-pct">{otherPercent}%</strong>
          </span>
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
