import React, { useState, useEffect } from 'react';
import { VIBES_CONFIG } from '../vibesConfig.js';

export default function ProfileModal(props = {}) {
  const {
    isOpen = false,
    onClose = () => {},
    currentUser = null,
    allVenues = [],
    onSelectVenue = () => {},
    onOpenReservation = () => {},
    onToggleFavorite = () => {},
    onLogout = () => {}
  } = props || {};
  const [activeTab, setActiveTab] = useState('favorites'); // 'favorites' | 'reservations' | 'account'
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

  const userFavorites = allVenues.filter((v) =>
    currentUser.favorites && currentUser.favorites.includes(v.id)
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
                    <img src={v.imageUrl} alt={v.name} className="profile-card-img" />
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
                      <div className="profile-card-rating">★ {v.rating} • {v.type === 'restaurant' ? '🍽️ Restaurant' : '☕ Cafenea'}</div>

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
                          💳 Garanție Masă: <strong>{r.depositAmount} RON</strong> (Card {r.cardBrand} •••• {r.cardLast4})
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

        {/* Tab 3: Account */}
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
