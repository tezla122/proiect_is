package com.mapapp;

import com.mapapp.model.Reservation;
import com.mapapp.repository.ReservationRepository;
import com.mapapp.service.StripeService;
import com.stripe.model.checkout.Session;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Deposits when a Stripe key IS configured (S3 / B13). StripeService is mocked, so no real
 * Stripe call is made. The no-key (demo) path is covered in ApiFixesTests.
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
public class StripeDepositTests {

    @Autowired private MockMvc mockMvc;
    @Autowired private ReservationRepository reservationRepository;
    @MockBean private StripeService stripeService;

    // A client that pretends it already paid: card fields must be ignored when Stripe is on
    private static final String DEPOSIT_WITH_FAKE_CARD = "{\"venueId\":1,\"venueName\":\"Test\",\"guestName\":\"Test\","
            + "\"guestEmail\":\"t@test.com\",\"guestPhone\":\"0700000000\",\"date\":\""
            + java.time.LocalDate.now().plusDays(10) + "\",\"time\":\"19:00\",\"partySize\":2,"
            + "\"paymentType\":\"DEPOSIT_PAID\",\"cardBrand\":\"Visa\",\"cardLast4\":\"0000\"}";

    @BeforeEach
    public void stripeIsConfigured() {
        when(stripeService.isConfigured()).thenReturn(true);
    }

    @Test
    @DisplayName("Config endpoint tells the UI to use Stripe Checkout")
    public void configSaysStripeEnabled() throws Exception {
        mockMvc.perform(get("/api/payments/config"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stripeEnabled").value(true));
    }

    @Test
    @DisplayName("With Stripe on, a deposit always goes to Checkout and stays PENDING, even if the client sends card data")
    public void depositGoesThroughCheckout() throws Exception {
        Session session = mock(Session.class);
        when(session.getId()).thenReturn("cs_test_123");
        when(session.getUrl()).thenReturn("https://checkout.stripe.com/c/pay/cs_test_123");
        when(stripeService.createCheckoutSession(any(Reservation.class))).thenReturn(session);

        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(DEPOSIT_WITH_FAKE_CARD))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.checkoutUrl").value("https://checkout.stripe.com/c/pay/cs_test_123"))
                .andExpect(jsonPath("$.reservation.status").value("PENDING_PAYMENT"))
                .andExpect(jsonPath("$.reservation.paymentStatus").value("PENDING"))
                .andExpect(jsonPath("$.reservation.stripeCheckoutSessionId").value("cs_test_123"));
    }

    @Test
    @DisplayName("If Stripe fails, the booking is refused and nothing is saved (it used to be stored as PAID)")
    public void stripeFailureIsNotPaid() throws Exception {
        when(stripeService.createCheckoutSession(any(Reservation.class)))
                .thenThrow(new IllegalStateException("Stripe down"));
        long before = reservationRepository.count();

        mockMvc.perform(post("/api/reservations").contentType(MediaType.APPLICATION_JSON).content(DEPOSIT_WITH_FAKE_CARD))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Plata cu cardul nu a putut fi inițiată. Încearcă din nou sau alege altă opțiune."));

        assertEquals(before, reservationRepository.count());
    }
}
