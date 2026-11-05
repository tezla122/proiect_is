import React, { useState } from 'react';
import { VIBES_CONFIG } from '../vibesConfig.js';

export default function Legend(props = {}) {
  const {
    activeVibeFilter = 'all',
    onSelectVibeFilter = () => {},
    venues = []
  } = props || {};
  const [isExpanded, setIsExpanded] = useState(false);

  // Calculate most frequent dominant vibes on the map
  const dominantCounts = {};
  venues.forEach((v) => {
    const dom = v.dominantVibe || v.vibe || 'chill';
    dominantCounts[dom] = (dominantCounts[dom] || 0) + 1;
  });

  const sortedDominants = Object.entries(dominantCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8); // Top 8 visible

  return (
    <div className={`dynamic-legend-pill ${isExpanded ? 'expanded' : ''}`}>
      <div className="legend-pill-header" onClick={() => setIsExpanded(!isExpanded)}>
        <span className="legend-palette-icon">🎨</span>
        <span className="legend-title">
          {activeVibeFilter === 'all'
            ? 'Culori Pin-uri: Vibe Dominant'
            : `Filtru activ: ${VIBES_CONFIG[activeVibeFilter]?.emoji || '✨'} ${VIBES_CONFIG[activeVibeFilter]?.label || activeVibeFilter}`}
        </span>
        <button className="legend-toggle-chevron">
          {isExpanded ? '▼' : '▲'}
        </button>
      </div>

      {isExpanded && (
        <div className="legend-expanded-body">
          <p className="legend-hint">
            Fiecare pin are culoarea vibe-ului său cel mai votat. Apasă pe un vibe pentru a filtra harta:
          </p>

          <div className="legend-vibe-chips">
            <button
              className={`legend-chip ${activeVibeFilter === 'all' ? 'active' : ''}`}
              onClick={() => onSelectVibeFilter('all')}
            >
              🌈 Toate ({venues.length})
            </button>

            {sortedDominants.map(([vibeKey, count]) => {
              const cfg = VIBES_CONFIG[vibeKey] || { emoji: '🏷️', label: vibeKey, color: '#38bdf8' };
              const isSelected = activeVibeFilter === vibeKey;

              return (
                <button
                  key={vibeKey}
                  className={`legend-chip ${isSelected ? 'active' : ''}`}
                  style={{
                    borderColor: cfg.color,
                    color: isSelected ? '#ffffff' : cfg.color,
                    backgroundColor: isSelected ? cfg.color : `${cfg.color}18`
                  }}
                  onClick={() => onSelectVibeFilter(isSelected ? 'all' : vibeKey)}
                >
                  <span className="legend-dot" style={{ backgroundColor: cfg.color }} />
                  {cfg.emoji} {cfg.label} ({count})
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
