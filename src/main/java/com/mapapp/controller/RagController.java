package com.mapapp.controller;

import com.mapapp.model.RagModels.RagChatResponse;
import com.mapapp.model.RagModels.RagQueryRequest;
import com.mapapp.service.RagService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/rag")
@CrossOrigin(origins = "*")
public class RagController {

    private final RagService ragService;

    public RagController(RagService ragService) {
        this.ragService = ragService;
    }

    @PostMapping("/chat")
    public ResponseEntity<RagChatResponse> chat(@RequestBody RagQueryRequest request) {
        return ResponseEntity.ok(ragService.chat(request));
    }

    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> status() {
        return ResponseEntity.ok(ragService.getInsightsAndStatus());
    }

    @PostMapping("/reindex")
    public ResponseEntity<Map<String, Object>> reindex() {
        ragService.reindexAll();
        return ResponseEntity.ok(ragService.getInsightsAndStatus());
    }
}
