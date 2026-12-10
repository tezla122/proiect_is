package com.mapapp.controller;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.InvalidDataAccessApiUsageException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.ErrorResponse;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Prinde tot ce controllerele nu trateaza singure si raspunde in formatul comun
 * {"error": "<mesaj>"}, in loc de raspunsul implicit Spring (timestamp/status/error/path).
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<?> handleUnreadableBody(HttpMessageNotReadableException e) {
        return ApiErrors.badRequest("Corpul cererii lipsește sau nu este un JSON valid.");
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<?> handleTypeMismatch(MethodArgumentTypeMismatchException e) {
        return ApiErrors.badRequest("Valoare invalidă pentru parametrul '" + e.getName() + "'.");
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<?> handleMissingParam(MissingServletRequestParameterException e) {
        return ApiErrors.badRequest("Parametrul '" + e.getParameterName() + "' este obligatoriu.");
    }

    @ExceptionHandler(NoResourceFoundException.class)
    public ResponseEntity<?> handleNoResource(NoResourceFoundException e) {
        return ApiErrors.notFound("Resursa cerută nu există.");
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<?> handleMethodNotAllowed(HttpRequestMethodNotSupportedException e) {
        return ApiErrors.error(HttpStatus.METHOD_NOT_ALLOWED, "Metoda " + e.getMethod() + " nu este permisă pentru această adresă.");
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<?> handleMediaType(HttpMediaTypeNotSupportedException e) {
        return ApiErrors.error(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Tipul de conținut nu este acceptat. Folosește application/json.");
    }

    /** Erori de validare/business scapate de controller (inclusiv cele invelite de un @Repository). */
    @ExceptionHandler({IllegalArgumentException.class, InvalidDataAccessApiUsageException.class})
    public ResponseEntity<?> handleIllegalArgument(RuntimeException e) {
        Throwable cause = (e instanceof InvalidDataAccessApiUsageException && e.getCause() != null) ? e.getCause() : e;
        log.warn("Cerere respinsă: {}", cause.getMessage());
        return ApiErrors.badRequest(cause.getMessage() != null ? cause.getMessage() : "Cerere invalidă.");
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> handleUnexpected(Exception e) {
        // Alte exceptii Spring MVC care isi poarta propriul status (ex. 406) nu sunt erori interne
        if (e instanceof ErrorResponse er && !er.getStatusCode().is5xxServerError()) {
            HttpStatus status = HttpStatus.resolve(er.getStatusCode().value());
            return ApiErrors.error(status != null ? status : HttpStatus.BAD_REQUEST, "Cerere invalidă.");
        }
        log.error("Eroare neașteptată", e);
        return ApiErrors.error(HttpStatus.INTERNAL_SERVER_ERROR, "A apărut o eroare internă. Încearcă din nou.");
    }
}
