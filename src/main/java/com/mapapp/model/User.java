package com.mapapp.model;

import jakarta.persistence.*;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "users")
public class User {

    @Id
    private String id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(nullable = false)
    private String passwordHash;

    @Column(nullable = false)
    private String name;

    private String avatar;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "user_favorites", joinColumns = @JoinColumn(name = "user_id"))
    @Column(name = "venue_id")
    private Set<Integer> favorites = new HashSet<>();

    private String createdAt;

    @Column(nullable = false)
    private String role = "USER";

    @Column(nullable = false)
    private boolean banned = false;

    private int points = 0;
    private int weeklyPoints = 0;
    // Monday (yyyy-MM-dd) of the week weeklyPoints belongs to. Points from an older week count as 0,
    // so the weekly leaderboard resets on its own, even if the app was down at midnight.
    private String weeklyPointsWeek;
    private int pioneerReviewsCount = 0;
    private int trustedReviewsCount = 0;
    private String rankBadge = "Novice Foodie 🌱";

    public User() {
    }

    public User(String id, String email, String passwordHash, String name, String avatar, String createdAt) {
        this.id = id;
        this.email = email;
        this.passwordHash = passwordHash;
        this.name = name;
        this.avatar = avatar;
        this.createdAt = createdAt;
        this.favorites = new HashSet<>();
        this.role = "USER";
        this.banned = false;
        this.points = 0;
        this.weeklyPoints = 0;
        this.weeklyPointsWeek = currentWeekKey();
        this.pioneerReviewsCount = 0;
        this.trustedReviewsCount = 0;
        this.rankBadge = "Novice Foodie 🌱";
    }

    public User(String id, String email, String passwordHash, String name, String avatar, String createdAt,
                int points, int weeklyPoints, int pioneerReviewsCount, int trustedReviewsCount, String rankBadge) {
        this(id, email, passwordHash, name, avatar, createdAt);
        this.points = points;
        this.weeklyPoints = weeklyPoints;
        this.pioneerReviewsCount = pioneerReviewsCount;
        this.trustedReviewsCount = trustedReviewsCount;
        this.rankBadge = rankBadge != null ? rankBadge : computeRankBadge(points);
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public String getAvatar() { return avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar; }

    public Set<Integer> getFavorites() { return favorites; }
    public void setFavorites(Set<Integer> favorites) {
        this.favorites = favorites != null ? favorites : new HashSet<>();
    }

    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }

    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }

    public boolean isBanned() { return banned; }
    public void setBanned(boolean banned) { this.banned = banned; }

    public int getPoints() { return points; }
    public void setPoints(int points) {
        this.points = points;
        this.rankBadge = computeRankBadge(this.points);
    }

    /** Points earned this week; 0 if the stored points belong to an earlier week. */
    public int getWeeklyPoints() {
        return currentWeekKey().equals(weeklyPointsWeek) ? weeklyPoints : 0;
    }
    public void setWeeklyPoints(int weeklyPoints) {
        this.weeklyPoints = weeklyPoints;
        this.weeklyPointsWeek = currentWeekKey();
    }

    public String getWeeklyPointsWeek() { return weeklyPointsWeek; }
    public void setWeeklyPointsWeek(String weeklyPointsWeek) { this.weeklyPointsWeek = weeklyPointsWeek; }

    /** The Monday that starts the current week (server time), the same boundary as the leaderboard countdown. */
    public static String currentWeekKey() {
        return java.time.LocalDate.now()
                .with(java.time.temporal.TemporalAdjusters.previousOrSame(java.time.DayOfWeek.MONDAY))
                .toString();
    }

    public int getPioneerReviewsCount() { return pioneerReviewsCount; }
    public void setPioneerReviewsCount(int pioneerReviewsCount) { this.pioneerReviewsCount = pioneerReviewsCount; }

    public int getTrustedReviewsCount() { return trustedReviewsCount; }
    public void setTrustedReviewsCount(int trustedReviewsCount) { this.trustedReviewsCount = trustedReviewsCount; }

    public String getRankBadge() { return rankBadge; }
    public void setRankBadge(String rankBadge) { this.rankBadge = rankBadge; }

    public boolean toggleFavorite(int venueId) {
        if (favorites.contains(venueId)) {
            favorites.remove(venueId);
            return false;
        }
        favorites.add(venueId);
        return true;
    }

    public void addPoints(int earned, boolean isPioneer, boolean isTrusted) {
        this.points += earned;
        // getWeeklyPoints() is 0 when the stored week is over, so a new week starts from 0
        setWeeklyPoints(getWeeklyPoints() + earned);
        if (isPioneer) this.pioneerReviewsCount++;
        if (isTrusted) this.trustedReviewsCount++;
        this.rankBadge = computeRankBadge(this.points);
    }

    public boolean deductPoints(int cost) {
        if (this.points >= cost) {
            this.points -= cost;
            this.rankBadge = computeRankBadge(this.points);
            return true;
        }
        return false;
    }

    public void revokeReceiptBonus(int pointsToRevoke, boolean wasPioneer) {
        if (pointsToRevoke > 0) {
            this.points = Math.max(0, this.points - pointsToRevoke);
            int currentWeekly = getWeeklyPoints();
            if (currentWeekly > 0) {
                setWeeklyPoints(Math.max(0, currentWeekly - pointsToRevoke));
            }
        }
        this.trustedReviewsCount = Math.max(0, this.trustedReviewsCount - 1);
        if (wasPioneer) {
            this.pioneerReviewsCount = Math.max(0, this.pioneerReviewsCount - 1);
        }
        this.rankBadge = computeRankBadge(this.points);
    }

    public static String computeRankBadge(int points) {
        if (points >= 500) return "Cluj Legend 👑";
        if (points >= 250) return "Master Gourmet 💎";
        if (points >= 100) return "Vibe Hunter 🎯";
        return "Novice Foodie 🌱";
    }
}
