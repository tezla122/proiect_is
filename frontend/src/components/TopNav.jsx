import React from 'react';

function ToolButton({ className = '', ...props }) {
  return <button type="button" className={`map-tool ${className}`} {...props} />;
}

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
    onToggleVibeCrawl = () => {},
    isChristmasMode = false,
    onToggleChristmasMode = () => {}
  } = props || {};

  const favList = favoriteIds || currentUser?.favorites || [];
  const favoriteCount = favList.length;
  const userPoints = currentUser?.points || 0;
  const isAdmin = currentUser?.role === 'ADMIN';
  const sidebarAction = isSidebarCollapsed ? 'Arată lista de localuri' : 'Ascunde lista de localuri';

  const controls = (
    <nav className="map-toolbar" aria-label="Controale hartă">
      <ToolButton
        className="map-tool--sidebar"
        onClick={onToggleSidebar}
        title={sidebarAction}
        aria-label={sidebarAction}
        aria-expanded={!isSidebarCollapsed}
        aria-controls="venue-panel"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="3" />
          <path d="M9 4v16" />
        </svg>
      </ToolButton>
      <ToolButton onClick={onToggleRag} aria-expanded={isRagOpen} title="Cluj Vibe AI (Ctrl+K)">Vibe AI</ToolButton>
      <ToolButton onClick={onToggleInsights} aria-expanded={isInsightsOpen} title="Cluj City Insights">Insights</ToolButton>
      <ToolButton onClick={onToggleVibeCrawl} aria-expanded={isVibeCrawlOpen} title="Trasee pietonale">Vibe Crawl</ToolButton>
      <ToolButton onClick={onToggleOpenNow} aria-pressed={openNowFilter} title="Doar localuri deschise acum">Deschis acum</ToolButton>
      <ToolButton onClick={onToggleLeaderboard} aria-expanded={isLeaderboardOpen}>Clasament</ToolButton>
      <ToolButton onClick={onRecenterCluj} title="Centrează pe Cluj-Napoca">Cluj</ToolButton>
      <ToolButton onClick={onToggleMapMode} title="Schimbă stilul hărții" aria-pressed={mapMode === 'streets'}>
        {mapMode === 'satellite' ? 'Satelit' : 'Stradal'}
      </ToolButton>
      {mapMode === 'satellite' && (
        <ToolButton onClick={onToggleLabels} aria-pressed={labelsVisible} title="Etichete străzi">Străzi</ToolButton>
      )}
      <ToolButton
        className="map-tool--christmas"
        onClick={onToggleChristmasMode}
        aria-pressed={isChristmasMode}
        title={isChristmasMode ? 'Dezactivează atmosfera de Crăciun' : 'Activează atmosfera de Crăciun (zăpadă & luminițe)'}
      >
        <span aria-hidden="true">{isChristmasMode ? '🎄' : '❄️'}</span>
        <span>Crăciun</span>
      </ToolButton>
      {isAdmin && <ToolButton onClick={onOpenAdmin}>Admin</ToolButton>}
      {currentUser ? (
        <ToolButton onClick={onOpenProfile} title="Profil" aria-label={`Profil ${currentUser.name}, ${userPoints} puncte, ${favoriteCount} favorite`}>
          {currentUser.avatar && <img src={currentUser.avatar} alt="" className="h-6 w-6 rounded-full object-cover" />}
          <span className="max-w-24 truncate">{currentUser.name}</span>
          <span className="tabular-nums text-slate-300" title="Puncte">{userPoints} pct.</span>
          {favoriteCount > 0 && <span className="tabular-nums text-sky-300" title="Favorite">♥ {favoriteCount}</span>}
        </ToolButton>
      ) : (
        <ToolButton className="map-tool--primary" onClick={onOpenAuth}>Conectare</ToolButton>
      )}
    </nav>
  );

  return (
    <header className={`map-taskbar ${isChristmasMode ? 'map-taskbar--christmas' : ''}`}>
      <h1 className="map-taskbar-brand">
        <i className="map-taskbar-logo-wrap">
          <img className="map-taskbar-brand-icon" src="/icon.jpeg" width="26" height="26" alt="" aria-hidden="true" />
          {isChristmasMode && (
            <svg className="xmas-santa-hat" viewBox="0 0 32 24" width="23" height="18" aria-hidden="true">
              <path d="M4 18 C7 6, 17 2, 26 9 C21 9, 18 13, 21 18 Z" fill="#dc2626" stroke="#991b1b" strokeWidth="1" />
              <rect x="2" y="16" width="21" height="5" rx="2.5" fill="#ffffff" />
              <circle cx="27" cy="10" r="3.4" fill="#ffffff" />
            </svg>
          )}
        </i>
        <span>Vibezzz</span>
        {isChristmasMode && <em className="xmas-brand-badge">❄️ Crăciun</em>}
      </h1>
      {controls}
    </header>
  );
}
