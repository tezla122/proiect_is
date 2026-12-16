package com.mapapp.model;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

public class Venue {
    private int id;
    private String name;
    private double lat;
    private double lng;
    private String type;         // restaurant, cafe
    private String vibe;         // primary / dominant vibe
    private String dominantVibe; // highest percentage vibe
    private List<String> vibes;  // multiple vibes
    private Map<String, Integer> vibeVotes = new ConcurrentHashMap<>();
    private double rating;
    private String review;       // primary recent review
    private String street;
    private String cuisine;
    private String imageUrl;
    @JsonProperty("openingHours")
    @JsonAlias({"opening_hours"})
    private String openingHours;
    private List<Review> reviews = new ArrayList<>();

    public Venue() {
        this.vibes = new ArrayList<>();
        this.reviews = new ArrayList<>();
        this.vibeVotes = new ConcurrentHashMap<>();
    }

    public Venue(int id, String name, double lat, double lng, String type, String vibe, double rating, String review, String street, String cuisine, String imageUrl) {
        this.id = id;
        this.name = name;
        this.lat = lat;
        this.lng = lng;
        this.type = type;
        this.vibe = vibe;
        this.dominantVibe = vibe;
        this.rating = rating;
        this.review = review;
        this.street = street;
        this.cuisine = cuisine;
        this.imageUrl = imageUrl;
        this.vibes = new ArrayList<>();
        if (vibe != null && !vibe.isBlank()) {
            this.vibes.add(vibe);
        }
        this.reviews = new ArrayList<>();
        this.vibeVotes = new ConcurrentHashMap<>();
    }

    public int getId() {
        return id;
    }

    public void setId(int id) {
        this.id = id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public double getLat() {
        return lat;
    }

    public void setLat(double lat) {
        this.lat = lat;
    }

    public double getLng() {
        return lng;
    }

    public void setLng(double lng) {
        this.lng = lng;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public String getVibe() {
        return dominantVibe != null ? dominantVibe : vibe;
    }

    public void setVibe(String vibe) {
        this.vibe = vibe;
        if (this.dominantVibe == null) {
            this.dominantVibe = vibe;
        }
    }

    public String getDominantVibe() {
        return dominantVibe != null ? dominantVibe : vibe;
    }

    public void setDominantVibe(String dominantVibe) {
        this.dominantVibe = dominantVibe;
        this.vibe = dominantVibe;
    }

    public List<String> getVibes() {
        return vibes != null ? vibes : new ArrayList<>();
    }

    public void setVibes(List<String> vibes) {
        this.vibes = vibes;
    }

    public Map<String, Integer> getVibeVotes() {
        return vibeVotes != null ? vibeVotes : new ConcurrentHashMap<>();
    }

    public void setVibeVotes(Map<String, Integer> vibeVotes) {
        this.vibeVotes = vibeVotes != null ? new ConcurrentHashMap<>(vibeVotes) : new ConcurrentHashMap<>();
        recalculateDominantVibe();
    }

    public double getRating() {
        return rating;
    }

    public void setRating(double rating) {
        this.rating = rating;
    }

    public String getReview() {
        return review;
    }

    public void setReview(String review) {
        this.review = review;
    }

    public String getStreet() {
        return street;
    }

    public void setStreet(String street) {
        this.street = street;
    }

    public String getCuisine() {
        return cuisine;
    }

    public void setCuisine(String cuisine) {
        this.cuisine = cuisine;
    }

    public String getImageUrl() {
        return imageUrl;
    }

    public void setImageUrl(String imageUrl) {
        this.imageUrl = imageUrl;
    }

    public String getOpeningHours() {
        return openingHours;
    }

    public void setOpeningHours(String openingHours) {
        this.openingHours = openingHours;
    }

    public List<Review> getReviews() {
        return reviews != null ? reviews : new ArrayList<>();
    }

    public void setReviews(List<Review> reviews) {
        this.reviews = reviews;
    }

    public synchronized void recordVibeVote(String vibeKey) {
        if (vibeKey == null || vibeKey.isBlank()) return;
        String cleanKey = vibeKey.toLowerCase().trim();

        if (this.vibeVotes == null) {
            this.vibeVotes = new ConcurrentHashMap<>();
        }

        this.vibeVotes.merge(cleanKey, 1, Integer::sum);
        recalculateDominantVibe();
    }

    private synchronized void recalculateDominantVibe() {
        if (this.vibeVotes == null || this.vibeVotes.isEmpty()) return;

        String topKey = null;
        int maxVotes = -1;

        for (Map.Entry<String, Integer> entry : this.vibeVotes.entrySet()) {
            if (entry.getValue() > maxVotes) {
                maxVotes = entry.getValue();
                topKey = entry.getKey();
            }
        }

        if (topKey != null) {
            this.dominantVibe = topKey;
            this.vibe = topKey;
            if (this.vibes == null) {
                this.vibes = new ArrayList<>();
            }
            if (!this.vibes.contains(topKey)) {
                this.vibes.add(0, topKey);
            }
        }
    }

    public void addReview(Review newReview) {
        if (this.reviews == null) {
            this.reviews = new ArrayList<>();
        }
        this.reviews.add(0, newReview);

        // Recalculate average rating rounded to half-step (1, 1.5, 2, ..., 5)
        double sum = 0.0;
        for (Review r : this.reviews) {
            sum += r.getRating();
        }
        double avg = sum / this.reviews.size();
        this.rating = Math.round(avg * 2.0) / 2.0;
        this.review = newReview.getComment();
        // Vibe votes for the review are recorded by VenueService.addReview, not here (they used to be counted twice).
    }

    public synchronized boolean removeReview(String reviewId) {
        if (this.reviews == null || reviewId == null) return false;
        boolean removed = this.reviews.removeIf(r -> reviewId.equals(r.getId()));
        if (removed && !this.reviews.isEmpty()) {
            double sum = 0.0;
            for (Review r : this.reviews) {
                sum += r.getRating();
            }
            double avg = sum / this.reviews.size();
            this.rating = Math.round(avg * 2.0) / 2.0;
            this.review = this.reviews.get(0).getComment();
        }
        return removed;
    }
}
