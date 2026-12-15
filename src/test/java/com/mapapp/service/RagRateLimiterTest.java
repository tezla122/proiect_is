package com.mapapp.service;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.concurrent.atomic.AtomicLong;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** Unit tests for the sliding window, with a controlled clock (no Spring). */
class RagRateLimiterTest {

    @Test
    @DisplayName("Sliding window: blocks past the limit, frees up after 60 s, correct Retry-After")
    void slidingWindow() {
        AtomicLong now = new AtomicLong(1_000_000L);
        RagRateLimiter limiter = new RagRateLimiter(3, now::get);

        assertEquals(0, limiter.tryAcquire("a"));
        now.addAndGet(10_000);
        assertEquals(0, limiter.tryAcquire("a"));
        assertEquals(0, limiter.tryAcquire("a"));

        // 4th request: the first was 10 s ago, so 50 s remain
        assertEquals(50, limiter.tryAcquire("a"));
        // Refused requests don't take a slot in the window
        assertEquals(50, limiter.tryAcquire("a"));

        // Another client has its own window
        assertEquals(0, limiter.tryAcquire("b"));

        // Once the first request leaves the window, exactly one slot frees up
        now.addAndGet(50_000);
        assertEquals(0, limiter.tryAcquire("a"));
        assertTrue(limiter.tryAcquire("a") > 0);
    }

    @Test
    @DisplayName("A limit of 0 disables rate limiting")
    void zeroDisables() {
        RagRateLimiter limiter = new RagRateLimiter(0, () -> 0L);
        for (int i = 0; i < 1000; i++) {
            assertEquals(0, limiter.tryAcquire("a"));
        }
        assertEquals(0, limiter.trackedClients());
    }
}
