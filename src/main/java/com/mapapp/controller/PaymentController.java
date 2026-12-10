package com.mapapp.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.mapapp.service.ReservationService;
import com.mapapp.service.StripeService;
import com.stripe.model.Event;
import com.stripe.model.EventDataObjectDeserializer;
import com.stripe.model.StripeObject;
import com.stripe.model.checkout.Session;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Collections;

@RestController
@RequestMapping("/api/payments")
@CrossOrigin(origins = "*")
public class PaymentController {

    private final StripeService stripeService;
    private final ReservationService reservationService;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public PaymentController(StripeService stripeService, ReservationService reservationService) {
        this.stripeService = stripeService;
        this.reservationService = reservationService;
    }

    /** Tells the UI whether deposits go through real Stripe Checkout or the demo card form. No secrets. */
    @GetMapping("/config")
    public ResponseEntity<?> config() {
        return ResponseEntity.ok(Collections.singletonMap("stripeEnabled", stripeService.isConfigured()));
    }

    @PostMapping("/webhook")
    public ResponseEntity<?> handleWebhook(
            @RequestBody String payload,
            @RequestHeader(value = "Stripe-Signature", required = false) String sigHeader) {
        Event event;
        try {
            event = stripeService.constructEvent(payload, sigHeader);
        } catch (Exception e) {
            return ApiErrors.badRequest("Webhook invalid: " + e.getMessage());
        }

        if ("checkout.session.completed".equals(event.getType())) {
            String reservationId = null;
            String sessionId = null;
            String paymentIntentId = null;

            Session session = tryDeserializeSession(event);
            if (session != null) {
                sessionId = session.getId();
                paymentIntentId = session.getPaymentIntent();
                if (session.getMetadata() != null) {
                    reservationId = session.getMetadata().get("reservationId");
                }
            } else {
                try {
                    JsonNode object = objectMapper.readTree(payload).path("data").path("object");
                    sessionId = textOrNull(object.path("id"));
                    paymentIntentId = textOrNull(object.path("payment_intent"));
                    reservationId = textOrNull(object.path("metadata").path("reservationId"));
                } catch (Exception ignored) {
                    // leave ids null
                }
            }

            reservationService.confirmPaidReservation(reservationId, sessionId, paymentIntentId);
        }

        return ResponseEntity.ok(Collections.singletonMap("received", "true"));
    }

    private Session tryDeserializeSession(Event event) {
        EventDataObjectDeserializer deserializer = event.getDataObjectDeserializer();
        StripeObject obj = deserializer.getObject().orElse(null);
        if (obj instanceof Session session) {
            return session;
        }
        return null;
    }

    private String textOrNull(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull()) {
            return null;
        }
        String value = node.asText();
        return (value == null || value.isBlank()) ? null : value;
    }
}
