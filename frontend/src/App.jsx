import React, { useState, useEffect, useMemo } from 'react';
import ClujMap from './components/Map.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopNav from './components/TopNav.jsx';
import Legend from './components/Legend.jsx';
import ReviewPinBoard from './components/ReviewPinBoard.jsx';
import AuthModal from './components/AuthModal.jsx';
import ProfileModal from './components/ProfileModal.jsx';
import ReservationModal from './components/ReservationModal.jsx';

export default function App() {
  const [allVenues, setAllVenues] = useState([]);
  const [currentFilter, setCurrentFilter] = useState('all');
  const [currentVibeFilter, setCurrentVibeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [labelsVisible, setLabelsVisible] = useState(true);

  // Auth & Profile State
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('cluj_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  // Pin Board Modal State
  const [activePinBoardVenue, setActivePinBoardVenue] = useState(null);
  const [pinBoardInitialTab, setPinBoardInitialTab] = useState('board');

  // Reservation Modal State
  const [reservationVenue, setReservationVenue] = useState(null);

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
        // Fallback to static if backend isn't up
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

  // Filter & Search logic
  const filteredVenues = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return allVenues.filter((v) => {
      // Type filter
      const matchType = currentFilter === 'all' || v.type === currentFilter;
      if (!matchType) return false;

      // Vibe filter
      if (currentVibeFilter !== 'all') {
        const matchesVibe =
          v.vibe === currentVibeFilter ||
          (Array.isArray(v.vibes) && v.vibes.includes(currentVibeFilter));
        if (!matchesVibe) return false;
      }

      // Search query
      if (!q) return true;

      const nameMatch = v.name && v.name.toLowerCase().includes(q);
      const streetMatch = v.street && v.street.toLowerCase().includes(q);
      const cuisineMatch = v.cuisine && v.cuisine.toLowerCase().includes(q);
      const vibeMatch = v.vibe && v.vibe.toLowerCase().includes(q);
      const vibesMatch =
        Array.isArray(v.vibes) &&
        v.vibes.some((vb) => vb.toLowerCase().includes(q));

      return nameMatch || streetMatch || cuisineMatch || vibeMatch || vibesMatch;
    });
  }, [allVenues, currentFilter, currentVibeFilter, searchQuery]);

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
    setActivePinBoardVenue(venue);
    setPinBoardInitialTab(tab);
  };

  const handleClosePinBoard = () => {
    setActivePinBoardVenue(null);
  };

  const handleOpenReservation = (venue) => {
    setReservationVenue(venue);
  };

  const handleCloseReservation = () => {
    setReservationVenue(null);
  };

  // Toggle Favorite
  const handleToggleFavorite = async (venueId) => {
    if (!currentUser) {
      setIsAuthModalOpen(true);
      return;
    }

    const token = localStorage.getItem('cluj_auth_token');
    const currentFavs = currentUser.favorites || [];
    const isAlreadyFav = currentFavs.includes(venueId);
    const updatedFavs = isAlreadyFav
      ? currentFavs.filter((id) => id !== venueId)
      : [...currentFavs, venueId];

    // Optimistic update
    const updatedUser = { ...currentUser, favorites: updatedFavs };
    setCurrentUser(updatedUser);
    localStorage.setItem('cluj_auth_user', JSON.stringify(updatedUser));

    // Backend sync
    if (token) {
      fetch(`/api/auth/favorites/${venueId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      }).catch(() => {});
    }
  };

  // Auth handlers
  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
  };

  const handleLogout = () => {
    localStorage.removeItem('cluj_auth_token');
    localStorage.removeItem('cluj_auth_user');
    setCurrentUser(null);
    setIsProfileModalOpen(false);
  };

  // Add review handler
  const handleAddReview = async (venueId, newReview) => {
    try {
      fetch(`/api/venues/${venueId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newReview)
      }).catch(() => {});
    } catch {}

    setAllVenues((prevVenues) => {
      return prevVenues.map((v) => {
        if (v.id === venueId) {
          const currentReviews = v.reviews || [];
          const updatedReviews = [newReview, ...currentReviews];
          const newSum = updatedReviews.reduce((acc, r) => acc + (r.rating || 5), 0);
          const newAvgRating = Math.round((newSum / updatedReviews.length) * 10) / 10;

          const updatedVenue = {
            ...v,
            rating: newAvgRating,
            review: newReview.comment,
            reviews: updatedReviews
          };

          if (activePinBoardVenue && activePinBoardVenue.id === venueId) {
            setActivePinBoardVenue(updatedVenue);
          }

          return updatedVenue;
        }
        return v;
      });
    });
  };

  return (
    <div className="app-container">
      <ClujMap
        allVenues={allVenues}
        visibleVenues={filteredVenues}
        selectedVenue={selectedVenue}
        labelsVisible={labelsVisible}
        onOpenPinBoard={handleOpenPinBoard}
        onOpenReservation={handleOpenReservation}
        currentUser={currentUser}
        onToggleFavorite={handleToggleFavorite}
      />

      <Sidebar
        venues={filteredVenues}
        totalCounts={totalCounts}
        currentFilter={currentFilter}
        onFilterChange={setCurrentFilter}
        currentVibeFilter={currentVibeFilter}
        onVibeFilterChange={setCurrentVibeFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSelectVenue={handleSelectVenue}
        onOpenPinBoard={handleOpenPinBoard}
        onOpenReservation={handleOpenReservation}
        currentUser={currentUser}
        onToggleFavorite={handleToggleFavorite}
        isCollapsed={isSidebarCollapsed}
      />

      <TopNav
        labelsVisible={labelsVisible}
        onToggleLabels={() => setLabelsVisible((prev) => !prev)}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenProfile={() => setIsProfileModalOpen(true)}
      />

      <Legend />

      {/* Review Pin Board Modal */}
      {activePinBoardVenue && (
        <ReviewPinBoard
          venue={activePinBoardVenue}
          initialTab={pinBoardInitialTab}
          onClose={handleClosePinBoard}
          onAddReview={handleAddReview}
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
        allVenues={allVenues}
        onSelectVenue={handleSelectVenue}
        onOpenReservation={handleOpenReservation}
        onToggleFavorite={handleToggleFavorite}
        onLogout={handleLogout}
      />

      {/* Table Reservation & Luhn Card Payment Modal */}
      <ReservationModal
        isOpen={!!reservationVenue}
        venue={reservationVenue}
        currentUser={currentUser}
        onClose={handleCloseReservation}
        onReservationSuccess={() => {}}
      />
    </div>
  );
}
