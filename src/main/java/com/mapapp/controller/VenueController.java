package com.mapapp.controller;

import com.mapapp.model.Review;
import com.mapapp.model.Venue;
import com.mapapp.service.AuthService;
import com.mapapp.service.VenueService;
import com.mapapp.util.JwtUtil;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/venues")
@CrossOrigin(origins = "*")
public class VenueController {

    private final VenueService venueService;
    private final AuthService authService;

    public VenueController(VenueService venueService, AuthService authService) {
        this.venueService = venueService;
        this.authService = authService;
    }

    @GetMapping
    public List<Venue> getVenues(
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String vibe,
            @RequestParam(required = false) String search) {
        if (search != null && !search.isBlank()) {
            return venueService.searchVenues(search);
        }
        if (vibe != null && !vibe.isBlank()) {
            return venueService.getVenuesByVibe(vibe);
        }
        if ("restaurant".equalsIgnoreCase(type)) {
            return venueService.getRestaurants();
        }
        if ("cafe".equalsIgnoreCase(type)) {
            return venueService.getCafes();
        }
        return venueService.getAllVenues();
    }

    @GetMapping("/restaurants")
    public List<Venue> getRestaurants() {
        return venueService.getRestaurants();
    }

    @GetMapping("/cafes")
    public List<Venue> getCafes() {
        return venueService.getCafes();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Venue> getVenueById(@PathVariable int id) {
        return venueService.getVenueById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/{id}/reviews")
    public ResponseEntity<List<Review>> getVenueReviews(@PathVariable int id) {
        List<Review> reviews = venueService.getReviews(id);
        return ResponseEntity.ok(reviews);
    }

    @PostMapping("/{id}/vibe-vote")
    public ResponseEntity<?> voteVibe(
            @PathVariable int id,
            @RequestBody Map<String, String> body,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        if (userId == null) {
            return ApiErrors.unauthorized("Trebuie să fii autentificat pentru a vota un vibe.");
        }
        try {
            authService.requireActiveUser(userId);
        } catch (IllegalArgumentException e) {
            return ApiErrors.forbidden(e.getMessage());
        }
        String vibe = body.get("vibe");
        if (vibe == null || vibe.isBlank()) {
            return ResponseEntity.badRequest().build();
        }
        try {
            Venue updated = venueService.recordVibeVote(id, vibe);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }

    @PostMapping("/{id}/reviews")
    public ResponseEntity<?> addReview(
            @PathVariable int id,
            @RequestBody Review review,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {

        String userId = JwtUtil.extractUserId(authHeader);
        if (userId == null) {
            return ApiErrors.unauthorized("Trebuie să fii autentificat pentru a lăsa o recenzie!");
        }

        try {
            Review created = venueService.addReview(id, review, userId);
            return ResponseEntity.ok(created);
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.badRequest().body(err);
        }
    }

    @PostMapping("/{id}/reviews/{reviewId}/vote")
    public ResponseEntity<?> voteReview(
            @PathVariable int id,
            @PathVariable String reviewId,
            @RequestParam(defaultValue = "up") String type) {
        Review updated = venueService.recordReviewVote(id, reviewId, type);
        if (updated != null) {
            return ResponseEntity.ok(updated);
        }
        return ResponseEntity.ok(Collections.singletonMap("status", "ok"));
    }
}
