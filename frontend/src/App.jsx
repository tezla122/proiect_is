import React, { useState, useEffect, useMemo } from 'react';
import { App as KonstaApp } from 'konsta/react';
import ClujMap from './components/Map.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopNav from './components/TopNav.jsx';
import Legend from './components/Legend.jsx';
import ReviewPinBoard from './components/ReviewPinBoard.jsx';
import AuthModal from './components/AuthModal.jsx';
import ProfileModal from './components/ProfileModal.jsx';
import ReservationModal from './components/ReservationModal.jsx';
import LeaderboardModal from './components/LeaderboardModal.jsx';
import AdminPanel from './components/AdminPanel.jsx';
import PaymentReturnBanner from './components/PaymentReturnBanner.jsx';
import RagAssistant from './components/RagAssistant.jsx';
import CityInsightsModal from './components/CityInsightsModal.jsx';
import VibeCrawlPanel from './components/VibeCrawlPanel.jsx';
import ChristmasModeOverlay from './components/ChristmasModeOverlay.jsx';
import { calculateVibeBreakdown } from './vibesConfig.js';
import { loadOpeningHoursOverrides } from './utils/openingHours.js';

const CLUJ_CENTER_LAT = 46.7690;
const CLUJ_CENTER_LNG = 23.5898;

function approxDistSq(v) {
  const dLat = (v.lat || CLUJ_CENTER_LAT) - CLUJ_CENTER_LAT;
  const dLng = (v.lng || CLUJ_CENTER_LNG) - CLUJ_CENTER_LNG;
  return dLat * dLat + dLng * dLng;
}

