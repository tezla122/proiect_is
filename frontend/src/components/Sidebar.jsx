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
  const vibeTriggerRef = useRef(null);
  const searchInputRef = useRef(null);

  React.useEffect(() => {
    if (isCollapsed) return;
    const onKey = (e) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isCollapsed]);

  const closeVibePicker = () => {
    setIsVibeDropdownOpen(false);
    vibeTriggerRef.current?.focus();
  };

  const displayedVenues = venues.slice(0, displayedCount);

  const activeFilters = useMemo(() => {
    if (Array.isArray(currentVibeFilters) && currentVibeFilters.length > 0) {
      return currentVibeFilters;
    }
    if (currentVibeFilter && currentVibeFilter !== 'all') {
      return [currentVibeFilter];
    }
    return [];
  }, [currentVibeFilters, currentVibeFilter]);

  const quickVibes = [...new Set([...activeFilters, 'romantic', 'terrace', 'cozy', 'specialty'])];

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
    return allVibesList.filter((v) => v.label.toLowerCase().includes(q) || v.id.toLowerCase().includes(q));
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
    searchInputRef.current?.focus();
  };

  const resetAllFilters = () => {
    onFilterChange('all');
    handleClearAllVibes();
    onSearchChange('');
    onMinRatingChange(0);
  };

  return (
    <aside
      id="venue-panel"
      className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}
      aria-label="Localuri"
      inert={isCollapsed ? '' : undefined}
    >
      <div className="sidebar-chrome">
        <div className="search-box">
          <div className="search-input-wrap">
            <svg
              className="search-icon"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4.5 4.5" strokeLinecap="round" />
            </svg>
            <input
              ref={searchInputRef}
              type="search"
              className="search-input"
              placeholder="Local, stradă, bucătărie sau vibe"
              value={searchQuery}
              onChange={handleSearchInput}
              aria-label="Caută localuri"
            />
            {searchQuery ? (
              <button
                type="button"
                className="search-clear-btn"
                onClick={handleClearSearch}
                title="Șterge"
                aria-label="Șterge căutarea"
              >
                ×
              </button>
            ) : (
              <kbd aria-hidden="true" className="search-shortcut">
                /
              </kbd>
            )}
          </div>
        </div>

        <div className="filter-tabs" role="group" aria-label="Tip de local">
          {[
            ['all', 'Toate', totalCounts.total],
            ['restaurant', 'Restaurante', totalCounts.restaurants],
            ['cafe', 'Cafenele', totalCounts.cafes]
          ].map(([filter, label, count]) => (
            <button
              type="button"
              key={filter}
              className="filter-tab"
              aria-pressed={currentFilter === filter}
              onClick={() => handleFilterClick(filter)}
            >
              {label} <span className="filter-tab-count">{count}</span>
            </button>
          ))}
        </div>

        <section className="venue-filters" aria-labelledby="venue-filter-title">
          <div className="venue-filter-head">
            <h2 id="venue-filter-title">Atmosferă</h2>
            <div className="venue-filter-head-actions">
              {activeFilters.length > 0 && (
                <button type="button" className="venue-filter-link" onClick={handleClearAllVibes}>
                  Resetează
                </button>
              )}
              <button
                type="button"
                ref={vibeTriggerRef}
                className="venue-filter-link"
                aria-expanded={isVibeDropdownOpen}
                aria-controls="venue-vibe-picker"
                onClick={() => setIsVibeDropdownOpen((open) => !open)}
              >
                Mai multe
              </button>
            </div>
          </div>

          <div className="venue-quick-vibes">
            {quickVibes.map((key) => {
              const cfg = getVibeConfig(key, customVibes);
              return (
                <button
                  key={key}
                  type="button"
                  className="venue-vibe-chip"
                  aria-pressed={activeFilters.includes(key)}
                  onClick={() => handleVibeToggle(key)}
                >
                  <span aria-hidden="true">{cfg.emoji}</span>
                  {cfg.label}
                </button>
              );
            })}
          </div>

          {activeFilters.length > 1 && (
            <div className="venue-match-controls">
              <div className="pro-mode-segmented-control" role="group" aria-label="Potrivire vibe">
                <button
                  type="button"
                  aria-pressed={vibeFilterMode === 'any'}
                  className={`seg-pill ${vibeFilterMode === 'any' ? 'active' : ''}`}
                  onClick={() => vibeFilterMode !== 'any' && onToggleVibeFilterMode()}
                >
                  Oricare
                </button>
                <button
                  type="button"
                  aria-pressed={vibeFilterMode === 'all'}
                  className={`seg-pill ${vibeFilterMode === 'all' ? 'active' : ''}`}
                  onClick={() => vibeFilterMode !== 'all' && onToggleVibeFilterMode()}
                >
                  Toate
                </button>
              </div>
            </div>
          )}

          {isVibeDropdownOpen && (
            <div
              className="venue-picker"
              id="venue-vibe-picker"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  closeVibePicker();
                }
              }}
            >
              <div className="popover-search-wrap">
                <input
                  type="search"
                  placeholder="Caută vibe"
                  value={vibeSearchText}
                  onChange={(e) => setVibeSearchText(e.target.value)}
                  autoFocus
                  aria-label="Caută vibe"
                />
                <button
                  className="popover-close-btn"
                  type="button"
                  onClick={closeVibePicker}
                  aria-label="Închide"
                >
                  ×
                </button>
              </div>

              <div className="popover-vibe-grid">
                {filteredVibesInDropdown.length === 0 && (
                  <p className="venue-location">Niciun vibe găsit.</p>
                )}
                {filteredVibesInDropdown.map((v) => {
                  const isSelected = activeFilters.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      aria-pressed={isSelected}
                      className={`popover-vibe-item ${isSelected ? 'selected' : ''}`}
                      style={isSelected ? { borderColor: v.color, background: `${v.color}20` } : {}}
                      onClick={() => handleVibeToggle(v.id)}
                    >
                      <span className="pop-emoji">{v.emoji}</span>
                      <span className="pop-label">{v.label}</span>
                      {isSelected && <span className="pop-check">✓</span>}
                    </button>
                  );
                })}
              </div>

              <div className="popover-footer-actions">
                <button type="button" className="popover-done-btn" onClick={closeVibePicker}>
                  Gata
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="sidebar-content">
        {venues.length === 0 ? (
          <div className="empty-search">
            <p>Niciun local găsit.</p>
            <button type="button" className="reset-filters-btn" onClick={resetAllFilters}>
              Resetează filtrele
            </button>
          </div>
        ) : (
          <>
            <div className="sidebar-sort-toolbar">
              <h2 className="list-status-text">
                {venues.length} {venues.length === 1 ? 'local' : 'localuri'}
              </h2>

              <div className="sidebar-sort-actions">
                <button
                  type="button"
                  className={`mini-filter-pill ${minRatingFilter >= 4.5 ? 'active' : ''}`}
                  aria-label="Doar rating 4.5+"
                  aria-pressed={minRatingFilter >= 4.5}
                  onClick={() => onMinRatingChange(minRatingFilter >= 4.5 ? 0 : 4.5)}
                  title="Doar rating 4.5+"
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
                  <option value="rating_desc">Rating</option>
                  <option value="votes_desc">Cele mai votate</option>
                  <option value="center_dist">Aproape de centru</option>
                </select>
                <button
                  type="button"
                  className="mini-surprise-btn"
                  onClick={onSurpriseMe}
                  title="Alege un local la întâmplare"
                  aria-label="Alege un local la întâmplare"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M3 6h3c4.5 0 7.5 12 12 12h3m-4-4 4 4-4 4M3 18h3c1.7 0 3.2-1.6 4.6-3.8M14 9.5C15.3 7.4 16.7 6 18 6h3m-4-4 4 4-4 4" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="venue-results">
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
                  type="button"
                  className="load-more-btn"
                  onClick={() => setDisplayedCount((prev) => prev + 40)}
                >
                  Arată încă {Math.min(40, venues.length - displayedCount)}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
