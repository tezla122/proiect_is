package com.mapapp.repository;

import com.mapapp.model.Reservation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ReservationRepository extends JpaRepository<Reservation, String> {
    List<Reservation> findByUserIdOrderByCreatedAtDesc(String userId);
    List<Reservation> findByVenueId(int venueId);
    Optional<Reservation> findByStripeCheckoutSessionId(String stripeCheckoutSessionId);
}
