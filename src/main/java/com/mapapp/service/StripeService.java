package com.mapapp.service;

import com.mapapp.model.Reservation;
import com.stripe.Stripe;
import com.stripe.exception.SignatureVerificationException;
import com.stripe.exception.StripeException;
import com.stripe.model.Event;
import com.stripe.model.checkout.Session;
import com.stripe.net.Webhook;
import com.stripe.param.checkout.SessionCreateParams;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class StripeService {

    @Value("${stripe.secret-key:}")
    private String secretKey;

    @Value("${stripe.webhook-secret:}")
    private String webhookSecret;

    @Value("${app.base-url:http://localhost:8080}")
    private String appBaseUrl;

    @PostConstruct
    public void init() {
        if (secretKey != null && !secretKey.isBlank()) {
            Stripe.apiKey = secretKey;
        }
    }

    public boolean isConfigured() {
        return secretKey != null && !secretKey.isBlank() && !secretKey.contains("replace_me");
    }

    public Session createCheckoutSession(Reservation reservation) throws StripeException {
        if (!isConfigured()) {
            throw new IllegalStateException(
                    "Stripe nu este configurat. Setează STRIPE_SECRET_KEY (cheie de test sk_test_...).");
        }

        SessionCreateParams params = SessionCreateParams.builder()
                .setMode(SessionCreateParams.Mode.PAYMENT)
                .setSuccessUrl(appBaseUrl + "/?payment=success&reservationId=" + reservation.getId())
                .setCancelUrl(appBaseUrl + "/?payment=cancelled&reservationId=" + reservation.getId())
                .putMetadata("reservationId", reservation.getId())
                .addLineItem(
                        SessionCreateParams.LineItem.builder()
                                .setQuantity(1L)
                                .setPriceData(
                                        SessionCreateParams.LineItem.PriceData.builder()
                                                .setCurrency("ron")
                                                .setUnitAmount(5000L) // 50.00 RON
                                                .setProductData(
                                                        SessionCreateParams.LineItem.PriceData.ProductData.builder()
                                                                .setName("Garanție Masă VIP — " + reservation.getVenueName())
                                                                .setDescription("Depozit rezervare " + reservation.getId())
                                                                .build()
                                                )
                                                .build()
                                )
                                .build()
                )
                .build();

        return Session.create(params);
    }

    public Event constructEvent(String payload, String sigHeader) throws SignatureVerificationException {
        if (webhookSecret == null || webhookSecret.isBlank() || webhookSecret.contains("replace_me")) {
            throw new IllegalStateException("STRIPE_WEBHOOK_SECRET nu este configurat.");
        }
        return Webhook.constructEvent(payload, sigHeader, webhookSecret);
    }
}
