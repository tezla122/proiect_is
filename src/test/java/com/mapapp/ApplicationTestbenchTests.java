package com.mapapp;

import com.mapapp.model.*;
import com.mapapp.repository.ReservationRepository;
import com.mapapp.repository.UserRepository;
import com.mapapp.repository.VenueRepository;
import com.mapapp.service.AuthService;
import com.mapapp.service.RagService;
import com.mapapp.service.ReservationService;
import com.mapapp.service.UserPointsService;
import com.mapapp.service.VenueService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
public class ApplicationTestbenchTests {

    @Autowired
    private ReservationService reservationService;

    @Autowired
    private ReservationRepository reservationRepository;

    @Autowired
    private VenueRepository venueRepository;

    @Autowired
    private VenueService venueService;

    @Autowired
    private AuthService authService;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserPointsService userPointsService;

    @Autowired
    private RagService ragService;

    @Test
    @DisplayName("Testbench 1: Multiple reservations for the same user succeed without restrictions")
    public void testMultipleReservationsAllowed() {
        // Create a test user
        String email = "multi_book_" + System.currentTimeMillis() + "@test.com";
        AuthResponse authRes = authService.register("Tester Multi", email, "Parola123!");
        String userId = authRes.getUser().getId();
        assertNotNull(userId);

        // Create Reservation #1 (Free)
        ReservationRequest req1 = new ReservationRequest();
        req1.setVenueId(1);
        req1.setVenueName("Baracca");
        req1.setGuestName("Tester Multi");
        req1.setGuestPhone("0721111111");
        req1.setDate(java.time.LocalDate.now().plusDays(1).toString());
        req1.setTime("19:00");
        req1.setPartySize(2);
        req1.setPaymentType("FREE_RESERVATION");

        Map<String, Object> res1 = reservationService.createReservation(req1, userId);
        assertNotNull(res1.get("reservation"));
        Reservation r1 = (Reservation) res1.get("reservation");
        assertEquals("CONFIRMED", r1.getStatus());

        // Create Reservation #2 (Free) for the same user at another venue
        ReservationRequest req2 = new ReservationRequest();
        req2.setVenueId(2);
        req2.setVenueName("Klausen Burger");
        req2.setGuestName("Tester Multi");
        req2.setGuestPhone("0721111111");
        req2.setDate(java.time.LocalDate.now().plusDays(2).toString());
        req2.setTime("20:00");
        req2.setPartySize(4);
        req2.setPaymentType("FREE_RESERVATION");

        Map<String, Object> res2 = reservationService.createReservation(req2, userId);
        assertNotNull(res2.get("reservation"));
        Reservation r2 = (Reservation) res2.get("reservation");
        assertEquals("CONFIRMED", r2.getStatus());

        // Create Reservation #3 (Simulated Card deposit 50 RON)
        ReservationRequest req3 = new ReservationRequest();
        req3.setVenueId(1);
        req3.setVenueName("Baracca");
        req3.setGuestName("Tester Multi");
        req3.setGuestPhone("0721111111");
        req3.setDate(java.time.LocalDate.now().plusDays(3).toString());
        req3.setTime("21:00");
        req3.setPartySize(2);
        req3.setPaymentType("DEPOSIT_PAID");
        req3.setCardBrand("Visa");
        req3.setCardLast4("4242");

        Map<String, Object> res3 = reservationService.createReservation(req3, userId);
        assertNotNull(res3.get("reservation"));
        Reservation r3 = (Reservation) res3.get("reservation");
        assertEquals("CONFIRMED", r3.getStatus());
        // No Stripe key in tests: the demo card form is stored as SIMULATED, never as PAID
        assertEquals("SIMULATED", r3.getPaymentStatus());
        assertEquals("Visa", r3.getCardBrand());
        assertEquals("4242", r3.getCardLast4());

        // Verify all 3 reservations are saved and returned for this user
        List<Reservation> userReservations = reservationService.getReservationsForUser(userId);
        assertTrue(userReservations.size() >= 3, "User should have at least 3 active reservations");
    }

