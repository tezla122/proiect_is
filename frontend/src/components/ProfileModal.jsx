import React, { useState, useEffect } from 'react';
import { VIBES_CONFIG, formatHalfRating } from '../vibesConfig.js';

export default function ProfileModal(props = {}) {
  const {
    isOpen = false,
    onClose = () => {},
    currentUser = null,
    favoriteIds = null,
    allVenues = [],
    onSelectVenue = () => {},
    onOpenReservation = () => {},
    onToggleFavorite = () => {},
    onLogout = () => {},
    onOpenLeaderboard = () => {}
  } = props || {};
  const [activeTab, setActiveTab] = useState('favorites'); // 'favorites' | 'reservations' | 'points' | 'account'
  const [reservations, setReservations] = useState([]);
  const [loadingReservations, setLoadingReservations] = useState(false);

  useEffect(() => {
    if (!isOpen || !currentUser) return;

    // Fetch user reservations
    const token = localStorage.getItem('cluj_auth_token');
    if (token) {
      setLoadingReservations(true);
      fetch('/api/reservations', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then((res) => res.ok ? res.json() : [])
        .then((data) => setReservations(data))
        .catch(() => {})
        .finally(() => setLoadingReservations(false));
    }
  }, [isOpen, currentUser]);

  if (!isOpen || !currentUser) return null;

  const activeFavList = favoriteIds || currentUser?.favorites || [];
  const userFavorites = allVenues.filter((v) =>
    activeFavList.map(Number).includes(Number(v.id))
  );

  return (
    <div className="profile-overlay" onClick={onClose}>
      <div className="profile-modal" onClick={(e) => e.stopPropagation()}>
        <button className="profile-close-btn" onClick={onClose}>✕</button>

        {/* User Banner */}
        <div className="profile-hero">
          <img src={currentUser.avatar} alt={currentUser.name} className="profile-avatar" />
          <div className="profile-hero-info">
            <h2>{currentUser.name}</h2>
            <p className="profile-email">✉️ {currentUser.email}</p>
            <span className="profile-badge">Membru Explorer • Cluj</span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="profile-tabs">
          <button
            className={`profile-tab ${activeTab === 'favorites' ? 'active' : ''}`}
            onClick={() => setActiveTab('favorites')}
          >
            ❤️ Favorite ({userFavorites.length})
          </button>
          <button
            className={`profile-tab ${activeTab === 'reservations' ? 'active' : ''}`}
            onClick={() => setActiveTab('reservations')}
          >
            📅 Rezervările Mele ({reservations.length})
          </button>
          <button
            className={`profile-tab ${activeTab === 'points' ? 'active' : ''}`}
            onClick={() => setActiveTab('points')}
          >
            💎 Puncte &amp; Recompense ({currentUser.points || 0})
          </button>
          <button
            className={`profile-tab ${activeTab === 'account' ? 'active' : ''}`}
            onClick={() => setActiveTab('account')}
          >
            ⚙️ Cont
          </button>
        </div>

        {/* Tab 1: Favorites */}
        {activeTab === 'favorites' && (
          <div className="profile-content">
            {userFavorites.length === 0 ? (
              <div className="profile-empty-state">
                <p className="empty-emoji">🤍</p>
                <h3>Niciun local favorit încă</h3>
                <p>Apasă pe inimioara de pe orice local sau pin de pe hartă pentru a-l adăuga aici.</p>
              </div>
            ) : (
              <div className="profile-grid">
                {userFavorites.map((v) => (
                  <div key={v.id} className="profile-venue-card">
                    <img
                      src={v.imageUrl}
                      alt={v.name}
                      className="profile-card-img"
                      onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = v.type === 'cafe'
                          ? 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800'
                          : 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800';
                      }}
                    />
                    <div className="profile-card-body">
                      <div className="profile-card-header">
                        <h4>{v.name}</h4>
                        <button
                          className="fav-remove-btn"
                          onClick={() => onToggleFavorite(v.id)}
                          title="Elimină din favorite"
                        >
                          ❤️
                        </button>
                      </div>
                      <p className="profile-card-sub">📍 {v.street}</p>
                      <div className="profile-card-rating">★ {formatHalfRating(v.rating)} • {v.type === 'restaurant' ? '🍽️ Restaurant' : '☕ Cafenea'}</div>

                      <div className="profile-card-actions">
                        <button
                          className="profile-btn-map"
                          onClick={() => {
                            onClose();
                            onSelectVenue(v);
                          }}
                        >
                          Vezi pe hartă
                        </button>
                        <button
                          className="profile-btn-book"
                          onClick={() => {
                            onClose();
                            onOpenReservation(v);
                          }}
                        >
                          Rezervă masă
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Reservations */}
        {activeTab === 'reservations' && (
          <div className="profile-content">
            {loadingReservations ? (
              <div className="profile-loading">Se încarcă rezervările...</div>
            ) : reservations.length === 0 ? (
              <div className="profile-empty-state">
                <p className="empty-emoji">📅</p>
                <h3>Nu ai nicio rezervare activă</h3>
                <p>Alege un restaurant de pe hartă și rezervă o masă în câteva secunde.</p>
              </div>
            ) : (
              <div className="reservations-list">
                {reservations.map((r) => (
                  <div key={r.id} className="reservation-card-ticket">
                    <div className="ticket-left">
                      <div className="ticket-code">{r.id}</div>
                      <span className="ticket-status-pill">✓ CONFIRMAT</span>
                      <h3>{r.venueName}</h3>
                      <div className="ticket-details">
                        <span>🗓️ Data: <strong>{r.date}</strong></span>
                        <span>⏰ Ora: <strong>{r.time}</strong></span>
                        <span>👥 Oaspeți: <strong>{r.partySize} persoane</strong></span>
                        <span>📍 Zonă: <strong>{r.seatingArea}</strong></span>
                      </div>
                      {r.paymentType === 'DEPOSIT_PAID' ? (
                        <div className="ticket-payment-badge paid">
                          💳 Garanție Masă: <strong>{r.depositAmount} RON</strong>{' '}
                          {r.paymentStatus === 'PENDING'
                            ? '(plată Stripe în așteptare)'
                            : r.paymentStatus === 'FAILED'
                              ? '(plată anulată)'
                              : `(Card ${r.cardBrand || ''} •••• ${r.cardLast4 || '----'}${r.paymentStatus === 'SIMULATED' ? ', simulare demo' : ''})`}
                        </div>
                      ) : r.paymentType === 'VIP_POINTS_REDEEMED' || r.paymentType === 'VIP_POINTS' ? (
                        <div className="ticket-payment-badge points">
                          ⭐ Rezervare VIP: <strong>100 Puncte Explorer</strong> (Fără card bancar)
                        </div>
                      ) : (
                        <div className="ticket-payment-badge free">
                          ✓ Rezervare Standard (Fără plată în avans)
                        </div>
                      )}
                    </div>
                    <div className="ticket-right">
                      <div className="qr-simulated">
                        <div className="qr-square qr-1"></div>
                        <div className="qr-square qr-2"></div>
                        <div className="qr-square qr-3"></div>
                      </div>
                      <span className="qr-label">Prezintă la intrare</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Points & Rewards */}
        {activeTab === 'points' && (
          <div className="profile-content points-tab">
            <div className="points-overview-hero">
              <div className="points-hero-left">
                <span className="pts-wallet-label">Portofel Puncte Explorer</span>
                <div className="pts-big-val">💎 {currentUser.points || 0} <small>pct</small></div>
                <div className="pts-rank-chip">{currentUser.rankBadge || 'Vibe Hunter 🎯'}</div>
              </div>
              <div className="points-hero-right">
                <button
                  className="open-lb-from-profile-btn"
                  onClick={() => {
                    onClose();
                    onOpenLeaderboard();
                  }}
                >
                  🏆 Vezi Leaderboard Săptămânal
                </button>
              </div>
            </div>

            <div className="profile-points-stats-row">
              <div className="stat-card">
                <span className="sc-lbl">Săptămâna curentă</span>
                <div className="sc-val">+{currentUser.weeklyPoints || 0} pct</div>
              </div>
              <div className="stat-card">
                <span className="sc-lbl">Recenzii Verificate</span>
                <div className="sc-val">🧾 {currentUser.trustedReviewsCount || 0}</div>
              </div>
              <div className="stat-card">
                <span className="sc-lbl">Descoperiri Pioneer</span>
                <div className="sc-val">🚀 {currentUser.pioneerReviewsCount || 0}</div>
              </div>
            </div>

            <div className="rewards-unlocked-section">
              <h4>Recompense &amp; Beneficii deblocate</h4>
              <div className="benefits-list">
                <div className="benefit-item unlocked">
                  <span className="b-icon">⭐</span>
                  <div>
                    <strong>Rezervare VIP la Masă cu Puncte</strong>
                    <p>Folosește 100 de puncte pentru a garanta masa la orice restaurant fără date de card bancar.</p>
                  </div>
                </div>

                <div className="benefit-item unlocked">
                  <span className="b-icon">🛡️</span>
                  <div>
                    <strong>Badge Recenzent Verificat</strong>
                    <p>Recenziile tale cu bon fiscal primesc ștampila oficială de încredere pe pin board.</p>
                  </div>
                </div>

                <div className={`benefit-item ${(currentUser.points || 0) >= 300 ? 'unlocked' : 'locked'}`}>
                  <span className="b-icon">☕</span>
                  <div>
                    <strong>Voucher 15% Cafea de Specialitate {(currentUser.points || 0) >= 300 ? '✓ Activ' : '(Necesită 300 pct)'}</strong>
                    <p>Discount la cafenelele de specialitate partenere din Cluj (Olivo, Yume, Meron, Narcoffee).</p>
                  </div>
                </div>

                <div className={`benefit-item ${(currentUser.points || 0) >= 500 ? 'unlocked' : 'locked'}`}>
                  <span className="b-icon">👑</span>
                  <div>
                    <strong>Cluj Secret Gourmet Club {(currentUser.points || 0) >= 500 ? '✓ Activ' : '(Necesită 500 pct)'}</strong>
                    <p>Acces exclusiv la degustări de meniu privat și evenimente culinare cu chefii din Cluj.</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Account */}
        {activeTab === 'account' && (
          <div className="profile-content account-tab">
            <div className="account-box">
              <h3>Informații cont</h3>
              <p><strong>Nume:</strong> {currentUser.name}</p>
              <p><strong>Email:</strong> {currentUser.email}</p>
              <p><strong>ID Utilizator:</strong> <code>{currentUser.id}</code></p>
            </div>

            <button className="profile-logout-btn" onClick={onLogout}>
              🚪 Deconectare din cont
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
