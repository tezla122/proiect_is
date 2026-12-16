package com.mapapp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class AdminReceiptModerationTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private AuthService authService;
    @Autowired private UserRepository userRepository;

    private final ObjectMapper mapper = new ObjectMapper();

    private String adminBearer() {
        User admin = userRepository.findByEmailIgnoreCase("admin@cluj.ro").orElseThrow();
        return "Bearer " + JwtUtil.generateToken(admin.getId(), admin.getEmail(), admin.getName(), admin.getRole());
    }

    private String registerUser(String prefix) {
        String email = prefix + "_" + System.nanoTime() + "@test.com";
        return "Bearer " + authService.register(prefix, email, "Parola123!").getToken();
    }

    @Test
    @DisplayName("Receipt moderation endpoints require ADMIN role (401/403)")
    public void receiptEndpointsRequireAdmin() throws Exception {
        String userToken = registerUser("Regular");

        mockMvc.perform(get("/api/admin/receipts"))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/admin/receipts").header("Authorization", userToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/receipts/1/fake-id/approve").header("Authorization", userToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/admin/receipts/1/fake-id/reject").header("Authorization", userToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("Uploaded receipt starts as PENDING, appears in Admin queue, and Approve keeps points & badge")
    public void adminCanApprovePendingReceipt() throws Exception {
        String userToken = registerUser("Honest");
        String userId = JwtUtil.extractUserId(userToken);

        String body = "{\"comment\":\"Bon real de la cafea\",\"rating\":4.5,\"vibe\":\"cozy\","
                + "\"isTrusted\":true,\"receiptImageUrl\":\"data:image/png;base64,iVBORw0KGgo=\"}";

        String createdJson = mockMvc.perform(post("/api/venues/5/reviews")
                        .header("Authorization", userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.receiptStatus").value("PENDING"))
                .andExpect(jsonPath("$.isTrusted").value(true))
                .andReturn().getResponse().getContentAsString();

        String reviewId = mapper.readTree(createdJson).path("id").asText();
        int pointsAfterUpload = userRepository.findById(userId).orElseThrow().getPoints();
        assertTrue(pointsAfterUpload >= 75, "User receives provisional receipt points");

        // Appears in Admin queue
        String queueJson = mockMvc.perform(get("/api/admin/receipts").header("Authorization", adminBearer()))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        JsonNode queue = mapper.readTree(queueJson);
        boolean foundPending = false;
        for (JsonNode item : queue) {
            if (reviewId.equals(item.path("reviewId").asText()) && "PENDING".equals(item.path("receiptStatus").asText())) {
                foundPending = true;
                break;
            }
        }
        assertTrue(foundPending, "Uploaded receipt must appear as PENDING in Admin queue");

        // Admin approves
        mockMvc.perform(post("/api/admin/receipts/5/" + reviewId + "/approve")
                        .header("Authorization", adminBearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.receiptStatus").value("APPROVED"))
                .andExpect(jsonPath("$.isTrusted").value(true));

        assertEquals(pointsAfterUpload, userRepository.findById(userId).orElseThrow().getPoints(),
                "Approved receipt preserves points");

        // Double moderation is refused
        mockMvc.perform(post("/api/admin/receipts/5/" + reviewId + "/reject")
                        .header("Authorization", adminBearer()))
                .andExpect(status().isBadRequest());
    }

    @Test
    @DisplayName("Admin Reject removes review from venue and revokes ALL points earned from it")
    public void adminRejectRevokesBonusPointsAndBadge() throws Exception {
        String userToken = registerUser("CatPhoto");
        String userId = JwtUtil.extractUserId(userToken);
        int pointsBeforeUpload = userRepository.findById(userId).orElseThrow().getPoints();

        String body = "{\"comment\":\"Poza falsa\",\"rating\":5.0,\"vibe\":\"chill\","
                + "\"isTrusted\":true,\"receiptImageUrl\":\"data:image/jpeg;base64,/9j/4AAQ=\"}";

        String createdJson = mockMvc.perform(post("/api/venues/6/reviews")
                        .header("Authorization", userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.receiptStatus").value("PENDING"))
                .andReturn().getResponse().getContentAsString();

        String reviewId = mapper.readTree(createdJson).path("id").asText();
        int pointsAfterUpload = userRepository.findById(userId).orElseThrow().getPoints();
        assertTrue(pointsAfterUpload > pointsBeforeUpload, "Provisional points awarded on upload");

        mockMvc.perform(post("/api/admin/receipts/6/" + reviewId + "/reject")
                        .header("Authorization", adminBearer()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.receiptStatus").value("REJECTED"))
                .andExpect(jsonPath("$.isTrusted").value(false))
                .andExpect(jsonPath("$.pointsEarned").value(0));

        // 1. ALL points earned from the rejected receipt review are revoked
        int pointsAfterReject = userRepository.findById(userId).orElseThrow().getPoints();
        assertEquals(pointsBeforeUpload, pointsAfterReject,
                "Rejecting a fake receipt revokes ALL points earned from that review");

        // 2. Rejected review is completely removed from the venue's public Pin Board
        String venueReviewsJson = mockMvc.perform(get("/api/venues/6/reviews"))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        assertFalse(venueReviewsJson.contains(reviewId), "Rejected receipt review must be removed from venue");

        // 3. Second reject cannot double-deduct
        mockMvc.perform(post("/api/admin/receipts/6/" + reviewId + "/reject")
                        .header("Authorization", adminBearer()))
                .andExpect(status().isBadRequest());
        assertEquals(pointsAfterReject, userRepository.findById(userId).orElseThrow().getPoints());
    }
}
