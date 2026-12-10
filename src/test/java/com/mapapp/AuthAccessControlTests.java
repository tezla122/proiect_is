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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * HTTP-level access-control tests (the controllers do their own auth checks, so they must be
 * exercised through MockMvc rather than by calling services directly).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class AuthAccessControlTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    private static final String SEEDED_RESERVATION = "RES-CLUJ-8492"; // owned by user-demo-1 (alex@cluj.ro)

    private String bearer(String email, String password) {
        return "Bearer " + authService.login(email, password).getToken();
    }

    private String registerAndGetBearer(String name) {
        String email = name.toLowerCase() + "_" + System.nanoTime() + "@test.com";
        return "Bearer " + authService.register(name, email, "Parola123!").getToken();
    }

    @Test
    @DisplayName("Review with a userId in the body but no token is rejected and awards no points (impersonation)")
    public void reviewImpersonationWithoutTokenIsRejected() throws Exception {
        int pointsBefore = userRepository.findById("user-seed-radu").orElseThrow().getPoints();

        String body = "{\"userId\":\"user-seed-radu\",\"rating\":5,\"comment\":\"impersonare\","
                + "\"vibe\":\"quirky\",\"vibes\":[\"quirky\"],\"isTrusted\":true}";

        mockMvc.perform(post("/api/venues/2/reviews").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(post("/api/venues/2/reviews")
                        .header("Authorization", "Bearer not.a.valid-token")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());

        assertEquals(pointsBefore, userRepository.findById("user-seed-radu").orElseThrow().getPoints());
    }

    @Test
    @DisplayName("Review body userId cannot redirect points to another account when a token is present")
    public void reviewBodyUserIdIsIgnoredForAuthenticatedCaller() throws Exception {
        int radusPointsBefore = userRepository.findById("user-seed-radu").orElseThrow().getPoints();
        String token = registerAndGetBearer("Reviewer");

        String body = "{\"userId\":\"user-seed-radu\",\"rating\":4,\"comment\":\"recenzie proprie\",\"vibe\":\"cozy\"}";
        mockMvc.perform(post("/api/venues/5/reviews").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(JwtUtil.extractUserId(token)));

        assertEquals(radusPointsBefore, userRepository.findById("user-seed-radu").orElseThrow().getPoints());
    }

    @Test
    @DisplayName("Reservation lookup requires auth and ownership (or admin); others get 404")
    public void reservationLookupIsOwnerOrAdminOnly() throws Exception {
        mockMvc.perform(get("/api/reservations/" + SEEDED_RESERVATION))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/reservations/" + SEEDED_RESERVATION)
                        .header("Authorization", registerAndGetBearer("Stranger")))
                .andExpect(status().isNotFound());

        mockMvc.perform(get("/api/reservations/" + SEEDED_RESERVATION)
                        .header("Authorization", bearer("alex@cluj.ro", "password123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(SEEDED_RESERVATION));

        mockMvc.perform(get("/api/reservations/" + SEEDED_RESERVATION)
                        .header("Authorization", bearer("admin@cluj.ro", "admin123")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("cancel-pending on an account-owned reservation is refused for anyone but the owner")
    public void cancelPendingRequiresOwnerForAccountReservations() throws Exception {
        mockMvc.perform(post("/api/reservations/" + SEEDED_RESERVATION + "/cancel-pending"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/reservations/" + SEEDED_RESERVATION + "/cancel-pending")
                        .header("Authorization", registerAndGetBearer("Intruder")))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/reservations/" + SEEDED_RESERVATION + "/cancel-pending")
                        .header("Authorization", bearer("alex@cluj.ro", "password123")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("RAG reindex is admin-only")
    public void ragReindexIsAdminOnly() throws Exception {
        mockMvc.perform(post("/api/rag/reindex")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/rag/reindex").header("Authorization", registerAndGetBearer("Plain")))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/rag/reindex").header("Authorization", bearer("admin@cluj.ro", "admin123")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("A banned user's still-valid token is refused on read endpoints")
    public void bannedUserTokenIsRefusedOnReads() throws Exception {
        String token = registerAndGetBearer("Banned");
        User u = userRepository.findById(JwtUtil.extractUserId(token)).orElseThrow();
        u.setBanned(true);
        userRepository.save(u);

        mockMvc.perform(get("/api/auth/favorites").header("Authorization", token))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/reservations").header("Authorization", token))
                .andExpect(status().isForbidden());
    }

    @Test
    @DisplayName("A token carrying role=ADMIN is not enough if the account is not an admin in the DB")
    public void adminRoleClaimIsCheckedAgainstDatabase() throws Exception {
        String plain = registerAndGetBearer("Demoted");
        String userId = JwtUtil.extractUserId(plain);
        User u = userRepository.findById(userId).orElseThrow();
        String staleAdminToken = "Bearer " + JwtUtil.generateToken(userId, u.getEmail(), u.getName(), "ADMIN");

        mockMvc.perform(get("/api/admin/users").header("Authorization", staleAdminToken))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/admin/users").header("Authorization", bearer("admin@cluj.ro", "admin123")))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("vibe-vote requires an authenticated, active user")
    public void vibeVoteRequiresAuth() throws Exception {
        String body = "{\"vibe\":\"cozy\"}";
        mockMvc.perform(post("/api/venues/1/vibe-vote").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/venues/1/vibe-vote").header("Authorization", registerAndGetBearer("Voter"))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
    }
}
