package com.mapapp.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Free Open-Meteo weather for Cluj-Napoca (no API key).
 * Thread-safe in-memory cache with graceful timeout/fallback so RAG chat never blocks.
 */
@Service
public class WeatherService {

    public static final ZoneId CLUJ_ZONE = ZoneId.of("Europe/Bucharest");
    private static final double CLUJ_LAT = 46.7712;
    private static final double CLUJ_LON = 23.6236;
    private static final long CACHE_TTL_MS = 20L * 60L * 1000L; // 20 minutes for live weather
    private static final long FALLBACK_TTL_MS = 30L * 1000L;    // 30 seconds retry when fallback was used
    private static final Duration HTTP_TIMEOUT = Duration.ofMillis(6000);

    public enum WeatherState {
        SUNNY_WARM, RAINY_COLD, MILD, SNOW_FREEZING
    }

    public enum TimeSlot {
        MORNING, LUNCH, AFTERNOON, EVENING, LATE_NIGHT
    }

    public static class ContextSnapshot {
        private final WeatherState weatherState;
        private final TimeSlot timeSlot;
        private final double temperatureC;
        private final double precipitationMm;
        private final int weatherCode;
        private final boolean isDay;
        private final boolean fromLiveApi;
        private final String modeLabel;
        private final String weatherEmoji;
        private final String weatherSummaryRo;

        public ContextSnapshot(WeatherState weatherState, TimeSlot timeSlot, double temperatureC,
                               double precipitationMm, int weatherCode, boolean isDay,
                               boolean fromLiveApi, String modeLabel, String weatherEmoji,
                               String weatherSummaryRo) {
            this.weatherState = weatherState;
            this.timeSlot = timeSlot;
            this.temperatureC = temperatureC;
            this.precipitationMm = precipitationMm;
            this.weatherCode = weatherCode;
            this.isDay = isDay;
            this.fromLiveApi = fromLiveApi;
            this.modeLabel = modeLabel;
            this.weatherEmoji = weatherEmoji;
            this.weatherSummaryRo = weatherSummaryRo;
        }

        public WeatherState getWeatherState() { return weatherState; }
        public TimeSlot getTimeSlot() { return timeSlot; }
        public double getTemperatureC() { return temperatureC; }
        public double getPrecipitationMm() { return precipitationMm; }
        public int getWeatherCode() { return weatherCode; }
        public boolean isDay() { return isDay; }
        public boolean isFromLiveApi() { return fromLiveApi; }
        public String getModeLabel() { return modeLabel; }
        public String getWeatherEmoji() { return weatherEmoji; }
        public String getWeatherSummaryRo() { return weatherSummaryRo; }

