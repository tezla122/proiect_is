package com.mapapp.service;

import com.mapapp.model.Reservation;
import com.mapapp.model.ReservationRequest;
import com.mapapp.model.Venue;
import com.mapapp.repository.ReservationRepository;
import com.mapapp.repository.UserRepository;
import com.mapapp.repository.VenueRepository;
import com.mapapp.util.LuhnValidator;
import org.springframework.stereotype.Service;

import java.util.*;

@Service
public class ReservationService {

    private final ReservationRepository reservationRepository;
    private final VenueRepository venueRepository;
    private final UserRepository userRepository;

    public ReservationService(ReservationRepository reservationRepository, VenueRepository venueRepository, UserRepository userRepository) {
        this.reservationRepository = reservationRepository;
        this.venueRepository = venueRepository;
        this.userRepository = userRepository;
    }

    public Reservation createReservation(ReservationRequest req, String userId) {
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

        // Find venue name if not supplied
        String venueName = req.getVenueName();
        if (venueName == null || venueName.isBlank()) {
            Optional<Venue> v = venueRepository.findById(req.getVenueId());
            venueName = v.map(Venue::getName).orElse("Restaurant Cluj");
        }

        String cardLast4 = null;
        String cardBrand = null;
        double deposit = 0.0;
        String paymentType = req.getPaymentType() != null ? req.getPaymentType() : "FREE_RESERVATION";

        // If client chose Deposit / VIP reservation, validate card with Luhn Algorithm
        if ("DEPOSIT_PAID".equalsIgnoreCase(paymentType)) {
            String rawCard = req.getCardNumber();
            if (rawCard == null || rawCard.isBlank()) {
                throw new IllegalArgumentException("Introduceți numărul cardului pentru reținerea garanției.");
            }

            // Real Luhn Check
            boolean validLuhn = LuhnValidator.isValid(rawCard);
            if (!validLuhn) {
                throw new IllegalArgumentException("Numărul de card este INVALID conform algoritmului Luhn (Mod 10). Verificați cifrele tastate.");
            }

            // Validate Exp & CVV
            String exp = req.getCardExp();
            if (exp == null || !exp.matches("^(0[1-9]|1[0-2])/([0-9]{2})$")) {
                throw new IllegalArgumentException("Data de expirare a cardului este invalidă (format cerut: MM/YY).");
            }

            String cvv = req.getCardCvv();
            if (cvv == null || !cvv.matches("^[0-9]{3,4}$")) {
                throw new IllegalArgumentException("Codul de securitate CVV/CVC este invalid (3-4 cifre).");
            }

            String digitsOnly = rawCard.replaceAll("\\D", "");
            cardLast4 = digitsOnly.substring(digitsOnly.length() - 4);
            cardBrand = LuhnValidator.getCardBrand(rawCard);
            deposit = req.getDepositAmount() > 0 ? req.getDepositAmount() : 50.0;
        } else if ("VIP_POINTS".equalsIgnoreCase(paymentType) || "POINTS_100".equalsIgnoreCase(paymentType)) {
            if (userId == null || userId.isBlank()) {
                throw new IllegalArgumentException("Trebuie să fii autentificat pentru a folosi Punctele Explorer.");
            }
            boolean success = userRepository.deductPoints(userId, 100);
            if (!success) {
                throw new IllegalArgumentException("Puncte insuficiente! Ai nevoie de minim 100 puncte Explorer (adună puncte lăsând recenzii).");
            }
            paymentType = "VIP_POINTS_REDEEMED";
            deposit = 0.0;
        }

        // Generate unique reservation ID
        String randomCode = String.format("%04d", new Random().nextInt(10000));
        String id = "RES-CLUJ-" + randomCode;

        Reservation reservation = new Reservation(
                id,
                req.getVenueId(),
                venueName,
                userId,
                req.getGuestName().trim(),
                req.getGuestEmail() != null ? req.getGuestEmail().trim() : "",
                req.getGuestPhone().trim(),
                req.getDate(),
                req.getTime(),
                req.getPartySize() > 0 ? req.getPartySize() : 2,
                req.getSeatingArea() != null ? req.getSeatingArea() : "Interior",
                req.getSpecialRequests() != null ? req.getSpecialRequests() : "",
                paymentType,
                deposit,
                cardLast4,
                cardBrand,
                "CONFIRMED",
                "Azi"
        );

        return reservationRepository.save(reservation);
    }

    public List<Reservation> getReservationsForUser(String userId) {
        return reservationRepository.findByUserId(userId);
    }

    public List<Reservation> getAllReservations() {
        return reservationRepository.findAll();
    }

    public Optional<Reservation> getReservationById(String id) {
        return reservationRepository.findById(id);
    }

    public Map<String, Object> testLuhnCard(String cardNumber) {
        boolean valid = LuhnValidator.isValid(cardNumber);
        String brand = LuhnValidator.getCardBrand(cardNumber);
        Map<String, Object> map = new HashMap<>();
        map.put("valid", valid);
        map.put("brand", brand);
        map.put("algorithm", "Luhn Mod-10 Checksum (ISO/IEC 7812)");
        return map;
    }
}
