package com.mapapp.service;

import com.mapapp.model.AuthResponse;
import com.mapapp.model.User;
import com.mapapp.model.UserDTO;
import com.mapapp.model.Venue;
import com.mapapp.repository.UserRepository;
import com.mapapp.repository.VenueRepository;
import com.mapapp.util.JwtUtil;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final VenueRepository venueRepository;

    public AuthService(UserRepository userRepository, VenueRepository venueRepository) {
        this.userRepository = userRepository;
        this.venueRepository = venueRepository;
    }

    public AuthResponse register(String name, String email, String password) {
        if (email == null || email.isBlank() || password == null || password.length() < 4) {
            throw new IllegalArgumentException("Email sau parolă invalidă (minim 4 caractere).");
        }

        if (userRepository.findByEmail(email).isPresent()) {
            throw new IllegalArgumentException("Există deja un cont înregistrat cu acest email.");
        }

        String displayName = (name != null && !name.isBlank()) ? name.trim() : email.split("@")[0];
        String avatar = "https://api.dicebear.com/7.x/bottts/svg?seed=" + email;

        User user = new User(
                "user-" + UUID.randomUUID().toString(),
                email.toLowerCase().trim(),
                UserRepository.hashPassword(password),
                displayName,
                avatar,
                "Noiembrie 2026"
        );

        userRepository.save(user);

        String token = JwtUtil.generateToken(user.getId(), user.getEmail(), user.getName());
        return new AuthResponse(token, new UserDTO(user));
    }

    public AuthResponse login(String email, String password) {
        if (email == null || password == null) {
            throw new IllegalArgumentException("Email sau parolă lipsă.");
        }

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new IllegalArgumentException("Nu a fost găsit niciun cont cu acest email."));

        String hash = UserRepository.hashPassword(password);
        if (!hash.equals(user.getPasswordHash())) {
            throw new IllegalArgumentException("Parola introdusă este incorectă.");
        }

        String token = JwtUtil.generateToken(user.getId(), user.getEmail(), user.getName());
        return new AuthResponse(token, new UserDTO(user));
    }

    public UserDTO getUserProfile(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Utilizatorul nu a fost găsit."));
        return new UserDTO(user);
    }

    public boolean toggleFavorite(String userId, int venueId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Utilizator neautentificat."));
        boolean added = user.toggleFavorite(venueId);
        userRepository.save(user);
        return added;
    }

    public List<Venue> getUserFavorites(String userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || user.getFavorites() == null || user.getFavorites().isEmpty()) {
            return Collections.emptyList();
        }

        Set<Integer> favIds = user.getFavorites();
        return venueRepository.findAll().stream()
                .filter(v -> favIds.contains(v.getId()))
                .collect(Collectors.toList());
    }
}
