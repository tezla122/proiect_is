package com.mapapp.controller;

import com.mapapp.model.Review;
import com.mapapp.model.Venue;
import com.mapapp.service.VenueService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/venues")
@CrossOrigin(origins = "*")
public class VenueController {

    private final VenueService venueService;

    public VenueController(VenueService venueService) {
        this.venueService = venueService;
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
    public ResponseEntity<Venue> voteVibe(
            @PathVariable int id,
            @RequestBody Map<String, String> body) {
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
    public ResponseEntity<Review> addReview(
            @PathVariable int id,
            @RequestBody Review review) {
        try {
            Review created = venueService.addReview(id, review);
            return ResponseEntity.ok(created);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.notFound().build();
        }
    }
}
