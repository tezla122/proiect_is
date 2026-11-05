package com.mapapp.service;

import com.mapapp.model.Review;
import com.mapapp.model.Venue;
import com.mapapp.repository.VenueRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class VenueService {

    private final VenueRepository venueRepository;

    public VenueService(VenueRepository venueRepository) {
        this.venueRepository = venueRepository;
    }

    public List<Venue> getAllVenues() {
        return venueRepository.findAll();
    }

    public Optional<Venue> getVenueById(int id) {
        return venueRepository.findById(id);
    }

    public List<Venue> getRestaurants() {
        return venueRepository.findByType("restaurant");
    }

    public List<Venue> getCafes() {
        return venueRepository.findByType("cafe");
    }

    public List<Venue> getVenuesByVibe(String vibe) {
        return venueRepository.findByVibe(vibe);
    }

    public List<Venue> searchVenues(String query) {
        return venueRepository.search(query);
    }

    public List<Review> getReviews(int venueId) {
        return venueRepository.getReviewsForVenue(venueId);
    }

    public Venue recordVibeVote(int venueId, String vibe) {
        return venueRepository.recordVibeVote(venueId, vibe);
    }

    public Review addReview(int venueId, Review review) {
        return venueRepository.addReview(venueId, review);
    }
}
