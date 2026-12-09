package com.mapapp.service;

import com.mapapp.model.Review;
import com.mapapp.model.User;
import com.mapapp.model.Venue;
import com.mapapp.repository.UserRepository;
import com.mapapp.repository.VenueRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class VenueService {

    private final VenueRepository venueRepository;
    private final UserRepository userRepository;
    private final UserPointsService userPointsService;
    private final RagService ragService;

    public VenueService(VenueRepository venueRepository, UserRepository userRepository, UserPointsService userPointsService, RagService ragService) {
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
        this.userPointsService = userPointsService;
        this.ragService = ragService;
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
        Venue updated = venueRepository.recordVibeVote(venueId, vibe);
        ragService.reindexVenue(venueId);
        return updated;
    }

    public Review addReview(int venueId, Review review, String userId) {
        if (userId == null || userId.isBlank()) {
            throw new IllegalArgumentException("Trebuie să fii autentificat pentru a lăsa o recenzie!");
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Utilizatorul nu a fost găsit."));
        if (user.isBanned()) {
            throw new IllegalArgumentException("Contul tău a fost suspendat.");
        }

        Venue venue = venueRepository.findById(venueId)
                .orElseThrow(() -> new IllegalArgumentException("Localul nu a fost găsit."));

        List<Review> existingReviews = venueRepository.getReviewsForVenue(venueId);

        boolean isTrusted = review.isTrusted();
        if (!isTrusted) {
            boolean alreadyHasNormalReview = existingReviews.stream()
                    .anyMatch(r -> userId.equals(r.getUserId()) && !r.isTrusted());
            if (alreadyHasNormalReview) {
                throw new IllegalArgumentException("Ai trimis deja o recenzie standard la acest local. Pentru a adăuga o nouă experiență, trimite o Recenzie Verificată cu bon fiscal!");
            }
        }

        int basePoints;
        if (isTrusted) {
            boolean hasPriorTrusted = existingReviews.stream()
                    .anyMatch(r -> userId.equals(r.getUserId()) && r.isTrusted());
            basePoints = hasPriorTrusted ? 25 : 75;
        } else {
            basePoints = 15;
        }

        boolean isPioneer = existingReviews.size() <= 2;
        int pioneerBonus = isPioneer ? 35 : 0;

        String targetVibe = review.getVibe() != null ? review.getVibe().toLowerCase().trim() : "chill";
        String currentDominant = venue.getDominantVibe() != null ? venue.getDominantVibe().toLowerCase().trim() : "";
        boolean isOracle = !currentDominant.isBlank() && currentDominant.equalsIgnoreCase(targetVibe);
        int oracleBonus = isOracle ? 20 : 0;

        int totalPoints = basePoints + pioneerBonus + oracleBonus;

        review.setUserId(userId);
        if (review.getAuthor() == null || review.getAuthor().isBlank() || "Oaspete".equalsIgnoreCase(review.getAuthor())) {
            review.setAuthor(user.getName());
        }
        review.setPointsEarned(totalPoints);
        review.setPioneerBonus(isPioneer);
        review.setOracleBonus(isOracle);

        if (review.getVibes() != null && !review.getVibes().isEmpty()) {
            for (String vb : review.getVibes()) {
                venueRepository.recordVibeVote(venueId, vb);
            }
        } else {
            venueRepository.recordVibeVote(venueId, targetVibe);
        }
        Review saved = venueRepository.addReview(venueId, review);
        userPointsService.addPoints(userId, totalPoints, isPioneer, isTrusted);
        ragService.reindexVenue(venueId);

        return saved;
    }

    public Review recordReviewVote(int venueId, String reviewId, String type) {
        Review updated = venueRepository.recordReviewVote(venueId, reviewId, type);
        ragService.reindexVenue(venueId);
        return updated;
    }
}