    @Test
    @DisplayName("Testbench 2: VIP Points reservation succeeds with points and fails when insufficient")
    public void testVipPointsReservation() {
        String email = "vip_pts_" + System.currentTimeMillis() + "@test.com";
        AuthResponse authRes = authService.register("VIP User", email, "Parola123!");
        String userId = authRes.getUser().getId();

        // Credit points to user: 150 points
        User user = userRepository.findById(userId).orElseThrow();
        user.setPoints(150);
        userRepository.save(user);

        // Make VIP reservation using 100 points
        ReservationRequest vipReq = new ReservationRequest();
        vipReq.setVenueId(3);
        vipReq.setVenueName("Roots Urban Tastery");
        vipReq.setGuestName("VIP User");
        vipReq.setGuestPhone("0722222222");
        vipReq.setDate(java.time.LocalDate.now().plusDays(5).toString());
        vipReq.setTime("18:30");
        vipReq.setPartySize(2);
        vipReq.setPaymentType("VIP_POINTS");

        Map<String, Object> res = reservationService.createReservation(vipReq, userId);
        Reservation savedRes = (Reservation) res.get("reservation");
        assertEquals("CONFIRMED", savedRes.getStatus());
        assertEquals("POINTS", savedRes.getPaymentStatus());

        // Check user points were deducted from 150 to 50
        User updated = userRepository.findById(userId).orElseThrow();
        assertEquals(50, updated.getPoints());

        // Attempting another VIP points reservation with 50 points should throw
        assertThrows(IllegalArgumentException.class, () -> {
            reservationService.createReservation(vipReq, userId);
        });
    }

    @Test
    @DisplayName("Testbench 3: Guest (unauthenticated) can make reservations")
    public void testGuestReservation() {
        ReservationRequest req = new ReservationRequest();
        req.setVenueId(4);
        req.setVenueName("Samsara Foodhouse");
        req.setGuestName("Guest User");
        req.setGuestPhone("0733333333");
        req.setDate(java.time.LocalDate.now().plusDays(10).toString());
        req.setTime("13:00");
        req.setPartySize(3);
        req.setPaymentType("FREE_RESERVATION");

        Map<String, Object> res = reservationService.createReservation(req, null);
        assertNotNull(res.get("reservation"));
        Reservation r = (Reservation) res.get("reservation");
        assertNull(r.getUserId());
        assertEquals("Guest User", r.getGuestName());
        assertEquals("CONFIRMED", r.getStatus());
    }

    @Test
    @DisplayName("Testbench 4: Anti-farming review rule enforces 1 standard review per venue; a trusted receipt review is still allowed")
    public void testReviewAntiFarmingRule() {
        String email = "reviewer_" + System.currentTimeMillis() + "@test.com";
        AuthResponse authRes = authService.register("Reviewer Test", email, "Parola123!");
        String userId = authRes.getUser().getId();

        // 1. Submit standard review (15 pts) -> Should succeed
        Review standardRev1 = new Review();
        standardRev1.setAuthor("Reviewer Test");
        standardRev1.setRating(5);
        standardRev1.setComment("Excelent prima dată!");
        standardRev1.setVibe("luxury");
        standardRev1.setTrusted(false);

        Review created1 = venueService.addReview(1, standardRev1, userId);
        assertNotNull(created1.getId());
        assertFalse(created1.isTrusted());

        // 2. Submit second standard review at same venue -> MUST fail with anti-farming error
        Review standardRev2 = new Review();
        standardRev2.setAuthor("Reviewer Test");
        standardRev2.setRating(4);
        standardRev2.setComment("A doua recenzie standard ar trebui blocată");
        standardRev2.setTrusted(false);

        IllegalArgumentException ex = assertThrows(IllegalArgumentException.class, () -> {
            venueService.addReview(1, standardRev2, userId);
        });
        assertTrue(ex.getMessage().contains("Ai trimis deja o recenzie standard"),
                "Should notify user that standard reviews are limited to 1 per venue");

        // 3. Submit trusted review with receipt -> MUST succeed (bon fiscal has no limit)
        Review trustedRev = new Review();
        trustedRev.setAuthor("Reviewer Test");
        trustedRev.setRating(5);
        trustedRev.setComment("Am venit din nou cu bon fiscal!");
        trustedRev.setVibe("luxury");
        trustedRev.setTrusted(true);
        trustedRev.setReceiptImageUrl("https://demo-receipt.png");

        Review createdTrusted = venueService.addReview(1, trustedRev, userId);
        assertNotNull(createdTrusted.getId());
        assertTrue(createdTrusted.isTrusted());
    }

