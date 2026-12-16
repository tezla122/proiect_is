package com.mapapp.repository;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mapapp.model.Review;
import com.mapapp.model.Venue;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Repository;

import java.io.InputStream;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

@Repository
public class VenueRepository {

    private final List<Venue> venues = new CopyOnWriteArrayList<>();
    private final Map<Integer, List<Review>> venueReviews = new ConcurrentHashMap<>();
    // reviewId -> (userId -> "up" | "down"): at most one vote per user per review
    private final Map<String, Map<String, String>> reviewVotesByUser = new ConcurrentHashMap<>();
    // Audit log of rejected receipt reviews (removed from public venues, visible only to Admins)
    private final List<Review> rejectedReceiptAudit = new CopyOnWriteArrayList<>();

    // Curated high-res Unsplash restaurant & cafe ambiance images
    private static final String[] RESTAURANT_IMAGES = {
        "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1559339352-11d035aa65de?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1590846406792-0adc7f938f1d?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1537047902294-62a40c20a6ae?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1525610553991-2bede1a236e2?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1578474846511-04ba529f0b88?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1502301103665-0b95cc738daf?w=800&auto=format&fit=crop&q=80"
    };

    private static final String[] CAFE_IMAGES = {
        "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1521017432531-fbd92d768814?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1442512595331-e89e73853f31?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1507133750040-4a8f57021571?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1447933601403-0c6688de566e?w=800&auto=format&fit=crop&q=80",
        "https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=800&auto=format&fit=crop&q=80"
    };

    public VenueRepository() {
        loadVenuesFromJson();
    }

    private void loadVenuesFromJson() {
        try {
            ClassPathResource resource = new ClassPathResource("static/venues.json");
            if (resource.exists()) {
                try (InputStream is = resource.getInputStream()) {
                    ObjectMapper mapper = new ObjectMapper();
                    List<Venue> loaded = mapper.readValue(is, new TypeReference<List<Venue>>() {});
                    venues.addAll(loaded);
                }
            }
        } catch (Exception e) {
            System.err.println("Could not load static/venues.json: " + e.getMessage());
        }

        // Post-process to ensure rich images, expanded vibes and initial reviews
        for (Venue v : venues) {
            // Assign image if missing
            if (v.getImageUrl() == null || v.getImageUrl().isBlank()) {
                int index = Math.abs(v.getName().hashCode());
                if ("cafe".equalsIgnoreCase(v.getType())) {
                    v.setImageUrl(CAFE_IMAGES[index % CAFE_IMAGES.length]);
                } else {
                    v.setImageUrl(RESTAURANT_IMAGES[index % RESTAURANT_IMAGES.length]);
                }
            }

            // Ensure vibes list has primary vibe + complementary vibes
            List<String> vibes = v.getVibes();
            if (vibes.isEmpty() && v.getVibe() != null) {
                vibes.add(v.getVibe());
            }

            // Seed initial reviews if venue has none
            if (v.getReviews().isEmpty()) {
                List<Review> seedReviews = createInitialReviewsFor(v);
                v.setReviews(seedReviews);
                venueReviews.put(v.getId(), new CopyOnWriteArrayList<>(seedReviews));
            } else {
                venueReviews.put(v.getId(), new CopyOnWriteArrayList<>(v.getReviews()));
            }
        }
    }

    private List<Review> createInitialReviewsFor(Venue v) {
        List<Review> list = new ArrayList<>();
        String[] authors = {"Alexandru M.", "Ioana Pop", "Mihai D.", "Elena C.", "Vlad R.", "Andreea T.", "Cristian S."};
        String[] noteColors = {"yellow", "pink", "green", "blue", "purple", "orange"};
        int[] rotations = {-3, -2, -1, 1, 2, 3};
        Random rng = new Random(v.getId());

        String initialComment = v.getReview() != null && !v.getReview().isBlank()
                ? v.getReview()
                : "Atmosferă excelentă și servire impecabilă. Recomand cu încredere!";

        list.add(new Review(
                UUID.randomUUID().toString(),
                v.getId(),
                authors[rng.nextInt(authors.length)],
                v.getRating() > 0 ? v.getRating() : 4.8,
                v.getVibe() != null ? v.getVibe() : "chill",
                initialComment,
                "Acum 2 zile",
                noteColors[rng.nextInt(noteColors.length)],
                rotations[rng.nextInt(rotations.length)]
        ));

        // Add a second fun seed review
        String secondComment = "cafe".equalsIgnoreCase(v.getType())
                ? "Cafeaua de specialitate este preparată cu mare atenție. Loc ideal pentru relaxare."
                : "Mâncarea a fost delicioasă, ingrediente proaspete și plating deosebit. Revenim sigur!";

        list.add(new Review(
                UUID.randomUUID().toString(),
                v.getId(),
                authors[rng.nextInt(authors.length)],
                Math.min(5.0, v.getRating() + 0.2),
                v.getVibe() != null ? v.getVibe() : "cozy",
                secondComment,
                "Săptămâna trecută",
                noteColors[rng.nextInt(noteColors.length)],
                rotations[rng.nextInt(rotations.length)]
        ));

        return list;
    }

