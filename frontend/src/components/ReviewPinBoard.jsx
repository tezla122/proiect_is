import React, { useState, useMemo, useEffect } from 'react';
import VibeBar from './VibeBar.jsx';
import VibeSelector from './VibeSelector.jsx';
import { VIBES_CONFIG, NOTE_COLORS, getVibeConfig, formatHalfRating, formatHalfStars } from '../vibesConfig.js';

// Interactive Half-Star Rating Picker Component
function InteractiveHalfStarRating({ value, onChange }) {
  const [hoverVal, setHoverVal] = useState(null);

  const displayVal = hoverVal !== null ? hoverVal : value;

  const getRatingLabel = (val) => {
    if (val >= 5.0) return '5.0 Excelent';
    if (val >= 4.5) return '4.5 Foarte bun';
    if (val >= 4.0) return '4.0 Bun';
    if (val >= 3.5) return '3.5 Mulțumitor';
    if (val >= 3.0) return '3.0 Mediu';
    if (val >= 2.5) return '2.5 Sub așteptări';
    if (val >= 2.0) return '2.0 Slab';
    if (val >= 1.5) return '1.5 Foarte slab';
    return '1.0 De evitat';
  };

  const handleMouseMove = (starIdx, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const isLeftHalf = (e.clientX - rect.left) < (rect.width / 2);
    const starVal = isLeftHalf ? starIdx - 0.5 : starIdx;
    setHoverVal(Math.max(1, starVal));
  };

  const handleClick = (starIdx, e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const isLeftHalf = (e.clientX - rect.left) < (rect.width / 2);
    const starVal = isLeftHalf ? starIdx - 0.5 : starIdx;
    onChange(Math.max(1, starVal));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(5, value + 0.5));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(1, value - 0.5));
    }
  };

  return (
    <div className="interactive-star-picker-wrap">
      <div
        className="interactive-stars-row"
        tabIndex={0}
        role="slider"
        aria-label="Alege rating-ul în trepte de jumătate de stea (folosește săgețile stânga/dreapta)"
        aria-valuenow={value}
        aria-valuemin={1}
        aria-valuemax={5}
        onKeyDown={handleKeyDown}
        onMouseLeave={() => setHoverVal(null)}
      >
        {[1, 2, 3, 4, 5].map((starIdx) => {
          const isFull = displayVal >= starIdx;
          const isHalf = displayVal >= starIdx - 0.5 && displayVal < starIdx;

          return (
            <div
              key={starIdx}
              className={`interactive-star-cell ${isFull ? 'full' : isHalf ? 'half' : 'empty'}`}
              onMouseMove={(e) => handleMouseMove(starIdx, e)}
              onClick={(e) => handleClick(starIdx, e)}
              title={`${starIdx - 0.5} sau ${starIdx} stele`}
            >
              <span className="star-bg">★</span>
              {isFull && <span className="star-fg full">★</span>}
              {isHalf && <span className="star-fg half">★</span>}
            </div>
          );
        })}
        <span className="star-numeric-pill">{formatHalfRating(displayVal)}</span>
      </div>

      <div className="interactive-rating-label">
        {getRatingLabel(displayVal)}
      </div>

      {/* Quick click pills for fast selection */}
      <div className="quick-rating-pills">
        {[1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((val) => (
          <button
            type="button"
            key={val}
            className={`quick-pill ${value === val ? 'selected' : ''}`}
            onClick={() => onChange(val)}
          >
            {formatHalfRating(val)}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function ReviewPinBoard(props = {}) {
  const {
    venue,
    onClose = () => {},
    onAddReview = () => {},
    onReviewVoted = () => {},
    initialTab = 'reviews',
    customVibes = {},
    onAddCustomVibe = () => {},
    currentUser = null,
    onOpenAuth = () => {}
  } = props || {};

  // Clean top-level tab: 'reviews' | 'add'
  const [activeTab, setActiveTab] = useState(
    initialTab === 'add' ? 'add' : 'reviews'
  );

  // View style: 'board' (cork board sticky notes) or 'list' (clean card feed)
  const [viewStyle, setViewStyle] = useState('board');

  // Filter & Sort State (unified, sleek toolbar)
  const [filterRating, setFilterRating] = useState('all'); // 'all' | '5' | '4.5' | '4' | '3.5' | 'trusted'
  const [filterVibe, setFilterVibe] = useState('all');
  const [sortBy, setSortBy] = useState('popular'); // 'popular' | 'newest' | 'rating_desc' | 'rating_asc'

  // Form State
  const [rating, setRating] = useState(5.0);
  const [selectedVibes, setSelectedVibes] = useState(() => {
    return [venue?.dominantVibe || venue?.vibe || 'chill'];
  });
  const [comment, setComment] = useState('');
  const [noteColor, setNoteColor] = useState('yellow');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reviews List with Upvotes / Downvotes
  const [reviewsList, setReviewsList] = useState(() => {
    const raw = venue?.reviews || [];
    return raw.map((r, idx) => {
      let up = r.upvotes;
      let down = r.downvotes;
      if (up === undefined) {
        up = idx === 0 ? 14 : idx === 1 ? 11 : idx === 2 ? 8 : Math.max(1, 6 - (idx % 4));
        down = idx % 3 === 0 ? 0 : 1;
      }
      return {
        ...r,
        rating: typeof r.rating === 'number' ? roundHalf(r.rating) : 5.0,
        upvotes: up,
        downvotes: down,
        score: up - down,
        vibes: r.vibes || (r.vibe ? [r.vibe] : ['chill'])
      };
    });
  });

  function roundHalf(num) {
    return Math.round(num * 2) / 2;
  }

  function normalizeReviewList(rawList) {
    return (rawList || []).map((r, idx) => {
      const up = typeof r.upvotes === 'number' ? r.upvotes : 0;
      const down = typeof r.downvotes === 'number' ? r.downvotes : 0;
      return {
        ...r,
        _order: idx,
        rating: typeof r.rating === 'number' ? roundHalf(r.rating) : 5.0,
        upvotes: up,
        downvotes: down,
        score: up - down,
        vibes: r.vibes || (r.vibe ? [r.vibe] : ['chill'])
      };
    });
  }

  // Keep reviewsList synchronized when venue prop updates
  useEffect(() => {
    if (venue?.reviews) {
      setReviewsList(normalizeReviewList(venue.reviews));
    }
  }, [venue]);

  // Always fetch authoritative reviews from backend whenever Pin Board opens for a venue
  useEffect(() => {
    if (!venue?.id) return;
    let cancelled = false;
    fetch(`/api/venues/${venue.id}/reviews`)
      .then((res) => (res.ok ? res.json() : null))
      .then((fresh) => {
        if (!cancelled && Array.isArray(fresh)) {
          setReviewsList(normalizeReviewList(fresh));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [venue?.id]);

  // User Votes storage (localStorage)
  const [userVotes, setUserVotes] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('cluj_review_votes') || '{}');
    } catch {
      return {};
    }
  });

  // Upvote / Downvote Handler
  const handleVote = (reviewId, voteType) => {
    // no vote without token
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    const currentVote = userVotes[reviewId];
    const newVote = currentVote === voteType ? null : voteType;

    const updatedUserVotes = { ...userVotes };
    if (newVote) {
      updatedUserVotes[reviewId] = newVote;
    } else {
      delete updatedUserVotes[reviewId];
    }
    setUserVotes(updatedUserVotes);
    try {
      localStorage.setItem('cluj_review_votes', JSON.stringify(updatedUserVotes));
    } catch {}

    setReviewsList((prev) =>
      prev.map((r) => {
        if (r.id !== reviewId) return r;
        let up = r.upvotes || 0;
        let down = r.downvotes || 0;

        if (currentVote === 'up') up = Math.max(0, up - 1);
        if (currentVote === 'down') down = Math.max(0, down - 1);

        if (newVote === 'up') up += 1;
        if (newVote === 'down') down += 1;

        return {
          ...r,
          upvotes: up,
          downvotes: down,
          score: up - down
        };
      })
    );

    // Call backend API (server keeps one vote per user; sync counts with its answer)
    const token = localStorage.getItem('cluj_auth_token');
    fetch(`/api/venues/${venue.id}/reviews/${reviewId}/vote?type=${newVote || 'cancel'}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((saved) => {
        if (!saved || saved.id !== reviewId) return;
        setReviewsList((prev) =>
          prev.map((r) =>
            r.id === reviewId
              ? { ...r, upvotes: saved.upvotes, downvotes: saved.downvotes, score: saved.upvotes - saved.downvotes }
              : r
          )
        );
        onReviewVoted(venue.id, saved);
      })
      .catch(() => {});
  };

  // Check if current user already has normal review
  const userHasNormalReview = useMemo(() => {
    if (!currentUser) return false;
    return reviewsList.some(
      (r) => (r.userId === currentUser.id || r.author === currentUser.name) && !r.isTrusted
    );
  }, [reviewsList, currentUser]);

  const [reviewType, setReviewType] = useState(() => (userHasNormalReview ? 'trusted' : 'normal'));
  const [receiptImage, setReceiptImage] = useState(null);
  const [submitError, setSubmitError] = useState('');
  const [receiptScanned, setReceiptScanned] = useState(false);
  const [scanningProgress, setScanningProgress] = useState(false);
  const [activeReceiptModal, setActiveReceiptModal] = useState(null);
  const [submissionFeedback, setSubmissionFeedback] = useState(null);

  useEffect(() => {
    if (userHasNormalReview && reviewType === 'normal') {
      setReviewType('trusted');
    }
  }, [userHasNormalReview, reviewType]);

  if (!venue) return null;

  // Calculate points breakdown live
  const isPioneer = reviewsList.length <= 2;
  const isOracle = venue.dominantVibe && selectedVibes.some(
    (vb) => vb.toLowerCase() === venue.dominantVibe.toLowerCase()
  );

  const userHasPriorTrusted = currentUser && reviewsList.some(
    (r) => (r.userId === currentUser.id || r.author === currentUser.name) && r.isTrusted
  );

  let basePoints = 15;
  if (reviewType === 'trusted') {
    basePoints = userHasPriorTrusted ? 25 : 75;
  }
  const pioneerBonus = isPioneer ? 35 : 0;
  const oracleBonus = isOracle ? 20 : 0;
  const totalPointsPreview = basePoints + pioneerBonus + oracleBonus;

  // Filtered and Sorted Reviews for the Unified View
  const filteredAndSortedReviews = useMemo(() => {
    let result = [...reviewsList];

    // Filter by rating / trusted
    if (filterRating !== 'all') {
      if (filterRating === 'trusted') {
        result = result.filter((r) => r.isTrusted);
      } else if (filterRating === '4plus') {
        result = result.filter((r) => (r.rating || 5) >= 4.0);
      } else if (filterRating === '3plus') {
        result = result.filter((r) => (r.rating || 5) >= 3.0);
      } else {
        result = result.filter((r) => formatHalfRating(r.rating) === filterRating);
      }
    }

    // Filter by Vibe
    if (filterVibe !== 'all') {
      result = result.filter((r) => {
        const inVibes = r.vibes && r.vibes.includes(filterVibe);
        return inVibes || r.vibe === filterVibe;
      });
    }

    // Sort
    result.sort((a, b) => {
      if (sortBy === 'popular') {
        const scoreA = (a.score !== undefined ? a.score : (a.upvotes || 0) - (a.downvotes || 0));
        const scoreB = (b.score !== undefined ? b.score : (b.upvotes || 0) - (b.downvotes || 0));
        if (scoreB !== scoreA) return scoreB - scoreA;
        return (b.rating || 5) - (a.rating || 5);
      }
      if (sortBy === 'newest') {
        const tDiff = (b.createdAt || 0) - (a.createdAt || 0);
        if (tDiff !== 0) return tDiff;
        return (a._order ?? 999) - (b._order ?? 999);
      }
      if (sortBy === 'rating_desc') {
        return (b.rating || 5) - (a.rating || 5);
      }
      if (sortBy === 'rating_asc') {
        return (a.rating || 5) - (b.rating || 5);
      }
      return 0;
    });

    return result;
  }, [reviewsList, filterRating, filterVibe, sortBy]);

  // Overall top community review id for subtle recommendation badge
  const topCommunityReviewId = useMemo(() => {
    if (reviewsList.length === 0) return null;
    const sorted = [...reviewsList].sort((a, b) => {
      const scoreA = (a.score !== undefined ? a.score : (a.upvotes || 0) - (a.downvotes || 0));
      const scoreB = (b.score !== undefined ? b.score : (b.upvotes || 0) - (b.downvotes || 0));
      return scoreB - scoreA;
    });
    return (sorted[0]?.score || 0) > 3 ? sorted[0]?.id : null;
  }, [reviewsList]);

  // Receipt upload handling — automatically resizes/compresses large phone photos so backend always saves fast!
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setScanningProgress(true);
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = reader.result;
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 960;
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            const scale = maxDim / Math.max(w, h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const compressed = canvas.toDataURL('image/jpeg', 0.78);
          setReceiptImage(compressed);
        } catch {
          setReceiptImage(rawDataUrl);
        }
        setReceiptScanned(true);
        setScanningProgress(false);
      };
      img.onerror = () => {
        setReceiptImage(rawDataUrl);
        setReceiptScanned(true);
        setScanningProgress(false);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleUseDemoReceipt = () => {
    setScanningProgress(true);
    setTimeout(() => {
      setReceiptImage('https://images.unsplash.com/photo-1554415707-9e49017aed81?w=600&auto=format&fit=crop&q=80');
      setReceiptScanned(true);
      setScanningProgress(false);
    }, 400);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    if (!comment.trim()) return;

    if (reviewType === 'trusted' && !receiptImage) {
      alert('Încarcă poza bonului fiscal pentru a trimite o recenzie verificată.');
      return;
    }

    setIsSubmitting(true);
    const isTrusted = reviewType === 'trusted';

    const newRev = {
      id: 'rev-' + Date.now(),
      venueId: venue.id,
      userId: currentUser.id,
      author: currentUser.name || 'Explorator Cluj',
      rating: Number(rating),
      vibe: selectedVibes[0] || 'chill',
      vibes: selectedVibes,
      comment: comment.trim(),
      date: 'Chiar acum',
      noteColor: noteColor,
      rotation: Math.floor(Math.random() * 6) - 3,
      isTrusted: isTrusted,
      receiptImageUrl: isTrusted ? receiptImage : null,
      pointsEarned: totalPointsPreview,
      pioneerBonus: isPioneer,
      oracleBonus: isOracle,
      upvotes: 0,
      downvotes: 0,
      score: 0
    };

    setSubmitError('');
    try {
      // The server decides: it may refuse the review (error shown below the button) and
      // it computes the real points, which can differ from the preview.
      const saved = (await onAddReview(venue.id, newRev)) || newRev;
      const normalizedSaved = {
        ...saved,
        _order: -1,
        rating: typeof saved.rating === 'number' ? roundHalf(saved.rating) : Number(rating),
        upvotes: saved.upvotes || 0,
        downvotes: saved.downvotes || 0,
        score: (saved.upvotes || 0) - (saved.downvotes || 0),
        vibes: saved.vibes || (saved.vibe ? [saved.vibe] : selectedVibes)
      };
      setReviewsList((prev) => [normalizedSaved, ...prev.filter((r) => r.id !== normalizedSaved.id)]);
      setSortBy('newest');
      setSubmissionFeedback({
        points: saved.pointsEarned ?? totalPointsPreview,
        pioneer: saved.pioneerBonus ?? isPioneer,
        oracle: saved.oracleBonus ?? isOracle,
        trusted: saved.isTrusted ?? isTrusted
      });
      setComment('');
      setReceiptImage(null);
      setReceiptScanned(false);
      setTimeout(() => {
        setActiveTab('reviews');
        setSubmissionFeedback(null);
      }, 2200);
    } catch (err) {
      setSubmitError(err.message || 'Recenzia nu a putut fi salvată.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentColorConfig = NOTE_COLORS[noteColor] || NOTE_COLORS.yellow;

  return (
    <div className="pinboard-overlay" onClick={onClose}>
      <div className="pinboard-modal pro-unified-modal" onClick={(e) => e.stopPropagation()}>
        
        {/* Banner Header with Photo & Atmospheric Meta */}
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
                <p className="pinboard-street">📍 {venue.street || 'Cluj-Napoca'} • <em>{venue.cuisine || 'local'}</em></p>
                
                <div className="pinboard-rating-row">
                  <span className="stars-glow">
                    {formatHalfStars(venue.rating)} {formatHalfRating(venue.rating)}
                  </span>
                  <span className="reviews-count">({reviewsList.length} recenzii)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Live Vibe Distribution Bar */}
          <div className="pinboard-vibe-bar-section">
            <VibeBar vibeVotes={venue.vibeVotes} customVibes={customVibes} compact={false} />
          </div>

          {/* Clean 2-Tab Navigation */}
          <div className="pinboard-tabs pro-tabs">
            <button
              className={`pinboard-tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
              onClick={() => setActiveTab('reviews')}
            >
              💬 Recenzii ({reviewsList.length})
            </button>
            <button
              className={`pinboard-tab-btn ${activeTab === 'add' ? 'active' : ''}`}
              onClick={() => setActiveTab('add')}
            >
              ✍️ Scrie o recenzie
            </button>
          </div>
        </div>

        {/* ─── TAB 1: UNIFIED REVIEWS EXPERIENCE ────────────────────────────── */}
        {activeTab === 'reviews' && (
          <div className={`pinboard-body ${viewStyle === 'board' ? 'cork-background' : 'list-background'}`}>
            
            {/* Sleek, Modern Airbnb-style Filter & Sort Toolbar */}
            <div className="pro-reviews-toolbar">
              <div className="toolbar-left-filters">
                <div className="filter-chips-group">
                  <button
                    type="button"
                    className={`pro-filter-chip ${filterRating === 'all' && filterVibe === 'all' ? 'active' : ''}`}
                    onClick={() => {
                      setFilterRating('all');
                      setFilterVibe('all');
                    }}
                  >
                    Toate
                  </button>
                  <button
                    type="button"
                    className={`pro-filter-chip ${filterRating === '5' ? 'active' : ''}`}
                    onClick={() => setFilterRating(filterRating === '5' ? 'all' : '5')}
                  >
                    ★ 5
                  </button>
                  <button
                    type="button"
                    className={`pro-filter-chip ${filterRating === '4plus' ? 'active' : ''}`}
                    onClick={() => setFilterRating(filterRating === '4plus' ? 'all' : '4plus')}
                  >
                    ★ 4+
                  </button>
                  <button
                    type="button"
                    className={`pro-filter-chip ${filterRating === 'trusted' ? 'active' : ''}`}
                    onClick={() => setFilterRating(filterRating === 'trusted' ? 'all' : 'trusted')}
                  >
                    🛡️ Cu bon
                  </button>

                  {/* Vibe filter pills */}
                  {Object.keys(venue.vibeVotes || {}).map((vk) => {
                    const cfg = getVibeConfig(vk, customVibes);
                    const isSelected = filterVibe === vk;
                    return (
                      <button
                        key={vk}
                        type="button"
                        className={`pro-filter-chip vibe-chip ${isSelected ? 'active' : ''}`}
                        style={isSelected ? { borderColor: cfg.color, color: '#fff', background: `${cfg.color}35` } : {}}
                        onClick={() => setFilterVibe(isSelected ? 'all' : vk)}
                      >
                        {cfg.emoji} {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="toolbar-right-controls">
                {/* Board vs List view segmented switcher */}
                <div className="view-mode-pill" title="Schimbă modul de afișare">
                  <button
                    type="button"
                    className={`view-btn ${viewStyle === 'board' ? 'active' : ''}`}
                    onClick={() => setViewStyle('board')}
                    title="Bord cu notițe"
                  >
                    📌 Bord
                  </button>
                  <button
                    type="button"
                    className={`view-btn ${viewStyle === 'list' ? 'active' : ''}`}
                    onClick={() => setViewStyle('list')}
                    title="Listă simplificată"
                  >
                    📑 Listă
                  </button>
                </div>

                {/* Sleek Sort Selector */}
                <div className="pro-sort-wrap">
                  <select
                    className="pro-sort-select"
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    aria-label="Sortează recenziile"
                  >
                    <option value="popular">Populare</option>
                    <option value="newest">Recente</option>
                    <option value="rating_desc">Rating mare</option>
                    <option value="rating_asc">Rating mic</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Empty State */}
            {filteredAndSortedReviews.length === 0 ? (
              <div className="empty-reviews-state">
                <h4>Nicio recenzie pentru criteriile selectate</h4>
                <p>Resetează filtrele sau scrie prima recenzie.</p>
                <div className="empty-actions">
                  <button
                    type="button"
                    className="pro-secondary-btn"
                    onClick={() => {
                      setFilterRating('all');
                      setFilterVibe('all');
                      setSortBy('popular');
                    }}
                  >
                    Resetează filtrele
                  </button>
                  <button
                    type="button"
                    className="pro-primary-btn"
                    onClick={() => setActiveTab('add')}
                  >
                    ✍️ Scrie o recenzie
                  </button>
                </div>
              </div>
            ) : viewStyle === 'board' ? (
              /* Cork Board Sticky Notes Grid */
              <div className="sticky-notes-grid pro-grid">
                {filteredAndSortedReviews.map((rev) => {
                  const color = NOTE_COLORS[rev.noteColor] || NOTE_COLORS.yellow;
                  const rot = rev.rotation || 0;
                  const userVote = userVotes[rev.id];
                  const isTopCommunity = rev.id === topCommunityReviewId;

                  return (
                    <div
                      key={rev.id}
                      className={`sticky-note pro-sticky-note ${rev.isTrusted ? 'trusted-sticky-note' : ''}`}
                      style={{
                        backgroundColor: color.bg,
                        borderColor: color.border,
                        color: color.text,
                        transform: `rotate(${rot}deg)`
                      }}
                    >
                      {/* Realistic Pushpin */}
                      <div className="pushpin" style={{ backgroundColor: color.pin }} />

                      {/* Top Community Recommendation Badge */}
                      {isTopCommunity && (
                        <div className="pro-top-badge" title="Cea mai apreciată recenzie de comunitate">
                          ★ Recomandat de comunitate
                        </div>
                      )}

                      {/* Trusted Stamp Badge */}
                      {rev.isTrusted && rev.receiptStatus === 'PENDING' && (
                        <div className="trusted-stamp-badge pending" title="Bon fiscal trimis spre validare la Admin">
                          ⏳ BON ÎN VERIFICARE
                        </div>
                      )}
                      {rev.isTrusted && rev.receiptStatus !== 'PENDING' && (
                        <div className="trusted-stamp-badge" title="Recenzie confirmată cu bon fiscal">
                          BON VERIFICAT ✓
                        </div>
                      )}
                      {!rev.isTrusted && rev.receiptStatus === 'REJECTED' && (
                        <div className="trusted-stamp-badge rejected" title="Bon respins de administrator">
                          BON RESPINS
                        </div>
                      )}

                      {/* Header */}
                      <div className="note-header">
                        <span className="note-author">{rev.author}</span>
                        <span className="note-date">{rev.date}</span>
                      </div>

                      {/* Badges */}
                      {(rev.pioneerBonus || rev.oracleBonus) && (
                        <div className="note-badges-row">
                          {rev.pioneerBonus && (
                            <span className="note-badge pioneer" title="Printre primele recenzii">
                              🚀 Pioneer
                            </span>
                          )}
                          {rev.oracleBonus && (
                            <span className="note-badge oracle" title="A intuit vibe-ul dominant">
                              🔮 Oracle
                            </span>
                          )}
                        </div>
                      )}

                      {/* Rating */}
                      <div className="note-rating">
                        {formatHalfStars(rev.rating)}
                        <span className="note-rating-num"> {formatHalfRating(rev.rating)}/5</span>
                      </div>

                      {/* Multi-vibe tags (up to 3) */}
                      <div className="note-vibes-list">
                        {(rev.vibes && rev.vibes.length > 0 ? rev.vibes : [rev.vibe || 'chill']).map((vb) => {
                          const vConfig = getVibeConfig(vb, customVibes);
                          return (
                            <span key={vb} className="note-vibe-tag" style={{ borderColor: vConfig.color }}>
                              {vConfig.emoji} {vConfig.label}
                            </span>
                          );
                        })}
                      </div>

                      {/* Comment */}
                      <div className="note-comment">
                        &ldquo;{rev.comment}&rdquo;
                      </div>

                      {/* View Receipt Action */}
                      {rev.isTrusted && rev.receiptImageUrl && (
                        <button
                          type="button"
                          className="view-receipt-action-btn"
                          onClick={() => setActiveReceiptModal(rev.receiptImageUrl)}
                        >
                          🧾 Vezi bonul
                        </button>
                      )}

                      {/* Sleek, Compact Upvote / Downvote Pill */}
                      <div className="compact-vote-widget">
                        <button
                          type="button"
                          className={`compact-vote-btn up ${userVote === 'up' ? 'active' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleVote(rev.id, 'up');
                          }}
                          title="Apreciază"
                        >
                          ▲
                        </button>
                        <span className={`compact-vote-score ${(rev.score || 0) > 0 ? 'pos' : (rev.score || 0) < 0 ? 'neg' : ''}`}>
                          {rev.score || 0}
                        </span>
                        <button
                          type="button"
                          className={`compact-vote-btn down ${userVote === 'down' ? 'active' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleVote(rev.id, 'down');
                          }}
                          title="Nu sunt de acord"
                        >
                          ▼
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              /* Clean Modern Card List Feed */
              <div className="pro-reviews-list-feed">
                {filteredAndSortedReviews.map((rev) => {
                  const userVote = userVotes[rev.id];
                  const isTopCommunity = rev.id === topCommunityReviewId;

                  return (
                    <div
                      key={rev.id}
                      className={`pro-review-row-card ${rev.isTrusted ? 'trusted' : ''}`}
                    >
                      <div className="review-row-main">
                        <div className="row-header">
                          <div className="author-meta">
                            <span className="author-avatar">{rev.author.charAt(0).toUpperCase()}</span>
                            <div>
                              <div className="author-line">
                                <strong className="author-name">{rev.author}</strong>
                                {isTopCommunity && (
                                  <span className="row-top-tag">★ Recomandat</span>
                                )}
                                {rev.isTrusted && rev.receiptStatus === 'PENDING' && (
                                  <span className="row-trusted-tag pending" title="Bon trimis spre validare la Admin">⏳ În verificare</span>
                                )}
                                {rev.isTrusted && rev.receiptStatus !== 'PENDING' && (
                                  <span className="row-trusted-tag">Bon verificat ✓</span>
                                )}
                                {!rev.isTrusted && rev.receiptStatus === 'REJECTED' && (
                                  <span className="row-trusted-tag rejected">Bon respins</span>
                                )}
                              </div>
                              <span className="date-line">{rev.date}</span>
                            </div>
                          </div>

                          <div className="rating-pill-display">
                            <span className="stars">{formatHalfStars(rev.rating)}</span>
                            <span className="num">{formatHalfRating(rev.rating)}/5</span>
                          </div>
                        </div>

                        {/* Vibes */}
                        <div className="row-vibes-wrap">
                          {(rev.vibes && rev.vibes.length > 0 ? rev.vibes : [rev.vibe || 'chill']).map((vb) => {
                            const cfg = getVibeConfig(vb, customVibes);
                            return (
                              <span key={vb} className="row-vibe-pill" style={{ borderColor: cfg.color }}>
                                {cfg.emoji} {cfg.label}
                              </span>
                            );
                          })}
                        </div>

                        {/* Comment */}
                        <p className="row-comment-text">&ldquo;{rev.comment}&rdquo;</p>
                      </div>

                      {/* Vote & Receipt Column */}
                      <div className="row-side-actions">
                        <div className="compact-vote-widget">
                          <button
                            type="button"
                            className={`compact-vote-btn up ${userVote === 'up' ? 'active' : ''}`}
                            onClick={() => handleVote(rev.id, 'up')}
                            title="Apreciază"
                          >
                            ▲
                          </button>
                          <span className={`compact-vote-score ${(rev.score || 0) > 0 ? 'pos' : (rev.score || 0) < 0 ? 'neg' : ''}`}>
                            {rev.score || 0}
                          </span>
                          <button
                            type="button"
                            className={`compact-vote-btn down ${userVote === 'down' ? 'active' : ''}`}
                            onClick={() => handleVote(rev.id, 'down')}
                            title="Nu sunt de acord"
                          >
                            ▼
                          </button>
                        </div>

                        {rev.isTrusted && rev.receiptImageUrl && (
                          <button
                            type="button"
                            className="row-view-receipt-btn"
                            onClick={() => setActiveReceiptModal(rev.receiptImageUrl)}
                          >
                            🧾 Bon
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ─── TAB 2: WRITE REVIEW ──────────────────────────────────────────── */}
        {activeTab === 'add' && (
          <div className="pinboard-body form-body">
            {!currentUser ? (
              <div className="login-required-card">
                <h3>Autentificare necesară</h3>
                <p>
                  Conectează-te ca să lași o recenzie și să câștigi puncte.
                </p>
                <div className="login-prompt-actions">
                  <button className="auth-action-btn primary" onClick={onOpenAuth}>
                    Conectează-te
                  </button>
                  <button className="auth-action-btn secondary" onClick={() => setActiveTab('reviews')}>
                    Răsfoiește recenziile
                  </button>
                </div>
              </div>
            ) : submissionFeedback ? (
              <div className="points-celebration-card">
                <h3>Recenzie publicată</h3>
                <div className="awarded-points-hero">+{submissionFeedback.points} puncte câștigate</div>
                <div className="celebration-bonuses">
                  {submissionFeedback.trusted && <div className="bonus-item">Bon fiscal trimis spre validare la Admin (+75/+25 pct provizorii)</div>}
                  {submissionFeedback.pioneer && <div className="bonus-item">🚀 Pioneer Explorer (+35 pct)</div>}
                  {submissionFeedback.oracle && <div className="bonus-item">🔮 Vibe Oracle confirmat (+20 pct)</div>}
                </div>
              </div>
            ) : (
              <div className="add-note-layout">
                {/* Form Side */}
                <form className="add-note-form" onSubmit={handleSubmit}>
                  <div className="form-head-user">
                    <img src={currentUser.avatar} alt="avatar" className="form-avatar" />
                    <div>
                      <div className="form-user-name">Publici ca <strong>{currentUser.name}</strong></div>
                      <div className="form-user-badge">{currentUser.rankBadge || 'Explorator 🎯'} • {currentUser.points || 0} pct</div>
                    </div>
                  </div>

                  {/* Review Type Switcher */}
                  <div className="review-type-selector">
                    <button
                      type="button"
                      disabled={userHasNormalReview}
                      className={`type-toggle-btn ${reviewType === 'normal' ? 'active' : ''} ${userHasNormalReview ? 'disabled' : ''}`}
                      onClick={() => setReviewType('normal')}
                    >
                      <span className="toggle-title">Standard</span>
                      <span className="toggle-sub">+15 puncte</span>
                    </button>

                    <button
                      type="button"
                      className={`type-toggle-btn trusted-btn ${reviewType === 'trusted' ? 'active' : ''}`}
                      onClick={() => setReviewType('trusted')}
                    >
                      <span className="toggle-title">🧾 Cu bon fiscal</span>
                      <span className="toggle-sub highlight">+{userHasPriorTrusted ? 25 : 75} puncte • Nelimitat</span>
                    </button>
                  </div>

                  {userHasNormalReview && (
                    <div className="limit-notice-banner">
                      <strong>Ai deja o recenzie standard la acest local.</strong> Recenziile suplimentare necesită bon fiscal.
                    </div>
                  )}

                  {/* Receipt Upload for Trusted */}
                  {reviewType === 'trusted' && (
                    <div className="receipt-upload-box">
                      <div className="receipt-box-header">
                        <span>🧾 Bon fiscal sau notă de plată</span>
                        <button type="button" className="demo-receipt-btn" onClick={handleUseDemoReceipt}>
                          Folosește bon demo (128.50 RON)
                        </button>
                      </div>

                      {receiptImage ? (
                        <div className="receipt-preview-row">
                          <img src={receiptImage} alt="receipt" className="receipt-thumbnail" />
                          <div className="receipt-scan-meta">
                            <span className="scan-status-pill success">✓ BON FISCAL CONFIRMAT</span>
                            <div className="scan-details">128.50 RON</div>
                            <button
                              type="button"
                              className="change-receipt-btn"
                              onClick={() => {
                                setReceiptImage(null);
                                setReceiptScanned(false);
                              }}
                            >
                              Schimbă poza
                            </button>
                          </div>
                        </div>
                      ) : (
                        <label className="receipt-dropzone">
                          <input type="file" accept="image/*" onChange={handleFileUpload} />
                          {scanningProgress ? (
                            <div className="scanning-indicator">
                              <span className="scanner-line"></span>
                              <span>Se analizează bonul...</span>
                            </div>
                          ) : (
                            <div className="dropzone-text">
                              <span>📸 Încarcă poza bonului sau a notei de plată</span>
                              <small>Recunoaștere automată</small>
                            </div>
                          )}
                        </label>
                      )}
                    </div>
                  )}

                  {/* Interactive Star Rating (Strictly 1 to 5 with half-stars) */}
                  <div className="form-group">
                    <label>Nota ta (stele întregi sau jumătăți):</label>
                    <InteractiveHalfStarRating
                      value={rating}
                      onChange={(newRating) => setRating(newRating)}
                    />
                  </div>

                  {/* Multi-Vibe Selector (Up to 3 vibes) */}
                  <div className="form-group">
                    <label>Atmosferă &amp; Vibe (selectează până la 3):</label>
                    <VibeSelector
                      selectedVibes={selectedVibes}
                      onSelectVibes={setSelectedVibes}
                      maxVibes={3}
                      customVibes={customVibes}
                      onAddCustomVibe={onAddCustomVibe}
                    />
                    {isOracle && (
                      <div className="oracle-hint-text">
                        <strong>Bonus Vibe Oracle activ.</strong> Unul din vibe-urile alese este dominant (+20 pct).
                      </div>
                    )}
                  </div>

                  {/* Note Color */}
                  <div className="form-group">
                    <label>Culoare bilet:</label>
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

                  {/* Comment */}
                  <div className="form-group">
                    <label>Comentariul tău:</label>
                    <textarea
                      rows="4"
                      placeholder="Cum a fost atmosfera, mâncarea, servirea? Ce ai recomanda altora?"
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      required
                    />
                  </div>

                  {/* Points Counter Preview */}
                  <div className="live-points-summary-card">
                    <span>Primești: <strong>+{totalPointsPreview} Puncte</strong></span>
                    <span className="pts-note">({basePoints} bază {pioneerBonus > 0 ? `+ ${pioneerBonus} pioneer ` : ''}{oracleBonus > 0 ? `+ ${oracleBonus} oracle` : ''})</span>
                  </div>

                  <button
                    type="submit"
                    className={`submit-pin-btn ${reviewType === 'trusted' ? 'trusted-submit' : ''}`}
                    disabled={isSubmitting || (reviewType === 'trusted' && !receiptImage)}
                  >
                    {isSubmitting
                      ? 'Se publică recenzia...'
                      : reviewType === 'trusted'
                      ? `Publică recenzia cu bon (+${totalPointsPreview} Pct)`
                      : `Publică recenzia (+${totalPointsPreview} Pct)`}
                  </button>
                  {submitError && (
                    <div className="review-submit-error" role="alert">{submitError}</div>
                  )}
                </form>

                {/* Live Preview Side */}
                <div className="live-preview-wrap">
                  <h4>Previzualizare</h4>
                  <div
                    className={`sticky-note live-note ${reviewType === 'trusted' ? 'trusted-sticky-note' : ''}`}
                    style={{
                      backgroundColor: currentColorConfig.bg,
                      borderColor: currentColorConfig.border,
                      color: currentColorConfig.text,
                      transform: 'rotate(-1.5deg)'
                    }}
                  >
                    <div className="pushpin" style={{ backgroundColor: currentColorConfig.pin }} />

                    {reviewType === 'trusted' && (
                      <div className="trusted-stamp-badge">
                        BON VERIFICAT
                      </div>
                    )}

                    <div className="note-header">
                      <span className="note-author">{currentUser.name}</span>
                      <span className="note-date">Acum</span>
                    </div>

                    <div className="note-rating">
                      {formatHalfStars(rating)}
                      <span className="note-rating-num"> {formatHalfRating(rating)}/5</span>
                    </div>

                    <div className="note-vibes-list">
                      {selectedVibes.map((vb) => {
                        const cfg = getVibeConfig(vb, customVibes);
                        return (
                          <span key={vb} className="note-vibe-tag" style={{ borderColor: cfg.color }}>
                            {cfg.emoji} {cfg.label}
                          </span>
                        );
                      })}
                    </div>

                    <div className="note-comment">
                      &ldquo;{comment.trim() || 'Scrie comentariul tău în stânga...'}&rdquo;
                    </div>

                    <div className="compact-vote-widget">
                      <button type="button" className="compact-vote-btn up">▲</button>
                      <span className="compact-vote-score">0</span>
                      <button type="button" className="compact-vote-btn down">▼</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox for Receipt Image */}
      {activeReceiptModal && (
        <div className="receipt-lightbox" onClick={() => setActiveReceiptModal(null)}>
          <div className="receipt-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <div className="lightbox-header">
              <span>🧾 Bon fiscal verificat</span>
              <button onClick={() => setActiveReceiptModal(null)}>✕</button>
            </div>
            <img src={activeReceiptModal} alt="Bon fiscal scanat" className="lightbox-img" />
            <div className="lightbox-footer">
              ✓ Document verificat
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
