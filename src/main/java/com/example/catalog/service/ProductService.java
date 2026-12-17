package com.example.catalog.service;

import com.example.catalog.exception.ErrorCode;
import com.example.catalog.exception.InvalidInputException;
import com.example.catalog.exception.ProductNotFoundException;
import com.example.catalog.model.CreateProductRequest;
import com.example.catalog.model.Product;
import com.example.catalog.validation.InputValidator;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class ProductService {

    private static final Logger log = LoggerFactory.getLogger(ProductService.class);

    private final Map<Long, Product> store = new ConcurrentHashMap<>();
    private final AtomicLong sequence = new AtomicLong(3);

    public ProductService() {
        store.put(1L, new Product(1L, "KB-75-PRO", "Mechanical Keyboard 75%", new BigDecimal("149.00"), "Peripherals"));
        store.put(2L, new Product(2L, "MS-ERG-02", "Precision Wireless Mouse", new BigDecimal("79.50"), "Peripherals"));
        store.put(3L, new Product(3L, "MON-27-4K", "27-Inch 4K Reference Monitor", new BigDecimal("429.00"), "Displays"));
    }

    public List<Product> findAll() {
        return store.values().stream()
                .sorted(Comparator.comparing(Product::id))
                .toList();
    }

    public Product findById(Long id) {
        Product product = store.get(id);
        if (product == null) {
            throw new ProductNotFoundException(id);
        }
        return product;
    }

    public List<Product> search(String query) {
        String normalized = query.toLowerCase(Locale.ROOT);
        log.info("Searching catalog with sanitizedQuery='{}'", InputValidator.sanitizeForLog(normalized));
        return store.values().stream()
                .filter(p -> p.name().toLowerCase(Locale.ROOT).contains(normalized)
                        || p.sku().toLowerCase(Locale.ROOT).contains(normalized)
                        || p.category().toLowerCase(Locale.ROOT).contains(normalized))
                .sorted(Comparator.comparing(Product::id))
                .toList();
    }

    public Product create(CreateProductRequest request) {
        if (request == null) {
            throw new InvalidInputException("request", "Request body must not be null.");
        }

        String sku = InputValidator.requireValidSku(request.sku(), "sku");
        String name = InputValidator.requireSafeText(request.name(), "name", 100);
        BigDecimal price = InputValidator.requireValidPrice(request.price(), "price");
        String category = InputValidator.requireSafeText(request.category(), "category", 50);

        boolean skuExists = store.values().stream()
                .anyMatch(existing -> existing.sku().equalsIgnoreCase(sku));
        if (skuExists) {
            throw new InvalidInputException(
                    ErrorCode.DUPLICATE_SKU,
                    "sku",
                    "A product with SKU '" + sku + "' already exists."
            );
        }

        long id = sequence.incrementAndGet();
        Product created = new Product(id, sku, name, price, category);
        store.put(id, created);
        log.info("Created product id={} sku={}", id, InputValidator.sanitizeForLog(sku));
        return created;
    }
}
