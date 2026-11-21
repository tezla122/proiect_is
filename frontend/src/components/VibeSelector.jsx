import React, { useState, useMemo } from 'react';
import { VIBES_CONFIG, VIBE_CATEGORIES, getVibeConfig } from '../vibesConfig.js';

export default function VibeSelector(props = {}) {
  const {
    selectedVibe,
    selectedVibes,
    onSelectVibe = () => {},
    onSelectVibes = () => {},
    maxVibes = 3,
    customVibes = {},
    onAddCustomVibe = () => {}
  } = props || {};

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [isOpen, setIsOpen] = useState(false);
  const [limitNotice, setLimitNotice] = useState('');

  // Active list of selected vibes (supports multi-select up to maxVibes)
  const currentSelectedList = useMemo(() => {
    if (Array.isArray(selectedVibes) && selectedVibes.length > 0) {
      return selectedVibes;
    }
    if (selectedVibe) {
      return [selectedVibe];
    }
    return ['chill'];
  }, [selectedVibes, selectedVibe]);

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

  const handleToggleVibe = (vibeId) => {
    setLimitNotice('');
    const isSelected = currentSelectedList.includes(vibeId);

    if (isSelected) {
      // Don't allow deselecting the last remaining vibe (keep at least 1)
      if (currentSelectedList.length <= 1) {
        setLimitNotice('Trebuie să alegi cel puțin un vibe pentru recenzie.');
        return;
      }
      const updated = currentSelectedList.filter((id) => id !== vibeId);
      onSelectVibes(updated);
      onSelectVibe(updated[0]);
    } else {
      if (currentSelectedList.length >= maxVibes) {
        setLimitNotice(`Poți selecta maxim ${maxVibes} vibe-uri! Deselectează unul pentru a alege altul.`);
        return;
      }
      const updated = [...currentSelectedList, vibeId];
      onSelectVibes(updated);
      onSelectVibe(updated[0]);
    }
  };

  const handleRemoveVibe = (e, vibeId) => {
    e.stopPropagation();
    if (currentSelectedList.length <= 1) {
      setLimitNotice('Trebuie să alegi cel puțin un vibe.');
      return;
    }
    const updated = currentSelectedList.filter((id) => id !== vibeId);
    onSelectVibes(updated);
    onSelectVibe(updated[0]);
  };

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
    handleToggleVibe(id);
    setSearch('');
  };

  const primaryConfig = getVibeConfig(currentSelectedList[0], customVibes);

  return (
    <div className="vibe-selector-container">
      {/* Trigger Button with Selected Chips */}
      <div
        className="vibe-selector-trigger multi-trigger"
        onClick={() => setIsOpen(!isOpen)}
        style={{ borderColor: primaryConfig.color }}
      >
        <div className="trigger-multi-content">
          <div className="trigger-chips-list">
            {currentSelectedList.map((id) => {
              const cfg = getVibeConfig(id, customVibes);
              return (
                <span key={id} className="selected-vibe-tag-pill" style={{ borderColor: cfg.color }}>
                  <span className="pill-emoji">{cfg.emoji}</span>
                  <span className="pill-text">{cfg.label}</span>
                  <button
                    type="button"
                    className="pill-remove-btn"
                    onClick={(e) => handleRemoveVibe(e, id)}
                    title="Elimină vibe"
                  >
                    ✕
                  </button>
                </span>
              );
            })}
          </div>
          <span className="trigger-badge-count">
            {currentSelectedList.length}/{maxVibes} vibe-uri
          </span>
        </div>
        <span className="trigger-arrow">{isOpen ? '▲' : '▼'}</span>
      </div>

      {/* Helper caption */}
      <div className="vibe-selector-caption">
        Poți alege până la 3 vibe-uri reprezentative pentru experiența ta ({currentSelectedList.length}/{maxVibes} selectate).
      </div>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="vibe-selector-dropdown">
          {limitNotice && (
            <div className="vibe-limit-warning-banner">
              ⚠️ {limitNotice}
            </div>
          )}

          {/* Search Input */}
          <div className="vibe-dropdown-search">
            <span className="vibe-search-icon">🔍</span>
            <input
              type="text"
              placeholder="Caută sentiment sau vibe (ex: romantic, cozy, chill, specialty)..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setLimitNotice('');
              }}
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
            {filteredVibes.map((item) => {
              const isSelected = currentSelectedList.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`vibe-option-btn ${isSelected ? 'selected' : ''}`}
                  onClick={() => handleToggleVibe(item.id)}
                >
                  <span className="opt-emoji">{item.emoji}</span>
                  <div className="opt-meta">
                    <div className="opt-name">
                      {item.label}
                      {isSelected && <span className="opt-checkmark"> ✓</span>}
                      {item.isPending && <span className="opt-pending-tag">⏳</span>}
                    </div>
                    {item.desc && <div className="opt-desc">{item.desc}</div>}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Suggest Custom Vibe Section */}
          {search && !exactMatchExists && (
            <div className="custom-vibe-create-section">
              <p>Nu găsești sentimentul căutat?</p>
              <button
                type="button"
                className="create-vibe-btn"
                onClick={handleCreateNewVibe}
              >
                ➕ Propune vibe-ul &ldquo;{search.trim()}&rdquo;
              </button>
            </div>
          )}

          <div className="vibe-dropdown-footer">
            <button
              type="button"
              className="vibe-dropdown-done-btn"
              onClick={() => setIsOpen(false)}
            >
              ✓ Gata ({currentSelectedList.length} selectate)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
