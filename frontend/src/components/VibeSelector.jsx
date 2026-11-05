import React, { useState, useMemo } from 'react';
import { VIBES_CONFIG, VIBE_CATEGORIES, getVibeConfig } from '../vibesConfig.js';

export default function VibeSelector(props = {}) {
  const {
    selectedVibe,
    onSelectVibe = () => {},
    customVibes = {},
    onAddCustomVibe = () => {}
  } = props || {};
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [isOpen, setIsOpen] = useState(false);

  // Combine official vibes + custom vibes
  const allVibesList = useMemo(() => {
    const list = [];
    // Official
    Object.entries(VIBES_CONFIG).forEach(([key, val]) => {
      list.push({ id: key, ...val, isCustom: false });
    });
    // Custom
    Object.entries(customVibes).forEach(([key, val]) => {
      list.push({ id: key, ...val, isCustom: true, isPending: true });
    });
    return list;
  }, [customVibes]);

  // Filtered by search & category
  const filteredVibes = useMemo(() => {
    const q = search.toLowerCase().trim();
    return allVibesList.filter((item) => {
      if (activeCategory !== 'all') {
        if (activeCategory === 'custom' && !item.isCustom) return false;
        if (activeCategory !== 'custom' && item.category !== activeCategory) return false;
      }
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.desc && item.desc.toLowerCase().includes(q))
      );
    });
  }, [allVibesList, search, activeCategory]);

  const exactMatchExists = allVibesList.some(
    (v) => v.label.toLowerCase() === search.toLowerCase().trim() || v.id === search.toLowerCase().trim()
  );

  const selectedConfig = getVibeConfig(selectedVibe, customVibes);

  const handleCreateNewVibe = () => {
    const raw = search.trim();
    if (!raw) return;

    const id = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    const newVibe = {
      emoji: '🏷️',
      label: raw.charAt(0).toUpperCase() + raw.slice(1),
      category: 'custom',
      color: '#a855f7',
      isPending: true,
      desc: 'Vibe propus de tine (în curs de validare)'
    };

    onAddCustomVibe(id, newVibe);
    onSelectVibe(id);
    setSearch('');
    setIsOpen(false);
  };

  return (
    <div className="vibe-selector-container">
      {/* Trigger Button */}
      <button
        type="button"
        className="vibe-selector-trigger"
        onClick={() => setIsOpen(!isOpen)}
        style={{ borderColor: selectedConfig.color }}
      >
        <div className="trigger-left">
          <span className="trigger-emoji">{selectedConfig.emoji}</span>
          <span className="trigger-label">{selectedConfig.label}</span>
          {selectedConfig.isPending && (
            <span className="pending-pill">⏳ În verificare</span>
          )}
        </div>
        <span className="trigger-arrow">{isOpen ? '▲' : '▼'}</span>
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="vibe-selector-dropdown">
          {/* Search Input */}
          <div className="vibe-dropdown-search">
            <span className="vibe-search-icon">🔍</span>
            <input
              type="text"
              placeholder="Caută sentiment sau vibe (ex: romantic, scary, horror, terrific, sad)..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              autoFocus
            />
            {search && (
              <button
                type="button"
                className="vibe-clear-btn"
                onClick={() => setSearch('')}
              >
                ✕
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div className="vibe-category-pills">
            {VIBE_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`vibe-cat-btn ${activeCategory === cat.id ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Vibes Grid */}
          <div className="vibe-options-grid">
            {filteredVibes.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`vibe-option-btn ${selectedVibe === item.id ? 'selected' : ''}`}
                onClick={() => {
                  onSelectVibe(item.id);
                  setIsOpen(false);
                }}
              >
                <span className="opt-emoji">{item.emoji}</span>
                <div className="opt-meta">
                  <div className="opt-name">
                    {item.label}
                    {item.isPending && <span className="opt-pending-tag">⏳</span>}
                  </div>
                  {item.desc && <div className="opt-desc">{item.desc}</div>}
                </div>
              </button>
            ))}

            {filteredVibes.length === 0 && (
              <div className="no-vibes-found">
                <p>Niciun vibe găsit pentru &ldquo;{search}&rdquo;</p>
              </div>
            )}
          </div>

          {/* Create Custom Vibe Option */}
          {search.trim().length >= 3 && !exactMatchExists && (
            <div className="create-custom-vibe-bar">
              <div className="custom-hint">
                Nu găsești ce simți? Creează un vibe nou:
              </div>
              <button
                type="button"
                className="create-vibe-action-btn"
                onClick={handleCreateNewVibe}
              >
                ➕ Propune &ldquo;{search.trim()}&rdquo; (Trimis spre verificare admin ⏳)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
