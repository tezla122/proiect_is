import React, { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { VIBES_CONFIG } from '../vibesConfig.js';

const CLUJ_CENTER = [23.5898, 46.7690];
const INITIAL_ZOOM = 15.5;

export default function ClujMap({
  allVenues = [],
  visibleVenues = [],
  selectedVenue = null,
  labelsVisible = true,
  onOpenPinBoard = () => {},
  onOpenReservation = () => {},
  currentUser = null,
  onToggleFavorite = () => {}
}) {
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
          'google-satellite': {
            type: 'raster',
            tiles: [
              'https://mt0.google.com/vt/lyrs=s&hl=ro&x={x}&y={y}&z={z}',
              'https://mt1.google.com/vt/lyrs=s&hl=ro&x={x}&y={y}&z={z}',
              'https://mt2.google.com/vt/lyrs=s&hl=ro&x={x}&y={y}&z={z}',
              'https://mt3.google.com/vt/lyrs=s&hl=ro&x={x}&y={y}&z={z}'
            ],
            tileSize: 256,
            maxzoom: 20,
            attribution: '© Google Satellite'
          },
          'street-labels': {
            type: 'raster',
            tiles: [
              'https://a.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}@2x.png',
              'https://b.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}@2x.png',
              'https://c.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}@2x.png',
              'https://d.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}@2x.png'
            ],
            tileSize: 256,
            maxzoom: 20
          }
        },
        layers: [
          {
            id: 'satellite-clean',
            type: 'raster',
            source: 'google-satellite',
            minzoom: 0,
            maxzoom: 22
          },
          {
            id: 'street-labels-layer',
            type: 'raster',
            source: 'street-labels',
            minzoom: 0,
            maxzoom: 22,
            layout: { visibility: labelsVisible ? 'visible' : 'none' }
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

    const geolocate = new maplibregl.GeolocateControl({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showUserLocation: true
    });
    map.addControl(geolocate, 'top-right');

    // Auto-locate user on startup if supported
    map.on('load', () => {
      try {
        geolocate.trigger();
      } catch (e) {
        // Ignored if user has not yet interacted with page or denied permission
      }
    });

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // 2. Toggle Street Labels safely
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const updateVisibility = () => {
      try {
        if (map.getLayer && map.getLayer('street-labels-layer')) {
          map.setLayoutProperty(
            'street-labels-layer',
            'visibility',
            labelsVisible ? 'visible' : 'none'
          );
        }
      } catch (err) {
        console.warn('Labels layer not ready yet:', err);
      }
    };

    if (map.isStyleLoaded()) {
      updateVisibility();
    } else {
      map.once('styledata', updateVisibility);
    }
  }, [labelsVisible]);

  // 3. Create all markers once allVenues is loaded
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !allVenues || allVenues.length === 0) return;

    // Clear old markers if any
    markersRef.current.forEach(({ marker }) => marker.remove());
    markersRef.current.clear();

    allVenues.forEach((venue) => {
      if (!venue || typeof venue.lat !== 'number' || typeof venue.lng !== 'number') return;

      const el = document.createElement('div');
      el.className = `venue-marker marker-${venue.type || 'cafe'}`;

      const isRest = venue.type === 'restaurant';
      const pinColor = isRest ? '#ef4444' : '#3b82f6';
      const emoji = isRest ? '🍽️' : '☕';

      el.innerHTML = `
        <div class="marker-inner">
          <svg viewBox="0 0 28 38" width="28" height="38">
            <defs>
              <filter id="shadow-${venue.id}" x="-20%" y="-10%" width="140%" height="130%">
                <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.6"/>
              </filter>
            </defs>
            <path d="M14 37 C13 30, 2 21, 2 13 A12 12 0 1 1 26 13 C26 21, 15 30, 14 37 Z"
                  fill="${pinColor}"
                  stroke="#ffffff"
                  stroke-width="1.8"
                  stroke-linejoin="round"
                  filter="url(#shadow-${venue.id})" />
            <circle cx="14" cy="13" r="7.5" fill="#ffffff" />
            <text x="14" y="16.5" font-size="9.5" text-anchor="middle" dominant-baseline="central">
              ${emoji}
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
  }, [allVenues]);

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

    const vibesList = venue.vibes && venue.vibes.length > 0 ? venue.vibes : [venue.vibe || 'chill'];
    const vibesHTML = vibesList.map((v) => {
      const cfg = VIBES_CONFIG[v] || { emoji: '✨', label: v, color: '#38bdf8' };
      return `<span class="popup-vibe-tag" style="border-color:${cfg.color}; color:${cfg.color};">${cfg.emoji} ${cfg.label}</span>`;
    }).join('');

    const isFav = currentUser?.favorites?.includes(venue.id) || false;

    const popupNode = document.createElement('div');
    popupNode.className = 'rich-popup-card';
    popupNode.innerHTML = `
      <div class="popup-image" style="background-image: url('${venue.imageUrl}');">
        <span class="popup-badge">${venue.type === 'restaurant' ? '🍽️ Restaurant' : '☕ Cafenea'}</span>
        <div style="position: absolute; bottom: 10px; right: 10px; display: flex; gap: 6px; align-items: center;">
          <button id="btn-fav-${venue.id}" class="popup-fav-btn ${isFav ? 'active' : ''}" title="Favorite">
            ${isFav ? '❤️' : '🤍'}
          </button>
          <span class="popup-rating-badge">★ ${venue.rating}</span>
        </div>
      </div>
      <div class="popup-body">
        <h3>${venue.name}</h3>
        <div class="popup-street">📍 ${venue.street || 'Cluj-Napoca'}</div>
        ${venue.cuisine ? `<div class="popup-cuisine">Specific: <strong>${venue.cuisine}</strong></div>` : ''}
        
        <div class="popup-vibes-row">
          ${vibesHTML}
        </div>

        <div class="popup-recent-review">
          <div class="recent-quote">&ldquo;${latestReview.comment}&rdquo;</div>
          <div class="recent-author">— ${latestReview.author}</div>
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
      favBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        onToggleFavorite(venue.id);
        const nowFav = !isFav;
        favBtn.innerHTML = nowFav ? '❤️' : '🤍';
      });
    }

    const addBtn = popupNode.querySelector(`#btn-addrev-${venue.id}`);
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        onOpenPinBoard(venue, 'add');
      });
    }

    const popup = new maplibregl.Popup({ offset: [0, -36], maxWidth: '320px', className: 'custom-maplibre-popup' })
      .setLngLat([venue.lng, venue.lat])
      .setDOMContent(popupNode)
      .addTo(map);

    activePopupRef.current = popup;
  };

  return <div ref={mapContainerRef} className="map-container" />;
}
