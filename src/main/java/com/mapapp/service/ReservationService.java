package com.mapapp.service;

import com.mapapp.model.Reservation;
import com.mapapp.model.ReservationRequest;
import com.mapapp.model.Venue;
import com.mapapp.repository.ReservationRepository;
import com.mapapp.repository.VenueRepository;
import com.stripe.model.checkout.Session;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final VenueRepository venueRepository;
    private final StripeService stripeService;
    private final AuthService authService;
    private final UserPointsService userPointsService;

    public ReservationService(
            ReservationRepository reservationRepository,
            VenueRepository venueRepository,
            StripeService stripeService,
            AuthService authService,
            UserPointsService userPointsService) {
        this.reservationRepository = reservationRepository;
        this.venueRepository = venueRepository;
        this.stripeService = stripeService;
        this.authService = authService;
        this.userPointsService = userPointsService;
    }

    // No 0/O/1/I so codes are easy to read out loud; 32^6 ≈ 1 billion combinations
    private static final String ID_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final int ID_LENGTH = 6;
    private static final int ID_MAX_ATTEMPTS = 10;
    private static final java.security.SecureRandom RANDOM = new java.security.SecureRandom();
    static final int MAX_DAYS_AHEAD = 365;

    /** Random, hard-to-guess id; gives up after a few collisions instead of looping forever. */
    private String newReservationId() {
        for (int attempt = 0; attempt < ID_MAX_ATTEMPTS; attempt++) {
            StringBuilder sb = new StringBuilder("RES-CLUJ-");
            for (int i = 0; i < ID_LENGTH; i++) {
                sb.append(ID_ALPHABET.charAt(RANDOM.nextInt(ID_ALPHABET.length())));
            }
            String id = sb.toString();
            if (!reservationRepository.existsById(id)) {
                return id;
            }
        }
        throw new IllegalStateException("Nu s-a putut genera un cod de rezervare. Încearcă din nou.");
    }

    /**
     * Date must be a real yyyy-MM-dd date, not in the past and at most a year ahead.
     * Standard bookings need an HH:mm time that hasn't passed yet today; event inquiries
     * send a free-text time frame ("Seară (18:00 - 23:00)"), so only their date is checked.
     */
    private void validateDateAndTime(String dateText, String timeText, boolean isInquiry) {
        java.time.LocalDate date;
        try {
            date = java.time.LocalDate.parse(dateText.trim());
        } catch (java.time.format.DateTimeParseException e) {
            throw new IllegalArgumentException("Data rezervării nu este validă (format așteptat: AAAA-LL-ZZ).");
        }
        java.time.LocalDate today = java.time.LocalDate.now();
        if (date.isBefore(today)) {
            throw new IllegalArgumentException("Nu poți face o rezervare pentru o dată din trecut.");
        }
        if (date.isAfter(today.plusDays(MAX_DAYS_AHEAD))) {
            throw new IllegalArgumentException("Rezervările se pot face cu cel mult un an înainte.");
        }
        if (isInquiry) {
            return;
        }
        java.time.LocalTime time;
        try {
            time = java.time.LocalTime.parse(timeText.trim(), java.time.format.DateTimeFormatter.ofPattern("H:mm"));
        } catch (java.time.format.DateTimeParseException e) {
            throw new IllegalArgumentException("Ora rezervării nu este validă (format așteptat: HH:mm).");
        }
        if (date.equals(today) && time.isBefore(java.time.LocalTime.now())) {
            throw new IllegalArgumentException("Ora aleasă a trecut deja. Alege o oră mai târzie sau altă zi.");
        }
    }

    @Transactional
    public Map<String, Object> createReservation(ReservationRequest req, String userId) {
        if (userId != null) {
            authService.requireActiveUser(userId);
        }

        if (req.getGuestName() == null || req.getGuestName().isBlank()) {
            throw new IllegalArgumentException("Numele oaspetelui este obligatoriu.");
        }
        if (req.getGuestPhone() == null || req.getGuestPhone().isBlank()) {
            throw new IllegalArgumentException("Numărul de telefon este obligatoriu.");
        }
        if (req.getDate() == null || req.getDate().isBlank()) {
            throw new IllegalArgumentException("Data rezervării este obligatorie.");
        }
        if (req.getTime() == null || req.getTime().isBlank()) {
            throw new IllegalArgumentException("Ora rezervării este obligatorie.");
        }

        String venueName = req.getVenueName();
        if (venueName == null || venueName.isBlank()) {
            Optional<Venue> v = venueRepository.findById(req.getVenueId());
            venueName = v.map(Venue::getName).orElse("Restaurant Cluj");
        }

        String paymentType = req.getPaymentType() != null ? req.getPaymentType() : "FREE_RESERVATION";
        boolean isCustomInquiry = "CUSTOM_INQUIRY".equalsIgnoreCase(paymentType) || "EVENT_INQUIRY".equalsIgnoreCase(paymentType);
        boolean isVipStripe = "DEPOSIT_PAID".equalsIgnoreCase(paymentType);
        boolean isVipPoints = "VIP_POINTS".equalsIgnoreCase(paymentType) || "POINTS_100".equalsIgnoreCase(paymentType);
        boolean isFree = "FREE_RESERVATION".equalsIgnoreCase(paymentType);

        if (!isCustomInquiry && !isVipStripe && !isVipPoints && !isFree) {
            throw new IllegalArgumentException("Tip de plată invalid.");
        }

        validateDateAndTime(req.getDate(), req.getTime(), isCustomInquiry);
        String id = newReservationId();

        Reservation reservation = new Reservation();
        reservation.setId(id);
        reservation.setVenueId(req.getVenueId());
        reservation.setVenueName(venueName);
        reservation.setUserId(userId);
        reservation.setGuestName(req.getGuestName().trim());
        reservation.setGuestEmail(req.getGuestEmail() != null ? req.getGuestEmail().trim() : "");
        reservation.setGuestPhone(req.getGuestPhone().trim());
        reservation.setDate(req.getDate());
        reservation.setTime(req.getTime());
        reservation.setPartySize(req.getPartySize() > 0 ? req.getPartySize() : 2);
        reservation.setSeatingArea(req.getSeatingArea() != null ? req.getSeatingArea() : "Interior");
        reservation.setSpecialRequests(req.getSpecialRequests() != null ? req.getSpecialRequests() : "");
        reservation.setEventType(req.getEventType() != null ? req.getEventType() : "STANDARD");
        reservation.setCreatedAt(java.time.LocalDate.now().toString());

        Map<String, Object> response = new HashMap<>();

        if (isCustomInquiry) {
            reservation.setPaymentType("CUSTOM_INQUIRY");
            reservation.setDepositAmount(0.0);
            reservation.setStatus("CONFIRMED_INQUIRY");
            reservation.setPaymentStatus("NOT_REQUIRED");
            reservationRepository.save(reservation);
            response.put("reservation", reservation);
            response.put("checkoutUrl", null);
            return response;
        }

        if (isVipPoints) {
            if (userId == null || userId.isBlank()) {
                throw new IllegalArgumentException("Trebuie să fii autentificat pentru a folosi Punctele Explorer.");
            }
            boolean success = userPointsService.deductPoints(userId, 100);
            if (!success) {
                throw new IllegalArgumentException("Puncte insuficiente! Ai nevoie de minim 100 puncte Explorer.");
            }
            reservation.setPaymentType("VIP_POINTS_REDEEMED");
            reservation.setDepositAmount(0.0);
            reservation.setStatus("CONFIRMED");
            reservation.setPaymentStatus("POINTS");
            reservationRepository.save(reservation);
            response.put("reservation", reservation);
            response.put("checkoutUrl", null);
            return response;
        }

        if (isVipStripe) {
            reservation.setPaymentType("DEPOSIT_PAID");
            reservation.setDepositAmount(50.0);

            // With Stripe configured, a deposit is ONLY ever paid through Stripe Checkout:
            // card fields from the client are ignored, and a Stripe failure refuses the booking
            // instead of marking it paid. The webhook later sets PAID / CONFIRMED.
            if (stripeService.isConfigured()) {
                reservation.setStatus("PENDING_PAYMENT");
                reservation.setPaymentStatus("PENDING");
                Session session;
                try {
                    session = stripeService.createCheckoutSession(reservation);
                } catch (Exception e) {
                    throw new IllegalStateException("Plata cu cardul nu a putut fi inițiată. Încearcă din nou sau alege altă opțiune.");
                }
                reservation.setStripeCheckoutSessionId(session.getId());
                reservationRepository.save(reservation);
                response.put("reservation", reservation);
                response.put("checkoutUrl", session.getUrl());
                return response;
            }

            // No Stripe key (local/demo): the card form in the UI is a simulation, so say so
            // honestly instead of storing PAID. No money was taken.
            reservation.setStatus("CONFIRMED");
            reservation.setPaymentStatus("SIMULATED");
            reservation.setCardBrand(req.getCardBrand() != null && !req.getCardBrand().isBlank() ? req.getCardBrand() : "Visa");
            reservation.setCardLast4(req.getCardLast4() != null && !req.getCardLast4().isBlank() ? req.getCardLast4() : "4242");
            reservationRepository.save(reservation);
            response.put("reservation", reservation);
            response.put("checkoutUrl", null);
            return response;
        }

        reservation.setPaymentType("FREE_RESERVATION");
        reservation.setDepositAmount(0.0);
        reservation.setStatus("CONFIRMED");
        reservation.setPaymentStatus("NOT_REQUIRED");
        reservationRepository.save(reservation);
        response.put("reservation", reservation);
        response.put("checkoutUrl", null);
        return response;
    }

    @Transactional
    public void confirmPaidReservation(String reservationId, String checkoutSessionId, String paymentIntentId) {
        Reservation reservation = reservationRepository.findById(reservationId).orElse(null);
        if (reservation == null && checkoutSessionId != null) {
            reservation = reservationRepository.findByStripeCheckoutSessionId(checkoutSessionId).orElse(null);
        }
        if (reservation == null) {
            return;
        }
        if ("PAID".equalsIgnoreCase(reservation.getPaymentStatus())
                && "CONFIRMED".equalsIgnoreCase(reservation.getStatus())) {
            return;
        }
        reservation.setStatus("CONFIRMED");
        reservation.setPaymentStatus("PAID");
        if (checkoutSessionId != null) {
            reservation.setStripeCheckoutSessionId(checkoutSessionId);
        }
        if (paymentIntentId != null) {
            reservation.setStripePaymentIntentId(paymentIntentId);
        }
        reservationRepository.save(reservation);
    }

    @Transactional
    public void markPaymentCancelled(String reservationId) {
        reservationRepository.findById(reservationId).ifPresent(reservation -> {
            if ("PENDING".equalsIgnoreCase(reservation.getPaymentStatus())) {
                reservation.setStatus("CANCELLED");
                reservation.setPaymentStatus("FAILED");
                reservationRepository.save(reservation);
            }
        });
    }

    public List<Reservation> getReservationsForUser(String userId) {
        return reservationRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    public List<Reservation> getAllReservations() {
        return reservationRepository.findAll();
    }

    public Optional<Reservation> getReservationById(String id) {
        return reservationRepository.findById(id);
    }
}
