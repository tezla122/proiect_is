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
}