export default function App() {
  const [allVenues, setAllVenues] = useState([]);
  const [currentFilter, setCurrentFilter] = useState('all');
  const [currentVibeFilters, setCurrentVibeFilters] = useState([]);
  const [vibeFilterMode, setVibeFilterMode] = useState('any'); // 'any' (măcar unul / OR) | 'all' (toate / AND)
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [minRatingFilter, setMinRatingFilter] = useState(0);
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [labelsVisible, setLabelsVisible] = useState(true);
  const [mapMode, setMapMode] = useState(() => {
    try {
      return localStorage.getItem('cluj_map_mode') || 'satellite';
    } catch {
      return 'satellite';
    }
  });
  const [recenterCounter, setRecenterCounter] = useState(0);

  // Custom user-created / community vibes
  const [customVibes, setCustomVibes] = useState(() => {
    try {
      const saved = localStorage.getItem('cluj_custom_vibes');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Auth & Profile State
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('cluj_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Guest Favorites state (works immediately even without logging in!)
  const [guestFavorites, setGuestFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem('cluj_guest_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const activeFavoriteIds = useMemo(() => {
    if (currentUser && Array.isArray(currentUser.favorites)) {
      return currentUser.favorites.map(Number);
    }
    return (guestFavorites || []).map(Number);
  }, [currentUser, guestFavorites]);

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
  const [isAdminPanelOpen, setIsAdminPanelOpen] = useState(false);
  const [isInsightsOpen, setIsInsightsOpen] = useState(false);
  const [isRagOpen, setIsRagOpen] = useState(false);
  const [ragCompareSeed, setRagCompareSeed] = useState(null);
  const [isVibeCrawlOpen, setIsVibeCrawlOpen] = useState(false);
  const [isChristmasMode, setIsChristmasMode] = useState(() => {
    try {
      const saved = localStorage.getItem('cluj_christmas_mode');
      if (saved === 'off') return false;
      if (saved === 'on') return true;
      return true; // Holiday Event Mode active by default for December
    } catch {
      return true;
    }
  });
  const [openNowFilter, setOpenNowFilter] = useState(false);
  const [openingHoursOverrides, setOpeningHoursOverrides] = useState(() => loadOpeningHoursOverrides());
  const [crawlRoute, setCrawlRoute] = useState(null);
  const [userLocation, setUserLocation] = useState(null);

  // Pin Board Modal State
  const [activePinBoardVenue, setActivePinBoardVenue] = useState(null);
  const [pinBoardInitialTab, setPinBoardInitialTab] = useState('board');

  // Reservation Modal State
  const [reservationVenue, setReservationVenue] = useState(null);

  // Global keyboard shortcuts: Ctrl+K / Cmd+K opens Vibe AI RAG; Escape closes active overlays
  useEffect(() => {
    const handleGlobalKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsRagOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        if (reservationVenue) setReservationVenue(null);
        else if (activePinBoardVenue) setActivePinBoardVenue(null);
        else if (isAuthModalOpen) setIsAuthModalOpen(false);
        else if (isProfileModalOpen) setIsProfileModalOpen(false);
        else if (isInsightsOpen) setIsInsightsOpen(false);
        else if (isAdminPanelOpen) setIsAdminPanelOpen(false);
        else if (isLeaderboardOpen) setIsLeaderboardOpen(false);
        else if (isVibeCrawlOpen) setIsVibeCrawlOpen(false);
        else if (isRagOpen) setIsRagOpen(false);
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, [reservationVenue, activePinBoardVenue, isAuthModalOpen, isProfileModalOpen, isInsightsOpen, isAdminPanelOpen, isLeaderboardOpen, isVibeCrawlOpen, isRagOpen]);

  // 1. Verify Auth on mount
  useEffect(() => {
    const token = localStorage.getItem('cluj_auth_token');
    if (token) {
      fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((user) => {
          if (user) {
            setCurrentUser(user);
            localStorage.setItem('cluj_auth_user', JSON.stringify(user));
          } else {
            localStorage.removeItem('cluj_auth_token');
            localStorage.removeItem('cluj_auth_user');
            setCurrentUser(null);
          }
        })
        .catch(() => {});
    }
  }, []);

  // 2. Load venues on mount
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      try {
        const res = await fetch('/api/venues');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            if (isMounted) setAllVenues(data);
            return;
          }
        }
      } catch (err) {
        // Fallback to static
      }

      try {
        const res = await fetch('/venues.json');
        if (res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0 && isMounted) {
            setAllVenues(data);
          }
        }
      } catch (err) {
        console.error('Failed to load static venues.json fallback:', err);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Add custom community vibe handler
  const handleAddCustomVibe = (id, vibeData) => {
    setCustomVibes((prev) => {
      const updated = { ...prev, [id]: vibeData };
      localStorage.setItem('cluj_custom_vibes', JSON.stringify(updated));
      return updated;
    });
  };

  // Filter, Search & Sort logic (Enhanced by Name, Street, Cuisine, Multi-Vibes, Rating & Proximity)
  const filteredVenues = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    const list = allVenues.filter((v) => {
      // Type filter
      const matchType = currentFilter === 'all' || v.type === currentFilter;
      if (!matchType) return false;

      // Minimum rating filter
      if (minRatingFilter > 0 && (v.rating || 0) < minRatingFilter) {
        return false;
      }

      // Multi-Vibe filter (Supports OR/any and AND/all modes)
      if (currentVibeFilters.length > 0) {
        if (vibeFilterMode === 'all') {
          const matchesAll = currentVibeFilters.every((vf) => {
            const hasVibeInVotes = v.vibeVotes && (v.vibeVotes[vf] || 0) > 0;
            const matchesDominant = v.dominantVibe === vf || v.vibe === vf;
            const matchesVibesArray = Array.isArray(v.vibes) && v.vibes.includes(vf);
            return hasVibeInVotes || matchesDominant || matchesVibesArray;
          });
          if (!matchesAll) return false;
        } else {
          const matchesAny = currentVibeFilters.some((vf) => {
            const hasVibeInVotes = v.vibeVotes && (v.vibeVotes[vf] || 0) > 0;
            const matchesDominant = v.dominantVibe === vf || v.vibe === vf;
            const matchesVibesArray = Array.isArray(v.vibes) && v.vibes.includes(vf);
            return hasVibeInVotes || matchesDominant || matchesVibesArray;
          });
          if (!matchesAny) return false;
        }
      }

      // Search query across all fields including vibe votes & review comments
      if (!q) return true;

      const nameMatch = v.name && v.name.toLowerCase().includes(q);
      const streetMatch = v.street && v.street.toLowerCase().includes(q);
      const cuisineMatch = v.cuisine && v.cuisine.toLowerCase().includes(q);
      const vibeMatch = v.vibe && v.vibe.toLowerCase().includes(q);
      const domMatch = v.dominantVibe && v.dominantVibe.toLowerCase().includes(q);
      const vibesMatch = Array.isArray(v.vibes) && v.vibes.some((vb) => vb.toLowerCase().includes(q));
      const votesMatch = v.vibeVotes && Object.keys(v.vibeVotes).some((vk) => vk.toLowerCase().includes(q));
      const reviewMatch = v.review && v.review.toLowerCase().includes(q);

      return nameMatch || streetMatch || cuisineMatch || vibeMatch || domMatch || vibesMatch || votesMatch || reviewMatch;
    });

    if (sortBy === 'rating_desc') {
      return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    if (sortBy === 'votes_desc') {
      return [...list].sort((a, b) => {
        const va = Object.values(a.vibeVotes || {}).reduce((acc, n) => acc + n, 0);
        const vb = Object.values(b.vibeVotes || {}).reduce((acc, n) => acc + n, 0);
        return vb - va;
      });
    }
    if (sortBy === 'center_dist') {
      return [...list].sort((a, b) => approxDistSq(a) - approxDistSq(b));
    }
    return list;
  }, [allVenues, currentFilter, currentVibeFilters, vibeFilterMode, searchQuery, sortBy, minRatingFilter]);

  const handleSurpriseMe = () => {
    const pool = filteredVenues.length > 0 ? filteredVenues : allVenues;
    if (pool.length === 0) return;
    const topPool = pool.filter((v) => (v.rating || 0) >= 4.5);
    const source = topPool.length > 0 ? topPool : pool;
    const pick = source[Math.floor(Math.random() * source.length)];
    if (pick) setSelectedVenue(pick);
  };

  const handleApplyAiFilters = (trace) => {
    if (!trace) return;
    setCurrentFilter(trace.detectedType || 'all');
    if (Array.isArray(trace.detectedVibes) && trace.detectedVibes.length > 0) {
      setCurrentVibeFilters(trace.detectedVibes);
      setVibeFilterMode('any');
    }
    if (trace.detectedMinRating) {
      setMinRatingFilter(trace.detectedMinRating);
    }
    setSearchQuery('');
    setIsSidebarCollapsed(false);
  };

  // Toggle single or multiple vibe filters
  const handleToggleVibeFilter = (vibeKey) => {
    if (!vibeKey || vibeKey === 'all') {
      setCurrentVibeFilters([]);
      return;
    }
    setCurrentVibeFilters((prev) => {
      if (prev.includes(vibeKey)) {
        return prev.filter((k) => k !== vibeKey);
      } else {
        return [...prev, vibeKey];
      }
    });
  };

  const handleToggleVibeFilterMode = () => {
    setVibeFilterMode((prev) => (prev === 'any' ? 'all' : 'any'));
  };

  // Total counts
  const totalCounts = useMemo(() => {
    const total = allVenues.length;
    const restaurants = allVenues.filter((v) => v.type === 'restaurant').length;
    const cafes = allVenues.filter((v) => v.type === 'cafe').length;
    return { total, restaurants, cafes };
  }, [allVenues]);

  const handleSelectVenue = (venue) => {
    setSelectedVenue(venue);
  };

  const handleOpenPinBoard = (venue, tab = 'board') => {
    const fresh = allVenues.find((v) => Number(v.id) === Number(venue?.id)) || venue;
    setActivePinBoardVenue(fresh);
    setPinBoardInitialTab(tab);
  };

  const handleClosePinBoard = () => {
    setActivePinBoardVenue(null);
  };

  const handleOpenReservation = (venue) => {
    const fresh = allVenues.find((v) => Number(v.id) === Number(venue?.id)) || venue;
    setReservationVenue(fresh);
  };

  const handleCloseReservation = () => {
    setReservationVenue(null);
  };

  // Toggle Favorite (Works for both logged in users and guests!)
  const handleToggleFavorite = async (venueId) => {
    const numId = Number(venueId);

    if (currentUser) {
      const token = localStorage.getItem('cluj_auth_token');
      const currentFavs = (currentUser.favorites || []).map(Number);
      const isAlreadyFav = currentFavs.includes(numId);
      const updatedFavs = isAlreadyFav
        ? currentFavs.filter((id) => id !== numId)
        : [...currentFavs, numId];

      const updatedUser = { ...currentUser, favorites: updatedFavs };
      setCurrentUser(updatedUser);
      localStorage.setItem('cluj_auth_user', JSON.stringify(updatedUser));

      if (token) {
        fetch(`/api/auth/favorites/${numId}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` }
        }).catch(() => {});
      }
    } else {
      // Guest local favorites
      setGuestFavorites((prev) => {
        const prevNums = prev.map(Number);
        const isAlready = prevNums.includes(numId);
        const updated = isAlready
          ? prevNums.filter((id) => id !== numId)
          : [...prevNums, numId];
        localStorage.setItem('cluj_guest_favorites', JSON.stringify(updated));
        return updated;
      });
    }
  };

  // Auth handlers
  const handleAuthSuccess = (user) => {
    if (guestFavorites.length > 0) {
      const userFavs = (user.favorites || []).map(Number);
      const merged = Array.from(new Set([...userFavs, ...guestFavorites.map(Number)]));
      user.favorites = merged;
      localStorage.removeItem('cluj_guest_favorites');
      setGuestFavorites([]);
      const token = localStorage.getItem('cluj_auth_token');
      // The endpoint TOGGLES, so only send the guest favorites the account doesn't have yet;
      // sending the account's own favorites would remove them on the server.
      const toAdd = Array.from(new Set(guestFavorites.map(Number))).filter((fId) => !userFavs.includes(fId));
      if (token) {
        toAdd.forEach((fId) => {
          fetch(`/api/auth/favorites/${fId}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` }
          }).catch(() => {});
        });
      }
    }
    setCurrentUser(user);
    localStorage.setItem('cluj_auth_user', JSON.stringify(user));
  };

  const handleLogout = () => {
    localStorage.removeItem('cluj_auth_token');
    localStorage.removeItem('cluj_auth_user');
    setCurrentUser(null);
    setIsProfileModalOpen(false);
  };

  // Add review handler (Dynamically updates percentage breakdown, dominant vibe & explorer points!)
  // Waits for the server: if it refuses the review (limit reached, duplicate, banned...),
  // throws its message so the board can show it, and nothing is added locally.
  // On success, local state uses the review the server saved (real points, id, author).
  const handleAddReview = async (venueId, draftReview) => {
    const token = localStorage.getItem('cluj_auth_token');
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    let res;
    try {
      res = await fetch(`/api/venues/${venueId}/reviews`, {
        method: 'POST',
        headers,
        body: JSON.stringify(draftReview)
      });
    } catch {
      throw new Error('Serverul nu a răspuns. Verifică conexiunea și încearcă din nou.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Recenzia nu a putut fi salvată. Încearcă din nou.');
    }
    const newReview = { ...draftReview, ...data };

    // Credit points to local user state
    if (currentUser) {
      const earned = newReview.pointsEarned || 15;
      const newPoints = (currentUser.points || 0) + earned;
      const newWeekly = (currentUser.weeklyPoints || 0) + earned;
      let badge = currentUser.rankBadge || 'Novice Foodie 🌱';
      if (newPoints >= 500) badge = 'Cluj Legend 👑';
      else if (newPoints >= 250) badge = 'Master Gourmet 💎';
      else if (newPoints >= 100) badge = 'Vibe Hunter 🎯';

      const updatedUser = {
        ...currentUser,
        points: newPoints,
        weeklyPoints: newWeekly,
        rankBadge: badge,
        trustedReviewsCount: (currentUser.trustedReviewsCount || 0) + (newReview.isTrusted ? 1 : 0),
        pioneerReviewsCount: (currentUser.pioneerReviewsCount || 0) + (newReview.pioneerBonus ? 1 : 0)
      };
      setCurrentUser(updatedUser);
      localStorage.setItem('cluj_auth_user', JSON.stringify(updatedUser));
    }

    setAllVenues((prevVenues) => {
      return prevVenues.map((v) => {
        if (v.id === venueId) {
          const currentReviews = v.reviews || [];
          const updatedReviews = [newReview, ...currentReviews];
          const newSum = updatedReviews.reduce((acc, r) => acc + (r.rating || 5), 0);
          const newAvgRating = Math.round((newSum / updatedReviews.length) * 2) / 2;

          // Increment vibe votes for all chosen vibes (up to 3)
          const updatedVibeVotes = { ...(v.vibeVotes || {}) };
          const vibesToRecord = newReview.vibes && newReview.vibes.length > 0
            ? newReview.vibes
            : (newReview.vibe ? [newReview.vibe] : []);
          vibesToRecord.forEach((vb) => {
            if (vb) {
              updatedVibeVotes[vb] = (updatedVibeVotes[vb] || 0) + 1;
            }
          });

          // Recalculate dominant vibe based on highest vote count
          const breakdown = calculateVibeBreakdown(updatedVibeVotes, customVibes);
          const newDominant = breakdown.dominantVibe;

          return {
            ...v,
            rating: newAvgRating,
            review: newReview.comment,
            reviews: updatedReviews,
            vibeVotes: updatedVibeVotes,
            dominantVibe: newDominant,
            vibe: newDominant
          };
        }
        return v;
      });
    });

    setActivePinBoardVenue((prev) => {
      if (!prev || prev.id !== venueId) return prev;
      const currentReviews = prev.reviews || [];
      const updatedReviews = [newReview, ...currentReviews];
      const newSum = updatedReviews.reduce((acc, r) => acc + (r.rating || 5), 0);
      const newAvgRating = Math.round((newSum / updatedReviews.length) * 2) / 2;
      const updatedVibeVotes = { ...(prev.vibeVotes || {}) };
      const vibesToRecord = newReview.vibes && newReview.vibes.length > 0
        ? newReview.vibes
        : (newReview.vibe ? [newReview.vibe] : []);
      vibesToRecord.forEach((vb) => {
        if (vb) updatedVibeVotes[vb] = (updatedVibeVotes[vb] || 0) + 1;
      });
      const breakdown = calculateVibeBreakdown(updatedVibeVotes, customVibes);
      return {
        ...prev,
        rating: newAvgRating,
        review: newReview.comment,
        reviews: updatedReviews,
        vibeVotes: updatedVibeVotes,
        dominantVibe: breakdown.dominantVibe,
        vibe: breakdown.dominantVibe
      };
    });

    setSelectedVenue((prev) => {
      if (!prev || prev.id !== venueId) return prev;
      const currentReviews = prev.reviews || [];
      const updatedReviews = [newReview, ...currentReviews];
      const newSum = updatedReviews.reduce((acc, r) => acc + (r.rating || 5), 0);
      const newAvgRating = Math.round((newSum / updatedReviews.length) * 2) / 2;
      const updatedVibeVotes = { ...(prev.vibeVotes || {}) };
      const vibesToRecord = newReview.vibes && newReview.vibes.length > 0
        ? newReview.vibes
        : (newReview.vibe ? [newReview.vibe] : []);
      vibesToRecord.forEach((vb) => {
        if (vb) updatedVibeVotes[vb] = (updatedVibeVotes[vb] || 0) + 1;
      });
      const breakdown = calculateVibeBreakdown(updatedVibeVotes, customVibes);
      return {
        ...prev,
        rating: newAvgRating,
        review: newReview.comment,
        reviews: updatedReviews,
        vibeVotes: updatedVibeVotes,
        dominantVibe: breakdown.dominantVibe,
        vibe: breakdown.dominantVibe
      };
    });

    return newReview;
  };

  // Sync review upvote/downvote counts back into allVenues so reopening PinBoard stays up-to-date
  const handleReviewVoted = (venueId, savedReview) => {
    if (!savedReview?.id) return;
    const patchList = (list) =>
      (list || []).map((r) =>
        r.id === savedReview.id
          ? { ...r, upvotes: savedReview.upvotes, downvotes: savedReview.downvotes }
          : r
      );
    setAllVenues((prev) =>
      prev.map((v) => (Number(v.id) === Number(venueId) ? { ...v, reviews: patchList(v.reviews) } : v))
    );
    setActivePinBoardVenue((prev) =>
      prev && Number(prev.id) === Number(venueId) ? { ...prev, reviews: patchList(prev.reviews) } : prev
    );
    setSelectedVenue((prev) =>
      prev && Number(prev.id) === Number(venueId) ? { ...prev, reviews: patchList(prev.reviews) } : prev
    );
  };

  const handleReservationSuccess = (reservation) => {
    if (reservation.paymentType === 'VIP_POINTS_REDEEMED' || reservation.paymentType === 'VIP_POINTS') {
      if (currentUser) {
        const newPoints = Math.max(0, (currentUser.points || 0) - 100);
        const updatedUser = { ...currentUser, points: newPoints };
        setCurrentUser(updatedUser);
        localStorage.setItem('cluj_auth_user', JSON.stringify(updatedUser));
      }
    }
  };

  const handleToggleMapMode = () => {
    setMapMode((prev) => {
      const next = prev === 'satellite' ? 'streets' : 'satellite';
      try {
        localStorage.setItem('cluj_map_mode', next);
      } catch {}
      return next;
    });
  };

  const handleRecenterCluj = () => {
    setRecenterCounter((prev) => prev + 1);
  };

  const handleToggleChristmasMode = () => {
    setIsChristmasMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('cluj_christmas_mode', next ? 'on' : 'off');
      } catch {}
      return next;
    });
  };

  return (
    <KonstaApp theme="ios" dark safeAreas={false} className={`app-container ${isChristmasMode ? 'christmas-mode' : ''}`}>
      <ClujMap
        allVenues={allVenues}
        visibleVenues={filteredVenues}
        selectedVenue={selectedVenue}
        labelsVisible={labelsVisible}
        mapMode={mapMode}
        recenterCounter={recenterCounter}
        onOpenPinBoard={handleOpenPinBoard}
        onOpenReservation={handleOpenReservation}
        currentUser={currentUser}
        favoriteIds={activeFavoriteIds}
        onToggleFavorite={handleToggleFavorite}
        customVibes={customVibes}
        openNowFilter={openNowFilter}
        openingHoursOverrides={openingHoursOverrides}
        onOpeningHoursChange={setOpeningHoursOverrides}
        crawlRoute={crawlRoute}
        crawlStopIds={(crawlRoute?.stops || []).map((s) => s.venue.id)}
        onUserLocation={setUserLocation}
      />

      <Sidebar
        venues={filteredVenues}
        totalCounts={totalCounts}
        currentFilter={currentFilter}
        onFilterChange={setCurrentFilter}
        currentVibeFilter={currentVibeFilters[0] || 'all'}
        currentVibeFilters={currentVibeFilters}
        onToggleVibeFilter={handleToggleVibeFilter}
        vibeFilterMode={vibeFilterMode}
        onToggleVibeFilterMode={handleToggleVibeFilterMode}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        sortBy={sortBy}
        onSortChange={setSortBy}
        minRatingFilter={minRatingFilter}
        onMinRatingChange={setMinRatingFilter}
        onSurpriseMe={handleSurpriseMe}
        onSelectVenue={handleSelectVenue}
        onOpenPinBoard={handleOpenPinBoard}
        onOpenReservation={handleOpenReservation}
        onCompareVenue={(venue) => {
          setRagCompareSeed({ venueId: venue.id, slot: 'A' });
          setIsRagOpen(true);
        }}
        currentUser={currentUser}
        favoriteIds={activeFavoriteIds}
        onToggleFavorite={handleToggleFavorite}
        customVibes={customVibes}
        isCollapsed={isSidebarCollapsed}
      />

      <TopNav
        labelsVisible={labelsVisible}
        onToggleLabels={() => setLabelsVisible((prev) => !prev)}
        mapMode={mapMode}
        onToggleMapMode={handleToggleMapMode}
        onRecenterCluj={handleRecenterCluj}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        currentUser={currentUser}
        favoriteIds={activeFavoriteIds}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
        isLeaderboardOpen={isLeaderboardOpen}
        onToggleLeaderboard={() => setIsLeaderboardOpen((prev) => !prev)}
        isInsightsOpen={isInsightsOpen}
        onToggleInsights={() => setIsInsightsOpen((prev) => !prev)}
        isRagOpen={isRagOpen}
        onToggleRag={() => setIsRagOpen((prev) => !prev)}
        onOpenAdmin={() => setIsAdminPanelOpen(true)}
        openNowFilter={openNowFilter}
        onToggleOpenNow={() => setOpenNowFilter((prev) => !prev)}
        isVibeCrawlOpen={isVibeCrawlOpen}
        onToggleVibeCrawl={() => setIsVibeCrawlOpen((prev) => !prev)}
        isChristmasMode={isChristmasMode}
        onToggleChristmasMode={handleToggleChristmasMode}
      />

      <ChristmasModeOverlay active={isChristmasMode} />

      <VibeCrawlPanel
        isOpen={isVibeCrawlOpen}
        onClose={() => setIsVibeCrawlOpen(false)}
        venues={filteredVenues.length > 0 ? filteredVenues : allVenues}
        customVibes={customVibes}
        openNowOnly={openNowFilter}
        crawlRoute={crawlRoute}
        userLocation={userLocation}
        onUserLocation={setUserLocation}
        onCrawlReady={setCrawlRoute}
        onClearCrawl={() => setCrawlRoute(null)}
        onSelectVenue={handleSelectVenue}
        onHoursUpdated={setOpeningHoursOverrides}
      />

      {crawlRoute && !isVibeCrawlOpen && (
        <div className="vibe-crawl-floating-hud" role="status">
          <span className="vibe-crawl-hud-label">
            🚶 Traseu activ: <strong>{crawlRoute.scenario?.label || 'Vibe Crawl'}</strong> ({crawlRoute.stops?.length || 0} opriri)
          </span>
          <button
            type="button"
            className="vibe-crawl-hud-btn"
            onClick={() => setIsVibeCrawlOpen(true)}
          >
            Detalii
          </button>
          <button
            type="button"
            className="vibe-crawl-hud-clear"
            onClick={() => setCrawlRoute(null)}
          >
            ✕ Șterge traseul
          </button>
        </div>
      )}

      <PaymentReturnBanner />

      <Legend
        activeVibeFilter={currentVibeFilters[0] || 'all'}
        activeVibeFilters={currentVibeFilters}
        onSelectVibeFilter={handleToggleVibeFilter}
        venues={allVenues}
      />

      {/* Cluj Vibe AI — Hybrid RAG Concierge Drawer */}
      <RagAssistant
        isOpen={isRagOpen}
        onToggle={() => setIsRagOpen((prev) => !prev)}
        onClose={() => setIsRagOpen(false)}
        allVenues={allVenues}
        customVibes={customVibes}
        onSelectVenue={(v) => {
          handleSelectVenue(v);
        }}
        onOpenPinBoard={handleOpenPinBoard}
        onOpenReservation={handleOpenReservation}
        onApplyAiFilters={handleApplyAiFilters}
        compareSeed={ragCompareSeed}
        onConsumeCompareSeed={() => setRagCompareSeed(null)}
        onOpenAuth={() => setIsAuthModalOpen(true)}
      />

      {/* Cluj City Insights — Executive Analytics Dashboard */}
      <CityInsightsModal
        isOpen={isInsightsOpen}
        onClose={() => setIsInsightsOpen(false)}
        allVenues={allVenues}
        customVibes={customVibes}
        onSelectVenue={handleSelectVenue}
        onFilterByVibe={(vb) => {
          setCurrentVibeFilters([vb]);
          setVibeFilterMode('any');
          setCurrentFilter('all');
          setSearchQuery('');
        }}
        onSearchStreet={(st) => {
          setSearchQuery(st);
          setCurrentVibeFilters([]);
          setCurrentFilter('all');
          setIsSidebarCollapsed(false);
        }}
      />

      {/* Review Pin Board Modal */}
      {activePinBoardVenue && (
        <ReviewPinBoard
          venue={activePinBoardVenue}
          initialTab={pinBoardInitialTab}
          onClose={handleClosePinBoard}
          onAddReview={handleAddReview}
          onReviewVoted={handleReviewVoted}
          customVibes={customVibes}
          onAddCustomVibe={handleAddCustomVibe}
          currentUser={currentUser}
          onOpenAuth={() => setIsAuthModalOpen(true)}
        />
      )}

      {/* Auth Modal (Login / Register) */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onAuthSuccess={handleAuthSuccess}
      />

      {/* Profile & Favorites Modal */}
      <ProfileModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        currentUser={currentUser}
        favoriteIds={activeFavoriteIds}
        allVenues={allVenues}
        onSelectVenue={handleSelectVenue}
        onOpenReservation={handleOpenReservation}
        onToggleFavorite={handleToggleFavorite}
        onLogout={handleLogout}
        onOpenLeaderboard={() => setIsLeaderboardOpen(true)}
      />

      {/* Weekly Leaderboard Modal */}
      <LeaderboardModal
        isOpen={isLeaderboardOpen}
        onClose={() => setIsLeaderboardOpen(false)}
        currentUser={currentUser}
        onOpenAuth={() => {
          setIsLeaderboardOpen(false);
          setIsAuthModalOpen(true);
        }}
      />

      <ReservationModal
        isOpen={!!reservationVenue}
        venue={reservationVenue}
        currentUser={currentUser}
        onClose={handleCloseReservation}
        onReservationSuccess={handleReservationSuccess}
      />

      <AdminPanel
        isOpen={isAdminPanelOpen}
        onClose={() => setIsAdminPanelOpen(false)}
        currentUser={currentUser}
        onVenueCreated={(venue) =>
          setAllVenues((prev) =>
            prev.some((v) => v.id === venue.id) ? prev : [...prev, venue]
          )
        }
        onReceiptModerated={(updated) => {
          if (!updated?.venueId || !updated?.reviewId) return;
          setAllVenues((prev) =>
            prev.map((v) => {
              if (v.id !== updated.venueId || !Array.isArray(v.reviews)) return v;
              if (updated.receiptStatus === 'REJECTED') {
                return {
                  ...v,
                  reviews: v.reviews.filter((r) => r.id !== updated.reviewId)
                };
              }
              return {
                ...v,
                reviews: v.reviews.map((r) =>
                  r.id === updated.reviewId
                    ? {
                        ...r,
                        isTrusted: updated.isTrusted,
                        receiptStatus: updated.receiptStatus,
                        pointsEarned: updated.pointsEarned
                      }
                    : r
                )
              };
            })
          );
          if (currentUser && updated.userId === currentUser.id) {
            const token = localStorage.getItem('cluj_auth_token');
            if (token) {
              fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } })
                .then((r) => (r.ok ? r.json() : null))
                .then((fresh) => { if (fresh) setCurrentUser(fresh); })
                .catch(() => {});
            }
          }
        }}
      />
    </KonstaApp>
  );
}
