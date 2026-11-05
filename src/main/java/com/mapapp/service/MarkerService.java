package com.mapapp.service;

import com.mapapp.model.Marker;
import com.mapapp.repository.MarkerRepository;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;

@Service
public class MarkerService {

    private final MarkerRepository markerRepository;

    public MarkerService(MarkerRepository markerRepository) {
        this.markerRepository = markerRepository;
    }

    public List<Marker> getAllMarkers() {
        return markerRepository.findAll();
    }

    public Optional<Marker> getMarkerById(int id) {
        return markerRepository.findById(id);
    }

    public Marker createMarker(Marker marker) {
        return markerRepository.save(marker);
    }

    public boolean deleteMarker(int id) {
        return markerRepository.deleteById(id);
    }
}

