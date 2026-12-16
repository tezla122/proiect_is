package com.mapapp.service;

import com.mapapp.model.LeaderboardEntry;
import com.mapapp.model.User;
import com.mapapp.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;

@Service
public class UserPointsService {

    private final UserRepository userRepository;

    public UserPointsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional
    public Optional<User> addPoints(String userId, int earned, boolean isPioneer, boolean isTrusted) {
        Optional<User> opt = userRepository.findById(userId);
        opt.ifPresent(u -> {
            u.addPoints(earned, isPioneer, isTrusted);
            userRepository.save(u);
        });
        return opt;
    }

    @Transactional
    public boolean deductPoints(String userId, int cost) {
        Optional<User> opt = userRepository.findById(userId);
        if (opt.isEmpty()) {
            return false;
        }
        User user = opt.get();
        if (!user.deductPoints(cost)) {
            return false;
        }
        userRepository.save(user);
        return true;
    }

    @Transactional
    public Optional<User> revokeReceiptBonus(String userId, int pointsToRevoke, boolean wasPioneer) {
        if (userId == null || userId.isBlank()) {
            return Optional.empty();
        }
        Optional<User> opt = userRepository.findById(userId);
        opt.ifPresent(u -> {
            u.revokeReceiptBonus(pointsToRevoke, wasPioneer);
            userRepository.save(u);
        });
        return opt;
    }

    public List<LeaderboardEntry> getWeeklyLeaderboard(String currentUserId) {
        List<User> list = new ArrayList<>(userRepository.findAll());
        list.sort(Comparator
                .comparingInt(User::getWeeklyPoints).reversed()
                .thenComparing(Comparator.comparingInt(User::getPoints).reversed()));

        List<LeaderboardEntry> entries = new ArrayList<>();
        int rank = 1;
        for (User u : list) {
            if ("ADMIN".equalsIgnoreCase(u.getRole())) {
                continue; // keep leaderboard for explorers
            }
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
}
