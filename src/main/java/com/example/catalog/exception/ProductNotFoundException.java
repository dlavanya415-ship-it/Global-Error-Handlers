package com.example.catalog.exception;

public class ProductNotFoundException extends RuntimeException {

    private final Long productId;

    public ProductNotFoundException(Long productId) {
        super("Product not found for id: " + productId);
        this.productId = productId;
    }

    public Long getProductId() {
        return productId;
    }

    public ErrorCode getErrorCode() {
        return ErrorCode.PRODUCT_NOT_FOUND;
    }
}
