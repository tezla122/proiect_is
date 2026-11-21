import React from 'react';
import VibeBar from './VibeBar.jsx';
import { calculateVibeBreakdown, getVibeConfig, formatHalfRating, formatHalfStars } from '../vibesConfig.js';

export default function VenueCard(props = {}) {
  const {
    venue,
    onSelect = () => {},
    onOpenPinBoard = () => {},
    onOpenReservation = () => {},
    isFavorite = false,
    onToggleFavorite = () => {},
    customVibes = {}
  } = props || {};

  if (!venue) return null;
  const reviews = venue.reviews || [];
  const breakdown = calculateVibeBreakdown(venue.vibeVotes, customVibes);
  const dominant = breakdown.topVibes[0] || {
    label: venue.vibe || 'Special',
    emoji: '✨',
    color: '#38bdf8',
    percent: 100
  };

  const stars = formatHalfStars(venue.rating);
  const halfRating = formatHalfRating(venue.rating);

  const handleCardClick = () => {
    onSelect(venue);
  };

  const handlePinBoardClick = (e) => {
    e.stopPropagation();
    onOpenPinBoard(venue, 'board');
  };

  const handleReservationClick = (e) => {
    e.stopPropagation();
    onOpenReservation(venue);
  };

  const handleFavoriteClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    onToggleFavorite(venue.id);
  };

  return (
    <div
      className="venue-card"
      onClick={handleCardClick}
      style={{
        borderLeft: `4px solid ${dominant.color}`
      }}
    >
      {/* Thumbnail + Header */}
      <div className="venue-card-img-wrap">
        <img
          src={venue.imageUrl}
          alt={venue.name}
          className="venue-card-img"
          loading="lazy"
        />
        <div className="card-img-overlay">
          <div className="overlay-left-tags">
            <span className={`type-tag-small type-${venue.type}`}>
              {venue.type === 'restaurant' ? '🍽️ Rest.' : '☕ Cafe'}
            </span>
            <span
              className="dominant-vibe-badge"
              style={{
                backgroundColor: `${dominant.color}25`,
                borderColor: dominant.color,
                color: '#ffffff'
              }}
            >
              {dominant.emoji} {dominant.label} ({dominant.percent}%)
            </span>
          </div>

          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <span className="card-rating-badge">{stars} {halfRating}</span>
            <button
              className={`card-heart-btn ${isFavorite ? 'favorited' : ''}`}
              onClick={handleFavoriteClick}
              title={isFavorite ? 'Elimină din favorite' : 'Adaugă la favorite'}
            >
              {isFavorite ? '❤️' : '🤍'}
            </button>
          </div>
        </div>
      </div>

      <div className="venue-card-info">
        <div className="card-top">
          <h3>{venue.name}</h3>
        </div>

        {venue.street && (
          <div className="street-text">📍 {venue.street} {venue.cuisine ? `• ${venue.cuisine}` : ''}</div>
        )}

        {/* Dynamic Percentage-based Vibe Bar */}
        <VibeBar vibeVotes={venue.vibeVotes} customVibes={customVibes} compact={true} />

        {venue.review && (
          <div className="review-snippet">&ldquo;{venue.review}&rdquo;</div>
        )}

        <div className="card-bottom-actions">
          <button className="card-pinboard-btn" onClick={handlePinBoardClick}>
            📌 Pin Board ({reviews.length})
          </button>
          <button className="card-reserve-btn" onClick={handleReservationClick}>
            📅 Rezervă Masă
          </button>
        </div>
      </div>
    </div>
  );
}
