import React, { useState } from 'react';
import { VIBES_CONFIG } from '../vibesConfig.js';

export default function Legend(props = {}) {
  const {
    activeVibeFilter = 'all',
    activeVibeFilters = [],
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

  const activeList = activeVibeFilters.length > 0 ? activeVibeFilters : (activeVibeFilter !== 'all' ? [activeVibeFilter] : []);

  return (
    <div className={`dynamic-legend-pill ${isExpanded ? 'expanded' : ''}`}>
      <div className="legend-pill-header" onClick={() => setIsExpanded(!isExpanded)}>
        <span className="legend-palette-icon">🎨</span>
        <span className="legend-title">
          {activeList.length === 0
            ? 'Culori Pin-uri: Vibe Dominant'
            : activeList.length === 1
            ? `Filtru activ: ${VIBES_CONFIG[activeList[0]]?.emoji || '✨'} ${VIBES_CONFIG[activeList[0]]?.label || activeList[0]}`
            : `Filtru Vibe (${activeList.length} selectate)`}
        </span>
        <button className="legend-toggle-chevron">
          {isExpanded ? '▼' : '▲'}
        </button>
      </div>

      {isExpanded && (
        <div className="legend-expanded-body">
          <p className="legend-hint">
            Fiecare pin are culoarea vibe-ului său cel mai votat. Poți bifa mai multe vibe-uri pentru a filtra harta:
          </p>

          <div className="legend-vibe-chips">
            <button
              className={`legend-chip ${activeList.length === 0 ? 'active' : ''}`}
              onClick={() => onSelectVibeFilter('all')}
            >
              🌈 Toate ({venues.length})
            </button>

            {sortedDominants.map(([vibeKey, count]) => {
              const cfg = VIBES_CONFIG[vibeKey] || { emoji: '🏷️', label: vibeKey, color: '#38bdf8' };
              const isSelected = activeList.includes(vibeKey);

              return (
                <button
                  key={vibeKey}
                  className={`legend-chip ${isSelected ? 'active' : ''}`}
                  style={{
                    borderColor: cfg.color,
                    color: isSelected ? '#ffffff' : cfg.color,
                    backgroundColor: isSelected ? cfg.color : `${cfg.color}18`
                  }}
                  onClick={() => onSelectVibeFilter(vibeKey)}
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
