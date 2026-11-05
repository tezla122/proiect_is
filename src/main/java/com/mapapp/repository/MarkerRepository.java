package com.mapapp.repository;

import com.mapapp.model.Marker;
import org.springframework.stereotype.Repository;

import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@Repository
public class MarkerRepository {

    private final Map<Integer, Marker> markers = new ConcurrentHashMap<>();
    private final AtomicInteger idGenerator = new AtomicInteger(1);

    public List<Marker> findAll() {
        return new ArrayList<>(markers.values());
    }

    public Optional<Marker> findById(int id) {
        return Optional.ofNullable(markers.get(id));
    }

    public Marker save(Marker marker) {
        if (marker.getId() <= 0) {
            marker.setId(idGenerator.getAndIncrement());
        }
        markers.put(marker.getId(), marker);
        return marker;
    }

    public boolean deleteById(int id) {
        return markers.remove(id) != null;
    }
}

