package com.mapapp.service;

import com.mapapp.model.Review;
import com.mapapp.model.User;
import com.mapapp.model.Venue;
import com.mapapp.repository.UserRepository;
import com.mapapp.repository.VenueRepository;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Pattern;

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

    // Same format the UI produces for built-in and custom vibes (VibeSelector: [a-z0-9] only).
    // Anything else (spaces, "<", quotes...) is refused, so no markup is ever stored as a vibe.
    private static final Pattern VIBE_KEY = Pattern.compile("[a-z0-9]{1,30}");

    static String normalizeVibe(String raw) {
        String key = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        if (!VIBE_KEY.matcher(key).matches()) {
            throw new IllegalArgumentException("Vibe invalid: folosește doar litere și cifre, maximum 30 de caractere.");
        }
        return key;
    }

    // Trusted ("receipt") reviews give the most points, so the server limits them itself:
    // one receipt = one visit, and only a few visits a day count.
    public static final int MAX_TRUSTED_PER_VENUE_PER_DAY = 20;
    public static final int MAX_TRUSTED_PER_DAY = 40;
    private static final long DAY_MS = 24L * 60 * 60 * 1000;

    private void checkTrustedReviewAllowed(Review review, String userId, int venueId) {
        String receipt = review.getReceiptImageUrl();
        boolean hasReceipt = receipt != null && (receipt.startsWith("data:image/")
                || receipt.startsWith("https://") || receipt.startsWith("http://"));
        if (!hasReceipt) {
            throw new IllegalArgumentException("Recenzia verificată necesită o poză a bonului fiscal.");
        }
        long since = System.currentTimeMillis() - DAY_MS;
        if (venueRepository.countTrustedReviewsSince(userId, since, venueId) >= MAX_TRUSTED_PER_VENUE_PER_DAY) {
            throw new IllegalArgumentException("Ai atins limita de " + MAX_TRUSTED_PER_VENUE_PER_DAY + " recenzii verificate la acest local în 24 de ore. Revino după următoarea vizită!");
        }
        if (venueRepository.countTrustedReviewsSince(userId, since, null) >= MAX_TRUSTED_PER_DAY) {
            throw new IllegalArgumentException("Ai atins limita de " + MAX_TRUSTED_PER_DAY + " recenzii verificate în 24 de ore. Încearcă din nou mâine.");
        }
    }

    /**
     * Creates a new venue from admin input. Validates the required fields, normalizes the
     * vibes, stores it in the repository and reindexes the RAG engine so it is immediately
     * searchable and visible on the map.
     */
    public Venue createVenue(Venue venue) {
        if (venue == null) {
            throw new IllegalArgumentException("Date invalide pentru local.");
        }

        if (venue.getName() == null || venue.getName().isBlank()) {
            throw new IllegalArgumentException("Numele localului este obligatoriu.");
        }
        venue.setName(venue.getName().trim());

        String type = venue.getType() == null ? "" : venue.getType().trim().toLowerCase(Locale.ROOT);
        if (!type.equals("restaurant") && !type.equals("cafe")) {
            throw new IllegalArgumentException("Tipul trebuie să fie „restaurant” sau „cafe”.");
        }
        venue.setType(type);

        if (venue.getLat() == 0 || venue.getLng() == 0) {
            throw new IllegalArgumentException("Coordonatele (lat, lng) sunt obligatorii.");
        }
        // Cluj-Napoca bounding box: keep new pins somewhere plausible on the map
        if (venue.getLat() < 46.70 || venue.getLat() > 46.83 || venue.getLng() < 23.45 || venue.getLng() > 23.72) {
            throw new IllegalArgumentException("Coordonatele trebuie să fie în zona Cluj-Napoca (lat 46.70–46.83, lng 23.45–23.72).");
        }

        // Normalize vibes: the primary vibe first, then any extras, de-duplicated
        List<String> normalized = new ArrayList<>();
        if (venue.getVibe() != null && !venue.getVibe().isBlank()) {
            normalized.add(normalizeVibe(venue.getVibe()));
        }
        if (venue.getVibes() != null) {
            for (String vb : venue.getVibes()) {
                if (vb != null && !vb.isBlank()) {
                    String key = normalizeVibe(vb);
                    if (!normalized.contains(key)) {
                        normalized.add(key);
                    }
                }
            }
        }
        if (normalized.isEmpty()) {
            throw new IllegalArgumentException("Selectează cel puțin un vibe pentru local.");
        }
        venue.setVibes(normalized);
        venue.setDominantVibe(normalized.get(0));

        double rating = venue.getRating();
        venue.setRating(Math.max(0.0, Math.min(5.0, rating)));

        if (venue.getStreet() != null) venue.setStreet(venue.getStreet().trim());
        if (venue.getCuisine() != null) venue.setCuisine(venue.getCuisine().trim().toLowerCase(Locale.ROOT));

        Venue saved = venueRepository.addVenue(venue);
        ragService.reindexVenue(saved.getId());
        return saved;
    }

    public Venue recordVibeVote(int venueId, String vibe) {
        Venue updated = venueRepository.recordVibeVote(venueId, normalizeVibe(vibe));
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

        // Validate vibes before anything is recorded or any points are given
        String targetVibe = (review.getVibe() == null || review.getVibe().isBlank())
                ? "chill" : normalizeVibe(review.getVibe());
        // One vote per distinct vibe, at most 3 per review (the client could send duplicates)
        List<String> reviewVibes = review.getVibes() == null ? List.of() : review.getVibes().stream()
                .filter(vb -> vb != null && !vb.isBlank())
                .map(VenueService::normalizeVibe)
                .distinct()
                .limit(3)
                .toList();
        review.setVibe(targetVibe);
        review.setVibes(reviewVibes.isEmpty() ? null : reviewVibes);

        List<Review> existingReviews = venueRepository.getReviewsForVenue(venueId);

        boolean isTrusted = review.isTrusted();
        if (!isTrusted) {
            boolean alreadyHasNormalReview = existingReviews.stream()
                    .anyMatch(r -> userId.equals(r.getUserId()) && !r.isTrusted());
            if (alreadyHasNormalReview) {
                throw new IllegalArgumentException("Ai trimis deja o recenzie standard la acest local. Pentru a adăuga o nouă experiență, trimite o Recenzie Verificată cu bon fiscal!");
            }
            review.setReceiptImageUrl(null); // only trusted reviews carry a receipt
            review.setReceiptStatus(null);
            review.setReceiptBonusPoints(0);
        } else {
            checkTrustedReviewAllowed(review, userId, venueId);
        }

        int basePoints;
        if (isTrusted) {
            boolean hasPriorTrusted = existingReviews.stream()
                    .anyMatch(r -> userId.equals(r.getUserId()) && r.isTrusted());
            basePoints = hasPriorTrusted ? 25 : 75;
            review.setReceiptStatus("PENDING");
            review.setReceiptBonusPoints(Math.max(0, basePoints - 15));
        } else {
            basePoints = 15;
        }

        boolean isPioneer = existingReviews.size() <= 2;
        int pioneerBonus = isPioneer ? 35 : 0;

        String currentDominant = venue.getDominantVibe() != null ? venue.getDominantVibe().toLowerCase().trim() : "";
        boolean isOracle = !currentDominant.isBlank() && currentDominant.equalsIgnoreCase(targetVibe);
        int oracleBonus = isOracle ? 20 : 0;

        int totalPoints = basePoints + pioneerBonus + oracleBonus;

        review.setUserId(userId);
        // The author is always the account's name; the client can't post under another name
        review.setAuthor(user.getName());
        review.setPointsEarned(totalPoints);
        review.setPioneerBonus(isPioneer);
        review.setOracleBonus(isOracle);

        if (!reviewVibes.isEmpty()) {
            reviewVibes.forEach(vb -> venueRepository.recordVibeVote(venueId, vb));
        } else {
            venueRepository.recordVibeVote(venueId, targetVibe);
        }
        Review saved = venueRepository.addReview(venueId, review);
        userPointsService.addPoints(userId, totalPoints, isPioneer, isTrusted);
        ragService.reindexVenue(venueId);

        return saved;
    }

    /**
     * type: "up", "down" or "cancel" (withdraw the vote). "none", "cancel_up" and "cancel_down"
     * are also accepted for compatibility. Returns null if the review does not exist.
     */
    public Review recordReviewVote(int venueId, String reviewId, String userId, String type) {
        if (userId == null || userId.isBlank()) {
            throw new IllegalArgumentException("Trebuie să fii autentificat pentru a vota o recenzie.");
        }
        String t = type == null ? "" : type.trim().toLowerCase(Locale.ROOT);
        String vote;
        switch (t) {
            case "up", "down" -> vote = t;
            case "cancel", "none", "cancel_up", "cancel_down" -> vote = null;
            default -> throw new IllegalArgumentException("Tip de vot invalid. Folosește up, down sau cancel.");
        }
        Review updated = venueRepository.setReviewVote(venueId, reviewId, userId, vote);
        if (updated != null) {
            ragService.reindexVenue(venueId);
        }
        return updated;
    }

    /** Returns all reviews carrying a fiscal receipt (PENDING first) for the Admin moderation queue. */
    public List<Map<String, Object>> listReceiptsForAdmin() {
        List<Review> receipts = venueRepository.findAllReceiptReviews();
        List<Map<String, Object>> out = new ArrayList<>();
        for (Review r : receipts) {
            String venueName = venueRepository.findById(r.getVenueId())
                    .map(Venue::getName)
                    .orElse("Local #" + r.getVenueId());
            out.add(toAdminReceiptDto(r, venueName));
        }
        return out;
    }

    /**
     * Admin approves or rejects a submitted receipt.
     * - Approve: marks receiptStatus = APPROVED, keeps verified badge and points.
     * - Reject: marks receiptStatus = REJECTED, removes verified badge (isTrusted = false),
     *   and claws back the extra receipt bonus points from the author's account.
     */
    public Map<String, Object> moderateReceipt(int venueId, String reviewId, boolean approve) {
        Review review = venueRepository.findReview(venueId, reviewId)
                .orElseThrow(() -> new IllegalArgumentException("Recenzia cu bon nu a fost găsită."));

        synchronized (review) {
            boolean hasReceipt = (review.getReceiptImageUrl() != null && !review.getReceiptImageUrl().isBlank())
                    || review.getReceiptStatus() != null;
            if (!hasReceipt) {
                throw new IllegalArgumentException("Această recenzie nu conține un bon fiscal.");
            }
            String currentStatus = review.getReceiptStatus();
            if ("APPROVED".equals(currentStatus) || "REJECTED".equals(currentStatus)) {
                throw new IllegalArgumentException("Acest bon a fost deja verificat (" + currentStatus + ").");
            }

            if (approve) {
                review.setReceiptStatus("APPROVED");
                review.setTrusted(true);
            } else {
                review.setReceiptStatus("REJECTED");
                review.setTrusted(false);
                int pointsToRevoke = review.getPointsEarned();
                boolean wasPioneer = review.isPioneerBonus();
                userPointsService.revokeReceiptBonus(review.getUserId(), pointsToRevoke, wasPioneer);
                review.setPointsEarned(0);
                venueRepository.removeReviewAndArchiveRejection(venueId, review);
            }
        }

        ragService.reindexVenue(venueId);
        String venueName = venueRepository.findById(venueId)
                .map(Venue::getName)
                .orElse("Local #" + venueId);
        return toAdminReceiptDto(review, venueName);
    }

    private Map<String, Object> toAdminReceiptDto(Review r, String venueName) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("reviewId", r.getId());
        m.put("venueId", r.getVenueId());
        m.put("venueName", venueName);
        m.put("userId", r.getUserId());
        m.put("author", r.getAuthor());
        m.put("rating", r.getRating());
        m.put("comment", r.getComment());
        m.put("vibe", r.getVibe());
        m.put("vibes", r.getVibes());
        m.put("date", r.getDate());
        m.put("createdAt", r.getCreatedAt());
        m.put("receiptImageUrl", r.getReceiptImageUrl());
        m.put("receiptStatus", r.getReceiptStatus() != null ? r.getReceiptStatus() : "APPROVED");
        m.put("isTrusted", r.isTrusted());
        m.put("pointsEarned", r.getPointsEarned());
        return m;
    }
}
