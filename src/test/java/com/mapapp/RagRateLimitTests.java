package com.mapapp;

import com.mapapp.service.AuthService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.concurrent.atomic.AtomicInteger;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Rate limit (20 requests / minute / IP, shared by chat + compare) and the size caps on /api/rag/*.
 * Each test uses its own IP, because the limiter is a singleton shared by the whole Spring context.
 * Both endpoints need a login, so every request carries a fresh user's token.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class RagRateLimitTests {

    private static final int LIMIT = 20; // default from application.properties
    private static final AtomicInteger IP_SEQ = new AtomicInteger(1);

    @Autowired private MockMvc mockMvc;
    @Autowired private AuthService authService;

    private String bearer;

    @BeforeEach
    void registerUser() {
        String email = "rag.limit." + System.nanoTime() + "@test.ro";
        bearer = "Bearer " + authService.register("Rag Limit", email, "Parola123!").getToken();
    }

    private static String freshIp() {
        int n = IP_SEQ.getAndIncrement();
        return "10.77." + (n / 250) + "." + (n % 250 + 1);
    }

    private MockHttpServletRequestBuilder from(MockHttpServletRequestBuilder b, String ip) {
        return b.header("Authorization", bearer).with(req -> {
            req.setRemoteAddr(ip);
            return req;
        });
    }

    private MockHttpServletRequestBuilder chat(String ip, String json) {
        return from(post("/api/rag/chat").contentType(MediaType.APPLICATION_JSON).content(json), ip);
    }

    private MockHttpServletRequestBuilder compare(String ip, String json) {
        return from(post("/api/rag/compare").contentType(MediaType.APPLICATION_JSON).content(json), ip);
    }

    @Test
    @DisplayName("Chat: the 21st request from one IP gets 429 with Retry-After and {error}; another IP is unaffected")
    void chatIsRateLimitedPerIp() throws Exception {
        String ip = freshIp();
        for (int i = 0; i < LIMIT; i++) {
            mockMvc.perform(chat(ip, "{\"query\":\"salut\",\"useContext\":false}"))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(chat(ip, "{\"query\":\"salut\",\"useContext\":false}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.error").isString());

        mockMvc.perform(chat(freshIp(), "{\"query\":\"salut\",\"useContext\":false}"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Chat and compare share the same limit")
    void chatAndCompareShareTheLimit() throws Exception {
        String ip = freshIp();
        for (int i = 0; i < LIMIT; i++) {
            mockMvc.perform(chat(ip, "{\"query\":\"salut\",\"useContext\":false}"))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(compare(ip, "{\"venueIdA\":1,\"venueIdB\":2}"))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.error").isString());
    }

    @Test
    @DisplayName("X-Forwarded-For does not bypass the limit")
    void forwardedForHeaderIsIgnored() throws Exception {
        String ip = freshIp();
        for (int i = 0; i < LIMIT; i++) {
            mockMvc.perform(chat(ip, "{\"query\":\"salut\",\"useContext\":false}")
                            .header("X-Forwarded-For", "203.0.113." + i))
                    .andExpect(status().isOk());
        }
        mockMvc.perform(chat(ip, "{\"query\":\"salut\",\"useContext\":false}")
                        .header("X-Forwarded-For", "198.51.100.7"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    @DisplayName("Chat: a query over 500 characters is refused with 400")
    void chatRejectsOversizedQuery() throws Exception {
        String longQuery = "a".repeat(501);
        mockMvc.perform(chat(freshIp(), "{\"query\":\"" + longQuery + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").isString());

        String okQuery = "cafenea ".repeat(62); // 496 characters
        mockMvc.perform(chat(freshIp(), "{\"query\":\"" + okQuery + "\",\"useContext\":false}"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("Chat: a huge history is trimmed server-side, not refused")
    void chatBoundsHugeHistory() throws Exception {
        String bigText = "x".repeat(50_000);
        StringBuilder history = new StringBuilder("[");
        for (int i = 0; i < 200; i++) {
            if (i > 0) history.append(',');
            history.append("{\"role\":\"").append(i % 2 == 0 ? "user" : "assistant")
                    .append("\",\"text\":\"").append(bigText).append("\"}");
        }
        history.append(']');
        mockMvc.perform(chat(freshIp(),
                        "{\"query\":\"cafenea linistita\",\"useContext\":false,\"history\":" + history + "}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer").isString());
    }

    @Test
    @DisplayName("Compare: a question over 300 characters is refused with 400")
    void compareRejectsOversizedQuestion() throws Exception {
        String longQuestion = "b".repeat(301);
        mockMvc.perform(compare(freshIp(),
                        "{\"venueIdA\":1,\"venueIdB\":2,\"question\":\"" + longQuestion + "\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").isString());
    }
}
