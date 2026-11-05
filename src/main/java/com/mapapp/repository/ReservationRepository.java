package com.mapapp.repository;

import com.mapapp.model.Reservation;
import org.springframework.stereotype.Repository;

import java.util.*;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.stream.Collectors;

@Repository
public class ReservationRepository {

    private final List<Reservation> reservations = new CopyOnWriteArrayList<>();

    public ReservationRepository() {
        // Seed initial reservations for demo user
        reservations.add(new Reservation(
                "RES-CLUJ-8492",
                1,
                "Baracca",
                "user-demo-1",
                "Alexandru Popescu",
                "alex@cluj.ro",
                "0721 123 456",
                "2026-11-12",
                "19:30",
                2,
                "Interior (Mese intime)",
                "Cină aniversară, vă rog o masă liniștită",
                "DEPOSIT_PAID",
                50.0,
                "4242",
                "Visa",
                "CONFIRMED",
                "Azi"
        ));

        reservations.add(new Reservation(
                "RES-CLUJ-3129",
                4,
                "Olivo Caffè",
                "user-demo-1",
                "Alexandru Popescu",
                "alex@cluj.ro",
                "0721 123 456",
                "2026-11-15",
                "11:00",
                4,
                "Terasă",
                "Brunch de weekend",
                "FREE_RESERVATION",
                0.0,
                null,
                null,
                "CONFIRMED",
                "Ieri"
        ));
    }

    public List<Reservation> findAll() {
        return Collections.unmodifiableList(reservations);
    }

    public Optional<Reservation> findById(String id) {
        return reservations.stream().filter(r -> r.getId().equalsIgnoreCase(id)).findFirst();
    }

    public List<Reservation> findByUserId(String userId) {
        if (userId == null) return Collections.emptyList();
        return reservations.stream()
                .filter(r -> userId.equals(r.getUserId()))
                .collect(Collectors.toList());
    }

    public List<Reservation> findByVenueId(int venueId) {
        return reservations.stream()
                .filter(r -> r.getVenueId() == venueId)
                .collect(Collectors.toList());
    }

    public Reservation save(Reservation reservation) {
        reservations.add(0, reservation);
        return reservation;
    }
}
