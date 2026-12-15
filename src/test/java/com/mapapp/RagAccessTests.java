package com.mapapp;

import com.mapapp.model.User;
import com.mapapp.repository.UserRepository;
import com.mapapp.service.AuthService;
import com.mapapp.util.JwtUtil;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Login requirement on /api/rag/chat and /api/rag/compare, and 404 for unknown venues in compare.
 * Each test uses its own remote address so it never shares a rate-limit window with other tests.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class RagAccessTests {

    private static final AtomicInteger IP_SEQ = new AtomicInteger(1);
    private static final String CHAT_BODY = "{\"query\":\"cafenea linistita\",\"useContext\":false}";
    private static final String COMPARE_BODY = "{\"venueIdA\":1,\"venueIdB\":2}";

    @Autowired private MockMvc mockMvc;
    @Autowired private AuthService authService;
    @Autowired private UserRepository userRepository;

    private static String freshIp() {
        int n = IP_SEQ.getAndIncrement();
        return "10.88." + (n / 250) + "." + (n % 250 + 1);
    }

    private static MockHttpServletRequestBuilder postJson(String url, String json, String ip) {
        return post(url).contentType(MediaType.APPLICATION_JSON).content(json).with(req -> {
            req.setRemoteAddr(ip);
            return req;
        });
    }

    private String registerAndGetBearer(String name) {
        String email = "rag.access." + System.nanoTime() + "@test.ro";
        return "Bearer " + authService.register(name, email, "Parola123!").getToken();
    }

    @Test
    @DisplayName("Chat and compare without a token, or with an invalid one, get 401 {error}")
    void anonymousRequestsAreRefused() throws Exception {
        for (String[] call : new String[][]{{"/api/rag/chat", CHAT_BODY}, {"/api/rag/compare", COMPARE_BODY}}) {
            mockMvc.perform(postJson(call[0], call[1], freshIp()))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.error").isString());
            mockMvc.perform(postJson(call[0], call[1], freshIp())
                            .header("Authorization", "Bearer not.a.valid-token"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.error").isString());
        }
    }

    @Test
    @DisplayName("A banned user's still-valid token gets 403 on chat and compare")
    void bannedUserIsRefused() throws Exception {
        String token = registerAndGetBearer("Rag Banned");
        User u = userRepository.findById(JwtUtil.extractUserId(token)).orElseThrow();
        u.setBanned(true);
        userRepository.save(u);

        mockMvc.perform(postJson("/api/rag/chat", CHAT_BODY, freshIp()).header("Authorization", token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").isString());
        mockMvc.perform(postJson("/api/rag/compare", COMPARE_BODY, freshIp()).header("Authorization", token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").isString());
    }

    @Test
    @DisplayName("A logged-in user can chat and compare")
    void loggedInUserCanUseBoth() throws Exception {
        String token = registerAndGetBearer("Rag User");
        mockMvc.perform(postJson("/api/rag/chat", CHAT_BODY, freshIp()).header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer").isString());
        mockMvc.perform(postJson("/api/rag/compare", COMPARE_BODY, freshIp()).header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.sideA").exists())
                .andExpect(jsonPath("$.sideB").exists());
    }

    @Test
    @DisplayName("Compare with an unknown venue (A or B) gets 404; missing or identical ids stay 400")
    void compareUnknownVenueIs404() throws Exception {
        String token = registerAndGetBearer("Rag Compare");
        mockMvc.perform(postJson("/api/rag/compare", "{\"venueIdA\":999999,\"venueIdB\":1}", freshIp())
                        .header("Authorization", token))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").isString());
        mockMvc.perform(postJson("/api/rag/compare", "{\"venueIdA\":1,\"venueIdB\":999999}", freshIp())
                        .header("Authorization", token))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").isString());
        mockMvc.perform(postJson("/api/rag/compare", "{\"venueIdA\":1}", freshIp())
                        .header("Authorization", token))
                .andExpect(status().isBadRequest());
        mockMvc.perform(postJson("/api/rag/compare", "{\"venueIdA\":1,\"venueIdB\":1}", freshIp())
                        .header("Authorization", token))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Status and weather context stay public")
    void statusAndContextStayPublic() throws Exception {
        mockMvc.perform(get("/api/rag/status")).andExpect(status().isOk());
        mockMvc.perform(get("/api/rag/context")).andExpect(status().isOk());
    }
}
