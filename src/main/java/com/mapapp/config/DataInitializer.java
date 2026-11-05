package com.mapapp.config;

import com.mapapp.model.Reservation;
import com.mapapp.model.User;
import com.mapapp.repository.ReservationRepository;
import com.mapapp.repository.UserRepository;
import com.mapapp.util.PasswordUtil;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.Set;

@Component
public class DataInitializer implements CommandLineRunner {

    private final UserRepository userRepository;
    private final ReservationRepository reservationRepository;

    public DataInitializer(UserRepository userRepository, ReservationRepository reservationRepository) {
        this.userRepository = userRepository;
        this.reservationRepository = reservationRepository;
    }

    @Override
    public void run(String... args) {
        seedUsers();
        seedReservations();
    }

    private void seedUsers() {
        seedIfMissing("user-demo-1", "alex@cluj.ro", "password123", "Alexandru Popescu",
                "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
                "USER", 210, 145, 1, 2, "Vibe Hunter 🎯", Set.of(1, 3, 4));

        seedIfMissing("user-admin-1", "admin@cluj.ro", "admin123", "Admin Cluj Explorer",
                "https://api.dicebear.com/7.x/bottts/svg?seed=admin",
                "ADMIN", 0, 0, 0, 0, "Novice Foodie 🌱", Set.of());

        seedIfMissing("user-seed-radu", "radu@cluj.ro", "password123", "Radu Mureșan",
                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80",
                "USER", 540, 380, 4, 6, "Cluj Legend 👑", Set.of(2, 5, 8));

        seedIfMissing("user-seed-elena", "elena@cluj.ro", "password123", "Elena Vasilescu",
                "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80",
                "USER", 385, 260, 2, 4, "Master Gourmet 💎", Set.of(1, 6, 9));

        seedIfMissing("user-seed-andreea", "andreea@cluj.ro", "password123", "Andreea Dobre",
                "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80",
                "USER", 195, 130, 1, 2, "Vibe Hunter 🎯", Set.of(3, 7));

        seedIfMissing("user-seed-cristi", "cristi@cluj.ro", "password123", "Cristian Boc",
                "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80",
                "USER", 110, 85, 0, 1, "Vibe Hunter 🎯", Set.of(10, 12));

        seedIfMissing("user-seed-ioana", "ioana@cluj.ro", "password123", "Ioana Moldovan",
                "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&auto=format&fit=crop&q=80",
                "USER", 65, 45, 0, 0, "Novice Foodie 🌱", Set.of(4));
    }

    private void seedIfMissing(String id, String email, String password, String name, String avatar,
                               String role, int points, int weekly, int pioneer, int trusted, String badge,
                               Set<Integer> favorites) {
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return;
        }
        User user = new User(id, email, PasswordUtil.hash(password), name, avatar, "2026",
                points, weekly, pioneer, trusted, badge);
        user.setRole(role);
        user.setFavorites(new HashSet<>(favorites));
        userRepository.save(user);
    }

    private void seedReservations() {
        if (reservationRepository.count() > 0) {
            return;
        }

        Reservation paid = new Reservation();
        paid.setId("RES-CLUJ-8492");
        paid.setVenueId(1);
        paid.setVenueName("Baracca");
        paid.setUserId("user-demo-1");
        paid.setGuestName("Alexandru Popescu");
        paid.setGuestEmail("alex@cluj.ro");
        paid.setGuestPhone("0721 123 456");
        paid.setDate("2026-11-12");
        paid.setTime("19:30");
        paid.setPartySize(2);
        paid.setSeatingArea("Interior (Mese intime)");
        paid.setSpecialRequests("Cină aniversară");
        paid.setPaymentType("DEPOSIT_PAID");
        paid.setDepositAmount(50.0);
        paid.setStatus("CONFIRMED");
        paid.setPaymentStatus("PAID");
        paid.setCreatedAt("Seed");
        reservationRepository.save(paid);

        Reservation free = new Reservation();
        free.setId("RES-CLUJ-3129");
        free.setVenueId(4);
        free.setVenueName("Olivo Caffè");
        free.setUserId("user-demo-1");
        free.setGuestName("Alexandru Popescu");
        free.setGuestEmail("alex@cluj.ro");
        free.setGuestPhone("0721 123 456");
        free.setDate("2026-11-15");
        free.setTime("11:00");
        free.setPartySize(4);
        free.setSeatingArea("Terasă");
        free.setSpecialRequests("Brunch de weekend");
        free.setPaymentType("FREE_RESERVATION");
        free.setDepositAmount(0.0);
        free.setStatus("CONFIRMED");
        free.setPaymentStatus("NOT_REQUIRED");
        free.setCreatedAt("Seed");
        reservationRepository.save(free);
    }
}
