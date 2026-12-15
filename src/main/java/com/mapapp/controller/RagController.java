package com.mapapp.controller;

import com.mapapp.model.RagModels.ChatTurn;
import com.mapapp.model.RagModels.CompareRequest;
import com.mapapp.model.RagModels.CompareResponse;
import com.mapapp.model.RagModels.RagChatResponse;
import com.mapapp.model.RagModels.RagQueryRequest;
import com.mapapp.service.AuthService;
import com.mapapp.service.RagRateLimiter;
import com.mapapp.service.RagService;
import com.mapapp.service.VenueService;
import com.mapapp.service.WeatherService;
import com.mapapp.util.JwtUtil;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/rag")
@CrossOrigin(origins = "*")
public class RagController {

    private final RagService ragService;
    private final AuthService authService;
    private final WeatherService weatherService;
    private final RagRateLimiter rateLimiter;
    private final VenueService venueService;

    static final int MAX_QUERY_CHARS = 500;
    static final int MAX_COMPARE_QUESTION_CHARS = 300;
    static final int MAX_HISTORY_TURNS = 10;
    static final int MAX_HISTORY_TEXT_CHARS = 2000;
    static final int MAX_HISTORY_LIST_ITEMS = 20;

    public RagController(RagService ragService, AuthService authService, WeatherService weatherService,
                         RagRateLimiter rateLimiter, VenueService venueService) {
        this.ragService = ragService;
        this.authService = authService;
        this.weatherService = weatherService;
        this.rateLimiter = rateLimiter;
        this.venueService = venueService;
    }

    @PostMapping("/chat")
    public ResponseEntity<?> chat(
            @RequestBody RagQueryRequest request,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            HttpServletRequest httpRequest) {
        ResponseEntity<?> denied = requireActiveUser(authHeader);
        if (denied != null) return denied;
        ResponseEntity<?> limited = checkRateLimit(httpRequest);
        if (limited != null) return limited;

        if (request.getQuery() != null && request.getQuery().length() > MAX_QUERY_CHARS) {
            return ApiErrors.badRequest("Întrebarea este prea lungă (maxim " + MAX_QUERY_CHARS + " de caractere).");
        }
        request.setHistory(boundHistory(request.getHistory()));
        RagChatResponse response = ragService.chat(request);
        return ResponseEntity.ok(response);
    }

    @PostMapping("/compare")
    public ResponseEntity<?> compare(
            @RequestBody CompareRequest request,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            HttpServletRequest httpRequest) {
        ResponseEntity<?> denied = requireActiveUser(authHeader);
        if (denied != null) return denied;
        ResponseEntity<?> limited = checkRateLimit(httpRequest);
        if (limited != null) return limited;

        if (request.getQuestion() != null && request.getQuestion().length() > MAX_COMPARE_QUESTION_CHARS) {
            return ApiErrors.badRequest("Întrebarea este prea lungă (maxim " + MAX_COMPARE_QUESTION_CHARS + " de caractere).");
        }
        // Check here so a missing venue is a 404 like everywhere else (the service only knows 400)
        if (request.getVenueIdA() != null && venueService.getVenueById(request.getVenueIdA()).isEmpty()) {
            return ApiErrors.notFound("Localul A nu a fost găsit.");
        }
        if (request.getVenueIdB() != null && venueService.getVenueById(request.getVenueIdB()).isEmpty()) {
            return ApiErrors.notFound("Localul B nu a fost găsit.");
        }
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

    /**
     * Chat and compare need a logged-in, non-banned account: 401 without a valid token, 403 if banned.
     * Checked before the rate limit, so anonymous requests are refused without using an IP's budget.
     */
    private ResponseEntity<?> requireActiveUser(String authHeader) {
        String userId = JwtUtil.extractUserId(authHeader);
        if (userId == null) {
            return ApiErrors.unauthorized("Trebuie să fii autentificat pentru a folosi Cluj Vibe AI.");
        }
        try {
            authService.requireActiveUser(userId);
        } catch (IllegalArgumentException e) {
            return ApiErrors.forbidden(e.getMessage());
        }
        return null;
    }

    /** 429 + Retry-After if the client is over the limit, otherwise null. */
    private ResponseEntity<?> checkRateLimit(HttpServletRequest httpRequest) {
        long retryAfter = rateLimiter.tryAcquire(httpRequest.getRemoteAddr());
        if (retryAfter > 0) {
            return ApiErrors.tooManyRequests(
                    "Prea multe cereri către Cluj Vibe AI. Încearcă din nou în " + retryAfter + " secunde.",
                    retryAfter);
        }
        return null;
    }

    /**
     * Keeps only the last {@link #MAX_HISTORY_TURNS} turns and truncates over-long texts / lists.
     * The UI only sends the last 6 turns anyway, so normal clients see no difference.
     */
    static List<ChatTurn> boundHistory(List<ChatTurn> history) {
        if (history == null || history.isEmpty()) return history;
        List<ChatTurn> recent = history.size() > MAX_HISTORY_TURNS
                ? history.subList(history.size() - MAX_HISTORY_TURNS, history.size())
                : history;
        List<ChatTurn> out = new ArrayList<>(recent.size());
        for (ChatTurn turn : recent) {
            if (turn == null) continue;
            if (turn.getText() != null && turn.getText().length() > MAX_HISTORY_TEXT_CHARS) {
                turn.setText(turn.getText().substring(0, MAX_HISTORY_TEXT_CHARS));
            }
            if (turn.getRecommendedVenueIds() != null && turn.getRecommendedVenueIds().size() > MAX_HISTORY_LIST_ITEMS) {
                turn.setRecommendedVenueIds(new ArrayList<>(turn.getRecommendedVenueIds().subList(0, MAX_HISTORY_LIST_ITEMS)));
            }
            if (turn.getDetectedVibes() != null && turn.getDetectedVibes().size() > MAX_HISTORY_LIST_ITEMS) {
                turn.setDetectedVibes(new ArrayList<>(turn.getDetectedVibes().subList(0, MAX_HISTORY_LIST_ITEMS)));
            }
            out.add(turn);
        }
        return out;
    }
}
