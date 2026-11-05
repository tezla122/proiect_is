package com.mapapp.util;

import com.fasterxml.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;

public class JwtUtil {

    private static final String SECRET = "ClujExplorer_Jwt_Secret_Key_For_Software_Engineering_Project_2026";
    private static final long EXPIRATION_TIME_MS = 1000L * 60 * 60 * 24 * 30; // 30 days
    private static final ObjectMapper MAPPER = new ObjectMapper();

    public static String generateToken(String userId, String email, String name) {
        try {
            long now = System.currentTimeMillis();
            long exp = now + EXPIRATION_TIME_MS;

            // Header
            Map<String, Object> header = new HashMap<>();
            header.put("alg", "HS256");
            header.put("typ", "JWT");

            // Payload
            Map<String, Object> payload = new HashMap<>();
            payload.put("sub", userId);
            payload.put("email", email);
            payload.put("name", name);
            payload.put("iat", now / 1000);
            payload.put("exp", exp / 1000);

            String headerJson = MAPPER.writeValueAsString(header);
            String payloadJson = MAPPER.writeValueAsString(payload);

            String headerBase64 = base64UrlEncode(headerJson.getBytes(StandardCharsets.UTF_8));
            String payloadBase64 = base64UrlEncode(payloadJson.getBytes(StandardCharsets.UTF_8));

            String content = headerBase64 + "." + payloadBase64;
            String signature = sign(content, SECRET);

            return content + "." + signature;
        } catch (Exception e) {
            throw new RuntimeException("Could not generate JWT token", e);
        }
    }

    public static Map<String, Object> validateAndExtract(String token) {
        if (token == null || !token.contains(".")) {
            return null;
        }
        if (token.startsWith("Bearer ")) {
            token = token.substring(7);
        }

        String[] parts = token.split("\\.");
        if (parts.length != 3) {
            return null;
        }

        try {
            String content = parts[0] + "." + parts[1];
            String expectedSignature = sign(content, SECRET);

            if (!MessageDigest.isEqual(expectedSignature.getBytes(StandardCharsets.UTF_8), parts[2].getBytes(StandardCharsets.UTF_8))) {
                return null; // Invalid signature
            }

            byte[] payloadBytes = Base64.getUrlDecoder().decode(parts[1]);
            @SuppressWarnings("unchecked")
            Map<String, Object> claims = MAPPER.readValue(payloadBytes, Map.class);

            // Check expiration
            Number exp = (Number) claims.get("exp");
            if (exp != null && System.currentTimeMillis() / 1000 > exp.longValue()) {
                return null; // Token expired
            }

            return claims;
        } catch (Exception e) {
            return null;
        }
    }

    public static String extractUserId(String token) {
        Map<String, Object> claims = validateAndExtract(token);
        return claims != null ? (String) claims.get("sub") : null;
    }

    private static String sign(String data, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        SecretKeySpec keySpec = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        mac.init(keySpec);
        byte[] signatureBytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        return base64UrlEncode(signatureBytes);
    }

    private static String base64UrlEncode(byte[] bytes) {
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }
}
