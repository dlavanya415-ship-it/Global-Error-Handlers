package com.example.catalog.model;

public record CreateProductRequest(
        String sku,
        String name,
        String price,
        String category
) {
}
