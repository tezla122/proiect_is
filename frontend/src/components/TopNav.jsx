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
    onToggleVibeCrawl = () => {}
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
    <header className="map-taskbar">
      <h1 className="map-taskbar-brand">
        <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
          <path d="m3 6 6.5-2.5 7 3L23 4v16l-6.5 2.5-7-3L3 22Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9.5 4v15m7-12v15" stroke="currentColor" strokeWidth="1.4" />
        </svg>
        <span>Vibezzz</span>
      </h1>
      {controls}
    </header>
  );
}
