package com.mapapp.model;

import java.util.HashSet;
import java.util.Set;

public class User {
    private String id;
    private String email;
    private String passwordHash;
    private String name;
    private String avatar;
    private Set<Integer> favorites = new HashSet<>();
    private String createdAt;
    private int points = 0;
    private int weeklyPoints = 0;
    private int pioneerReviewsCount = 0;
    private int trustedReviewsCount = 0;
    private String rankBadge = "Novice Foodie";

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
        this.points = 0;
        this.weeklyPoints = 0;
        this.pioneerReviewsCount = 0;
        this.trustedReviewsCount = 0;
        this.rankBadge = "Novice Foodie";
    }

    public User(String id, String email, String passwordHash, String name, String avatar, String createdAt, int points, int weeklyPoints, int pioneerReviewsCount, int trustedReviewsCount, String rankBadge) {
        this.id = id;
        this.email = email;
        this.passwordHash = passwordHash;
        this.name = name;
        this.avatar = avatar;
        this.createdAt = createdAt;
        this.favorites = new HashSet<>();
        this.points = points;
        this.weeklyPoints = weeklyPoints;
        this.pioneerReviewsCount = pioneerReviewsCount;
        this.trustedReviewsCount = trustedReviewsCount;
        this.rankBadge = rankBadge != null ? rankBadge : computeRankBadge(points);
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public void setPasswordHash(String passwordHash) {
        this.passwordHash = passwordHash;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getAvatar() {
        return avatar;
    }

    public void setAvatar(String avatar) {
        this.avatar = avatar;
    }

    public Set<Integer> getFavorites() {
        return favorites;
    }

    public void setFavorites(Set<Integer> favorites) {
        this.favorites = favorites != null ? favorites : new HashSet<>();
    }

    public String getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(String createdAt) {
        this.createdAt = createdAt;
    }

    public boolean toggleFavorite(int venueId) {
        if (favorites.contains(venueId)) {
            favorites.remove(venueId);
            return false; // removed
        } else {
            favorites.add(venueId);
            return true; // added
        }
    }

    public int getPoints() {
        return points;
    }

    public void setPoints(int points) {
        this.points = points;
        this.rankBadge = computeRankBadge(this.points);
    }

    public int getWeeklyPoints() {
        return weeklyPoints;
    }

    public void setWeeklyPoints(int weeklyPoints) {
        this.weeklyPoints = weeklyPoints;
    }

    public int getPioneerReviewsCount() {
        return pioneerReviewsCount;
    }

    public void setPioneerReviewsCount(int pioneerReviewsCount) {
        this.pioneerReviewsCount = pioneerReviewsCount;
    }

    public int getTrustedReviewsCount() {
        return trustedReviewsCount;
    }

    public void setTrustedReviewsCount(int trustedReviewsCount) {
        this.trustedReviewsCount = trustedReviewsCount;
    }

    public String getRankBadge() {
        return rankBadge;
    }

    public void setRankBadge(String rankBadge) {
        this.rankBadge = rankBadge;
    }

    public void addPoints(int earned, boolean isPioneer, boolean isTrusted) {
        this.points += earned;
        this.weeklyPoints += earned;
        if (isPioneer) {
            this.pioneerReviewsCount++;
        }
        if (isTrusted) {
            this.trustedReviewsCount++;
        }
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

    public static String computeRankBadge(int points) {
        if (points >= 500) return "Cluj Legend 👑";
        if (points >= 250) return "Master Gourmet 💎";
        if (points >= 100) return "Vibe Hunter 🎯";
        return "Novice Foodie 🌱";
    }
}
