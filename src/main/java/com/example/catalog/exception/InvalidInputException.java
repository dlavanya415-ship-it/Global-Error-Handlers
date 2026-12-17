package com.example.catalog.exception;

public class InvalidInputException extends RuntimeException {

    private final ErrorCode errorCode;
    private final String field;

    public InvalidInputException(String message) {
        this(ErrorCode.INVALID_INPUT, null, message);
    }

    public InvalidInputException(String field, String message) {
        this(ErrorCode.INVALID_INPUT, field, message);
    }

    public InvalidInputException(ErrorCode errorCode, String field, String message) {
        super(message);
        this.errorCode = errorCode;
        this.field = field;
    }

    public ErrorCode getErrorCode() {
        return errorCode;
    }

    public String getField() {
        return field;
    }
}
