import React, { useState } from 'react';
import VenueCard from './VenueCard.jsx';
import { VIBES_CONFIG } from '../vibesConfig.js';

export default function Sidebar({
  venues,
  totalCounts,
  currentFilter,
  onFilterChange,
  currentVibeFilter,
  onVibeFilterChange,
  searchQuery,
  onSearchChange,
  onSelectVenue,
  onOpenPinBoard,
  onOpenReservation = () => {},
  currentUser = null,
  onToggleFavorite = () => {},
  isCollapsed
}) {
  const [displayedCount, setDisplayedCount] = useState(40);

  const displayedVenues = venues.slice(0, displayedCount);

  const handleFilterClick = (filter) => {
    onFilterChange(filter);
    setDisplayedCount(40);
  };

  const handleVibeClick = (vibe) => {
    onVibeFilterChange(vibe);
    setDisplayedCount(40);
  };

  const handleSearchInput = (e) => {
    onSearchChange(e.target.value);
    setDisplayedCount(40);
  };

  return (
    <div className={`sidebar ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        <h1>📍 Cluj Explorer</h1>
        <p>Restaurante, Cafenele, Vibe-uri &amp; Guest Pin Board</p>
      </div>

      {/* Search Input */}
      <div className="search-box">
        <div className="search-input-wrap">
          <span className="search-icon">🔍</span>
          <input
            type="text"
            className="search-input"
            placeholder="Caută local, stradă, bucătărie, vibe..."
            value={searchQuery}
            onChange={handleSearchInput}
          />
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

      {/* Main Filter Tabs (All / Restaurant / Cafe) */}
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

      {/* Rich Vibe Pills Filter Bar */}
      <div className="vibe-filter-section">
        <div className="vibe-filter-title">Alege Vibe-ul dorit:</div>
        <div className="vibe-scroll-row">
          <button
            className={`vibe-chip ${currentVibeFilter === 'all' ? 'active' : ''}`}
            onClick={() => handleVibeClick('all')}
          >
            ✨ Orice vibe
          </button>
          {Object.entries(VIBES_CONFIG).map(([key, cfg]) => (
            <button
              key={key}
              className={`vibe-chip ${currentVibeFilter === key ? 'active' : ''}`}
              onClick={() => handleVibeClick(key)}
            >
              {cfg.emoji} {cfg.label}
            </button>
          ))}
        </div>
      </div>

      {/* Venue List */}
      <div className="sidebar-content">
        {venues.length === 0 ? (
          <div className="empty-search">
            <p className="empty-icon">🔍</p>
            <p>Nu a fost găsit niciun local care să corespundă criteriilor.</p>
          </div>
        ) : (
          <>
            <div className="list-status-text">
              Se afișează {displayedVenues.length} din {venues.length} localuri
            </div>

            {displayedVenues.map((v) => (
              <VenueCard
                key={v.id}
                venue={v}
                onSelect={onSelectVenue}
                onOpenPinBoard={onOpenPinBoard}
                onOpenReservation={onOpenReservation}
                isFavorite={currentUser?.favorites?.includes(v.id) || false}
                onToggleFavorite={onToggleFavorite}
              />
            ))}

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
