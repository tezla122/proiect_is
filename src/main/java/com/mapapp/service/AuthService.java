package com.mapapp.service;

import com.mapapp.model.AuthResponse;
import com.mapapp.model.User;
import com.mapapp.model.UserDTO;
import com.mapapp.model.Venue;
import com.mapapp.repository.UserRepository;
import com.mapapp.repository.VenueRepository;
import com.mapapp.util.JwtUtil;
import com.mapapp.util.PasswordUtil;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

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

    @Transactional
    public AuthResponse register(String name, String email, String password) {
        if (email == null || email.isBlank() || password == null || password.length() < 4) {
            throw new IllegalArgumentException("Email sau parolă invalidă (minim 4 caractere).");
        }
        if (userRepository.existsByEmailIgnoreCase(email.trim())) {
            throw new IllegalArgumentException("Există deja un cont înregistrat cu acest email.");
        }

        String displayName = (name != null && !name.isBlank()) ? name.trim() : email.split("@")[0];
        String avatar = "https://api.dicebear.com/7.x/bottts/svg?seed=" + email;

        User user = new User(
                "user-" + UUID.randomUUID(),
                email.toLowerCase().trim(),
                PasswordUtil.hash(password),
                displayName,
                avatar,
                "Noiembrie 2026"
        );
        userRepository.save(user);

        String token = JwtUtil.generateToken(user.getId(), user.getEmail(), user.getName(), user.getRole());
        return new AuthResponse(token, new UserDTO(user));
    }

    public AuthResponse login(String email, String password) {
        if (email == null || password == null) {
            throw new IllegalArgumentException("Email sau parolă lipsă.");
        }

        User user = userRepository.findByEmailIgnoreCase(email.trim())
                .orElseThrow(() -> new IllegalArgumentException("Nu a fost găsit niciun cont cu acest email."));

        if (!PasswordUtil.matches(password, user.getPasswordHash())) {
            throw new IllegalArgumentException("Parola introdusă este incorectă.");
        }
        if (user.isBanned()) {
            throw new IllegalArgumentException("Contul tău a fost suspendat. Contactează un administrator.");
        }

        String token = JwtUtil.generateToken(user.getId(), user.getEmail(), user.getName(), user.getRole());
        return new AuthResponse(token, new UserDTO(user));
    }

    public UserDTO getUserProfile(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Utilizatorul nu a fost găsit."));
        if (user.isBanned()) {
            throw new IllegalArgumentException("Contul tău a fost suspendat.");
        }
        return new UserDTO(user);
    }

    public User requireActiveUser(String userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("Utilizator neautentificat."));
        if (user.isBanned()) {
            throw new IllegalArgumentException("Contul tău a fost suspendat.");
        }
        return user;
    }

    public boolean isActiveAdmin(String userId) {
        if (userId == null || userId.isBlank()) {
            return false;
        }
        return userRepository.findById(userId)
                .map(u -> !u.isBanned() && "ADMIN".equalsIgnoreCase(u.getRole()))
                .orElse(false);
    }

    @Transactional
    public boolean toggleFavorite(String userId, int venueId) {
        User user = requireActiveUser(userId);
        boolean added = user.toggleFavorite(venueId);
        userRepository.save(user);
        return added;
    }

    public List<Venue> getUserFavorites(String userId) {
        User user = requireActiveUser(userId);
        if (user.getFavorites() == null || user.getFavorites().isEmpty()) {
            return Collections.emptyList();
        }
        Set<Integer> favIds = user.getFavorites();
        return venueRepository.findAll().stream()
                .filter(v -> favIds.contains(v.getId()))
                .collect(Collectors.toList());
    }

    public List<UserDTO> listAllUsers() {
        return userRepository.findAll().stream().map(UserDTO::new).collect(Collectors.toList());
    }

    @Transactional
    public UserDTO banUser(String adminId, String targetUserId) {
        if (adminId.equals(targetUserId)) {
            throw new IllegalArgumentException("Nu te poți bana pe tine însuți.");
        }
        User target = userRepository.findById(targetUserId)
                .orElseThrow(() -> new IllegalArgumentException("Utilizatorul nu a fost găsit."));
        if ("ADMIN".equalsIgnoreCase(target.getRole())) {
            throw new IllegalArgumentException("Nu poți bana un alt administrator.");
        }
        target.setBanned(true);
        userRepository.save(target);
        return new UserDTO(target);
    }

    @Transactional
    public UserDTO restoreUser(String targetUserId) {
        User target = userRepository.findById(targetUserId)
                .orElseThrow(() -> new IllegalArgumentException("Utilizatorul nu a fost găsit."));
        target.setBanned(false);
        userRepository.save(target);
        return new UserDTO(target);
    }
}
