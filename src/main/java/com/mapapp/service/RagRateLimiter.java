package com.mapapp.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;

/**
 * In-memory rate limiter for the public Cluj Vibe AI endpoints (/api/rag/chat, /api/rag/compare).
 *
 * Sliding window per client (key = socket remote address): at most {@code rag.rate-limit.requests-per-minute}
 * requests in the last 60 seconds, shared by chat and compare. 0 or less disables the limit.
 *
 * X-Forwarded-For is deliberately NOT read: anyone can spoof it. If the app ends up behind a reverse proxy,
 * set {@code server.forward-headers-strategy=native} so getRemoteAddr() is the real client IP.
 * State is lost on restart, like the rest of the in-memory data.
 */
@Component
public class RagRateLimiter {

    static final long WINDOW_MS = 60_000L;
    /** Above this many tracked clients, expired entries are pruned. */
    private static final int PRUNE_THRESHOLD = 10_000;

    private final int maxRequests;
    private final LongSupplier clock;
    private final Map<String, Deque<Long>> hits = new ConcurrentHashMap<>();

    @Autowired
    public RagRateLimiter(@Value("${rag.rate-limit.requests-per-minute:20}") int maxRequests) {
        this(maxRequests, System::currentTimeMillis);
    }

    RagRateLimiter(int maxRequests, LongSupplier clock) {
        this.maxRequests = maxRequests;
        this.clock = clock;
    }

    /**
     * Records a request for the client.
     *
     * @return 0 if the request is allowed, otherwise the number of seconds until the client may retry (at least 1)
     */
    public long tryAcquire(String clientKey) {
        if (maxRequests <= 0) return 0;
        String key = clientKey != null ? clientKey : "unknown";
        long now = clock.getAsLong();

        if (hits.size() > PRUNE_THRESHOLD) {
            prune(now);
        }

        Deque<Long> window = hits.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (window) {
            while (!window.isEmpty() && now - window.peekFirst() >= WINDOW_MS) {
                window.pollFirst();
            }
            if (window.size() >= maxRequests) {
                long retryMs = WINDOW_MS - (now - window.peekFirst());
                return Math.max(1L, (retryMs + 999L) / 1000L);
            }
            window.addLast(now);
            return 0;
        }
    }

    private void prune(long now) {
        hits.entrySet().removeIf(e -> {
            Deque<Long> w = e.getValue();
            synchronized (w) {
                return w.isEmpty() || now - w.peekLast() >= WINDOW_MS;
            }
        });
    }

    int trackedClients() {
        return hits.size();
    }
}
