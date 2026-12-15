package com.mapapp.controller;

import com.mapapp.model.RagModels.CompareRequest;
import com.mapapp.model.RagModels.CompareResponse;
import com.mapapp.model.RagModels.RagChatResponse;
import com.mapapp.model.RagModels.RagQueryRequest;
import com.mapapp.service.AuthService;
import com.mapapp.service.RagService;
import com.mapapp.service.WeatherService;
import com.mapapp.util.JwtUtil;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/rag")
@CrossOrigin(origins = "*")
public class RagController {

    private final RagService ragService;
    private final AuthService authService;
    private final WeatherService weatherService;

    public RagController(RagService ragService, AuthService authService, WeatherService weatherService) {
        this.ragService = ragService;
        this.authService = authService;
        this.weatherService = weatherService;
    }

    @PostMapping("/chat")
    public ResponseEntity<RagChatResponse> chat(@RequestBody RagQueryRequest request) {
        return ResponseEntity.ok(ragService.chat(request));
    }

    @PostMapping("/compare")
    public ResponseEntity<?> compare(@RequestBody CompareRequest request) {
        try {
            CompareResponse response = ragService.compareVenues(request);
            return ResponseEntity.ok(response);
        } catch (IllegalArgumentException e) {
            return ApiErrors.badRequest(e.getMessage());
        }
    }

    /** Live Cluj weather + time-slot context for the RAG badge (public, no auth). */
    @GetMapping("/context")
    public ResponseEntity<Map<String, Object>> context() {
        return ResponseEntity.ok(weatherService.getContextSnapshot().toMap());
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> status() {
        return ResponseEntity.ok(ragService.getInsightsAndStatus());
    }

    /** Manual full rebuild of the vector store — admin only (it is CPU work on the request thread). */
    @PostMapping("/reindex")
    public ResponseEntity<?> reindex(
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        if (userId == null) {
            return ApiErrors.unauthorized();
        }
        if (!authService.isActiveAdmin(userId)) {
            return ApiErrors.forbidden("Acces interzis. Doar administratorii pot reindexa motorul RAG.");
        }
        ragService.reindexAll();
        return ResponseEntity.ok(ragService.getInsightsAndStatus());
    }
}