    @Test
    @DisplayName("Testbench 5: Auth, Login, Me and Favorites")
    public void testAuthAndFavorites() {
        String email = "fav_test_" + System.currentTimeMillis() + "@test.com";
        AuthResponse regRes = authService.register("Fav User", email, "Parola123!");
        String userId = regRes.getUser().getId();

        // Login
        AuthResponse loginRes = authService.login(email, "Parola123!");
        assertNotNull(loginRes.getToken());
        assertEquals("Fav User", loginRes.getUser().getName());

        // Toggle favorite (add)
        boolean added = authService.toggleFavorite(userId, 5);
        assertTrue(added);

        // Toggle again (remove)
        boolean removed = authService.toggleFavorite(userId, 5);
        assertFalse(removed);
    }

    @Test
    @DisplayName("Testbench 6: Leaderboard rankings calculation")
    public void testLeaderboardRanking() {
        List<LeaderboardEntry> entries = userPointsService.getWeeklyLeaderboard(null);
        assertNotNull(entries);
        assertFalse(entries.isEmpty());
        // Verify entries have rank and names
        LeaderboardEntry top = entries.get(0);
        assertEquals(1, top.getRank());
        assertNotNull(top.getName());
    }

    @Test
    @DisplayName("Testbench 7: Venues are properly loaded from database/json")
    public void testVenuesLoaded() {
        List<Venue> allVenues = venueRepository.findAll();
        assertNotNull(allVenues);
        assertTrue(allVenues.size() >= 50, "Should load all Cluj venues");
    }

    @Test
    @DisplayName("Testbench 8: Custom event inquiry creates confirmed inquiry with details")
    public void testCustomEventInquiry() {
        ReservationRequest req = new ReservationRequest();
        req.setVenueId(1);
        req.setVenueName("Baracca");
        req.setGuestName("Maria Ionescu");
        req.setGuestPhone("0744111222");
        req.setGuestEmail("maria@eveniment.ro");
        req.setDate(java.time.LocalDate.now().plusDays(15).toString());
        req.setTime("Seară (18:00 - 23:00)");
        req.setPartySize(50);
        req.setPaymentType("CUSTOM_INQUIRY");
        req.setEventType("WEDDING");
        req.setSpecialRequests("Nuntă restrânsă cu 50 de persoane, meniu prestabilit și pachet open bar.");

        Map<String, Object> result = reservationService.createReservation(req, null);
        assertNotNull(result.get("reservation"));
        Reservation r = (Reservation) result.get("reservation");
        assertEquals("CONFIRMED_INQUIRY", r.getStatus());
        assertEquals("CUSTOM_INQUIRY", r.getPaymentType());
        assertEquals("WEDDING", r.getEventType());
        assertEquals(50, r.getPartySize());
        assertEquals("NOT_REQUIRED", r.getPaymentStatus());
    }

