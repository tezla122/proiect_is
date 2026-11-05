import React, { useState } from 'react';
import VibeBar from './VibeBar.jsx';
import VibeSelector from './VibeSelector.jsx';
import { VIBES_CONFIG, NOTE_COLORS, getVibeConfig, calculateVibeBreakdown } from '../vibesConfig.js';

export default function ReviewPinBoard(props = {}) {
  const {
    venue,
    onClose = () => {},
    onAddReview = () => {},
    initialTab = 'board',
    customVibes = {},
    onAddCustomVibe = () => {}
  } = props || {};
  const [activeTab, setActiveTab] = useState(initialTab);
  const [selectedVibeFilter, setSelectedVibeFilter] = useState('all');

  // Form State
  const [author, setAuthor] = useState('');
  const [rating, setRating] = useState(5);
  const [vibe, setVibe] = useState(venue?.dominantVibe || venue?.vibe || 'chill');
  const [comment, setComment] = useState('');
  const [noteColor, setNoteColor] = useState('yellow');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!venue) return null;

  const reviews = venue.reviews || [];
  const breakdown = calculateVibeBreakdown(venue.vibeVotes, customVibes);

  const filteredReviews = selectedVibeFilter === 'all'
    ? reviews
    : reviews.filter((r) => r.vibe === selectedVibeFilter);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!comment.trim()) return;

    setIsSubmitting(true);
    const newRev = {
      id: 'rev-' + Date.now(),
      venueId: venue.id,
      author: author.trim() || 'Oaspete Cluj',
      rating: Number(rating),
      vibe: vibe || 'chill',
      comment: comment.trim(),
      date: 'Chiar acum',
      noteColor: noteColor,
      rotation: Math.floor(Math.random() * 7) - 3
    };

    try {
      await onAddReview(venue.id, newRev);
      setComment('');
      setAuthor('');
      setActiveTab('board');
    } catch (err) {
      console.error('Error adding review:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentColorConfig = NOTE_COLORS[noteColor] || NOTE_COLORS.yellow;
  const currentSelectedVibeConfig = getVibeConfig(vibe, customVibes);

  return (
    <div className="pinboard-overlay" onClick={onClose}>
      <div className="pinboard-modal" onClick={(e) => e.stopPropagation()}>
        
        {/* Banner Header */}
        <div className="pinboard-header">
          <div
            className="pinboard-cover"
            style={{ backgroundImage: `url(${venue.imageUrl})` }}
          >
            <div className="pinboard-cover-overlay">
              <button className="pinboard-close-btn" onClick={onClose} title="Închide">✕</button>
              <div className="pinboard-venue-info">
                <span className="type-badge-pill">
                  {venue.type === 'restaurant' ? '🍽️ Restaurant' : '☕ Cafenea'}
                </span>
                <h2>{venue.name}</h2>
                <p className="pinboard-street">📍 {venue.street} • <em>{venue.cuisine}</em></p>
                <div className="pinboard-rating-row">
                  <span className="stars-glow">★ {venue.rating}</span>
                  <span className="reviews-count">({reviews.length} notițe prinse pe board)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic Vibe Percentages Breakdown Bar in Pinboard Header */}
          <div className="pinboard-vibe-bar-section">
            <div className="vibe-bar-heading">
              <span>Distribuția Vibe-urilor date de clienți (Total: 100%):</span>
            </div>
            <VibeBar vibeVotes={venue.vibeVotes} customVibes={customVibes} compact={false} />
          </div>

          {/* Navigation Tabs */}
          <div className="pinboard-tabs">
            <button
              className={`pinboard-tab-btn ${activeTab === 'board' ? 'active' : ''}`}
              onClick={() => setActiveTab('board')}
            >
              📌 Board Recenzii ({reviews.length})
            </button>
            <button
              className={`pinboard-tab-btn ${activeTab === 'add' ? 'active' : ''}`}
              onClick={() => setActiveTab('add')}
            >
              ✍️ Prinde o Notiță Nouă (Votează Vibe)
            </button>
          </div>
        </div>

        {/* Tab Content: Board */}
        {activeTab === 'board' && (
          <div className="pinboard-body cork-background">
            {/* Filter by Vibe */}
            <div className="pinboard-filter-bar">
              <span className="filter-label">Filtrează notițele:</span>
              <button
                className={`board-filter-chip ${selectedVibeFilter === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedVibeFilter('all')}
              >
                Toate ({reviews.length})
              </button>
              {Object.keys(venue.vibeVotes || {}).map((vk) => {
                const count = reviews.filter((r) => r.vibe === vk).length;
                if (count === 0) return null;
                const cfg = getVibeConfig(vk, customVibes);
                return (
                  <button
                    key={vk}
                    className={`board-filter-chip ${selectedVibeFilter === vk ? 'active' : ''}`}
                    onClick={() => setSelectedVibeFilter(vk)}
                  >
                    {cfg.emoji} {cfg.label} ({count})
                  </button>
                );
              })}
            </div>

            {/* Sticky Notes Cork Board Grid */}
            <div className="sticky-notes-grid">
              {filteredReviews.length === 0 ? (
                <div className="empty-board">
                  <p className="empty-icon">📌</p>
                  <p>Nu există încă recenzii pentru acest filtru.</p>
                  <button className="pin-cta-btn" onClick={() => setActiveTab('add')}>
                    Fii primul care prinde o notiță!
                  </button>
                </div>
              ) : (
                filteredReviews.map((rev) => {
                  const color = NOTE_COLORS[rev.noteColor] || NOTE_COLORS.yellow;
                  const vConfig = getVibeConfig(rev.vibe, customVibes);
                  const rot = rev.rotation || 0;

                  return (
                    <div
                      key={rev.id}
                      className="sticky-note"
                      style={{
                        backgroundColor: color.bg,
                        borderColor: color.border,
                        color: color.text,
                        transform: `rotate(${rot}deg)`
                      }}
                    >
                      {/* Realistic 3D Pushpin */}
                      <div className="pushpin" style={{ backgroundColor: color.pin }} />

                      <div className="note-header">
                        <span className="note-author">{rev.author}</span>
                        <span className="note-date">{rev.date}</span>
                      </div>

                      <div className="note-rating">
                        {'★'.repeat(Math.floor(rev.rating))}
                        <span className="note-rating-num"> {rev.rating}/5</span>
                      </div>

                      <div className="note-vibe-tag">
                        {vConfig.emoji} {vConfig.label}
                        {vConfig.isPending && <span title="Vibe nou propus"> ⏳</span>}
                      </div>

                      <div className="note-comment">
                        &ldquo;{rev.comment}&rdquo;
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Tab Content: Add Review */}
        {activeTab === 'add' && (
          <div className="pinboard-body form-body">
            <div className="add-note-layout">
              {/* Form Side */}
              <form className="add-note-form" onSubmit={handleSubmit}>
                <h3>✍️ Prinde o recenzie pe pin board</h3>
                <p className="form-sub">Vibe-ul pe care îl alegi va influența direct procentajele restaurantului!</p>

                <div className="form-group">
                  <label>Numele tău sau porecla:</label>
                  <input
                    type="text"
                    placeholder="ex: Maria S."
                    value={author}
                    onChange={(e) => setAuthor(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Nota ta (Steluțe):</label>
                  <div className="star-picker">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <span
                        key={s}
                        className={`picker-star ${s <= rating ? 'active' : ''}`}
                        onClick={() => setRating(s)}
                      >
                        ★
                      </span>
                    ))}
                    <span className="rating-val-text">{rating} din 5</span>
                  </div>
                </div>

                {/* Searchable Combobox with 40+ Vibes & Create Custom Option */}
                <div className="form-group">
                  <label>Ce vibe / sentiment descrie experiența ta? (Caută sau creează unul nou):</label>
                  <VibeSelector
                    selectedVibe={vibe}
                    onSelectVibe={setVibe}
                    customVibes={customVibes}
                    onAddCustomVibe={onAddCustomVibe}
                  />
                </div>

                <div className="form-group">
                  <label>Alege culoarea biletului:</label>
                  <div className="color-picker-row">
                    {Object.entries(NOTE_COLORS).map(([cKey, cVal]) => (
                      <button
                        type="button"
                        key={cKey}
                        className={`color-dot-btn ${noteColor === cKey ? 'selected' : ''}`}
                        style={{ backgroundColor: cVal.bg, borderColor: cVal.border }}
                        onClick={() => setNoteColor(cKey)}
                        title={cKey}
                      />
                    ))}
                  </div>
                </div>

                <div className="form-group">
                  <label>Recenzia ta:</label>
                  <textarea
                    rows="4"
                    placeholder="Mâncarea a fost incredibilă, muzica la fix, personalul foarte prietenos..."
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className="submit-pin-btn" disabled={isSubmitting}>
                  {isSubmitting ? 'Se prinde notița & actualizează procentajele...' : '📌 Prinde Recenzia & Votează Vibe'}
                </button>
              </form>

              {/* Live Preview Side */}
              <div className="live-preview-wrap">
                <h4>Previzualizare bilet</h4>
                <div
                  className="sticky-note live-note"
                  style={{
                    backgroundColor: currentColorConfig.bg,
                    borderColor: currentColorConfig.border,
                    color: currentColorConfig.text,
                    transform: 'rotate(-1.5deg)'
                  }}
                >
                  <div className="pushpin" style={{ backgroundColor: currentColorConfig.pin }} />
                  <div className="note-header">
                    <span className="note-author">{author.trim() || 'Numele tău'}</span>
                    <span className="note-date">Acum</span>
                  </div>
                  <div className="note-rating">
                    {'★'.repeat(rating)}
                    <span className="note-rating-num"> {rating}/5</span>
                  </div>
                  <div className="note-vibe-tag">
                    {currentSelectedVibeConfig.emoji} {currentSelectedVibeConfig.label}
                    {currentSelectedVibeConfig.isPending && <span> ⏳</span>}
                  </div>
                  <div className="note-comment">
                    &ldquo;{comment.trim() || 'Scrie câteva cuvinte în stânga pentru a vedea biletul live...'}&rdquo;
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