        public Map<String, Object> toMap() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("weatherState", weatherState.name());
            m.put("timeSlot", timeSlot.name());
            m.put("temperatureC", Math.round(temperatureC * 10.0) / 10.0);
            m.put("precipitationMm", Math.round(precipitationMm * 10.0) / 10.0);
            m.put("weatherCode", weatherCode);
            m.put("isDay", isDay);
            m.put("fromLiveApi", fromLiveApi);
            m.put("modeLabel", modeLabel);
            m.put("weatherEmoji", weatherEmoji);
            m.put("weatherSummaryRo", weatherSummaryRo);
            m.put("badge", weatherEmoji + " " + Math.round(temperatureC) + "°C · Mod " + modeLabel);
            return m;
        }
    }

    private static final class CacheEntry {
        final ContextSnapshot snapshot;
        final long fetchedAtMs;

        CacheEntry(ContextSnapshot snapshot, long fetchedAtMs) {
            this.snapshot = snapshot;
            this.fetchedAtMs = fetchedAtMs;
        }
    }

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(HTTP_TIMEOUT)
            .build();
    private final AtomicReference<CacheEntry> cache = new AtomicReference<>();

    @PostConstruct
    void warmUpAsync() {
        CompletableFuture.runAsync(() -> {
            ContextSnapshot live = fetchLiveOrNull();
            if (live != null) {
                cache.set(new CacheEntry(live, System.currentTimeMillis()));
            }
        });
    }

    /** Always returns a usable snapshot; never throws; retries quickly if last result was fallback. */
    public ContextSnapshot getContextSnapshot() {
        CacheEntry cached = cache.get();
        long now = System.currentTimeMillis();
        if (cached != null) {
            long ttl = cached.snapshot.isFromLiveApi() ? CACHE_TTL_MS : FALLBACK_TTL_MS;
            if ((now - cached.fetchedAtMs) < ttl) {
                return withFreshTimeSlot(cached.snapshot);
            }
        }

        ContextSnapshot live = fetchLiveOrNull();
        if (live != null) {
            cache.set(new CacheEntry(live, now));
            return live;
        }

        if (cached != null && cached.snapshot.isFromLiveApi()) {
            return withFreshTimeSlot(cached.snapshot);
        }

        ContextSnapshot fallback = buildFallback();
        cache.set(new CacheEntry(fallback, now));
        return fallback;
    }

    private ContextSnapshot withFreshTimeSlot(ContextSnapshot base) {
        TimeSlot slot = classifyTimeSlot(ZonedDateTime.now(CLUJ_ZONE).getHour());
        if (slot == base.getTimeSlot()) return base;
        String mode = deriveModeLabel(base.getWeatherState(), slot);
        return new ContextSnapshot(
                base.getWeatherState(), slot, base.getTemperatureC(), base.getPrecipitationMm(),
                base.getWeatherCode(), base.isDay(), base.isFromLiveApi(), mode,
                base.getWeatherEmoji(), base.getWeatherSummaryRo()
        );
    }

    private ContextSnapshot fetchLiveOrNull() {
        try {
            String url = "https://api.open-meteo.com/v1/forecast"
                    + "?latitude=" + CLUJ_LAT
                    + "&longitude=" + CLUJ_LON
                    + "&current=temperature_2m,precipitation,weather_code,is_day"
                    + "&timezone=Europe%2FBucharest";

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(HTTP_TIMEOUT)
                    .GET()
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                return null;
            }

            JsonNode current = objectMapper.readTree(response.body()).path("current");
            if (current.isMissingNode()) return null;

            double temp = current.path("temperature_2m").asDouble(12.0);
            double precip = current.path("precipitation").asDouble(0.0);
            int code = current.path("weather_code").asInt(0);
            boolean isDay = current.path("is_day").asInt(1) == 1;
            int hour = ZonedDateTime.now(CLUJ_ZONE).getHour();

            WeatherState state = classifyWeather(temp, precip, code);
            TimeSlot slot = classifyTimeSlot(hour);
            String emoji = weatherEmoji(code, precip, temp, isDay);
            String summary = weatherSummaryRo(state, temp, precip);
            String mode = deriveModeLabel(state, slot);

            return new ContextSnapshot(state, slot, temp, precip, code, isDay, true, mode, emoji, summary);
        } catch (Exception ex) {
            System.err.println("[WeatherService] Open-Meteo unavailable: " + ex.getMessage());
            return null;
        }
    }

    private ContextSnapshot buildFallback() {
        int hour = ZonedDateTime.now(CLUJ_ZONE).getHour();
        // Mild seasonal default for Cluj — never invent extreme weather
        double temp = 12.0;
        WeatherState state = WeatherState.MILD;
        TimeSlot slot = classifyTimeSlot(hour);
        return new ContextSnapshot(
                state, slot, temp, 0.0, 2, hour >= 7 && hour < 20, false,
                deriveModeLabel(state, slot), "☁️",
                "Vreme blândă (~12°C) — estimare locală (API meteo indisponibil)"
        );
    }

    static WeatherState classifyWeather(double tempC, double precipMm, int wmoCode) {
        boolean snow = wmoCode == 71 || wmoCode == 73 || wmoCode == 75 || wmoCode == 77
                || wmoCode == 85 || wmoCode == 86 || (tempC <= 0 && precipMm > 0.1);
        if (snow || tempC <= 0) {
            return WeatherState.SNOW_FREEZING;
        }
        boolean rainy = precipMm >= 0.2
                || wmoCode == 51 || wmoCode == 53 || wmoCode == 55
                || wmoCode == 61 || wmoCode == 63 || wmoCode == 65
                || wmoCode == 80 || wmoCode == 81 || wmoCode == 82
                || wmoCode == 95 || wmoCode == 96 || wmoCode == 99;
        if (rainy || tempC <= 5.0 || (tempC < 10 && precipMm > 0)) {
            return WeatherState.RAINY_COLD;
        }
        if (tempC > 18 && precipMm < 0.1 && wmoCode <= 2) {
            return WeatherState.SUNNY_WARM;
        }
        return WeatherState.MILD;
    }

    static TimeSlot classifyTimeSlot(int hour) {
        if (hour >= 7 && hour < 11) return TimeSlot.MORNING;
        if (hour >= 11 && hour < 15) return TimeSlot.LUNCH;
        if (hour >= 15 && hour < 18) return TimeSlot.AFTERNOON;
        if (hour >= 18 && hour < 22) return TimeSlot.EVENING;
        return TimeSlot.LATE_NIGHT;
    }

    static String deriveModeLabel(WeatherState state, TimeSlot slot) {
        if (state == WeatherState.RAINY_COLD || state == WeatherState.SNOW_FREEZING) {
            return "Cozy";
        }
        if (state == WeatherState.SUNNY_WARM) {
            return "Terasă";
        }
        if (slot == TimeSlot.MORNING) return "Brunch";
        if (slot == TimeSlot.LATE_NIGHT) return "Nightlife";
        if (slot == TimeSlot.EVENING) return "Seară";
        return "Blând";
    }

    static String weatherEmoji(int code, double precip, double temp, boolean isDay) {
        if (code == 71 || code == 73 || code == 75 || code == 77 || code == 85 || code == 86 || temp <= 0) {
            return "❄️";
        }
        if (precip >= 0.2 || code >= 51) {
            return code >= 95 ? "⛈️" : "🌧️";
        }
        if (code <= 1) return isDay ? "☀️" : "🌙";
        if (code == 2 || code == 3) return "⛅";
        if (code == 45 || code == 48) return "🌫️";
        return "☁️";
    }

    static String weatherSummaryRo(WeatherState state, double temp, double precip) {
        int t = (int) Math.round(temp);
        return switch (state) {
            case SUNNY_WARM -> "Soare și " + t + "°C, fără precipitații";
            case RAINY_COLD -> "Afară sunt " + t + "°C" + (precip > 0 ? " și plouă" : " și e frig");
            case SNOW_FREEZING -> "Ger / zăpadă, " + t + "°C";
            case MILD -> "Vreme blândă, " + t + "°C";
        };
    }
}
