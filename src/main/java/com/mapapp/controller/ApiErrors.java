package com.mapapp.controller;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.lang.NonNull;

import java.util.Collections;
import java.util.Map;

/**
 * Builds every error response of the API, so all of them share one shape.
 *
 * <p>Body (always JSON, a single key; the message is in Romanian and safe to show to the user):
 * <pre>{@code
 * { "error": "<mesaj în română>" }
 * }</pre>
 *
 * <p>Statuses used:
 * <ul>
 *   <li><b>400</b> {@link #badRequest}: validation / business rule failed (also what
 *       {@code IllegalArgumentException} from a service is mapped to)</li>
 *   <li><b>401</b> {@link #unauthorized}: missing or invalid token (default message "Neautentificat")</li>
 *   <li><b>403</b> {@link #forbidden}: authenticated but not allowed (banned, not admin, not the owner)</li>
 *   <li><b>404</b> {@link #notFound}: the venue / review / reservation does not exist</li>
 *   <li><b>429</b> {@link #tooManyRequests}: rate limit hit; also sends a {@code Retry-After} header
 *       with the number of seconds to wait</li>
 * </ul>
 *
 * <p>{@link GlobalExceptionHandler} returns the same shape for errors no controller caught
 * (malformed JSON, unknown route, wrong method, 500s), so clients only ever need to read {@code error}.
 */
final class ApiErrors {

    private ApiErrors() {
    }

    static ResponseEntity<?> badRequest(String message) {
        return error(HttpStatus.BAD_REQUEST, message);
    }

    static ResponseEntity<?> notFound(String message) {
        return error(HttpStatus.NOT_FOUND, message);
    }

    static ResponseEntity<?> unauthorized() {
        return unauthorized("Neautentificat");
    }

    static ResponseEntity<?> unauthorized(String message) {
        return error(HttpStatus.UNAUTHORIZED, message);
    }

    static ResponseEntity<?> forbidden(String message) {
        return error(HttpStatus.FORBIDDEN, message);
    }

    static ResponseEntity<?> tooManyRequests(String message, long retryAfterSeconds) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, String.valueOf(retryAfterSeconds))
                .body(body(message));
    }

    static ResponseEntity<?> error(@NonNull HttpStatus status, String message) {
        return ResponseEntity.status(status).body(body(message));
    }

    private static Map<String, String> body(String message) {
        return Collections.singletonMap("error", message);
    }
}
