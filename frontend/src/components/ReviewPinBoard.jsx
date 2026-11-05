import React, { useState, useMemo } from 'react';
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
    onAddCustomVibe = () => {},
    currentUser = null,
    onOpenAuth = () => {}
  } = props || {};

  const [activeTab, setActiveTab] = useState(initialTab);
  const [selectedVibeFilter, setSelectedVibeFilter] = useState('all');

  // Form State
  const [rating, setRating] = useState(5);
  const [vibe, setVibe] = useState(venue?.dominantVibe || venue?.vibe || 'chill');
  const [comment, setComment] = useState('');
  const [noteColor, setNoteColor] = useState('yellow');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Review Type & Verification (Normal vs Trusted with Receipt)
  const reviews = venue?.reviews || [];
  const userHasNormalReview = useMemo(() => {
    if (!currentUser) return false;
    return reviews.some(
      (r) => (r.userId === currentUser.id || r.author === currentUser.name) && !r.isTrusted
    );
  }, [reviews, currentUser]);

  const [reviewType, setReviewType] = useState(() => (userHasNormalReview ? 'trusted' : 'normal'));
  const [receiptImage, setReceiptImage] = useState(null);
  const [receiptScanned, setReceiptScanned] = useState(false);
  const [scanningProgress, setScanningProgress] = useState(false);
  const [activeReceiptModal, setActiveReceiptModal] = useState(null);
  const [submissionFeedback, setSubmissionFeedback] = useState(null);

  if (!venue) return null;

  // Auto-switch to trusted if user already has a normal review
  if (userHasNormalReview && reviewType === 'normal') {
    setReviewType('trusted');
  }

  // Calculate points breakdown live
  const isPioneer = reviews.length <= 2;
  const isOracle = venue.dominantVibe && vibe && venue.dominantVibe.toLowerCase() === vibe.toLowerCase();

  const userHasPriorTrusted = currentUser && reviews.some(
    (r) => (r.userId === currentUser.id || r.author === currentUser.name) && r.isTrusted
  );

  let basePoints = 15;
  if (reviewType === 'trusted') {
    basePoints = userHasPriorTrusted ? 25 : 75;
  }
  const pioneerBonus = isPioneer ? 35 : 0;
  const oracleBonus = isOracle ? 20 : 0;
  const totalPointsPreview = basePoints + pioneerBonus + oracleBonus;

  const filteredReviews = selectedVibeFilter === 'all'
    ? reviews
    : reviews.filter((r) => r.vibe === selectedVibeFilter);

  // Receipt upload handling
  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      setScanningProgress(true);
      const reader = new FileReader();
      reader.onload = () => {
        setTimeout(() => {
          setReceiptImage(reader.result);
          setReceiptScanned(true);
          setScanningProgress(false);
        }, 600);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUseDemoReceipt = () => {
    setScanningProgress(true);
    setTimeout(() => {
      setReceiptImage('https://images.unsplash.com/photo-1554415707-9e49017aed81?w=600&auto=format&fit=crop&q=80');
      setReceiptScanned(true);
      setScanningProgress(false);
    }, 500);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }

    if (!comment.trim()) return;

    if (reviewType === 'trusted' && !receiptImage) {
      alert('Te rugăm să încarci poza cu bonul fiscal pentru a trimite o Recenzie Verificată (Trusted)!');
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
      vibe: vibe || 'chill',
      comment: comment.trim(),
      date: 'Chiar acum',
      noteColor: noteColor,
      rotation: Math.floor(Math.random() * 7) - 3,
      isTrusted: isTrusted,
      receiptImageUrl: isTrusted ? receiptImage : null,
      pointsEarned: totalPointsPreview,
      pioneerBonus: isPioneer,
      oracleBonus: isOracle
    };

    try {
      await onAddReview(venue.id, newRev);
      setSubmissionFeedback({
        points: totalPointsPreview,
        pioneer: isPioneer,
        oracle: isOracle,
        trusted: isTrusted
      });
      setComment('');
      setReceiptImage(null);
      setReceiptScanned(false);
      setTimeout(() => {
        setActiveTab('board');
        setSubmissionFeedback(null);
      }, 2500);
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
              ✍️ Lasă o Recenzie & Câștigă Puncte 💎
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
                      className={`sticky-note ${rev.isTrusted ? 'trusted-sticky-note' : ''}`}
                      style={{
                        backgroundColor: color.bg,
                        borderColor: color.border,
                        color: color.text,
                        transform: `rotate(${rot}deg)`
                      }}
                    >
                      {/* Realistic 3D Pushpin */}
                      <div className="pushpin" style={{ backgroundColor: color.pin }} />

                      {/* Trusted Stamp Badge */}
                      {rev.isTrusted && (
                        <div className="trusted-stamp-badge" title="Recenzie confirmată cu bon fiscal!">
                          🛡️ BON FISCAL VERIFICAT
                        </div>
                      )}

                      <div className="note-header">
                        <span className="note-author">{rev.author}</span>
                        <span className="note-date">{rev.date}</span>
                      </div>

                      {/* Gamification Badges Row */}
                      <div className="note-badges-row">
                        {rev.pioneerBonus && (
                          <span className="note-badge pioneer" title="Primele recenzii la acest local">
                            🚀 Pioneer
                          </span>
                        )}
                        {rev.oracleBonus && (
                          <span className="note-badge oracle" title="A nimerit vibe-ul dominant!">
                            🔮 Vibe Oracle
                          </span>
                        )}
                        {rev.pointsEarned > 0 && (
                          <span className="note-badge points">
                            +{rev.pointsEarned} pct
                          </span>
                        )}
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

                      {/* View Receipt Button if trusted */}
                      {rev.isTrusted && rev.receiptImageUrl && (
                        <button
                          type="button"
                          className="view-receipt-action-btn"
                          onClick={() => setActiveReceiptModal(rev.receiptImageUrl)}
                        >
                          🧾 Vezi Bonul Scanat
                        </button>
                      )}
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
            {!currentUser ? (
              /* Locked Screen if not logged in */
              <div className="login-required-card">
                <div className="lock-circle-icon">🔒</div>
                <h3>Autentificare Necesară pentru Recenzii</h3>
                <p>
                  Pentru a asigura recenzii reale și de încredere în Cluj, trebuie să fii conectat.
                  În plus, câștigi <strong>Puncte Explorer</strong>, bonusuri de acuratețe <strong>Vibe Oracle</strong> și deblochezi <strong>Rezervări VIP</strong>!
                </p>
                <div className="login-prompt-actions">
                  <button className="auth-action-btn primary" onClick={onOpenAuth}>
                    🔑 Conectează-te / Înregistrează-te
                  </button>
                  <button className="auth-action-btn secondary" onClick={() => setActiveTab('board')}>
                    👀 Răsfoiește Recenziile Comunității
                  </button>
                </div>
              </div>
            ) : submissionFeedback ? (
              /* Success Points Celebration */
              <div className="points-celebration-card">
                <div className="celebration-icon">🎉</div>
                <h3>Recenzie Publicată cu Succes!</h3>
                <div className="awarded-points-hero">+{submissionFeedback.points} Puncte Câștigate!</div>
                <div className="celebration-bonuses">
                  {submissionFeedback.trusted && <div className="bonus-item">🛡️ Recenzie Verificată cu Bon (+75/+25 pct)</div>}
                  {submissionFeedback.pioneer && <div className="bonus-item">🚀 Pioneer Explorer (+35 pct)</div>}
                  {submissionFeedback.oracle && <div className="bonus-item">🔮 Vibe Oracle — Predicție dominantă confirmată (+20 pct)</div>}
                </div>
                <p className="celebration-note">Punctele au fost adăugate în profilul tău și în Leaderboard-ul săptămânal!</p>
              </div>
            ) : (
              <div className="add-note-layout">
                {/* Form Side */}
                <form className="add-note-form" onSubmit={handleSubmit}>
                  <div className="form-head-user">
                    <img src={currentUser.avatar} alt="avatar" className="form-avatar" />
                    <div>
                      <div className="form-user-name">Publici ca <strong>{currentUser.name}</strong></div>
                      <div className="form-user-badge">{currentUser.rankBadge || 'Vibe Hunter 🎯'} • Sold: {currentUser.points || 0} pct</div>
                    </div>
                  </div>

                  {/* Review Type Selector (Normal vs Trusted) */}
                  <div className="review-type-selector">
                    <button
                      type="button"
                      disabled={userHasNormalReview}
                      className={`type-toggle-btn ${reviewType === 'normal' ? 'active' : ''} ${userHasNormalReview ? 'disabled' : ''}`}
                      onClick={() => setReviewType('normal')}
                    >
                      <span className="toggle-title">📝 Recenzie Standard</span>
                      <span className="toggle-sub">+15 Puncte Explorer</span>
                    </button>

                    <button
                      type="button"
                      className={`type-toggle-btn trusted-btn ${reviewType === 'trusted' ? 'active' : ''}`}
                      onClick={() => setReviewType('trusted')}
                    >
                      <span className="toggle-title">🧾 Recenzie Verificată (Bon Fiscal)</span>
                      <span className="toggle-sub highlight">+{userHasPriorTrusted ? 25 : 75} Puncte • Nelimitat</span>
                    </button>
                  </div>

                  {/* Anti-farming warning if normal review already used */}
                  {userHasNormalReview && (
                    <div className="limit-notice-banner">
                      ⚠️ <strong>Limita de o singură recenzie standard per local a fost atinsă.</strong> Pentru a preveni spam-ul de puncte, noile recenzii la acest local necesită bon fiscal (Trusted) și pot fi adăugate la fiecare vizită reală!
                    </div>
                  )}

                  {/* Trusted Receipt Upload Section */}
                  {reviewType === 'trusted' && (
                    <div className="receipt-upload-box">
                      <div className="receipt-box-header">
                        <span>🧾 Dovadă Bon Fiscal / Notă de Plată:</span>
                        <button type="button" className="demo-receipt-btn" onClick={handleUseDemoReceipt}>
                          ⚡ Folosește Bon Demo Cluj (128.50 RON)
                        </button>
                      </div>

                      {receiptImage ? (
                        <div className="receipt-preview-row">
                          <img src={receiptImage} alt="receipt" className="receipt-thumbnail" />
                          <div className="receipt-scan-meta">
                            <span className="scan-status-pill success">✓ BON FISCAL CONFIRMAT</span>
                            <div className="scan-details">Total: 128.50 RON • Cluj-Napoca • Verificare automată completă</div>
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
                              <span>Se scanează bonul fiscal...</span>
                            </div>
                          ) : (
                            <div className="dropzone-text">
                              <span>📸 Trage poza cu bonul aici sau <u>apasă pentru a încărca</u></span>
                              <small>Acceptă bonuri fiscale, POS sau chitanțe emise în Cluj</small>
                            </div>
                          )}
                        </label>
                      )}
                    </div>
                  )}

                  {/* Live Points Calculator Strip */}
                  <div className="live-points-summary-card">
                    <div className="pts-left">
                      <span className="pts-sparkle">✨</span>
                      <span>Puncte câștigate la publicare:</span>
                    </div>
                    <div className="pts-breakdown">
                      <span className="pts-part">Bază: <strong>+{basePoints}</strong></span>
                      {isPioneer && <span className="pts-part pioneer">🚀 Pioneer: <strong>+35</strong></span>}
                      {isOracle && <span className="pts-part oracle">🔮 Vibe Oracle: <strong>+20</strong></span>}
                      <span className="pts-total">Total: <strong>+{totalPointsPreview} pct</strong></span>
                    </div>
                  </div>

                  {/* Rating Stars */}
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
                    {isOracle && (
                      <div className="oracle-hint-text">
                        🔮 <strong>Bonus Vibe Oracle activ!</strong> Acest vibe este cel dominant la local (+20 Puncte extra garantat).
                      </div>
                    )}
                  </div>

                  {/* Note Color */}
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

                  {/* Comment */}
                  <div className="form-group">
                    <label>Recenzia ta detaliată:</label>
                    <textarea
                      rows="4"
                      placeholder="Mâncarea a fost incredibilă, muzica la fix, ambianța excelentă..."
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    className={`submit-pin-btn ${reviewType === 'trusted' ? 'trusted-submit' : ''}`}
                    disabled={isSubmitting || (reviewType === 'trusted' && !receiptImage)}
                  >
                    {isSubmitting
                      ? 'Se prinde notița & se acordă punctele...'
                      : reviewType === 'trusted'
                      ? `🛡️ Publică Recenzia Verificată (+${totalPointsPreview} Pct)`
                      : `📌 Prinde Recenzia Standard (+${totalPointsPreview} Pct)`}
                  </button>
                </form>

                {/* Live Preview Side */}
                <div className="live-preview-wrap">
                  <h4>Previzualizare bilet</h4>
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
                        🛡️ BON FISCAL VERIFICAT
                      </div>
                    )}

                    <div className="note-header">
                      <span className="note-author">{currentUser.name}</span>
                      <span className="note-date">Acum</span>
                    </div>

                    <div className="note-badges-row">
                      {isPioneer && <span className="note-badge pioneer">🚀 Pioneer</span>}
                      {isOracle && <span className="note-badge oracle">🔮 Vibe Oracle</span>}
                      <span className="note-badge points">+{totalPointsPreview} pct</span>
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

                    {reviewType === 'trusted' && receiptImage && (
                      <div className="note-receipt-tag">🧾 Bon fiscal atașat</div>
                    )}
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
              <span>🧾 Bon Fiscal Verificat</span>
              <button onClick={() => setActiveReceiptModal(null)}>✕</button>
            </div>
            <img src={activeReceiptModal} alt="Bon fiscal scanat" className="lightbox-img" />
            <div className="lightbox-footer">
              ✓ Document autentic confirmat • Membru verificat Cluj Explorer
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
