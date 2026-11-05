import React, { useState, useMemo } from 'react';
import VenueCard from './VenueCard.jsx';
import { VIBES_CONFIG, VIBE_CATEGORIES, getVibeConfig } from '../vibesConfig.js';

export default function Sidebar(props = {}) {
  const {
    venues = [],
    totalCounts = { total: 0, restaurants: 0, cafes: 0 },
    currentFilter = 'all',
    onFilterChange = () => {},
    currentVibeFilter = 'all',
    onVibeFilterChange = () => {},
    searchQuery = '',
    onSearchChange = () => {},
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

  const displayedVenues = venues.slice(0, displayedCount);

  // Trending / Most popular vibes for quick access
  const trendingVibes = [
    'all',
    'romantic',
    'terrace',
    'specialty',
    'luxury',
    'cozy',
    'chill',
    'terrific',
    'party',
    'fastcasual',
    'scary',
    'horror'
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

  const activeVibeConfig = currentVibeFilter !== 'all' ? getVibeConfig(currentVibeFilter, customVibes) : null;

  const handleFilterClick = (filter) => {
    onFilterChange(filter);
    setDisplayedCount(40);
  };

  const handleVibeClick = (vibe) => {
    onVibeFilterChange(vibe);
    setDisplayedCount(40);
    setIsVibeDropdownOpen(false);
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
            type="text"
            className="search-input"
            placeholder="Caută local, stradă, bucătărie sau vibe..."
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

      {/* Modern Vibe Filter Control Bar */}
      <div className="modern-vibe-control-bar">
        <div className="vibe-control-header">
          <span className="vibe-control-title">Filtru Vibe:</span>
          
          {/* Dropdown Toggle Button */}
          <button
            className={`vibe-dropdown-toggle-btn ${currentVibeFilter !== 'all' ? 'has-active' : ''}`}
            onClick={() => setIsVibeDropdownOpen(!isVibeDropdownOpen)}
          >
            {activeVibeConfig ? (
              <>
                <span className="vibe-active-tag">
                  {activeVibeConfig.emoji} {activeVibeConfig.label}
                </span>
                <span
                  className="vibe-active-remove"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleVibeClick('all');
                  }}
                  title="Resetează filtrul"
                >
                  ✕
                </span>
              </>
            ) : (
              <span>Toate Vibe-urile (40+) ▾</span>
            )}
          </button>
        </div>

        {/* Dropdown Popover */}
        {isVibeDropdownOpen && (
          <div className="vibe-filter-popover">
            <div className="popover-search-wrap">
              <input
                type="text"
                placeholder="Caută vibe (romantic, horror, scary, sad, etc.)..."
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

            <div className="popover-vibe-grid">
              <button
                className={`popover-vibe-item ${currentVibeFilter === 'all' ? 'selected' : ''}`}
                onClick={() => handleVibeClick('all')}
              >
                🌈 Toate Vibe-urile
              </button>

              {filteredVibesInDropdown.map((v) => (
                <button
                  key={v.id}
                  className={`popover-vibe-item ${currentVibeFilter === v.id ? 'selected' : ''}`}
                  style={{ borderColor: v.color }}
                  onClick={() => handleVibeClick(v.id)}
                >
                  <span className="pop-emoji">{v.emoji}</span>
                  <span className="pop-label">{v.label}</span>
                  {v.isCustom && <span className="pop-pending">⏳</span>}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Quick Trending Vibe Pills (Without ugly scrollbars) */}
        <div className="trending-vibes-strip">
          {trendingVibes.map((key) => {
            const isAll = key === 'all';
            const cfg = isAll ? { emoji: '✨', label: 'Toate' } : getVibeConfig(key, customVibes);
            const isSelected = currentVibeFilter === key;

            return (
              <button
                key={key}
                className={`trending-vibe-pill ${isSelected ? 'active' : ''}`}
                onClick={() => handleVibeClick(key)}
              >
                {cfg.emoji} {cfg.label}
              </button>
            );
          })}
        </div>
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
                onVibeFilterChange('all');
                onSearchChange('');
              }}
            >
              Resetează filtrele
            </button>
          </div>
        ) : (
          <>
            <div className="list-status-text">
              Se afișează <strong>{displayedVenues.length}</strong> din <strong>{venues.length}</strong> localuri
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
