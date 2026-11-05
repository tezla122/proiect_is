import React, { useState, useEffect } from 'react';

export default function LeaderboardModal(props = {}) {
  const {
    isOpen = false,
    onClose = () => {},
    currentUser = null,
    onOpenAuth = () => {}
  } = props || {};

  const [leaderboardData, setLeaderboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('weekly'); // 'weekly' | 'rules'

  useEffect(() => {
    if (!isOpen) return;

    setLoading(true);
    const token = localStorage.getItem('cluj_auth_token');
    const headers = token ? { Authorization: `Bearer ${token}` } : {};

    fetch('/api/leaderboard', { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) {
          setLeaderboardData(data);
        } else {
          // Fallback mock leaderboard if backend offline
          setLeaderboardData(getDefaultLeaderboard(currentUser));
        }
      })
      .catch(() => {
        setLeaderboardData(getDefaultLeaderboard(currentUser));
      })
      .finally(() => setLoading(false));
  }, [isOpen, currentUser]);

  if (!isOpen) return null;

  const entries = leaderboardData?.entries || [];
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);

  // Find user's position
  const userEntry = entries.find((e) => e.isCurrentUser || e.userId === currentUser?.id);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="leaderboard-modal-card" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="leaderboard-header">
          <div className="leaderboard-header-info">
            <span className="leaderboard-kicker">🏆 Comunitatea Cluj Explorer</span>
            <h2>Top Exploratori Săptămânal</h2>
            <p className="leaderboard-subtitle">
              Recenziile verificate, descoperirile pioneer și acuratețea vibe-urilor îți aduc puncte în clasament!
            </p>
          </div>
          <button className="modal-close-btn" onClick={onClose}>✕</button>
        </div>

        {/* Countdown Banner */}
        <div className="leaderboard-reset-banner">
          <div className="reset-timer-block">
            <span className="reset-icon">⏳</span>
            <span>Resetare clasament în: <strong>{leaderboardData?.resetsIn || '3 zile și 12 ore'}</strong></span>
          </div>
          <div className="leaderboard-tabs">
            <button
              className={`lb-tab-btn ${activeTab === 'weekly' ? 'active' : ''}`}
              onClick={() => setActiveTab('weekly')}
            >
              Clasament Live
            </button>
            <button
              className={`lb-tab-btn ${activeTab === 'rules' ? 'active' : ''}`}
              onClick={() => setActiveTab('rules')}
            >
              Cum Câștigi Puncte 💡
            </button>
          </div>
        </div>

        {/* Tab 1: Weekly Leaderboard */}
        {activeTab === 'weekly' && (
          <div className="leaderboard-content">
            {loading ? (
              <div className="leaderboard-loading">
                <div className="spinner"></div>
                <p>Se încarcă clasamentul exploratorilor...</p>
              </div>
            ) : (
              <>
                {/* Podium Top 3 */}
                {top3.length >= 3 && (
                  <div className="leaderboard-podium">
                    {/* Rank 2 */}
                    <div className="podium-col rank-2">
                      <div className="podium-avatar-wrap">
                        <span className="podium-crown silver">🥈</span>
                        <img src={top3[1].avatar} alt={top3[1].name} className="podium-avatar" />
                      </div>
                      <div className="podium-name">{top3[1].name}</div>
                      <div className="podium-badge">{top3[1].rankBadge}</div>
                      <div className="podium-points">{top3[1].weeklyPoints} pct</div>
                      <div className="podium-pedestal p-2">2</div>
                    </div>

                    {/* Rank 1 */}
                    <div className="podium-col rank-1">
                      <div className="podium-avatar-wrap">
                        <span className="podium-crown gold">👑</span>
                        <img src={top3[0].avatar} alt={top3[0].name} className="podium-avatar gold-border" />
                      </div>
                      <div className="podium-name">{top3[0].name}</div>
                      <div className="podium-badge gold">{top3[0].rankBadge}</div>
                      <div className="podium-points highlight">{top3[0].weeklyPoints} pct</div>
                      <div className="podium-pedestal p-1">1</div>
                    </div>

                    {/* Rank 3 */}
                    <div className="podium-col rank-3">
                      <div className="podium-avatar-wrap">
                        <span className="podium-crown bronze">🥉</span>
                        <img src={top3[2].avatar} alt={top3[2].name} className="podium-avatar" />
                      </div>
                      <div className="podium-name">{top3[2].name}</div>
                      <div className="podium-badge">{top3[2].rankBadge}</div>
                      <div className="podium-points">{top3[2].weeklyPoints} pct</div>
                      <div className="podium-pedestal p-3">3</div>
                    </div>
                  </div>
                )}

                {/* Rest of the List */}
                <div className="leaderboard-list">
                  {rest.map((entry) => {
                    const isYou = entry.isCurrentUser || entry.userId === currentUser?.id;
                    return (
                      <div key={entry.userId} className={`leaderboard-row ${isYou ? 'current-user-row' : ''}`}>
                        <div className="lb-rank">#{entry.rank}</div>
                        <img src={entry.avatar} alt={entry.name} className="lb-avatar" />
                        <div className="lb-user-info">
                          <div className="lb-name">
                            {entry.name} {isYou && <span className="lb-you-tag">(Tu)</span>}
                          </div>
                          <div className="lb-details">
                            <span className="lb-badge-pill">{entry.rankBadge}</span>
                            {entry.trustedReviewsCount > 0 && (
                              <span className="lb-trusted-pill">🧾 {entry.trustedReviewsCount} verificate</span>
                            )}
                          </div>
                        </div>
                        <div className="lb-points-col">
                          <span className="lb-weekly-pts">+{entry.weeklyPoints} pct</span>
                          <span className="lb-total-pts">{entry.totalPoints} total</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Current User Bottom Bar */}
                {currentUser ? (
                  <div className="current-user-lb-strip">
                    <div className="user-strip-left">
                      <img src={currentUser.avatar} alt="avatar" className="strip-avatar" />
                      <div>
                        <div className="strip-name">{currentUser.name}</div>
                        <div className="strip-badge">{currentUser.rankBadge || 'Vibe Hunter 🎯'}</div>
                      </div>
                    </div>
                    <div className="user-strip-stats">
                      <div className="strip-stat-item">
                        <span className="stat-label">Poziție</span>
                        <span className="stat-val">#{userEntry?.rank || '4'}</span>
                      </div>
                      <div className="strip-stat-item">
                        <span className="stat-label">Săptămâna asta</span>
                        <span className="stat-val highlight">+{currentUser.weeklyPoints || userEntry?.weeklyPoints || 0} pct</span>
                      </div>
                      <div className="strip-stat-item">
                        <span className="stat-label">Puncte Total</span>
                        <span className="stat-val">{currentUser.points || userEntry?.totalPoints || 0}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="lb-login-callout">
                    <span>💡 Vrei să apari pe podium și să aduni puncte pentru rezervări VIP?</span>
                    <button className="lb-login-btn" onClick={onOpenAuth}>
                      Conectează-te acum
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* Tab 2: Rules & How Points Work */}
        {activeTab === 'rules' && (
          <div className="leaderboard-rules-body">
            <h3>Cum funcționează sistemul de Puncte & Recompense?</h3>
            <p className="rules-lead">
              Comunitatea Cluj Explorer premiază exploratorii care descoperă și împărtășesc experiențe reale în cafenelele și restaurantele orașului.
            </p>

            <div className="rules-grid">
              <div className="rule-card">
                <div className="rule-icon">📝</div>
                <h4>Recenzie Standard</h4>
                <div className="rule-pts">+15 Puncte</div>
                <p>O părere sinceră despre atmosferă, mâncare și muzică. <em>Limită: maxim 1 recenzie standard per local pentru a preveni spam-ul.</em></p>
              </div>

              <div className="rule-card highlight-gold">
                <div className="rule-icon">🧾</div>
                <h4>Recenzie Verificată (Trusted)</h4>
                <div className="rule-pts">+75 Puncte (Prima) / +25 Puncte</div>
                <p>Încarcă o poză cu bonul fiscal sau nota de plată. Confirmată de sistem, are ștampilă de încredere și <strong>nu are limită de recenzii</strong> (fiecare vizită nouă e răsplătită!).</p>
              </div>

              <div className="rule-card">
                <div className="rule-icon">🚀</div>
                <h4>Bonus Pioneer Explorer</h4>
                <div className="rule-pts">+35 Puncte Extra</div>
                <p>Acordat când ești printre primii 3 exploratori care lasă o recenzie la un local nou pe hartă!</p>
              </div>

              <div className="rule-card">
                <div className="rule-icon">🔮</div>
                <h4>Bonus Vibe Oracle</h4>
                <div className="rule-pts">+20 Puncte Extra</div>
                <p>Dacă vibe-ul selectat de tine este cel dominant la local (sau votezi vibe-ul care devine dominant), primești bonusul de precizie!</p>
              </div>
            </div>

            <div className="rewards-spend-banner">
              <div className="rewards-spend-icon">💎</div>
              <div>
                <h4>Ce faci cu punctele adunate?</h4>
                <p>
                  Folosește <strong>100 de Puncte</strong> la orice rezervare pentru a garanta instant masa VIP (la geam sau terasă) <strong>fără card bancar</strong> și fără taxe! În plus, la fiecare prag nou deblochezi titluri de onoare în Cluj.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function getDefaultLeaderboard(currentUser) {
  const currentId = currentUser?.id || 'user-demo-1';
  return {
    title: 'Top Explorers Cluj — Clasament Săptămânal',
    resetsIn: '3 zile, 14 ore și 20 min',
    entries: [
      {
        rank: 1,
        userId: 'user-seed-radu',
        name: 'Radu Mureșan',
        avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80',
        weeklyPoints: 380,
        totalPoints: 540,
        rankBadge: 'Cluj Legend 👑',
        trustedReviewsCount: 6,
        isCurrentUser: currentId === 'user-seed-radu'
      },
      {
        rank: 2,
        userId: 'user-seed-elena',
        name: 'Elena Vasilescu',
        avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80',
        weeklyPoints: 260,
        totalPoints: 385,
        rankBadge: 'Master Gourmet 💎',
        trustedReviewsCount: 4,
        isCurrentUser: currentId === 'user-seed-elena'
      },
      {
        rank: 3,
        userId: 'user-demo-1',
        name: currentUser?.name || 'Alexandru Popescu',
        avatar: currentUser?.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80',
        weeklyPoints: currentUser?.weeklyPoints || 145,
        totalPoints: currentUser?.points || 210,
        rankBadge: currentUser?.rankBadge || 'Vibe Hunter 🎯',
        trustedReviewsCount: 2,
        isCurrentUser: true
      },
      {
        rank: 4,
        userId: 'user-seed-andreea',
        name: 'Andreea Dobre',
        avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80',
        weeklyPoints: 130,
        totalPoints: 195,
        rankBadge: 'Vibe Hunter 🎯',
        trustedReviewsCount: 2,
        isCurrentUser: false
      },
      {
        rank: 5,
        userId: 'user-seed-cristi',
        name: 'Cristian Boc',
        avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80',
        weeklyPoints: 85,
        totalPoints: 110,
        rankBadge: 'Vibe Hunter 🎯',
        trustedReviewsCount: 1,
        isCurrentUser: false
      },
      {
        rank: 6,
        userId: 'user-seed-ioana',
        name: 'Ioana Moldovan',
        avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&auto=format&fit=crop&q=80',
        weeklyPoints: 45,
        totalPoints: 65,
        rankBadge: 'Novice Foodie 🌱',
        trustedReviewsCount: 0,
        isCurrentUser: false
      }
    ]
  };
}
