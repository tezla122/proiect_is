package com.mapapp.model;

import java.util.Set;

public class UserDTO {
    private String id;
    private String email;
    private String name;
    private String avatar;
    private Set<Integer> favorites;
    private String createdAt;
    private String role;
    private boolean banned;
    private int points;
    private int weeklyPoints;
    private int pioneerReviewsCount;
    private int trustedReviewsCount;
    private String rankBadge;

    public UserDTO() {
    }

    public UserDTO(User user) {
        if (user != null) {
            this.id = user.getId();
            this.email = user.getEmail();
            this.name = user.getName();
            this.avatar = user.getAvatar();
            this.favorites = user.getFavorites();
            this.createdAt = user.getCreatedAt();
            this.role = user.getRole();
            this.banned = user.isBanned();
            this.points = user.getPoints();
            this.weeklyPoints = user.getWeeklyPoints();
            this.pioneerReviewsCount = user.getPioneerReviewsCount();
            this.trustedReviewsCount = user.getTrustedReviewsCount();
            this.rankBadge = user.getRankBadge();
        }
    }

    public String getId() { return id; }
    public void setId(String id) { this.id = id; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getAvatar() { return avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar; }
    public Set<Integer> getFavorites() { return favorites; }
    public void setFavorites(Set<Integer> favorites) { this.favorites = favorites; }
    public String getCreatedAt() { return createdAt; }
    public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
    public String getRole() { return role; }
    public void setRole(String role) { this.role = role; }
    public boolean isBanned() { return banned; }
    public void setBanned(boolean banned) { this.banned = banned; }
    public int getPoints() { return points; }
    public void setPoints(int points) { this.points = points; }
    public int getWeeklyPoints() { return weeklyPoints; }
    public void setWeeklyPoints(int weeklyPoints) { this.weeklyPoints = weeklyPoints; }
    public int getPioneerReviewsCount() { return pioneerReviewsCount; }
    public void setPioneerReviewsCount(int pioneerReviewsCount) { this.pioneerReviewsCount = pioneerReviewsCount; }
    public int getTrustedReviewsCount() { return trustedReviewsCount; }
    public void setTrustedReviewsCount(int trustedReviewsCount) { this.trustedReviewsCount = trustedReviewsCount; }
    public String getRankBadge() { return rankBadge; }
    public void setRankBadge(String rankBadge) { this.rankBadge = rankBadge; }
}
