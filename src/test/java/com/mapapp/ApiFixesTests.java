package com.mapapp;

import com.mapapp.model.RagModels;
import com.mapapp.model.Review;
import com.mapapp.model.User;
import com.mapapp.repository.UserRepository;
import com.mapapp.repository.VenueRepository;
import com.mapapp.service.AuthService;
import com.mapapp.service.RagService;
import com.mapapp.service.VenueService;
import com.mapapp.util.JwtUtil;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Regression tests for the fixes on branch fix/auth-access-control (other than plain access
 * control, which lives in AuthAccessControlTests): unified error format, review votes,
 * status codes, vibe counting/validation, VIP points over HTTP, RAG filter detection.
 *
 * All tests share one in-memory VenueRepository, so each test registers its own users and
 * compares counts before/after instead of assuming absolute values.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class ApiFixesTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private AuthService authService;
    @Autowired private UserRepository userRepository;
    @Autowired private VenueRepository venueRepository;
    @Autowired private VenueService venueService;
    @Autowired private RagService ragService;
    @Autowired private com.mapapp.service.UserPointsService userPointsService;

    private String registerAndGetBearer(String name) {
        String email = name.toLowerCase() + "_" + System.nanoTime() + "@test.com";
        return "Bearer " + authService.register(name, email, "Parola123!").getToken();
    }

    private String userIdOf(String bearer) {
        return JwtUtil.extractUserId(bearer);
    }

    private void ban(String bearer) {
        User u = userRepository.findById(userIdOf(bearer)).orElseThrow();
        u.setBanned(true);
        userRepository.save(u);
    }

    private Map<String, Integer> vibeVotes(int venueId) {
        Map<String, Integer> votes = venueRepository.findById(venueId).orElseThrow().getVibeVotes();
        return votes == null ? new HashMap<>() : new HashMap<>(votes);
    }

    private int pointsOf(String userId) {
        return userRepository.findById(userId).orElseThrow().getPoints();
    }

    private static final String RESERVATION_BODY = "{\"venueId\":1,\"venueName\":\"Test\",\"guestName\":\"Test\","
            + "\"guestEmail\":\"t@test.com\",\"guestPhone\":\"0700000000\",\"date\":\""
            + java.time.LocalDate.now().plusDays(30) + "\","
            + "\"time\":\"19:00\",\"partySize\":2,\"paymentType\":\"%s\"}";

    /** A free reservation request for the given date/time (and payment type). */
    private static String reservationBody(Object date, String time, String paymentType) {
        return "{\"venueId\":1,\"venueName\":\"Test\",\"guestName\":\"Test\",\"guestEmail\":\"t@test.com\","
                + "\"guestPhone\":\"0700000000\",\"date\":\"" + date + "\",\"time\":\"" + time + "\","
                + "\"partySize\":2,\"paymentType\":\"" + paymentType + "\"}";
    }

    // ---------------------------------------------------------------------------------------
    // Unified error format: ApiErrors + GlobalExceptionHandler
    // ---------------------------------------------------------------------------------------

    @Test
    @DisplayName("Errors raised by Spring itself use the {\"error\": ...} format, not Spring's default body")
    public void springErrorsUseUnifiedFormat() throws Exception {
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content("{bad"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").isString())
                .andExpect(jsonPath("$.timestamp").doesNotExist());

        mockMvc.perform(get("/api/venues/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").isString());

        mockMvc.perform(get("/api/this-route-does-not-exist"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").isString());

        mockMvc.perform(delete("/api/venues"))
                .andExpect(status().isMethodNotAllowed())
                .andExpect(jsonPath("$.error").isString());

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.TEXT_PLAIN).content("x"))
                .andExpect(status().isUnsupportedMediaType())
                .andExpect(jsonPath("$.error").isString());
    }

    @Test
    @DisplayName("404s from controllers carry a Romanian error message")
    public void notFoundHasErrorBody() throws Exception {
        mockMvc.perform(get("/api/venues/999999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Localul nu a fost găsit."));
    }

    @Test
    @DisplayName("The unused /api/markers endpoints are gone")
    public void markersApiRemoved() throws Exception {
        mockMvc.perform(get("/api/markers")).andExpect(status().isNotFound());
        mockMvc.perform(post("/api/markers").contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"x\"}"))
                .andExpect(status().is4xxClientError());
    }

    // ---------------------------------------------------------------------------------------
    // Review votes: auth required, one vote per user per review
    // ---------------------------------------------------------------------------------------

    @Test
    @DisplayName("Review voting requires a token")
    public void reviewVoteRequiresAuth() throws Exception {
        String reviewId = venueRepository.getReviewsForVenue(1).get(0).getId();
        mockMvc.perform(post("/api/venues/1/reviews/" + reviewId + "/vote").param("type", "up"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").isString());
    }

    @Test
    @DisplayName("Each user has one vote per review: spam is ignored, switching and cancelling keep counts right")
    public void reviewVoteIsOnePerUser() throws Exception {
        Review review = venueRepository.getReviewsForVenue(3).get(0);
        String url = "/api/venues/3/reviews/" + review.getId() + "/vote";
        int up0 = review.getUpvotes();
        int down0 = review.getDownvotes();
        String alice = registerAndGetBearer("Alice");
        String bob = registerAndGetBearer("Bob");

        for (int i = 0; i < 5; i++) {
            mockMvc.perform(post(url).param("type", "up").header("Authorization", alice)).andExpect(status().isOk());
        }
        assertEquals(up0 + 1, review.getUpvotes(), "5 upvotes from one user count once");

        mockMvc.perform(post(url).param("type", "down").header("Authorization", alice))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.upvotes").value(up0))
                .andExpect(jsonPath("$.downvotes").value(down0 + 1));

        mockMvc.perform(post(url).param("type", "down").header("Authorization", bob)).andExpect(status().isOk());
        assertEquals(down0 + 2, review.getDownvotes(), "a second user's vote counts separately");

        mockMvc.perform(post(url).param("type", "cancel").header("Authorization", alice)).andExpect(status().isOk());
        mockMvc.perform(post(url).param("type", "cancel").header("Authorization", bob)).andExpect(status().isOk());
        assertEquals(up0, review.getUpvotes());
        assertEquals(down0, review.getDownvotes());
    }

    @Test
    @DisplayName("Invalid vote type is 400, a missing review is 404")
    public void reviewVoteValidation() throws Exception {
        String token = registerAndGetBearer("Checker");
        String reviewId = venueRepository.getReviewsForVenue(1).get(0).getId();

        mockMvc.perform(post("/api/venues/1/reviews/" + reviewId + "/vote").param("type", "sideways")
                        .header("Authorization", token))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").isString());

        mockMvc.perform(post("/api/venues/1/reviews/no-such-review/vote").param("type", "up")
                        .header("Authorization", token))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Recenzia nu a fost găsită."));
    }

    // ---------------------------------------------------------------------------------------
    // Status codes: 404 for missing venues, 403 for banned users
    // ---------------------------------------------------------------------------------------

    @Test
    @DisplayName("Vibe vote and review on a missing venue return 404 (not 400/500)")
    public void missingVenueIsNotFound() throws Exception {
        String token = registerAndGetBearer("Lost");
        mockMvc.perform(post("/api/venues/999999/vibe-vote").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"vibe\":\"cozy\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Localul nu a fost găsit."));

        mockMvc.perform(post("/api/venues/999999/reviews").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"comment\":\"x\",\"rating\":5,\"vibe\":\"cozy\"}"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Localul nu a fost găsit."));
    }

    @Test
    @DisplayName("A banned user gets 403 when posting a review or a reservation; guests can still book")
    public void bannedUserGetsForbiddenOnWrites() throws Exception {
        String banned = registerAndGetBearer("Banned");
        ban(banned);

        mockMvc.perform(post("/api/venues/4/reviews").header("Authorization", banned)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"comment\":\"x\",\"rating\":5,\"vibe\":\"cozy\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("Contul tău a fost suspendat."));

        mockMvc.perform(post("/api/reservations").header("Authorization", banned)
                        .contentType(MediaType.APPLICATION_JSON).content(RESERVATION_BODY.formatted("FREE_RESERVATION")))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON).content(RESERVATION_BODY.formatted("FREE_RESERVATION")))
                .andExpect(status().isCreated());
    }

    // ---------------------------------------------------------------------------------------
    // Reviews: vibes counted once, validated; author forced to the account name
    // ---------------------------------------------------------------------------------------

    @Test
    @DisplayName("A review adds exactly one vote per distinct vibe (no double count, duplicates ignored)")
    public void reviewVibesCountedOnce() {
        String userId = userIdOf(registerAndGetBearer("Viber"));
        Map<String, Integer> before = vibeVotes(12);

        Review r = new Review();
        r.setComment("Foarte bun");
        r.setRating(5);
        r.setVibe("cozy");
        r.setVibes(List.of("cozy", "Cozy ", "romantic"));
        venueService.addReview(12, r, userId);

        Map<String, Integer> after = vibeVotes(12);
        assertEquals(before.getOrDefault("cozy", 0) + 1, after.get("cozy"));
        assertEquals(before.getOrDefault("romantic", 0) + 1, after.get("romantic"));
    }

    @Test
    @DisplayName("At most 3 vibes per review are counted")
    public void reviewVibesCappedAtThree() {
        String userId = userIdOf(registerAndGetBearer("Many"));
        Map<String, Integer> before = vibeVotes(13);
        List<String> vibes = List.of("cozy", "romantic", "chill", "study", "terrace");

        Review r = new Review();
        r.setComment("Multe vibe-uri");
        r.setRating(4);
        r.setVibe("cozy");
        r.setVibes(vibes);
        venueService.addReview(13, r, userId);

        Map<String, Integer> after = vibeVotes(13);
        int added = vibes.stream().mapToInt(v -> after.getOrDefault(v, 0) - before.getOrDefault(v, 0)).sum();
        assertEquals(3, added);
    }

    @Test
    @DisplayName("Vibes with markup are refused before anything is recorded or any points are given")
    public void invalidVibeIsRejectedWithoutSideEffects() throws Exception {
        String token = registerAndGetBearer("Attacker");
        int pointsBefore = pointsOf(userIdOf(token));
        Map<String, Integer> before = vibeVotes(14);

        String body = "{\"comment\":\"ok\",\"rating\":5,\"vibe\":\"cozy\","
                + "\"vibes\":[\"cozy\",\"<img src=x onerror=alert(1)>\"]}";
        mockMvc.perform(post("/api/venues/14/reviews").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").isString());

        mockMvc.perform(post("/api/venues/14/vibe-vote").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content("{\"vibe\":\"<script>\"}"))
                .andExpect(status().isBadRequest());

        assertEquals(before, vibeVotes(14), "no vibe vote was recorded, not even the valid 'cozy'");
        assertEquals(pointsBefore, pointsOf(userIdOf(token)), "no points were given");
    }

    @Test
    @DisplayName("Custom vibes in the UI format (a-z0-9) are still accepted")
    public void customVibeAccepted() throws Exception {
        mockMvc.perform(post("/api/venues/15/vibe-vote").header("Authorization", registerAndGetBearer("Custom"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"vibe\":\"rooftop\"}"))
                .andExpect(status().isOk());
    }

    @Test
    @DisplayName("A review's author is always the account's name, whatever the client sends")
    public void reviewAuthorIsForced() throws Exception {
        String email = "realname_" + System.nanoTime() + "@test.com";
        String token = "Bearer " + authService.register("Nume Real", email, "Parola123!").getToken();

        mockMvc.perform(post("/api/venues/16/reviews").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"comment\":\"x\",\"rating\":5,\"vibe\":\"cozy\",\"author\":\"Admin Cluj Explorer\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.author").value("Nume Real"));
    }

    // ---------------------------------------------------------------------------------------
    // Trusted ("receipt") reviews: receipt required, limited per venue and per day (S5)
    // ---------------------------------------------------------------------------------------

    private Review trustedReview(String receipt) {
        Review r = new Review();
        r.setComment("Am fost din nou");
        r.setRating(5);
        r.setVibe("cozy");
        r.setTrusted(true);
        r.setReceiptImageUrl(receipt);
        return r;
    }

    @Test
    @DisplayName("A trusted review without a receipt image is refused and gives no points")
    public void trustedReviewNeedsReceipt() {
        String userId = userIdOf(registerAndGetBearer("NoReceipt"));
        int pointsBefore = pointsOf(userId);

        for (String bad : new String[]{null, "", "nu am bon", "javascript:alert(1)"}) {
            IllegalArgumentException ex = assertThrows(IllegalArgumentException.class,
                    () -> venueService.addReview(20, trustedReview(bad), userId));
            assertEquals("Recenzia verificată necesită o poză a bonului fiscal.", ex.getMessage());
        }
        assertEquals(pointsBefore, pointsOf(userId));

        // an uploaded photo (data URL) and the UI's demo receipt link are both accepted
        venueService.addReview(20, trustedReview("data:image/png;base64,iVBORw0KGgo="), userId);
        venueService.addReview(21, trustedReview("https://images.unsplash.com/photo-1554415707-9e49017aed81"), userId);
    }

    @Test
    @DisplayName("Trusted reviews are capped per venue per day and per day in total")
    public void trustedReviewsAreRateLimited() {
        String receipt = "https://demo-receipt.png";
        int perVenue = VenueService.MAX_TRUSTED_PER_VENUE_PER_DAY;
        int perDay = VenueService.MAX_TRUSTED_PER_DAY;

        // Per venue: fill the cap at one venue, the next one there is refused
        String farmer = userIdOf(registerAndGetBearer("Farmer"));
        for (int i = 0; i < perVenue; i++) {
            venueService.addReview(30, trustedReview(receipt), farmer);
        }
        IllegalArgumentException sameVenue = assertThrows(IllegalArgumentException.class,
                () -> venueService.addReview(30, trustedReview(receipt), farmer));
        assertTrue(sameVenue.getMessage().contains("acest local"));

        // Per day: a fresh user spreads reviews over many venues until the daily cap
        String spreader = userIdOf(registerAndGetBearer("Spreader"));
        for (int i = 0; i < perDay; i++) {
            venueService.addReview(100 + i, trustedReview(receipt), spreader);
        }
        int pointsAtCap = pointsOf(spreader);
        IllegalArgumentException daily = assertThrows(IllegalArgumentException.class,
                () -> venueService.addReview(100 + perDay, trustedReview(receipt), spreader));
        assertTrue(daily.getMessage().contains("limita de " + perDay));
        assertEquals(pointsAtCap, pointsOf(spreader), "the refused review gave no points");
    }

    @Test
    @DisplayName("Over HTTP, a client can't backdate a review to dodge the daily limit")
    public void createdAtCannotBeSetByClient() throws Exception {
        String token = registerAndGetBearer("Backdater");
        String body = "{\"comment\":\"x\",\"rating\":5,\"vibe\":\"cozy\",\"isTrusted\":true,"
                + "\"receiptImageUrl\":\"https://demo-receipt.png\",\"createdAt\":1}";
        long before = System.currentTimeMillis();

        String json = mockMvc.perform(post("/api/venues/40/reviews").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        long createdAt = new com.fasterxml.jackson.databind.ObjectMapper().readTree(json).path("createdAt").asLong();
        assertTrue(createdAt >= before, "createdAt is set by the server, the client's value 1 is ignored");
    }

    @Test
    @DisplayName("A standard review never stores a receipt")
    public void standardReviewDropsReceipt() {
        String userId = userIdOf(registerAndGetBearer("Plain"));
        Review r = new Review();
        r.setComment("Normal");
        r.setRating(4);
        r.setVibe("chill");
        r.setReceiptImageUrl("https://demo-receipt.png");
        assertNull(venueService.addReview(41, r, userId).getReceiptImageUrl());
    }

    // ---------------------------------------------------------------------------------------
    // Weekly leaderboard reset (B3)
    // ---------------------------------------------------------------------------------------

    @Test
    @DisplayName("Weekly points from an earlier week count as 0, and new points start a fresh week")
    public void weeklyPointsResetEachWeek() {
        String userId = userIdOf(registerAndGetBearer("LastWeek"));
        User u = userRepository.findById(userId).orElseThrow();
        u.setPoints(500);
        u.setWeeklyPoints(300);
        u.setWeeklyPointsWeek("2000-01-03"); // a Monday long ago
        userRepository.save(u);

        int weeklyOnBoard = userPointsService.getWeeklyLeaderboard(null).stream()
                .filter(e -> e.getUserId().equals(userId)).findFirst().orElseThrow().getWeeklyPoints();
        assertEquals(0, weeklyOnBoard, "last week's points don't count this week");

        userPointsService.addPoints(userId, 15, false, false);
        User after = userRepository.findById(userId).orElseThrow();
        assertEquals(15, after.getWeeklyPoints(), "new week starts from 0, not from 300");
        assertEquals(515, after.getPoints(), "total points are never reset");
        assertEquals(User.currentWeekKey(), after.getWeeklyPointsWeek());
    }

    // ---------------------------------------------------------------------------------------
    // VIP reservation with points, over HTTP (the UI now sends VIP_POINTS)
    // ---------------------------------------------------------------------------------------

    @Test
    @DisplayName("VIP_POINTS over HTTP deducts 100 points; guests are refused")
    public void vipPointsOverHttp() throws Exception {
        String token = registerAndGetBearer("Vip");
        User u = userRepository.findById(userIdOf(token)).orElseThrow();
        u.setPoints(150);
        userRepository.save(u);

        mockMvc.perform(post("/api/reservations").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(RESERVATION_BODY.formatted("VIP_POINTS")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.reservation.paymentType").value("VIP_POINTS_REDEEMED"));
        assertEquals(50, pointsOf(userIdOf(token)));

        mockMvc.perform(post("/api/reservations").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON).content(RESERVATION_BODY.formatted("VIP_POINTS")))
                .andExpect(status().isBadRequest());
        assertEquals(50, pointsOf(userIdOf(token)));

        mockMvc.perform(post("/api/reservations")
                        .contentType(MediaType.APPLICATION_JSON).content(RESERVATION_BODY.formatted("VIP_POINTS")))
                .andExpect(status().isBadRequest());
    }

    // ---------------------------------------------------------------------------------------
    // Reservations: date/time validation and ids (B16)
    // ---------------------------------------------------------------------------------------

    private void expectReservationRefused(String body, String messagePart) throws Exception {
        String json = mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertTrue(json.contains(messagePart), "expected '" + messagePart + "' in " + json);
    }

    @Test
    @DisplayName("Reservations refuse past dates, bad formats, dates over a year ahead, and times already passed today")
    public void reservationDateAndTimeValidation() throws Exception {
        java.time.LocalDate today = java.time.LocalDate.now();

        expectReservationRefused(reservationBody(today.minusDays(1), "19:00", "FREE_RESERVATION"), "din trecut");
        expectReservationRefused(reservationBody("mâine", "19:00", "FREE_RESERVATION"), "Data rezervării nu este validă");
        expectReservationRefused(reservationBody(today.plusDays(400), "19:00", "FREE_RESERVATION"), "cel mult un an");
        expectReservationRefused(reservationBody(today.plusDays(1), "seara", "FREE_RESERVATION"), "Ora rezervării nu este validă");
        if (java.time.LocalTime.now().isAfter(java.time.LocalTime.of(0, 1))) {
            expectReservationRefused(reservationBody(today, "00:00", "FREE_RESERVATION"), "a trecut deja");
        }

        // Valid: later today is fine, and event inquiries keep their free-text time frame
        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON)
                        .content(reservationBody(today.plusDays(1), "19:30", "FREE_RESERVATION")))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON)
                        .content(reservationBody(today.plusDays(20), "Seară (18:00 - 23:00)", "CUSTOM_INQUIRY")))
                .andExpect(status().isCreated());
    }

    @Test
    @DisplayName("Reservation ids are RES-CLUJ- plus 6 random characters (no more 4-digit ids)")
    public void reservationIdFormat() throws Exception {
        java.util.Set<String> ids = new java.util.HashSet<>();
        for (int i = 0; i < 5; i++) {
            String json = mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON)
                            .content(RESERVATION_BODY.formatted("FREE_RESERVATION")))
                    .andExpect(status().isCreated())
                    .andReturn().getResponse().getContentAsString();
            String id = new com.fasterxml.jackson.databind.ObjectMapper().readTree(json).path("reservation").path("id").asText();
            assertTrue(id.matches("RES-CLUJ-[A-HJ-NP-Z2-9]{6}"), "unexpected id " + id);
            ids.add(id);
        }
        assertEquals(5, ids.size(), "ids are unique");
    }

    // ---------------------------------------------------------------------------------------
    // Deposits without a Stripe key (demo): simulated, never PAID (S3)
    // ---------------------------------------------------------------------------------------

    @Test
    @DisplayName("Without a Stripe key, a deposit is stored as SIMULATED (never PAID) and the UI is told to use the demo form")
    public void depositWithoutStripeIsSimulated() throws Exception {
        mockMvc.perform(get("/api/payments/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stripeEnabled").value(false));

        String body = reservationBody(java.time.LocalDate.now().plusDays(12), "20:00", "DEPOSIT_PAID")
                .replace("}", ",\"cardBrand\":\"Visa\",\"cardLast4\":\"0000\"}");
        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.reservation.paymentStatus").value("SIMULATED"))
                .andExpect(jsonPath("$.checkoutUrl").doesNotExist());
    }

    // ---------------------------------------------------------------------------------------
    // RAG: filter keywords match whole words only
    // ---------------------------------------------------------------------------------------

    private RagModels.RagTrace trace(String query) {
        RagModels.RagQueryRequest req = new RagModels.RagQueryRequest();
        req.setQuery(query);
        return ragService.chat(req).getTrace();
    }

    /** Ask a follow-up after the assistant recommended venues 1, 2, 3 (Baracca, Roata, Samsara Foodhouse). */
    private RagModels.RagChatResponse followUp(String query) {
        RagModels.ChatTurn previous = new RagModels.ChatTurn();
        previous.setRole("assistant");
        previous.setText("Iată trei recomandări");
        previous.setRecommendedVenueIds(List.of(1, 2, 3));
        RagModels.RagQueryRequest req = new RagModels.RagQueryRequest();
        req.setQuery(query);
        req.setHistory(List.of(previous));
        return ragService.chat(req);
    }

    private void assertFollowUpOpens(String query, int venueId) {
        RagModels.RagChatResponse resp = followUp(query);
        assertEquals("DETAIL_FOLLOWUP", resp.getTrace().getIntent(), "should be a follow-up: " + query);
        String name = venueRepository.findById(venueId).orElseThrow().getName();
        assertTrue(resp.getAnswer().contains(name), "'" + query + "' should open " + name);
    }

    @Test
    @DisplayName("RAG follow-ups open the venue the user points at; other digits in the sentence don't matter")
    public void ragFollowUpPicksTheRightVenue() {
        assertFollowUpOpens("spune-mi mai multe despre primul, suntem 2 persoane", 1);
        assertFollowUpOpens("mai multe despre al doilea", 2);
        assertFollowUpOpens("detalii despre a 3-a", 3);
        assertFollowUpOpens("2", 2);
        assertFollowUpOpens("ce recenzii are ultimul?", 3);
    }

    @Test
    @DisplayName("RAG: new searches that merely contain 'prima', 'unde e', 'a doua' are not treated as follow-ups")
    public void ragNewSearchIsNotAFollowUp() {
        for (String q : List.of(
                "restaurant langa primarie",
                "unde exista o cafenea cozy?",
                "restaurant romantic pentru prima intalnire",
                "cafenea buna, pot veni si a doua zi?")) {
            assertNotEquals("DETAIL_FOLLOWUP", followUp(q).getTrace().getIntent(), "not a follow-up: " + q);
        }
    }

    @Test
    @DisplayName("RAG: 'laptop', 'carbonara', 'bonus' and 'peste 4 persoane' don't turn on filters")
    public void ragNoFalsePositiveFilters() {
        for (String q : List.of(
                "cafenea linistita unde pot lucra pe laptop",
                "unde mananc o carbonara buna",
                "restaurant cu bonus de fidelitate",
                "masa pentru peste 4 persoane",
                "loc pentru grup de peste 5 oameni")) {
            RagModels.RagTrace t = trace(q);
            assertNull(t.getDetectedMinRating(), "no rating filter for: " + q);
            assertFalse(t.isTrustedOnly(), "no trusted-only filter for: " + q);
        }
    }

    @Test
    @DisplayName("RAG: real filter phrases still turn the filters on")
    public void ragRealFiltersStillDetected() {
        assertEquals(4.5, trace("top cafenele cozy").getDetectedMinRating());
        assertEquals(4.5, trace("cea mai buna pizza din oras").getDetectedMinRating());
        assertEquals(4.5, trace("restaurant peste 4.5").getDetectedMinRating());
        assertEquals(4.0, trace("cafenea minim 4 stele").getDetectedMinRating());
        assertEquals(4.0, trace("restaurante 4+ romantice").getDetectedMinRating());
        assertTrue(trace("doar recenzii cu bon fiscal").isTrustedOnly());
        assertTrue(trace("localuri verificate cu bonuri").isTrustedOnly());
    }
}
