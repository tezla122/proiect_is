package com.mapapp.controller;

import com.mapapp.model.Marker;
import com.mapapp.service.MarkerService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/markers")
@CrossOrigin(origins = "*")
public class MarkerController {

    private final MarkerService markerService;

    public MarkerController(MarkerService markerService) {
        this.markerService = markerService;
    }

    @GetMapping
    public List<Marker> getAllMarkers() {
        return markerService.getAllMarkers();
    }

    @PostMapping
    public ResponseEntity<Marker> createMarker(@RequestBody Marker marker) {
        Marker saved = markerService.createMarker(marker);
        return ResponseEntity.ok(saved);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Map<String, String>> deleteMarker(@PathVariable int id) {
        boolean deleted = markerService.deleteMarker(id);
        if (deleted) {
            return ResponseEntity.ok(Map.of("status", "deleted", "id", String.valueOf(id)));
        } else {
            return ResponseEntity.notFound().build();
        }
    }
}

