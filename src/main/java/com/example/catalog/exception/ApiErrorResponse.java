package com.example.catalog.exception;

import java.time.Instant;

public record ApiErrorResponse(
        int status,
        String errorCode,
        String message,
        String path,
        Instant timestamp
) {
    public static ApiErrorResponse of(ErrorCode errorCode, String message, String path) {
        return new ApiErrorResponse(
                errorCode.getStatus().value(),
                errorCode.getCode(),
                message,
                path,
                Instant.now()
        );
    }
}
