package com.example.catalog.validation;

import com.example.catalog.exception.InvalidInputException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class InputValidatorTest {

    @Test
    @DisplayName("requireValidPositiveId accepts positive integers and trims surrounding whitespace")
    void validPositiveId() {
        assertEquals(42L, InputValidator.requireValidPositiveId(" 42 ", "id"));
    }

    @Test
    @DisplayName("requireValidPositiveId rejects zero, negative, leading zeros, and non-digits")
    void invalidPositiveIds() {
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPositiveId(null, "id"));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPositiveId("   ", "id"));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPositiveId("0", "id"));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPositiveId("01", "id"));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPositiveId("-5", "id"));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPositiveId("12a", "id"));
    }

    @Test
    @DisplayName("requireSafeText rejects CR/LF, HTML angle brackets, blank text, and oversized strings")
    void safeTextValidation() {
        assertEquals("Studio Keyboard", InputValidator.requireSafeText(" Studio Keyboard ", "name", 50));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireSafeText("line1\nline2", "name", 50));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireSafeText("line1\rline2", "name", 50));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireSafeText("<img src=x>", "name", 50));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireSafeText("123456", "name", 5));
    }

    @Test
    @DisplayName("requireValidPrice accepts positive decimal amounts up to 2 decimal places")
    void validAndInvalidPrices() {
        assertEquals(new BigDecimal("149.99"), InputValidator.requireValidPrice("149.99", "price"));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPrice("0.00", "price"));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPrice("-10.00", "price"));
        assertThrows(InvalidInputException.class, () -> InputValidator.requireValidPrice("10.999", "price"));
    }

    @Test
    @DisplayName("sanitizeForLog replaces control characters with underscores")
    void sanitizeForLogReplacesControlChars() {
        assertEquals("ok_forged_log", InputValidator.sanitizeForLog("ok\r\nforged\tlog"));
    }
}
