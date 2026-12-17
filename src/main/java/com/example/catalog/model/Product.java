package com.example.catalog.model;

import java.math.BigDecimal;

public record Product(
        Long id,
        String sku,
        String name,
        BigDecimal price,
        String category
) {
}
