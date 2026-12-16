package com.mapapp.model;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
public class Review {
    private String id;
    private int venueId;
    private String author;
    private double rating;
    private String vibe;
    private String comment;
    private String date;
    private String noteColor;
    private int rotation;
    private String userId;
    @JsonProperty("isTrusted")
    @JsonAlias({"trusted", "isTrusted"})
    private boolean isTrusted = false;
    private String receiptImageUrl;
    private int pointsEarned = 0;
    private boolean pioneerBonus = false;
    private boolean oracleBonus = false;
    private java.util.List<String> vibes;
    private int upvotes = 0;
    private int downvotes = 0;
    // Set by the server when the review is saved (epoch millis); clients can't send it (no backdating)
    @com.fasterxml.jackson.annotation.JsonProperty(access = com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY)
    private long createdAt = 0;
    // Server-controlled receipt moderation status: "PENDING", "APPROVED", "REJECTED", or null for standard reviews
    @com.fasterxml.jackson.annotation.JsonProperty(access = com.fasterxml.jackson.annotation.JsonProperty.Access.READ_ONLY)
    private String receiptStatus;
    @com.fasterxml.jackson.annotation.JsonIgnore
    private int receiptBonusPoints = 0;

    public Review() {
    }

    public Review(String id, int venueId, String author, double rating, String vibe, String comment, String date, String noteColor, int rotation) {
        this.id = id;
        this.venueId = venueId;
        this.author = author;
        this.rating = rating;
        this.vibe = vibe;
        this.comment = comment;
        this.date = date;
        this.noteColor = noteColor;
        this.rotation = rotation;
        this.isTrusted = false;
        this.pointsEarned = 15;
    }

    public Review(String id, int venueId, String author, double rating, String vibe, String comment, String date, String noteColor, int rotation, String userId, boolean isTrusted, String receiptImageUrl, int pointsEarned, boolean pioneerBonus, boolean oracleBonus) {
        this.id = id;
        this.venueId = venueId;
        this.author = author;
        this.rating = rating;
        this.vibe = vibe;
        this.comment = comment;
        this.date = date;
        this.noteColor = noteColor;
        this.rotation = rotation;
        this.userId = userId;
        this.isTrusted = isTrusted;
        this.receiptImageUrl = receiptImageUrl;
        this.pointsEarned = pointsEarned;
        this.pioneerBonus = pioneerBonus;
        this.oracleBonus = oracleBonus;
    }

    public String getId() {
        return id;
    }

    public void setId(String id) {
        this.id = id;
    }

    public int getVenueId() {
        return venueId;
    }

    public void setVenueId(int venueId) {
        this.venueId = venueId;
    }

    public String getAuthor() {
        return author;
    }

    public void setAuthor(String author) {
        this.author = author;
    }

    public double getRating() {
        return rating;
    }

    public void setRating(double rating) {
        this.rating = rating;
    }

    public String getVibe() {
        return vibe;
    }

    public void setVibe(String vibe) {
        this.vibe = vibe;
    }

    public String getComment() {
        return comment;
    }

    public void setComment(String comment) {
        this.comment = comment;
    }

    public String getDate() {
        return date;
    }

    public void setDate(String date) {
        this.date = date;
    }

    public String getNoteColor() {
        return noteColor;
    }

    public void setNoteColor(String noteColor) {
        this.noteColor = noteColor;
    }

    public int getRotation() {
        return rotation;
    }

    public void setRotation(int rotation) {
        this.rotation = rotation;
    }

    public String getUserId() {
        return userId;
    }

    public void setUserId(String userId) {
        this.userId = userId;
    }

    public boolean isTrusted() {
        return isTrusted;
    }

    public void setTrusted(boolean trusted) {
        isTrusted = trusted;
    }

    public String getReceiptImageUrl() {
        return receiptImageUrl;
    }

    public void setReceiptImageUrl(String receiptImageUrl) {
        this.receiptImageUrl = receiptImageUrl;
    }

    public long getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(long createdAt) {
        this.createdAt = createdAt;
    }

    public int getPointsEarned() {
        return pointsEarned;
    }

    public void setPointsEarned(int pointsEarned) {
        this.pointsEarned = pointsEarned;
    }

    public boolean isPioneerBonus() {
        return pioneerBonus;
    }

    public void setPioneerBonus(boolean pioneerBonus) {
        this.pioneerBonus = pioneerBonus;
    }

    public boolean isOracleBonus() {
        return oracleBonus;
    }

    public void setOracleBonus(boolean oracleBonus) {
        this.oracleBonus = oracleBonus;
    }

    public java.util.List<String> getVibes() {
        return vibes;
    }

    public void setVibes(java.util.List<String> vibes) {
        this.vibes = vibes;
    }

    public int getUpvotes() {
        return upvotes;
    }

    public void setUpvotes(int upvotes) {
        this.upvotes = upvotes;
    }

    public int getDownvotes() {
        return downvotes;
    }

    public void setDownvotes(int downvotes) {
        this.downvotes = downvotes;
    }

    public String getReceiptStatus() {
        return receiptStatus;
    }

    public void setReceiptStatus(String receiptStatus) {
        this.receiptStatus = receiptStatus;
    }

    public int getReceiptBonusPoints() {
        return receiptBonusPoints;
    }

    public void setReceiptBonusPoints(int receiptBonusPoints) {
        this.receiptBonusPoints = receiptBonusPoints;
    }
}

