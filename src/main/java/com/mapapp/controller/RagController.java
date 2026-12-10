package com.mapapp.controller;

import com.mapapp.model.RagModels.RagChatResponse;
import com.mapapp.model.RagModels.RagQueryRequest;
import com.mapapp.service.AuthService;
import com.mapapp.service.RagService;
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

    public RagController(RagService ragService, AuthService authService) {
        this.ragService = ragService;
        this.authService = authService;
    }

    @PostMapping("/chat")
    public ResponseEntity<RagChatResponse> chat(@RequestBody RagQueryRequest request) {
        return ResponseEntity.ok(ragService.chat(request));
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
