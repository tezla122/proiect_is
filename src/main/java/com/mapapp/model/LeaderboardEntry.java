package com.mapapp.model;

public class LeaderboardEntry {
    private int rank;
    private String userId;
    private String name;
    private String avatar;
    private int weeklyPoints;
    private int totalPoints;
    private String rankBadge;
    private int trustedReviewsCount;
    private int pioneerReviewsCount;
    private boolean isCurrentUser;

    public LeaderboardEntry() {
    }

    public LeaderboardEntry(int rank, String userId, String name, String avatar, int weeklyPoints, int totalPoints, String rankBadge, int trustedReviewsCount, int pioneerReviewsCount) {
        this.rank = rank;
        this.userId = userId;
        this.name = name;
        this.avatar = avatar;
        this.weeklyPoints = weeklyPoints;
        this.totalPoints = totalPoints;
        this.rankBadge = rankBadge;
        this.trustedReviewsCount = trustedReviewsCount;
        this.pioneerReviewsCount = pioneerReviewsCount;
    }

    public int getRank() {
        return rank;
    }

    public void setRank(int rank) {
        this.rank = rank;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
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

    public int getWeeklyPoints() {
        return weeklyPoints;
    }

    public void setWeeklyPoints(int weeklyPoints) {
        this.weeklyPoints = weeklyPoints;
    }

    public int getTotalPoints() {
        return totalPoints;
    }

    public void setTotalPoints(int totalPoints) {
        this.totalPoints = totalPoints;
    }

    public String getRankBadge() {
        return rankBadge;
    }

    public void setRankBadge(String rankBadge) {
        this.rankBadge = rankBadge;
    }

    public int getTrustedReviewsCount() {
        return trustedReviewsCount;
    }

    public void setTrustedReviewsCount(int trustedReviewsCount) {
        this.trustedReviewsCount = trustedReviewsCount;
    }

    public int getPioneerReviewsCount() {
        return pioneerReviewsCount;
    }

    public void setPioneerReviewsCount(int pioneerReviewsCount) {
        this.pioneerReviewsCount = pioneerReviewsCount;
    }

    public boolean isCurrentUser() {
        return isCurrentUser;
    }

    public void setCurrentUser(boolean isCurrentUser) {
        this.isCurrentUser = isCurrentUser;
    }
}

