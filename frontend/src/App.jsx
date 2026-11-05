import React, { useState, useEffect, useMemo } from 'react';
import ClujMap from './components/Map.jsx';
import Sidebar from './components/Sidebar.jsx';
import TopNav from './components/TopNav.jsx';
import Legend from './components/Legend.jsx';
import ReviewPinBoard from './components/ReviewPinBoard.jsx';

export default function App() {
  const [allVenues, setAllVenues] = useState([]);
  const [currentFilter, setCurrentFilter] = useState('all');
  const [currentVibeFilter, setCurrentVibeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [labelsVisible, setLabelsVisible] = useState(true);

  // Pin Board Modal State
  const [activePinBoardVenue, setActivePinBoardVenue] = useState(null);
  const [pinBoardInitialTab, setPinBoardInitialTab] = useState('board');

  // Load venues on mount
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      // 1. Try Spring Boot REST controller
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

      // 2. Fallback to /venues.json (from public/)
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
      // Type filter (all, restaurant, cafe)
      const matchType = currentFilter === 'all' || v.type === currentFilter;
      if (!matchType) return false;

      // Vibe filter
      if (currentVibeFilter !== 'all') {
        const matchesVibe = v.vibe === currentVibeFilter ||
          (Array.isArray(v.vibes) && v.vibes.includes(currentVibeFilter));
        if (!matchesVibe) return false;
      }

      // Search query
      if (!q) return true;

      const nameMatch = v.name && v.name.toLowerCase().includes(q);
      const streetMatch = v.street && v.street.toLowerCase().includes(q);
      const cuisineMatch = v.cuisine && v.cuisine.toLowerCase().includes(q);
      const vibeMatch = v.vibe && v.vibe.toLowerCase().includes(q);
      const vibesMatch = Array.isArray(v.vibes) && v.vibes.some((vb) => vb.toLowerCase().includes(q));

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

  // Add review handler (persists to backend and updates local React state)
  const handleAddReview = async (venueId, newReview) => {
    try {
      // Attempt backend POST
      fetch(`/api/venues/${venueId}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newReview)
      }).catch((err) => console.warn('Backend review sync skipped:', err));
    } catch (e) {
      // Offline fallback
    }

    // Optimistic / local update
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
        isCollapsed={isSidebarCollapsed}
      />

      <TopNav
        labelsVisible={labelsVisible}
        onToggleLabels={() => setLabelsVisible((prev) => !prev)}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
      />

      <Legend />

      {activePinBoardVenue && (
        <ReviewPinBoard
          venue={activePinBoardVenue}
          initialTab={pinBoardInitialTab}
          onClose={handleClosePinBoard}
          onAddReview={handleAddReview}
        />
      )}
    </div>
  );
}