    /**
     * Adds a brand new venue to the in-memory store, assigning the next free id and
     * backfilling an ambiance image, a vibes list and seed reviews the same way the
     * JSON-loaded venues are post-processed. Returns the stored venue (with its id).
     */
    public Venue addVenue(Venue venue) {
        int newId = venues.stream().mapToInt(Venue::getId).max().orElse(0) + 1;
        venue.setId(newId);

        // Assign an ambiance image if the admin did not provide one
        if (venue.getImageUrl() == null || venue.getImageUrl().isBlank()) {
            int index = Math.abs(venue.getName() != null ? venue.getName().hashCode() : newId);
            if ("cafe".equalsIgnoreCase(venue.getType())) {
                venue.setImageUrl(CAFE_IMAGES[index % CAFE_IMAGES.length]);
            } else {
                venue.setImageUrl(RESTAURANT_IMAGES[index % RESTAURANT_IMAGES.length]);
            }
        }

        // Ensure the vibes list carries at least the primary vibe
        List<String> vibes = venue.getVibes();
        if (vibes.isEmpty() && venue.getVibe() != null && !venue.getVibe().isBlank()) {
            vibes.add(venue.getVibe());
            venue.setVibes(vibes);
        }

        // Seed initial reviews so the venue is not empty on the map and in RAG
        if (venue.getReviews().isEmpty()) {
            List<Review> seedReviews = createInitialReviewsFor(venue);
            venue.setReviews(seedReviews);
            venueReviews.put(newId, new CopyOnWriteArrayList<>(seedReviews));
        } else {
            venueReviews.put(newId, new CopyOnWriteArrayList<>(venue.getReviews()));
        }

        venues.add(venue);
        return venue;
    }

    public List<Venue> findAll() {
        return Collections.unmodifiableList(venues);
    }

    public Optional<Venue> findById(int id) {
        return venues.stream().filter(v -> v.getId() == id).findFirst();
    }

    public List<Venue> findByType(String type) {
        return venues.stream()
                .filter(v -> v.getType() != null && v.getType().equalsIgnoreCase(type))
                .collect(Collectors.toList());
    }

    public List<Venue> findByVibe(String vibe) {
        String query = vibe.toLowerCase().trim();
        return venues.stream()
                .filter(v -> (v.getVibe() != null && v.getVibe().equalsIgnoreCase(query)) ||
                             (v.getVibes() != null && v.getVibes().stream().anyMatch(vb -> vb.equalsIgnoreCase(query))))
                .collect(Collectors.toList());
    }

    public List<Venue> search(String query) {
        if (query == null || query.isBlank()) {
            return findAll();
        }
        String q = query.toLowerCase().trim();
        return venues.stream()
                .filter(v -> (v.getName() != null && v.getName().toLowerCase().contains(q)) ||
                             (v.getStreet() != null && v.getStreet().toLowerCase().contains(q)) ||
                             (v.getCuisine() != null && v.getCuisine().toLowerCase().contains(q)) ||
                             (v.getVibe() != null && v.getVibe().toLowerCase().contains(q)) ||
                             (v.getVibes() != null && v.getVibes().stream().anyMatch(vb -> vb.toLowerCase().contains(q))))
                .collect(Collectors.toList());
    }

    /** Trusted reviews by this user saved at or after sinceMillis; venueId null = across all venues. */
    public long countTrustedReviewsSince(String userId, long sinceMillis, Integer venueId) {
        return venueReviews.entrySet().stream()
                .filter(e -> venueId == null || e.getKey().equals(venueId))
                .flatMap(e -> e.getValue().stream())
                .filter(r -> r.isTrusted() && userId.equals(r.getUserId()) && r.getCreatedAt() >= sinceMillis)
                .count();
    }

