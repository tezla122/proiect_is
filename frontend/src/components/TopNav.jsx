import React from 'react';

export default function TopNav(props = {}) {
  const {
    labelsVisible = true,
    onToggleLabels = () => {},
    isSidebarCollapsed = false,
    onToggleSidebar = () => {},
    currentUser = null,
    onOpenAuth = () => {},
    onOpenProfile = () => {},
    onOpenLeaderboard = () => {}
  } = props || {};
  const favoriteCount = currentUser?.favorites?.length || 0;
  const userPoints = currentUser?.points || 0;

  return (
    <>
      <button
        className={`toggle-btn ${isSidebarCollapsed ? 'collapsed' : ''}`}
        onClick={onToggleSidebar}
        title="Comută panou"
      >
        ☰
      </button>

      <div className="top-nav-bar">
        {/* Weekly Leaderboard Button */}
        <button className="nav-pill-btn leaderboard-pill-btn" onClick={onOpenLeaderboard} title="Vezi Top Exploratori Cluj">
          <span className="trophy-bounce">🏆</span> Leaderboard
        </button>

        {/* User Account / Auth Button */}
        {currentUser ? (
          <button className="nav-pill-btn user-profile-pill" onClick={onOpenProfile}>
            <img src={currentUser.avatar} alt="avatar" className="nav-user-avatar" />
            <span className="nav-user-name">{currentUser.name}</span>
            <span className="nav-points-badge" title="Puncte Explorer">💎 {userPoints}</span>
            {favoriteCount > 0 && (
              <span className="nav-fav-badge">❤️ {favoriteCount}</span>
            )}
          </button>
        ) : (
          <button className="nav-pill-btn auth-pill-btn" onClick={onOpenAuth}>
            <span>👤</span> Conectare / Cont
          </button>
        )}

        {/* Labels Toggle */}
        <button
          className={`nav-pill-btn ${labelsVisible ? 'active' : ''}`}
          onClick={onToggleLabels}
        >
          <span>🏷️</span> Străzi: <strong>{labelsVisible ? 'ON' : 'OFF'}</strong>
        </button>
      </div>
    </>
  );
}
