package com.mapapp.controller;

import com.mapapp.model.LeaderboardEntry;
import com.mapapp.repository.UserRepository;
import com.mapapp.util.JwtUtil;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/leaderboard")
@CrossOrigin(origins = "*")
public class LeaderboardController {

    private final UserRepository userRepository;

    public LeaderboardController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping
    public ResponseEntity<Map<String, Object>> getLeaderboard(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String currentUserId = JwtUtil.extractUserId(authHeader);

        List<LeaderboardEntry> entries = userRepository.getWeeklyLeaderboard(currentUserId);

        // Calculate time remaining until Sunday 23:59:59
        LocalDateTime now = LocalDateTime.now();
        LocalDateTime nextSundayMidnight = now.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY))
                .withHour(23).withMinute(59).withSecond(59);

        Duration remaining = Duration.between(now, nextSundayMidnight);
        long days = remaining.toDays();
        long hours = remaining.toHoursPart();
        long minutes = remaining.toMinutesPart();
        String resetsInFormatted = String.format("%d zile, %d ore și %d min", days, hours, minutes);

        LeaderboardEntry currentEntry = entries.stream()
                .filter(LeaderboardEntry::isCurrentUser)
                .findFirst()
                .orElse(null);

        Map<String, Object> response = new HashMap<>();
        response.put("title", "Top Explorers Cluj — Clasament Săptămânal");
        response.put("resetsIn", resetsInFormatted);
        response.put("resetDate", nextSundayMidnight.toString());
        response.put("entries", entries);
        response.put("currentUserEntry", currentEntry);

        return ResponseEntity.ok(response);
    }
}

