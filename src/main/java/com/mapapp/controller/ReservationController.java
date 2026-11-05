package com.mapapp.controller;

import com.mapapp.model.Reservation;
import com.mapapp.model.ReservationRequest;
import com.mapapp.service.ReservationService;
import com.mapapp.util.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reservations")
@CrossOrigin(origins = "*")
public class ReservationController {

    private final ReservationService reservationService;

    public ReservationController(ReservationService reservationService) {
        this.reservationService = reservationService;
    }

    @PostMapping
    public ResponseEntity<?> createReservation(
            @RequestBody ReservationRequest request,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        try {
            Reservation created = reservationService.createReservation(request, userId);
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
        }
    }

    @GetMapping
    public ResponseEntity<List<Reservation>> getReservations(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        if (userId != null) {
            return ResponseEntity.ok(reservationService.getReservationsForUser(userId));
        }
        return ResponseEntity.ok(reservationService.getAllReservations());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Reservation> getReservationById(@PathVariable String id) {
        return reservationService.getReservationById(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/validate-card")
    public ResponseEntity<Map<String, Object>> validateCardNumber(@RequestBody Map<String, String> body) {
        String cardNumber = body.getOrDefault("cardNumber", "");
        Map<String, Object> result = reservationService.testLuhnCard(cardNumber);
        return ResponseEntity.ok(result);
    }
}
