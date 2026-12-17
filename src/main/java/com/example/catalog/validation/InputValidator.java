package com.example.catalog.validation;

import com.example.catalog.exception.InvalidInputException;

import java.math.BigDecimal;
import java.util.regex.Pattern;

public final class InputValidator {

    private static final int MAX_ID_LENGTH = 19;
    private static final int MAX_PRICE_LENGTH = 15;
    private static final int MAX_SKU_LENGTH = 32;

    private static final Pattern POSITIVE_ID_PATTERN = Pattern.compile("^[1-9][0-9]{0,18}$");
    private static final Pattern SKU_PATTERN = Pattern.compile("^[A-Za-z0-9-]+$");
    private static final Pattern PRICE_PATTERN = Pattern.compile("^(0|[1-9][0-9]{0,9})(\\.[0-9]{1,2})?$");

    private InputValidator() {
    }

    /**
     * Validates that a string represents a positive numeric Long ID.
     * Rejects null/blank, CR/LF, HTML angle brackets, overly long inputs, and non-positive or non-numeric values.
     */
    public static Long requireValidPositiveId(String rawId, String fieldName) {
        String normalized = requireBaseSafety(rawId, fieldName, MAX_ID_LENGTH);
        if (!POSITIVE_ID_PATTERN.matcher(normalized).matches()) {
            throw new InvalidInputException(
                    fieldName,
                    fieldName + " must be a positive integer without leading zeros."
            );
        }
        try {
            return Long.parseLong(normalized);
        } catch (NumberFormatException ex) {
            throw new InvalidInputException(fieldName, fieldName + " exceeds valid 64-bit integer range.");
        }
    }

    /**
     * Validates general text fields for null/blank, max length, CR/LF injection, and HTML angle brackets.
     */
    public static String requireSafeText(String value, String fieldName, int maxLength) {
        return requireBaseSafety(value, fieldName, maxLength);
    }

    /**
     * Validates SKU format (alphanumeric and hyphens only, max 32 chars).
     */
    public static String requireValidSku(String sku, String fieldName) {
        String normalized = requireBaseSafety(sku, fieldName, MAX_SKU_LENGTH);
        if (!SKU_PATTERN.matcher(normalized).matches()) {
            throw new InvalidInputException(
                    fieldName,
                    fieldName + " must contain only letters, digits, or hyphens."
            );
        }
        return normalized.toUpperCase();
    }

    /**
     * Validates a decimal monetary price string (> 0, max 2 decimal places).
     */
    public static BigDecimal requireValidPrice(String rawPrice, String fieldName) {
        String normalized = requireBaseSafety(rawPrice, fieldName, MAX_PRICE_LENGTH);
        if (!PRICE_PATTERN.matcher(normalized).matches()) {
            throw new InvalidInputException(
                    fieldName,
                    fieldName + " must be a valid decimal amount with up to 2 decimal places."
            );
        }
        BigDecimal price = new BigDecimal(normalized);
        if (price.compareTo(BigDecimal.ZERO) <= 0) {
            throw new InvalidInputException(fieldName, fieldName + " must be greater than zero.");
        }
        return price;
    }

    /**
     * Strips CR, LF, tabs, and non-printable control characters before writing user-supplied values to logs.
     */
    public static String sanitizeForLog(String value) {
        if (value == null) {
            return "<null>";
        }
        return value.replaceAll("[\\r\\n\\t\\p{Cntrl}]", "_");
    }

    private static String requireBaseSafety(String value, String fieldName, int maxLength) {
        if (value == null || value.isBlank()) {
            throw new InvalidInputException(fieldName, fieldName + " must not be null or blank.");
        }
        if (containsCrLf(value)) {
            throw new InvalidInputException(fieldName, fieldName + " must not contain CR or LF line-break characters.");
        }
        if (containsHtmlAngleBrackets(value)) {
            throw new InvalidInputException(fieldName, fieldName + " must not contain HTML angle brackets (< or >).");
        }
        String trimmed = value.trim();
        if (trimmed.length() > maxLength) {
            throw new InvalidInputException(
                    fieldName,
                    fieldName + " exceeds maximum length of " + maxLength + " characters."
            );
        }
        return trimmed;
    }

    private static boolean containsCrLf(String value) {
        return value.indexOf('\r') >= 0 || value.indexOf('\n') >= 0;
    }

    private static boolean containsHtmlAngleBrackets(String value) {
        return value.indexOf('<') >= 0 || value.indexOf('>') >= 0;
    }
}
