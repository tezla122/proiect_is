import React from 'react';
import { VIBES_CONFIG } from '../vibesConfig.js';

export default function VenueCard({
  venue,
  onSelect,
  onOpenPinBoard,
  onOpenReservation,
  isFavorite = false,
  onToggleFavorite = () => {}
}) {
  const reviews = venue.reviews || [];
  const vibesList = venue.vibes && venue.vibes.length > 0 ? venue.vibes : [venue.vibe || 'chill'];

  const stars = '★'.repeat(Math.floor(venue.rating || 4)) +
                ((venue.rating || 4) % 1 >= 0.5 ? '½' : '');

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
    e.stopPropagation();
    onToggleFavorite(venue.id);
  };

  return (
    <div className="venue-card" onClick={handleCardClick}>
      {/* Thumbnail + Header */}
      <div className="venue-card-img-wrap">
        <img
          src={venue.imageUrl}
          alt={venue.name}
          className="venue-card-img"
          loading="lazy"
        />
        <div className="card-img-overlay">
          <span className={`type-tag-small type-${venue.type}`}>
            {venue.type === 'restaurant' ? '🍽️ Rest.' : '☕ Cafe'}
          </span>

          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <span className="card-rating-badge">{stars} {venue.rating}</span>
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
          <div className="street-text">📍 {venue.street}</div>
        )}

        <div className="card-vibes-row">
          {vibesList.map((v) => {
            const cfg = VIBES_CONFIG[v] || { emoji: '✨', label: v, color: '#94a3b8' };
            return (
              <span key={v} className="vibe-tag-badge" style={{ borderColor: cfg.color, color: cfg.color }}>
                {cfg.emoji} {cfg.label}
              </span>
            );
          })}
        </div>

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
