package com.example.catalog.controller;

import com.example.catalog.model.CreateProductRequest;
import com.example.catalog.model.Product;
import com.example.catalog.service.ProductService;
import com.example.catalog.validation.InputValidator;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/products")
public class ProductController {

    private final ProductService productService;

    public ProductController(ProductService productService) {
        this.productService = productService;
    }

    @GetMapping
    public ResponseEntity<List<Product>> listProducts() {
        return ResponseEntity.ok(productService.findAll());
    }

    @GetMapping("/{id}")
    public ResponseEntity<Product> getProductById(@PathVariable("id") String rawId) {
        Long validId = InputValidator.requireValidPositiveId(rawId, "id");
        return ResponseEntity.ok(productService.findById(validId));
    }

    @GetMapping("/search")
    public ResponseEntity<List<Product>> searchProducts(
            @RequestParam(name = "q", required = false) String query
    ) {
        String validQuery = InputValidator.requireSafeText(query, "q", 80);
        return ResponseEntity.ok(productService.search(validQuery));
    }

    @PostMapping
    public ResponseEntity<Product> createProduct(@RequestBody(required = false) CreateProductRequest request) {
        Product created = productService.create(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }
}
