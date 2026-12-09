import React, { useState, useMemo, useRef } from 'react';
import VenueCard from './VenueCard.jsx';
import { VIBES_CONFIG, getVibeConfig } from '../vibesConfig.js';

export default function Sidebar(props = {}) {
  const {
    venues = [],
    totalCounts = { total: 0, restaurants: 0, cafes: 0 },
    currentFilter = 'all',
    onFilterChange = () => {},
    currentVibeFilter = 'all',
    currentVibeFilters = [],
    onVibeFilterChange = () => {},
    onToggleVibeFilter = () => {},
    vibeFilterMode = 'any',
    onToggleVibeFilterMode = () => {},
    searchQuery = '',
    onSearchChange = () => {},
    sortBy = 'featured',
    onSortChange = () => {},
    minRatingFilter = 0,
    onMinRatingChange = () => {},
    onSurpriseMe = () => {},
    onSelectVenue = () => {},
    onOpenPinBoard = () => {},
    onOpenReservation = () => {},
    currentUser = null,
    favoriteIds = null,
    onToggleFavorite = () => {},
    customVibes = {},
    isCollapsed = false
  } = props || {};

  const [displayedCount, setDisplayedCount] = useState(40);
  const [isVibeDropdownOpen, setIsVibeDropdownOpen] = useState(false);
  const [vibeSearchText, setVibeSearchText] = useState('');
  const chipsRowRef = useRef(null);
  const searchInputRef = useRef(null);

  React.useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleScrollChips = (direction) => {
    if (chipsRowRef.current) {
      chipsRowRef.current.scrollBy({ left: direction * 180, behavior: 'smooth' });
    }
  };

  const handleWheelScroll = (e) => {
    if (e.deltaY !== 0 && chipsRowRef.current) {
      chipsRowRef.current.scrollLeft += e.deltaY;
    }
  };

  const displayedVenues = venues.slice(0, displayedCount);

  // Active list of vibe filters
  const activeFilters = useMemo(() => {
    if (Array.isArray(currentVibeFilters) && currentVibeFilters.length > 0) {
      return currentVibeFilters;
    }
    if (currentVibeFilter && currentVibeFilter !== 'all') {
      return [currentVibeFilter];
    }
    return [];
  }, [currentVibeFilters, currentVibeFilter]);

  // Trending / Most popular vibes for quick access
  const trendingVibes = [
    'romantic',
    'terrace',
    'specialty',
    'luxury',
    'cozy',
    'chill',
    'terrific',
    'party',
    'fastcasual'
  ];

  // List of all vibes for the filter popover
  const allVibesList = useMemo(() => {
    const list = [];
    Object.entries(VIBES_CONFIG).forEach(([key, val]) => {
      list.push({ id: key, ...val });
    });
    Object.entries(customVibes).forEach(([key, val]) => {
      list.push({ id: key, ...val, isCustom: true });
    });
    return list;
  }, [customVibes]);

  const filteredVibesInDropdown = useMemo(() => {
    const q = vibeSearchText.toLowerCase().trim();
    if (!q) return allVibesList;
    return allVibesList.filter(
      (v) => v.label.toLowerCase().includes(q) || v.id.toLowerCase().includes(q)
    );
  }, [allVibesList, vibeSearchText]);

  const handleFilterClick = (filter) => {
    onFilterChange(filter);
    setDisplayedCount(40);
  };

  const handleVibeToggle = (vibeId) => {
    if (onToggleVibeFilter) {
      onToggleVibeFilter(vibeId);
    } else if (onVibeFilterChange) {
      onVibeFilterChange(vibeId);
    }
    setDisplayedCount(40);
  };

  const handleClearAllVibes = () => {
    if (onToggleVibeFilter) {
      onToggleVibeFilter('all');
    } else if (onVibeFilterChange) {
      onVibeFilterChange('all');
    }
    setDisplayedCount(40);
  };

  const handleSearchInput = (e) => {
    onSearchChange(e.target.value);
    setDisplayedCount(40);
  };

  const handleClearSearch = () => {
    onSearchChange('');
  };

  return (
    <div className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      {/* Header */}
      <div className="sidebar-header">
        <div className="header-brand-row">
          <h1>📍 Cluj Explorer</h1>
          <span className="live-status-dot" title="Localuri actualizate">• Live</span>
        </div>
        <p>Restaurante, Cafenele &amp; Vibe-uri cu Procentaj Live</p>
      </div>

      {/* Unified Search Bar */}
      <div className="search-box">
        <div className="search-input-wrap">
          <span className="search-icon">🔍</span>
          <input
            ref={searchInputRef}
            type="text"
            className="search-input"
            placeholder="Caută local, stradă, bucătărie sau vibe... (/)"
            value={searchQuery}
            onChange={handleSearchInput}
          />
          {searchQuery && (
            <button className="search-clear-btn" onClick={handleClearSearch} title="Șterge">
              ✕
            </button>
          )}
        </div>
      </div>

      {/* Stats Bar */}
      <div className="stats-bar">
        <div className="stat">
          <div className="num">{totalCounts.total}</div>
          <div className="label">Total Localuri</div>
        </div>
        <div className="stat">
          <div className="num">{totalCounts.restaurants}</div>
          <div className="label">Restaurante</div>
        </div>
        <div className="stat">
          <div className="num">{totalCounts.cafes}</div>
          <div className="label">Cafenele</div>
        </div>
      </div>

      {/* Main Filter Tabs (All / Rest / Cafe) */}
      <div className="filter-tabs">
        <button
          className={`filter-tab ${currentFilter === 'all' ? 'active' : ''}`}
          onClick={() => handleFilterClick('all')}
        >
          Toate ({totalCounts.total})
        </button>
        <button
          className={`filter-tab ${currentFilter === 'restaurant' ? 'active' : ''}`}
          onClick={() => handleFilterClick('restaurant')}
        >
          🍽️ Rest. ({totalCounts.restaurants})
        </button>
        <button
          className={`filter-tab ${currentFilter === 'cafe' ? 'active' : ''}`}
          onClick={() => handleFilterClick('cafe')}
        >
          ☕ Cafenele ({totalCounts.cafes})
        </button>
      </div>

      {/* Sleek, Professional Vibe Filter Section */}
      <div className="pro-vibe-filter-section">
        <div className="pro-vibe-header">
          <div className="pro-vibe-title-group">
            <span className="pro-vibe-title">Atmosferă &amp; Vibe</span>
            {activeFilters.length > 0 && (
              <span className="pro-vibe-pill-count">{activeFilters.length}</span>
            )}
          </div>

          <div className="pro-vibe-controls">
            {/* Subtle, minimalist match mode segmented toggle (only when 2+ vibes are active) */}
            {activeFilters.length > 1 && (
              <div className="pro-mode-segmented-control" title="Filtrează localurile după potrivirea vibe-urilor">
                <button
                  type="button"
                  className={`seg-pill ${vibeFilterMode === 'any' ? 'active' : ''}`}
                  onClick={() => vibeFilterMode !== 'any' && onToggleVibeFilterMode()}
                >
                  Oricare
                </button>
                <button
                  type="button"
                  className={`seg-pill ${vibeFilterMode === 'all' ? 'active' : ''}`}
                  onClick={() => vibeFilterMode !== 'all' && onToggleVibeFilterMode()}
                >
                  Toate
                </button>
              </div>
            )}

            {activeFilters.length > 0 && (
              <button
                type="button"
                className="pro-reset-link-btn"
                onClick={handleClearAllVibes}
                title="Șterge filtrele de vibe"
              >
                Resetează
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Smooth Aesthetic Vibe Chips with Arrow Nav & Wheel Scroll */}
        <div className="pro-vibe-chips-carousel">
          <button
            type="button"
            className="vibe-scroll-nav-btn prev"
            onClick={() => handleScrollChips(-1)}
            title="Derulează stânga"
          >
            ‹
          </button>

          <div
            ref={chipsRowRef}
            className="pro-vibe-chips-row"
            onWheel={handleWheelScroll}
          >
            <button
              type="button"
              className={`pro-vibe-chip ${activeFilters.length === 0 ? 'selected' : ''}`}
              onClick={handleClearAllVibes}
            >
              ✨ Toate
            </button>

            {trendingVibes.map((key) => {
              const cfg = getVibeConfig(key, customVibes);
              const isSelected = activeFilters.includes(key);

              return (
                <button
                  key={key}
                  type="button"
                  className={`pro-vibe-chip ${isSelected ? 'selected' : ''}`}
                  style={isSelected ? { borderColor: cfg.color, background: `${cfg.color}25` } : {}}
                  onClick={() => handleVibeToggle(key)}
                >
                  <span>{cfg.emoji}</span>
                  <span>{cfg.label}</span>
                  {isSelected && <span className="pro-chip-x">✕</span>}
                </button>
              );
            })}

            <button
              type="button"
              className={`pro-vibe-chip more-btn ${isVibeDropdownOpen ? 'active' : ''}`}
              onClick={() => setIsVibeDropdownOpen(!isVibeDropdownOpen)}
            >
              <span>+ Mai multe</span>
              <span className="dropdown-chevron">{isVibeDropdownOpen ? '▲' : '▾'}</span>
            </button>
          </div>

          <button
            type="button"
            className="vibe-scroll-nav-btn next"
            onClick={() => handleScrollChips(1)}
            title="Derulează dreapta"
          >
            ›
          </button>
        </div>

        {/* Dropdown Popover */}
        {isVibeDropdownOpen && (
          <div className="vibe-filter-popover pro-popover">
            <div className="popover-search-wrap">
              <input
                type="text"
                placeholder="Caută vibe (ex: romantic, cozy, chill, specialty)..."
                value={vibeSearchText}
                onChange={(e) => setVibeSearchText(e.target.value)}
                autoFocus
              />
              <button
                className="popover-close-btn"
                onClick={() => setIsVibeDropdownOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="popover-controls-row">
              <span className="popover-hint">Selectează unul sau mai multe vibe-uri:</span>
              {activeFilters.length > 0 && (
                <button
                  type="button"
                  className="popover-reset-link"
                  onClick={handleClearAllVibes}
                >
                  Resetează ({activeFilters.length})
                </button>
              )}
            </div>

            <div className="popover-vibe-grid">
              {filteredVibesInDropdown.map((v) => {
                const isSelected = activeFilters.includes(v.id);
                return (
                  <button
                    key={v.id}
                    className={`popover-vibe-item ${isSelected ? 'selected' : ''}`}
                    style={isSelected ? { borderColor: v.color, background: `${v.color}20` } : {}}
                    onClick={() => handleVibeToggle(v.id)}
                  >
                    <span className="pop-emoji">{v.emoji}</span>
                    <span className="pop-label">{v.label}</span>
                    {isSelected && <span className="pop-check">✓</span>}
                    {v.isCustom && <span className="pop-pending">⏳</span>}
                  </button>
                );
              })}
            </div>

            <div className="popover-footer-actions">
              <button
                type="button"
                className="popover-done-btn"
                onClick={() => setIsVibeDropdownOpen(false)}
              >
                Gata
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Venue List */}
      <div className="sidebar-content">
        {venues.length === 0 ? (
          <div className="empty-search">
            <p className="empty-icon">🔍</p>
            <p>Nu a fost găsit niciun local care să corespundă criteriilor.</p>
            <button
              className="reset-filters-btn"
              onClick={() => {
                onFilterChange('all');
                handleClearAllVibes();
                onSearchChange('');
                onMinRatingChange(0);
              }}
            >
              Resetează filtrele
            </button>
          </div>
        ) : (
          <>
            <div className="sidebar-sort-toolbar">
              <div className="list-status-text">
                <strong>{displayedVenues.length}</strong> / <strong>{venues.length}</strong> localuri
              </div>

              <div className="sidebar-sort-actions">
                <button
                  type="button"
                  className={`mini-filter-pill ${minRatingFilter >= 4.5 ? 'active' : ''}`}
                  onClick={() => onMinRatingChange(minRatingFilter >= 4.5 ? 0 : 4.5)}
                  title="Afișează doar localuri cu rating 4.5+"
                >
                  ★ 4.5+
                </button>
                <select
                  className="sidebar-sort-select"
                  value={sortBy}
                  onChange={(e) => onSortChange(e.target.value)}
                  aria-label="Sortează localurile"
                >
                  <option value="featured">Relevanță</option>
                  <option value="rating_desc">Rating ★</option>
                  <option value="votes_desc">Cele mai votate</option>
                  <option value="center_dist">Aproape de centru</option>
                </select>
                <button
                  type="button"
                  className="mini-surprise-btn"
                  onClick={onSurpriseMe}
                  title="Alege aleator un local de top din lista filtrată!"
                >
                  🎲
                </button>
              </div>
            </div>

            {displayedVenues.map((v) => {
              const favList = favoriteIds || currentUser?.favorites || [];
              const isFav = favList.map(Number).includes(Number(v.id));

              return (
                <VenueCard
                  key={v.id}
                  venue={v}
                  onSelect={onSelectVenue}
                  onOpenPinBoard={onOpenPinBoard}
                  onOpenReservation={onOpenReservation}
                  isFavorite={isFav}
                  onToggleFavorite={onToggleFavorite}
                  customVibes={customVibes}
                />
              );
            })}

            {venues.length > displayedCount && (
              <button
                className="load-more-btn"
                onClick={() => setDisplayedCount((prev) => prev + 40)}
              >
                Afișează încă 40 de localuri (mai sunt {venues.length - displayedCount})
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