    @Test
    @DisplayName("Testbench 9: Upvotes and downvotes on reviews calculate score correctly")
    public void testReviewVoting() {
        Venue venue = venueRepository.findById(1).orElseThrow();
        if (venue.getReviews().isEmpty()) {
            Review r = new Review();
            r.setAuthor("Initial Reviewer");
            r.setRating(5.0);
            r.setComment("Excelent local");
            r.setVibe("luxury");
            venueService.addReview(1, r, null);
            venue = venueRepository.findById(1).orElseThrow();
        }
        Review target = venue.getReviews().get(0);
        int initialUp = target.getUpvotes();

        // Upvote
        Review upvoted = venueService.recordReviewVote(1, target.getId(), "user-seed-radu", "up");
        assertNotNull(upvoted);
        assertEquals(initialUp + 1, upvoted.getUpvotes());

        // Cancel upvote
        Review cancelled = venueService.recordReviewVote(1, target.getId(), "user-seed-radu", "cancel");
        assertNotNull(cancelled);
        assertEquals(initialUp, cancelled.getUpvotes());
    }

    @Test
    @DisplayName("Testbench 10: Hybrid RAG retrieves fancy/luxury restaurants with explainable scores")
    public void testRagFancyRetrieval() {
        RagModels.RagQueryRequest req = new RagModels.RagQueryRequest();
        req.setQuery("Vreau un restaurant fancy și romantic pentru o cină de aniversare peste 4.5 stele");
        req.setTopK(4);

        RagModels.RagChatResponse resp = ragService.chat(req);
        assertNotNull(resp);
        assertNotNull(resp.getAnswer());
        assertFalse(resp.getAnswer().isBlank());
        assertNotNull(resp.getTrace());
        assertTrue(resp.getTrace().getDetectedVibes().contains("luxury"));
        assertEquals("restaurant", resp.getTrace().getDetectedType());
        assertEquals(4.5, resp.getTrace().getDetectedMinRating());
        assertFalse(resp.getRecommendations().isEmpty());
        // Top recommendations should all be restaurants with rating >= 4.5
        for (RagModels.RagRecommendation rec : resp.getRecommendations()) {
            assertEquals("restaurant", rec.getType());
            assertTrue(rec.getRating() >= 4.5);
            assertTrue(rec.getMatchPercent() >= 55);
        }
    }

    @Test
    @DisplayName("Testbench 11: Hybrid RAG retrieves horror/gothic/mysterious themed Cluj venues")
    public void testRagHorrorGothicRetrieval() {
        RagModels.RagQueryRequest req = new RagModels.RagQueryRequest();
        req.setQuery("Caut ceva horror, scary sau gotic misterios în Cluj");
        req.setTopK(4);

        RagModels.RagChatResponse resp = ragService.chat(req);
        assertNotNull(resp);
        assertTrue(resp.getTrace().getDetectedVibes().contains("horror"));
        assertTrue(resp.getTrace().getDetectedVibes().contains("gothic"));
        assertFalse(resp.getRecommendations().isEmpty());

        boolean foundDarkThemed = resp.getRecommendations().stream().anyMatch(r ->
                r.getName().toLowerCase().contains("enigma")
                        || r.getName().toLowerCase().contains("pira")
                        || r.getName().toLowerCase().contains("citadel")
                        || r.getName().toLowerCase().contains("bulgakov"));
        assertTrue(foundDarkThemed, "RAG should surface dark/gothic/horror Cluj venues in top results");
    }

    @Test
    @DisplayName("Testbench 12: Hybrid RAG live re-indexing picks up newly posted reviews immediately")
    public void testRagLiveReindexAfterNewReview() {
        String email = "rag_live_" + System.currentTimeMillis() + "@test.com";
        AuthResponse reg = authService.register("RAG Tester", email, "Parola123!");
        String userId = reg.getUser().getId();

        String uniqueKeyword = "tiramisuquantum" + (System.currentTimeMillis() % 10000);
        Review rev = new Review();
        rev.setAuthor("RAG Tester");
        rev.setRating(5.0);
        rev.setVibe("luxury");
        rev.setComment("Aici au cel mai spectaculos " + uniqueKeyword + " din tot Clujul!");
        rev.setTrusted(true);
        rev.setReceiptImageUrl("https://demo-receipt.png");
        venueService.addReview(1, rev, userId);

        RagModels.RagQueryRequest req = new RagModels.RagQueryRequest();
        req.setQuery("Unde găsesc " + uniqueKeyword + " cu bon verificat?");
        req.setTopK(3);

        RagModels.RagChatResponse resp = ragService.chat(req);
        assertNotNull(resp);
        assertFalse(resp.getRecommendations().isEmpty());
        assertEquals(1, resp.getRecommendations().get(0).getVenueId(),
                "Live RAG re-index should immediately rank venue #1 first for the newly added review keyword");
        assertTrue(resp.getTrace().isTrustedOnly());
    }

