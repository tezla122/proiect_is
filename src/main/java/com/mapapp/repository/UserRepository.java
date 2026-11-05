package com.mapapp.repository;

import com.mapapp.model.User;
import org.springframework.stereotype.Repository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Repository
public class UserRepository {

    private final Map<String, User> usersById = new ConcurrentHashMap<>();
    private final Map<String, User> usersByEmail = new ConcurrentHashMap<>();

    public UserRepository() {
        // Seed default demo user: alex@cluj.ro / password123
        String demoId = "user-demo-1";
        User demo = new User(
                demoId,
                "alex@cluj.ro",
                hashPassword("password123"),
                "Alexandru Popescu",
                "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
                "Octombrie 2026"
        );
        demo.getFavorites().add(1); // Baracca
        demo.getFavorites().add(3); // Samsara
        demo.getFavorites().add(4); // Olivo

        usersById.put(demoId, demo);
        usersByEmail.put(demo.getEmail().toLowerCase(), demo);
    }

    public Optional<User> findById(String id) {
        return Optional.ofNullable(usersById.get(id));
    }

    public Optional<User> findByEmail(String email) {
        if (email == null) return Optional.empty();
        return Optional.ofNullable(usersByEmail.get(email.toLowerCase().trim()));
    }

    public User save(User user) {
        if (user.getId() == null || user.getId().isBlank()) {
            user.setId("user-" + UUID.randomUUID().toString());
        }
        usersById.put(user.getId(), user);
        usersByEmail.put(user.getEmail().toLowerCase().trim(), user);
        return user;
    }

    public static String hashPassword(String password) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(password.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte b : hash) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (Exception e) {
            return password;
        }
    }
}
