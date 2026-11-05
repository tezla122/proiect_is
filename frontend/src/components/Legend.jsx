import React from 'react';

export default function Legend() {
  return (
    <div className="legend">
      <div className="legend-item">
        <div className="legend-dot" style={{ background: '#ef4444' }}></div>
        <span>Restaurante (🍽️)</span>
      </div>
      <div className="legend-item">
        <div className="legend-dot" style={{ background: '#3b82f6' }}></div>
        <span>Cafenele (☕)</span>
      </div>
    </div>
  );
}

