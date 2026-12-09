package com.mapapp.controller;

import com.mapapp.model.UserDTO;
import com.mapapp.service.AuthService;
import com.mapapp.util.JwtUtil;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@CrossOrigin(origins = "*")
public class AdminController {

    private final AuthService authService;

    public AdminController(AuthService authService) {
        this.authService = authService;
    }

    private static final String ADMIN_ONLY = "Acces interzis. Doar administratorii pot accesa această zonă.";

    private String requireAdmin(String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        if (userId == null) {
            return null;
        }
        // verify againts token and db
        if (!JwtUtil.isAdmin(authHeader) || !authService.isActiveAdmin(userId)) {
            return "FORBIDDEN";
        }
        return userId;
    }

    @GetMapping("/users")
    public ResponseEntity<?> listUsers(@RequestHeader(value = "Authorization", required = false) String authHeader) {
        String result = requireAdmin(authHeader);
        if (result == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(result)) return ApiErrors.forbidden(ADMIN_ONLY);

        List<UserDTO> users = authService.listAllUsers();
        return ResponseEntity.ok(users);
    }

    @PostMapping("/users/{id}/ban")
    public ResponseEntity<?> banUser(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String adminId = requireAdmin(authHeader);
        if (adminId == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(adminId)) return ApiErrors.forbidden(ADMIN_ONLY);

        try {
            UserDTO updated = authService.banUser(adminId, id);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
        }
    }

    @PostMapping("/users/{id}/restore")
    public ResponseEntity<?> restoreUser(
            @PathVariable String id,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String adminId = requireAdmin(authHeader);
        if (adminId == null) return ApiErrors.unauthorized();
        if ("FORBIDDEN".equals(adminId)) return ApiErrors.forbidden(ADMIN_ONLY);

        try {
            UserDTO updated = authService.restoreUser(id);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            Map<String, String> err = new HashMap<>();
            err.put("error", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
        }
    }
}
