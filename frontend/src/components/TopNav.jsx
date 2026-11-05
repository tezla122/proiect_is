import React from 'react';

export default function TopNav({ labelsVisible, onToggleLabels, isSidebarCollapsed, onToggleSidebar }) {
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
          className={`nav-pill-btn ${labelsVisible ? 'active' : ''}`}
          onClick={onToggleLabels}
        >
          <span>🏷️</span> Străzi: <strong>{labelsVisible ? 'ON' : 'OFF'}</strong>
        </button>
      </div>
    </>
  );
}