    @Test
    @DisplayName("Testbench 13: RAG conversational intent router handles banter/greetings and multi-turn alternatives")
    public void testRagConversationalAndMultiTurn() {
        // 1. Casual greeting ("cf ba") -> natural conversational reply, ZERO unsolicited venue cards
        RagModels.RagQueryRequest greetReq = new RagModels.RagQueryRequest();
        greetReq.setQuery("cf ba");
        RagModels.RagChatResponse greetResp = ragService.chat(greetReq);
        assertEquals("CHITCHAT_GREETING", greetResp.getTrace().getIntent());
        assertTrue(greetResp.getRecommendations().isEmpty(), "Greeting should not spam random venue cards");

        // 2. Multi-turn refinement ("altceva") remembers previous vibes and excludes previous venues
        RagModels.RagQueryRequest firstReq = new RagModels.RagQueryRequest();
        firstReq.setQuery("restaurant fancy");
        firstReq.setTopK(2);
        RagModels.RagChatResponse firstResp = ragService.chat(firstReq);
        List<Integer> firstIds = firstResp.getRecommendations().stream()
                .map(RagModels.RagRecommendation::getVenueId).toList();
        assertFalse(firstIds.isEmpty());

        RagModels.ChatTurn prevAssistant = new RagModels.ChatTurn();
        prevAssistant.setRole("assistant");
        prevAssistant.setText(firstResp.getAnswer());
        prevAssistant.setRecommendedVenueIds(firstIds);
        prevAssistant.setDetectedVibes(firstResp.getTrace().getDetectedVibes());
        prevAssistant.setDetectedType(firstResp.getTrace().getDetectedType());

        RagModels.RagQueryRequest altReq = new RagModels.RagQueryRequest();
        altReq.setQuery("altceva");
        altReq.setTopK(2);
        altReq.setHistory(List.of(prevAssistant));

        RagModels.RagChatResponse altResp = ragService.chat(altReq);
        assertEquals("MULTI_TURN_REFINEMENT", altResp.getTrace().getIntent());
        assertFalse(altResp.getRecommendations().isEmpty());
        for (RagModels.RagRecommendation rec : altResp.getRecommendations()) {
            assertFalse(firstIds.contains(rec.getVenueId()), "Multi-turn 'altceva' must exclude previously shown venues");
        }
    }

    @Test
    @DisplayName("Testbench 14: RAG rejects off-topic technical & person queries without bogus venue cards")
    public void testRagRejectsOffTopicQueriesWithoutBogusCards() {
        RagModels.RagQueryRequest openglReq = new RagModels.RagQueryRequest();
        openglReq.setQuery("imi dai si mie in opengl o implementare de point light pe 6 directii in 4.1");
        RagModels.RagChatResponse openglResp = ragService.chat(openglReq);
        assertEquals("CHITCHAT_CLARIFY", openglResp.getTrace().getIntent());
        assertTrue(openglResp.getRecommendations().isEmpty(),
                "Off-topic OpenGL question must never return bogus venue cards like Cantina Chimie");

        RagModels.RagQueryRequest personReq = new RagModels.RagQueryRequest();
        personReq.setQuery("il stii pe rotar dan?");
        RagModels.RagChatResponse personResp = ragService.chat(personReq);
        assertEquals("CHITCHAT_CLARIFY", personResp.getTrace().getIntent());
        assertTrue(personResp.getRecommendations().isEmpty(),
                "Person question must never return bogus venue cards matching first name 'Dan'");
    }
}
