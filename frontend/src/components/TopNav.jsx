import React from 'react';

export default function TopNav(props = {}) {
  const {
    labelsVisible = true,
    onToggleLabels = () => {},
    mapMode = 'satellite',
    onToggleMapMode = () => {},
    onRecenterCluj = () => {},
    isSidebarCollapsed = false,
    onToggleSidebar = () => {},
    currentUser = null,
    favoriteIds = null,
    onOpenAuth = () => {},
    onOpenProfile = () => {},
    isLeaderboardOpen = false,
    onToggleLeaderboard = () => {},
    isInsightsOpen = false,
    onToggleInsights = () => {},
    isRagOpen = false,
    onToggleRag = () => {},
    onOpenAdmin = () => {},
    openNowFilter = false,
    onToggleOpenNow = () => {},
    isVibeCrawlOpen = false,
    onToggleVibeCrawl = () => {}
  } = props || {};
  const favList = favoriteIds || currentUser?.favorites || [];
  const favoriteCount = favList.length;
  const userPoints = currentUser?.points || 0;
  const isAdmin = currentUser?.role === 'ADMIN';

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
        <button
          className={`nav-pill-btn ai-nav-pill-btn ${isRagOpen ? 'active' : ''}`}
          onClick={onToggleRag}
          title="Deschide Cluj Vibe AI — Recomandări RAG (Ctrl+K)"
        >
          <span>✨</span>
          <span>Vibe AI</span>
        </button>

        <button
          className={`nav-pill-btn insights-pill-btn ${isInsightsOpen ? 'active' : ''}`}
          onClick={onToggleInsights}
          title="Analiză & Statistici Cluj City Insights"
        >
          <span>📊</span>
          <span>Insights</span>
        </button>

        <button
          className={`nav-pill-btn crawl-pill-btn ${isVibeCrawlOpen ? 'active' : ''}`}
          onClick={onToggleVibeCrawl}
          title="Vibe Crawl — generator de trasee pietonale"
        >
          <span>🗺️</span>
          <span>Vibe Crawl</span>
        </button>

        <button
          className={`nav-pill-btn open-now-pill-btn ${openNowFilter ? 'active' : ''}`}
          onClick={onToggleOpenNow}
          title="Evidențiază localurile deschise acum (închise = semi-transparente)"
        >
          <span>🟢</span>
          <span>Deschis acum</span>
        </button>

        <button
          className={`nav-pill-btn leaderboard-pill-btn ${isLeaderboardOpen ? 'active' : ''}`}
          onClick={onToggleLeaderboard}
          title="Comută clasament Top Exploratori Cluj"
        >
          <span className="trophy-bounce">🏆</span>
          <span>Leaderboard</span>
          {isLeaderboardOpen && <span className="pill-dot-active">●</span>}
        </button>

        {currentUser ? (
          <>
            {isAdmin && (
              <button className="nav-pill-btn admin-pill-btn" onClick={onOpenAdmin}>
                <span>🛡️</span> Admin
              </button>
            )}
            <button className="nav-pill-btn user-profile-pill" onClick={onOpenProfile}>
              <img src={currentUser.avatar} alt="avatar" className="nav-user-avatar" />
              <span className="nav-user-name">{currentUser.name}</span>
              <span className="nav-points-badge" title="Puncte Explorer">💎 {userPoints}</span>
              {favoriteCount > 0 && (
                <span className="nav-fav-badge">❤️ {favoriteCount}</span>
              )}
            </button>
          </>
        ) : (
          <button className="nav-pill-btn auth-pill-btn" onClick={onOpenAuth}>
            <span>👤</span> Conectare / Cont
          </button>
        )}

        {/* Recenter Button */}
        <button
          className="nav-pill-btn recenter-pill-btn"
          onClick={onRecenterCluj}
          title="Centrează harta pe Cluj-Napoca"
        >
          <span>📍</span> Cluj
        </button>

        {/* Map Mode Switcher (Satelit vs Stradal) */}
        <button
          className={`nav-pill-btn map-mode-pill-btn ${mapMode === 'streets' ? 'active' : ''}`}
          onClick={onToggleMapMode}
          title="Comută stil hartă (Satelit / Stradal)"
        >
          <span>{mapMode === 'satellite' ? '🛰️ Satelit' : '🗺️ Stradal'}</span>
        </button>

        {/* Labels Toggle (visible in satellite mode) */}
        {mapMode === 'satellite' && (
          <button
            className={`nav-pill-btn ${labelsVisible ? 'active' : ''}`}
            onClick={onToggleLabels}
            title="Comută etichete străzi"
          >
            <span>🏷️</span> Străzi: <strong>{labelsVisible ? 'ON' : 'OFF'}</strong>
          </button>
        )}
      </div>
    </>
  );
}
