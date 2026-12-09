package com.mapapp.controller;

import com.mapapp.model.Reservation;
import com.mapapp.model.ReservationRequest;
import com.mapapp.service.AuthService;
import com.mapapp.service.ReservationService;
import com.mapapp.util.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/reservations")
@CrossOrigin(origins = "*")
public class ReservationController {

    private final ReservationService reservationService;
    private final AuthService authService;

    public ReservationController(ReservationService reservationService, AuthService authService) {
        this.reservationService = reservationService;
        this.authService = authService;
    }

    @PostMapping
    public ResponseEntity<?> createReservation(
            @RequestBody ReservationRequest request,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        try {
            Map<String, Object> created = reservationService.createReservation(request, userId);
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (IllegalArgumentException | IllegalStateException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
        }
    }

    @GetMapping
    public ResponseEntity<?> getReservations(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        if (userId == null) {
            return ApiErrors.unauthorized();
        }
        try {
            authService.requireActiveUser(userId);
        } catch (IllegalArgumentException e) {
            return ApiErrors.forbidden(e.getMessage());
        }
        if (authService.isActiveAdmin(userId)) {
            return ResponseEntity.ok(reservationService.getAllReservations());
        }
        return ResponseEntity.ok(reservationService.getReservationsForUser(userId));
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getReservationById(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        if (userId == null) {
            return ApiErrors.unauthorized();
        }
        try {
            authService.requireActiveUser(userId);
        } catch (IllegalArgumentException e) {
            return ApiErrors.forbidden(e.getMessage());
        }
        boolean admin = authService.isActiveAdmin(userId);
        Optional<Reservation> found = reservationService.getReservationById(id)
                .filter(r -> admin || userId.equals(r.getUserId()));
        return found.<ResponseEntity<?>>map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/{id}/cancel-pending")
    public ResponseEntity<?> cancelPending(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Optional<Reservation> found = reservationService.getReservationById(id);
        if (found.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        String ownerId = found.get().getUserId();
        if (ownerId != null && !ownerId.isBlank()) {
            String userId = JwtUtil.extractUserId(authHeader);
            if (userId == null || !(userId.equals(ownerId) || authService.isActiveAdmin(userId))) {
                return ResponseEntity.notFound().build();
            }
        }
        reservationService.markPaymentCancelled(id);
        return ResponseEntity.ok(Collections.singletonMap("ok", true));
    }
}