    public List<Review> getReviewsForVenue(int venueId) {
        return venueReviews.getOrDefault(venueId, Collections.emptyList());
    }

    public Optional<Review> findReview(int venueId, String reviewId) {
        if (reviewId == null || reviewId.isBlank()) return Optional.empty();
        return venueReviews.getOrDefault(venueId, Collections.emptyList()).stream()
                .filter(r -> reviewId.equals(r.getId()))
                .findFirst();
    }

    public List<Review> findAllReceiptReviews() {
        List<Review> active = venueReviews.values().stream()
                .flatMap(List::stream)
                .filter(r -> (r.getReceiptImageUrl() != null && !r.getReceiptImageUrl().isBlank())
                        || r.getReceiptStatus() != null)
                .collect(Collectors.toList());
        List<Review> combined = new ArrayList<>(active);
        combined.addAll(rejectedReceiptAudit);
        combined.sort(Comparator
                .comparingInt((Review r) -> "PENDING".equals(r.getReceiptStatus()) ? 0 : 1)
                .thenComparing(Comparator.comparingLong(Review::getCreatedAt).reversed()));
        return combined;
    }

    public boolean removeReviewAndArchiveRejection(int venueId, Review review) {
        if (review == null || review.getId() == null) return false;
        List<Review> list = venueReviews.get(venueId);
        boolean removed = list != null && list.removeIf(r -> review.getId().equals(r.getId()));
        findById(venueId).ifPresent(v -> v.removeReview(review.getId()));
        if (removed) {
            rejectedReceiptAudit.add(0, review);
        }
        return removed;
    }

    public Venue recordVibeVote(int venueId, String vibe) {
        Optional<Venue> opt = findById(venueId);
        if (opt.isPresent()) {
            Venue v = opt.get();
            v.recordVibeVote(vibe);
            return v;
        }
        throw new IllegalArgumentException("Venue not found: " + venueId);
    }

    public Review addReview(int venueId, Review newReview) {
        Optional<Venue> opt = findById(venueId);
        if (opt.isEmpty()) {
            throw new IllegalArgumentException("Venue not found with id: " + venueId);
        }
        Venue venue = opt.get();

        if (newReview.getId() == null || newReview.getId().isBlank()) {
            newReview.setId(UUID.randomUUID().toString());
        }
        newReview.setVenueId(venueId);
        newReview.setCreatedAt(System.currentTimeMillis());
        if (newReview.getDate() == null || newReview.getDate().isBlank()) {
            newReview.setDate("Azi");
        }
        if (newReview.getNoteColor() == null) {
            String[] colors = {"yellow", "pink", "green", "blue", "purple", "orange"};
            newReview.setNoteColor(colors[new Random().nextInt(colors.length)]);
        }
        if (newReview.getRotation() == 0) {
            int[] rots = {-3, -2, -1, 1, 2, 3};
            newReview.setRotation(rots[new Random().nextInt(rots.length)]);
        }

        // Add to venue
        venue.addReview(newReview);

        // Update map
        List<Review> revList = venueReviews.computeIfAbsent(venueId, k -> new CopyOnWriteArrayList<>());
        revList.add(0, newReview);

        return newReview;
    }

    /**
     * Sets one user's vote on a review: "up", "down" or null (no vote).
     * Each user has at most one vote per review: their previous vote is taken off the
     * counters before the new one is applied. Returns null if the review does not exist.
     */
    public Review setReviewVote(int venueId, String reviewId, String userId, String vote) {
        Review r = venueReviews.getOrDefault(venueId, List.of()).stream()
                .filter(rev -> rev.getId() != null && rev.getId().equals(reviewId))
                .findFirst()
                .orElse(null);
        if (r == null) return null;

        synchronized (r) {
            Map<String, String> votes = reviewVotesByUser.computeIfAbsent(reviewId, k -> new ConcurrentHashMap<>());
            // put/remove return the user's previous vote (or null)
            String previous = (vote == null) ? votes.remove(userId) : votes.put(userId, vote);
            if ("up".equals(previous)) r.setUpvotes(Math.max(0, r.getUpvotes() - 1));
            if ("down".equals(previous)) r.setDownvotes(Math.max(0, r.getDownvotes() - 1));
            if ("up".equals(vote)) r.setUpvotes(r.getUpvotes() + 1);
            if ("down".equals(vote)) r.setDownvotes(r.getDownvotes() + 1);
        }
        return r;
    }
}
