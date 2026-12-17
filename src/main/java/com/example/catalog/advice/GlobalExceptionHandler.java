package com.example.catalog.advice;

import com.example.catalog.exception.ApiErrorResponse;
import com.example.catalog.exception.ErrorCode;
import com.example.catalog.exception.InvalidInputException;
import com.example.catalog.exception.ProductNotFoundException;
import com.example.catalog.validation.InputValidator;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ProductNotFoundException.class)
    public ResponseEntity<ApiErrorResponse> handleProductNotFound(
            ProductNotFoundException ex,
            HttpServletRequest request
    ) {
        String safePath = InputValidator.sanitizeForLog(request.getRequestURI());
        log.warn("Resource not found: productId={} path={}", ex.getProductId(), safePath);

        ApiErrorResponse body = ApiErrorResponse.of(
                ex.getErrorCode(),
                ex.getMessage(),
                safePath
        );
        return ResponseEntity.status(ex.getErrorCode().getStatus()).body(body);
    }

    @ExceptionHandler(InvalidInputException.class)
    public ResponseEntity<ApiErrorResponse> handleInvalidInput(
            InvalidInputException ex,
            HttpServletRequest request
    ) {
        String safePath = InputValidator.sanitizeForLog(request.getRequestURI());
        String safeMessage = InputValidator.sanitizeForLog(ex.getMessage());
        String safeField = InputValidator.sanitizeForLog(ex.getField());

        log.warn("Input validation failed: field={} path={} reason={}", safeField, safePath, safeMessage);

        ApiErrorResponse body = ApiErrorResponse.of(
                ex.getErrorCode(),
                ex.getMessage(),
                safePath
        );
        return ResponseEntity.status(ex.getErrorCode().getStatus()).body(body);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiErrorResponse> handleMalformedJson(
            HttpMessageNotReadableException ex,
            HttpServletRequest request
    ) {
        String safePath = InputValidator.sanitizeForLog(request.getRequestURI());
        log.warn("Malformed request payload at path={}: {}", safePath, InputValidator.sanitizeForLog(ex.getMessage()));

        ApiErrorResponse body = ApiErrorResponse.of(
                ErrorCode.MALFORMED_REQUEST,
                "Malformed JSON request body.",
                safePath
        );
        return ResponseEntity.status(ErrorCode.MALFORMED_REQUEST.getStatus()).body(body);
    }

    @ExceptionHandler({MissingServletRequestParameterException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<ApiErrorResponse> handleRequestBindingErrors(
            Exception ex,
            HttpServletRequest request
    ) {
        String safePath = InputValidator.sanitizeForLog(request.getRequestURI());
        log.warn("Request parameter binding error at path={}: {}", safePath, InputValidator.sanitizeForLog(ex.getMessage()));

        ApiErrorResponse body = ApiErrorResponse.of(
                ErrorCode.INVALID_INPUT,
                "Invalid or missing request parameter.",
                safePath
        );
        return ResponseEntity.status(ErrorCode.INVALID_INPUT.getStatus()).body(body);
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleUnexpectedException(
            Exception ex,
            HttpServletRequest request
    ) {
        String safePath = InputValidator.sanitizeForLog(request.getRequestURI());
        // Full exception and stack trace are logged server-side via SLF4J/Logback, never returned to the client.
        log.error("Unhandled internal exception processing request path={}", safePath, ex);

        ApiErrorResponse body = ApiErrorResponse.of(
                ErrorCode.INTERNAL_ERROR,
                "An unexpected internal error occurred. Please try again later.",
                safePath
        );
        return ResponseEntity.status(ErrorCode.INTERNAL_ERROR.getStatus()).body(body);
    }
}
