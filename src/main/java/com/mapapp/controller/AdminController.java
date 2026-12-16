package com.mapapp.controller;

import com.mapapp.model.UserDTO;
import com.mapapp.model.Venue;
import com.mapapp.service.AuthService;
import com.mapapp.service.VenueService;
import com.mapapp.util.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/admin")
@CrossOrigin(origins = "*")
public class AdminController {

    private final AuthService authService;
    private final VenueService venueService;

    public AdminController(AuthService authService, VenueService venueService) {
        this.authService = authService;
        this.venueService = venueService;
    }

    private static final String ADMIN_ONLY = "Acces interzis. Doar administratorii pot accesa această zonă.";

    private String requireAdmin(String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        if (userId == null) {
            return null;
        }
        // verify againts token and db
        if (!JwtUtil.isAdmin(authHeader) || !authService.isActiveAdmin(userId)) {
            return "FORBIDDEN";
        }
        return userId;
    }

    @GetMapping("/users")
    public ResponseEntity<?> listUsers(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        String result = requireAdmin(authHeader);
        if (result == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(result)) return ApiErrors.forbidden(ADMIN_ONLY);

        List<UserDTO> users = authService.listAllUsers();
        return ResponseEntity.ok(users);
    }

    @PostMapping("/users/{id}/ban")
    public ResponseEntity<?> banUser(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String adminId = requireAdmin(authHeader);
        if (adminId == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(adminId)) return ApiErrors.forbidden(ADMIN_ONLY);

        try {
            UserDTO updated = authService.banUser(adminId, id);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ApiErrors.badRequest(e.getMessage());
        }
    }

    @PostMapping("/venues")
    public ResponseEntity<?> createVenue(
            @RequestBody Venue venue,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String adminId = requireAdmin(authHeader);
        if (adminId == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(adminId)) return ApiErrors.forbidden(ADMIN_ONLY);

        try {
            Venue created = venueService.createVenue(venue);
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (IllegalArgumentException e) {
            return ApiErrors.badRequest(e.getMessage());
        }
    }

    @PostMapping("/users/{id}/restore")
    public ResponseEntity<?> restoreUser(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String adminId = requireAdmin(authHeader);
        if (adminId == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(adminId)) return ApiErrors.forbidden(ADMIN_ONLY);

        try {
            UserDTO updated = authService.restoreUser(id);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ApiErrors.badRequest(e.getMessage());
        }
    }

    @GetMapping("/receipts")
    public ResponseEntity<?> listReceipts(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        String adminId = requireAdmin(authHeader);
        if (adminId == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(adminId)) return ApiErrors.forbidden(ADMIN_ONLY);

        return ResponseEntity.ok(venueService.listReceiptsForAdmin());
    }

    @PostMapping("/receipts/{venueId}/{reviewId}/approve")
    public ResponseEntity<?> approveReceipt(
            @PathVariable int venueId,
            @PathVariable String reviewId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String adminId = requireAdmin(authHeader);
        if (adminId == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(adminId)) return ApiErrors.forbidden(ADMIN_ONLY);

        try {
            return ResponseEntity.ok(venueService.moderateReceipt(venueId, reviewId, true));
        } catch (IllegalArgumentException e) {
            return ApiErrors.badRequest(e.getMessage());
        }
    }

    @PostMapping("/receipts/{venueId}/{reviewId}/reject")
    public ResponseEntity<?> rejectReceipt(
            @PathVariable int venueId,
            @PathVariable String reviewId,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String adminId = requireAdmin(authHeader);
        if (adminId == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(adminId)) return ApiErrors.forbidden(ADMIN_ONLY);

        try {
            return ResponseEntity.ok(venueService.moderateReceipt(venueId, reviewId, false));
        } catch (IllegalArgumentException e) {
            return ApiErrors.badRequest(e.getMessage());
        }
    }
}
