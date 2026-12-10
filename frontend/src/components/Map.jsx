import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { calculateVibeBreakdown, getVibeConfig, formatHalfRating } from '../vibesConfig.js';

// Markers and popups are built as HTML strings (innerHTML), so every value that comes from
// data (review text, author, vibe names, venue fields) must go through esc(), or a review
// containing "<img onerror=...>" would run script in other users' browsers (stored XSS).
const esc = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const CLUJ_CENTER = [23.5898, 46.7690];
const INITIAL_ZOOM = 15.5;

export default function ClujMap(props = {}) {
  const {
    allVenues = [],
    visibleVenues = [],
    selectedVenue = null,
    labelsVisible = true,
    mapMode = 'satellite',
    recenterCounter = 0,
    onOpenPinBoard = () => {},
    onOpenReservation = () => {},
    currentUser = null,
    favoriteIds = null,
    onToggleFavorite = () => {},
    customVibes = {}
  } = props || {};
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new window.Map());
  const activePopupRef = useRef(null);

  // 1. Initialize MapLibre Map instance
  useEffect(() => {
    if (mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: {
        version: 8,
        sources: {
          'streets-base': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution: '© Esri StreetMap'
          },
          'satellite-base': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution: '© Esri World Imagery'
          },
          'satellite-labels': {
            type: 'raster',
            tiles: [
              'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256,
            maxzoom: 19
          }
        },
        layers: [
          {
            id: 'background-layer',
            type: 'background',
            paint: {
              'background-color': '#f1f5f9'
            }
          },
          {
            id: 'streets-layer',
            type: 'raster',
            source: 'streets-base',
            minzoom: 0,
            maxzoom: 22,
            layout: { visibility: mapMode === 'streets' ? 'visible' : 'none' }
          },
          {
            id: 'satellite-layer',
            type: 'raster',
            source: 'satellite-base',
            minzoom: 0,
            maxzoom: 22,
            layout: { visibility: mapMode === 'satellite' ? 'visible' : 'none' }
          },
          {
            id: 'labels-layer',
            type: 'raster',
            source: 'satellite-labels',
            minzoom: 0,
            maxzoom: 22,
            layout: { visibility: (labelsVisible && mapMode === 'satellite') ? 'visible' : 'none' }
          }
        ]
      },
      center: CLUJ_CENTER,
      zoom: INITIAL_ZOOM,
      pitch: 0,
      maxPitch: 0,
      bearing: 0,
      dragRotate: false,
      touchPitch: false,
      pitchWithRotate: false
    });

    map.addControl(
      new maplibregl.NavigationControl({
        showCompass: false,
        showZoom: true
      }),
      'top-right'
    );

    // Custom Recenter Control
    class RecenterControl {
      onAdd(mapInstance) {
        this._map = mapInstance;
        this._container = document.createElement('div');
        this._container.className = 'maplibregl-ctrl maplibregl-ctrl-group';
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'maplibregl-ctrl-icon';
        btn.title = 'Re-centrează pe Cluj-Napoca';
        btn.style.display = 'flex';
        btn.style.alignItems = 'center';
        btn.style.justifyContent = 'center';
        btn.style.fontSize = '16px';
        btn.style.cursor = 'pointer';
        btn.innerHTML = '📍';
        btn.addEventListener('click', () => {
          mapInstance.flyTo({
            center: CLUJ_CENTER,
            zoom: INITIAL_ZOOM,
            pitch: 0,
            bearing: 0,
            duration: 800,
            essential: true
          });
        });
        this._container.appendChild(btn);
        return this._container;
      }
      onRemove() {
        if (this._container && this._container.parentNode) {
          this._container.parentNode.removeChild(this._container);
        }
        this._map = undefined;
      }
    }
    map.addControl(new RecenterControl(), 'top-right');

    const geolocate = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showUserLocation: true
    });
    map.addControl(geolocate, 'top-right');

    const handleResize = () => {
      if (mapRef.current) {
        mapRef.current.resize();
      }
    };
    window.addEventListener('resize', handleResize);

    map.on('load', () => {
      map.resize();
    });

    const t1 = setTimeout(() => {
      if (mapRef.current) mapRef.current.resize();
    }, 150);
    const t2 = setTimeout(() => {
      if (mapRef.current) mapRef.current.resize();
    }, 500);

    mapRef.current = map;

    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(t1);
      clearTimeout(t2);
      if (activePopupRef.current) {
        activePopupRef.current.remove();
        activePopupRef.current = null;
      }
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // 2. Fly to Cluj when recenter counter triggers
  useEffect(() => {
    if (recenterCounter > 0 && mapRef.current) {
      mapRef.current.flyTo({
        center: CLUJ_CENTER,
        zoom: INITIAL_ZOOM,
        pitch: 0,
        bearing: 0,
        duration: 800,
        essential: true
      });
    }
  }, [recenterCounter]);

  // 3. Toggle Layers & Map Mode safely
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const updateLayers = () => {
      try {
        if (map.getLayer && map.getLayer('streets-layer')) {
          map.setLayoutProperty(
            'streets-layer',
            'visibility',
            mapMode === 'streets' ? 'visible' : 'none'
          );
        }
        if (map.getLayer && map.getLayer('satellite-layer')) {
          map.setLayoutProperty(
            'satellite-layer',
            'visibility',
            mapMode === 'satellite' ? 'visible' : 'none'
          );
        }
        if (map.getLayer && map.getLayer('labels-layer')) {
          map.setLayoutProperty(
            'labels-layer',
            'visibility',
            labelsVisible && mapMode === 'satellite' ? 'visible' : 'none'
          );
        }
      } catch (err) {
        console.warn('Map layers update delayed:', err);
      }
    };

    if (map.isStyleLoaded()) {
      updateLayers();
    } else {
      map.once('styledata', updateLayers);
    }
  }, [mapMode, labelsVisible]);

  // 3. Create all markers with Dominant Vibe Color & Emoji!
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !allVenues || allVenues.length === 0) return;

    // Clear old markers if any
    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();

    allVenues.forEach((venue) => {
      if (!venue || typeof venue.lat !== 'number' || typeof venue.lng !== 'number') return;

      const breakdown = calculateVibeBreakdown(venue.vibeVotes, customVibes);
      const dominant = breakdown.topVibes[0] || {
        emoji: venue.type === 'restaurant' ? '🍽️' : '☕',
        color: venue.type === 'restaurant' ? '#ef4444' : '#3b82f6',
        label: 'General'
      };

      const el = document.createElement('div');
      el.className = `venue-marker marker-${venue.id}`;

      el.innerHTML = `
        <div class="marker-inner" style="--dominant-glow: ${esc(dominant.color)};">
          <svg viewBox="0 0 30 40" width="30" height="40">
            <defs>
              <filter id="shadow-${venue.id}" x="-30%" y="-20%" width="160%" height="150%">
                <feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="${esc(dominant.color)}" flood-opacity="0.6"/>
              </filter>
            </defs>
            <path d="M15 39 C14 31, 2 22, 2 14 A13 13 0 1 1 28 14 C28 22, 16 31, 15 39 Z"
                  fill="${esc(dominant.color)}"
                  stroke="#ffffff"
                  stroke-width="2"
                  stroke-linejoin="round"
                  filter="url(#shadow-${venue.id})" />
            <circle cx="15" cy="14" r="8.5" fill="#ffffff" />
            <text x="15" y="17.8" font-size="10" text-anchor="middle" dominant-baseline="central">
              ${esc(dominant.emoji)}
            </text>
          </svg>
        </div>
      `;

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        openPopup(venue);
      });

      const marker = new maplibregl.Marker({
        element: el,
        anchor: 'bottom'
      })
        .setLngLat([venue.lng, venue.lat])
        .addTo(map);

      markersRef.current.set(venue.id, { marker, element: el, venue });
    });
  }, [allVenues, customVibes]);

  // 4. Update Marker Visibility based on search & filter
  useEffect(() => {
    if (!visibleVenues) return;
    const visibleIds = new Set(visibleVenues.map((v) => v.id));

    markersRef.current.forEach(({ element }, id) => {
      const isVisible = visibleIds.has(id);
      element.style.display = isVisible ? 'block' : 'none';
    });
  }, [visibleVenues]);

  // 5. Handle venue selection (flyTo and open popup)
  useEffect(() => {
    if (!selectedVenue || !mapRef.current) return;

    mapRef.current.flyTo({
      center: [selectedVenue.lng, selectedVenue.lat],
      zoom: 18.2,
      pitch: 0,
      bearing: 0,
      duration: 800,
      essential: true
    });

    const timer = setTimeout(() => {
      openPopup(selectedVenue);
    }, 850);

    return () => clearTimeout(timer);
  }, [selectedVenue]);

  const openPopup = (venue) => {
    const map = mapRef.current;
    if (!map || !venue) return;

    if (activePopupRef.current) {
      activePopupRef.current.remove();
    }

    const reviews = venue.reviews || [];
    const latestReview = reviews[0] || {
      comment: venue.review || 'O alegere excelentă în Cluj!',
      author: 'Oaspete'
    };

    const breakdown = calculateVibeBreakdown(venue.vibeVotes, customVibes);
    const dominant = breakdown.topVibes[0] || {
      emoji: '✨',
      color: '#38bdf8',
      label: 'Chill',
      percent: 100
    };

    const favList = favoriteIds || currentUser?.favorites || [];
    const isFav = favList.map(Number).includes(Number(venue.id));

    // Build Vibe Stacked Bar HTML
    const barSegmentsHTML = breakdown.topVibes.map((v) =>
      `<div class="popup-vibe-bar-seg" style="width: ${Number(v.percent) || 0}%; background-color: ${esc(v.color)};" title="${esc(v.label)}: ${Number(v.percent) || 0}%"></div>`
    ).join('') + (breakdown.otherPercent > 0 ? `<div class="popup-vibe-bar-seg" style="width: ${breakdown.otherPercent}%; background-color: #64748b;" title="Altele: ${breakdown.otherPercent}%"></div>` : '');

    const pillsHTML = breakdown.topVibes.map((v) =>
      `<span class="popup-vibe-pill" style="border-color:${esc(v.color)}; color:${esc(v.color)};">
        ${esc(v.emoji)} ${esc(v.label)} <strong>${Number(v.percent) || 0}%</strong>
      </span>`
    ).join('') + (breakdown.otherPercent > 0 ? `<span class="popup-vibe-pill other">Altele <strong>${breakdown.otherPercent}%</strong></span>` : '');

    const fallbackImage = venue.type === 'cafe'
      ? 'https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800'
      : 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800';
    const safeImageUrl = venue.imageUrl || fallbackImage;

    const popupNode = document.createElement('div');
    popupNode.className = 'rich-popup-card';
    popupNode.innerHTML = `
      <div class="popup-image" style="background-image: url('${esc(safeImageUrl)}');">
        <span class="popup-badge" style="background-color: ${esc(dominant.color)}dd;">
          ${esc(dominant.emoji)} ${esc(dominant.label)} (${Number(dominant.percent) || 0}%)
        </span>

        <div style="position: absolute; bottom: 10px; right: 10px; display: flex; gap: 6px; align-items: center;">
          <button id="btn-fav-${venue.id}" class="popup-fav-btn ${isFav ? 'active' : ''}" title="Favorite">
            ${isFav ? '❤️' : '🤍'}
          </button>
          <span class="popup-rating-badge">★ ${formatHalfRating(venue.rating)}</span>
        </div>
      </div>

      <div class="popup-body">
        <h3>${esc(venue.name)}</h3>
        <div class="popup-street">📍 ${esc(venue.street || 'Cluj-Napoca')} ${venue.cuisine ? `• <em>${esc(venue.cuisine)}</em>` : ''}</div>

        <div class="popup-vibe-breakdown">
          <div class="popup-vibe-bar-track">
            ${barSegmentsHTML}
          </div>
          <div class="popup-vibe-pills-wrap">
            ${pillsHTML}
          </div>
        </div>

        <div class="popup-recent-review">
          <div class="recent-quote">&ldquo;${esc(latestReview.comment)}&rdquo;</div>
          <div class="recent-author">— ${esc(latestReview.author)}</div>
        </div>

        <div class="popup-actions">
          <button id="btn-pinboard-${venue.id}" class="popup-btn popup-btn-pinboard">
            📌 Pin Board (${reviews.length})
          </button>
          <button id="btn-reserve-${venue.id}" class="popup-btn popup-btn-reserve">
            📅 Rezervă Masă
          </button>
          <button id="btn-addrev-${venue.id}" class="popup-btn popup-btn-add">
            ✍️ Recenzie
          </button>
        </div>
      </div>
    `;

    // Attach button events
    const boardBtn = popupNode.querySelector(`#btn-pinboard-${venue.id}`);
    if (boardBtn) {
      boardBtn.addEventListener('click', () => {
        onOpenPinBoard(venue, 'board');
      });
    }

    const reserveBtn = popupNode.querySelector(`#btn-reserve-${venue.id}`);
    if (reserveBtn) {
      reserveBtn.addEventListener('click', () => {
        onOpenReservation(venue);
      });
    }

    const favBtn = popupNode.querySelector(`#btn-fav-${venue.id}`);
    if (favBtn) {
      let currentFav = isFav;
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onToggleFavorite(venue.id);
        currentFav = !currentFav;
        favBtn.innerHTML = currentFav ? '❤️' : '🤍';
        favBtn.classList.toggle('active', currentFav);
      });
    }

    const addBtn = popupNode.querySelector(`#btn-addrev-${venue.id}`);
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        onOpenPinBoard(venue, 'add');
      });
    }

    const popup = new maplibregl.Popup({ offset: [0, -36], maxWidth: '330px', className: 'custom-maplibre-popup' })
      .setLngLat([venue.lng, venue.lat])
      .setDOMContent(popupNode)
      .addTo(map);

    activePopupRef.current = popup;
  };

  return <div ref={mapContainerRef} className="map-container" />;
}
