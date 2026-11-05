package com.mapapp.model;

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
}

