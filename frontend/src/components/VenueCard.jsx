import React from 'react';
import VibeBar from './VibeBar.jsx';
import { calculateVibeBreakdown, getVibeConfig, formatHalfRating } from '../vibesConfig.js';

export default function VenueCard(props = {}) {
  const {
    venue,
    onSelect = () => {},
    onOpenPinBoard = () => {},
    onOpenReservation = () => {},
    onCompare = null,
    isFavorite = false,
    onToggleFavorite = () => {},
    customVibes = {}
  } = props || {};

  if (!venue) return null;
  const reviews = venue.reviews || [];
  const votes = venue.vibeVotes || {};
  const dominant = calculateVibeBreakdown(votes, customVibes).topVibes[0];
  const vibe = dominant || (venue.vibe && getVibeConfig(venue.vibe, customVibes));
  const favoriteAction = isFavorite ? 'Elimină din favorite' : 'Adaugă la favorite';

  return (
    <article className="venue-card">
      <div className="venue-result-head">
        <div className="venue-thumbnail" aria-hidden="true">
          {venue.name?.trim().charAt(0)}
          {venue.imageUrl && (
            <img
              key={venue.imageUrl}
              src={venue.imageUrl}
              alt=""
              loading="lazy"
              onError={(e) => {
                e.currentTarget.hidden = true;
              }}
            />
          )}
        </div>
        <div className="venue-identity">
          <div className="venue-meta">
            <span>{venue.type === 'restaurant' ? 'Restaurant' : 'Cafenea'}</span>
            {Number(venue.rating) > 0 && (
              <span className="venue-score" aria-label={`Rating ${formatHalfRating(venue.rating)} din 5`}>
                ★ {formatHalfRating(venue.rating)}
              </span>
            )}
          </div>
          <h3>
            <button
              type="button"
              className="venue-select"
              onClick={() => onSelect(venue)}
              title="Arată pe hartă"
            >
              {venue.name}
            </button>
          </h3>
          {venue.street && <p className="venue-location">{venue.street}</p>}
          {venue.cuisine && <p className="venue-cuisine">{venue.cuisine}</p>}
        </div>
        <button
          type="button"
          className="venue-save"
          aria-label={`${favoriteAction}: ${venue.name}`}
          title={favoriteAction}
          aria-pressed={isFavorite}
          onClick={() => onToggleFavorite(venue.id)}
        >
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill={isFavorite ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth="1.7"
            aria-hidden="true"
          >
            <path d="M12 20.5 4 13A5.2 5.2 0 0 1 12 6.4 5.2 5.2 0 0 1 20 13Z" strokeLinejoin="round" />
          </svg>
        </button>
      </div>

      {dominant ? (
        <details className="venue-votes">
          <summary>
            Vibe: {dominant.label} · {dominant.percent}%
          </summary>
          <VibeBar vibeVotes={votes} customVibes={customVibes} compact />
        </details>
      ) : (
        <p className="venue-location">{vibe ? `Vibe: ${vibe.label}` : 'Fără voturi de vibe încă'}</p>
      )}
      {venue.review && <blockquote className="review-snippet">„{venue.review}”</blockquote>}

      <div className="venue-actions">
        <button type="button" onClick={() => onOpenPinBoard(venue, 'board')}>
          Recenzii ({reviews.length})
        </button>
        {typeof onCompare === 'function' && (
          <button type="button" className="venue-compare" onClick={() => onCompare(venue)} title="Pune localul în comparatorul A vs. B">
            Compară
          </button>
        )}
        <button type="button" className="venue-book" onClick={() => onOpenReservation(venue)}>
          Rezervă masă
        </button>
      </div>
    </article>
  );
}
