package com.mapapp.repository;

import com.mapapp.model.LeaderboardEntry;
import com.mapapp.model.User;
import org.springframework.stereotype.Repository;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;

@Repository
public class UserRepository {

    private final Map<String, User> usersById = new ConcurrentHashMap<>();
    private final Map<String, User> usersByEmail = new ConcurrentHashMap<>();

    public UserRepository() {
        // Seed users with realistic explorer points & ranks for weekly competition
        seedUser(new User(
                "user-demo-1",
                "alex@cluj.ro",
                hashPassword("password123"),
                "Alexandru Popescu",
                "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&auto=format&fit=crop&q=80",
                "Octombrie 2026",
                210, 145, 1, 2, "Vibe Hunter 🎯"
        ), Set.of(1, 3, 4));

        seedUser(new User(
                "user-seed-radu",
                "radu@cluj.ro",
                hashPassword("password123"),
                "Radu Mureșan",
                "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&auto=format&fit=crop&q=80",
                "Septembrie 2026",
                540, 380, 4, 6, "Cluj Legend 👑"
        ), Set.of(2, 5, 8));

        seedUser(new User(
                "user-seed-elena",
                "elena@cluj.ro",
                hashPassword("password123"),
                "Elena Vasilescu",
                "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&auto=format&fit=crop&q=80",
                "August 2026",
                385, 260, 2, 4, "Master Gourmet 💎"
        ), Set.of(1, 6, 9));

        seedUser(new User(
                "user-seed-andreea",
                "andreea@cluj.ro",
                hashPassword("password123"),
                "Andreea Dobre",
                "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=200&auto=format&fit=crop&q=80",
                "Octombrie 2026",
                195, 130, 1, 2, "Vibe Hunter 🎯"
        ), Set.of(3, 7));

        seedUser(new User(
                "user-seed-cristi",
                "cristi@cluj.ro",
                hashPassword("password123"),
                "Cristian Boc",
                "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&auto=format&fit=crop&q=80",
                "Noiembrie 2026",
                110, 85, 0, 1, "Vibe Hunter 🎯"
        ), Set.of(10, 12));

        seedUser(new User(
                "user-seed-ioana",
                "ioana@cluj.ro",
                hashPassword("password123"),
                "Ioana Moldovan",
                "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&auto=format&fit=crop&q=80",
                "Noiembrie 2026",
                65, 45, 0, 0, "Novice Foodie 🌱"
        ), Set.of(4));
    }

    private void seedUser(User user, Set<Integer> favs) {
        user.setFavorites(new HashSet<>(favs));
        usersById.put(user.getId(), user);
        usersByEmail.put(user.getEmail().toLowerCase(), user);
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

    public Optional<User> addPoints(String userId, int earned, boolean isPioneer, boolean isTrusted) {
        Optional<User> opt = findById(userId);
        opt.ifPresent(u -> {
            u.addPoints(earned, isPioneer, isTrusted);
            save(u);
        });
        return opt;
    }

    public boolean deductPoints(String userId, int cost) {
        Optional<User> opt = findById(userId);
        if (opt.isPresent()) {
            boolean success = opt.get().deductPoints(cost);
            if (success) {
                save(opt.get());
            }
            return success;
        }
        return false;
    }

    public List<LeaderboardEntry> getWeeklyLeaderboard(String currentUserId) {
        List<User> list = new ArrayList<>(usersById.values());
        // Sort descending by weekly points, secondary by total points
        list.sort((a, b) -> {
            int comp = Integer.compare(b.getWeeklyPoints(), a.getWeeklyPoints());
            return comp != 0 ? comp : Integer.compare(b.getPoints(), a.getPoints());
        });

        List<LeaderboardEntry> entries = new ArrayList<>();
        int rank = 1;
        for (User u : list) {
            LeaderboardEntry entry = new LeaderboardEntry(
                    rank++,
                    u.getId(),
                    u.getName(),
                    u.getAvatar(),
                    u.getWeeklyPoints(),
                    u.getPoints(),
                    u.getRankBadge(),
                    u.getTrustedReviewsCount(),
                    u.getPioneerReviewsCount()
            );
            if (currentUserId != null && u.getId().equals(currentUserId)) {
                entry.setCurrentUser(true);
            }
            entries.add(entry);
        }
        return entries;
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
