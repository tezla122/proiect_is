package com.mapapp.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.lang.NonNull;

import java.util.Collections;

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

    private static ResponseEntity<?> error(@NonNull HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Collections.singletonMap("error", message));
    }
}
