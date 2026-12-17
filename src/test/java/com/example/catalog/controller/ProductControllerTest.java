package com.example.catalog.controller;

import com.example.catalog.advice.GlobalExceptionHandler;
import com.example.catalog.exception.ErrorCode;
import com.example.catalog.exception.InvalidInputException;
import com.example.catalog.exception.ProductNotFoundException;
import com.example.catalog.model.CreateProductRequest;
import com.example.catalog.model.Product;
import com.example.catalog.service.ProductService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.math.BigDecimal;
import java.util.List;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ProductController.class)
@Import(GlobalExceptionHandler.class)
class ProductControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @MockitoBean
    private ProductService productService;

    @Test
    @DisplayName("GET /api/products/{id} returns 200 OK for valid existing product")
    void getProductById_validId_returnsProduct() throws Exception {
        Product product = new Product(1L, "KB-75-PRO", "Mechanical Keyboard 75%", new BigDecimal("149.00"), "Peripherals");
        when(productService.findById(1L)).thenReturn(product);

        mockMvc.perform(get("/api/products/1"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(1))
                .andExpect(jsonPath("$.sku").value("KB-75-PRO"))
                .andExpect(jsonPath("$.name").value("Mechanical Keyboard 75%"))
                .andExpect(jsonPath("$.price").value(149.00));
    }

    @Test
    @DisplayName("POST /api/products returns 201 Created for valid payload")
    void createProduct_validPayload_returnsCreated() throws Exception {
        Product created = new Product(4L, "DOCK-USB4", "USB4 Studio Dock", new BigDecimal("219.99"), "Accessories");
        when(productService.create(any(CreateProductRequest.class))).thenReturn(created);

        CreateProductRequest request = new CreateProductRequest("DOCK-USB4", "USB4 Studio Dock", "219.99", "Accessories");

        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.id").value(4))
                .andExpect(jsonPath("$.sku").value("DOCK-USB4"));
    }

    @Test
    @DisplayName("GET /api/products/search returns 200 OK for clean query")
    void searchProducts_validQuery_returnsMatches() throws Exception {
        Product product = new Product(1L, "KB-75-PRO", "Mechanical Keyboard 75%", new BigDecimal("149.00"), "Peripherals");
        when(productService.search("Mechanical")).thenReturn(List.of(product));

        mockMvc.perform(get("/api/products/search").param("q", "Mechanical"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].sku").value("KB-75-PRO"));
    }

    @Test
    @DisplayName("GET /api/products/{id} returns 404 PRODUCT_NOT_FOUND when product is missing")
    void getProductById_missingProduct_returns404StructuredError() throws Exception {
        when(productService.findById(999L)).thenThrow(new ProductNotFoundException(999L));

        mockMvc.perform(get("/api/products/999"))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.errorCode").value("PRODUCT_NOT_FOUND"))
                .andExpect(jsonPath("$.message").value("Product not found for id: 999"))
                .andExpect(jsonPath("$.path").value("/api/products/999"))
                .andExpect(jsonPath("$.timestamp").isNotEmpty());
    }

    @Test
    @DisplayName("GET /api/products/{id} returns 400 INVALID_INPUT for non-numeric or non-positive IDs")
    void getProductById_invalidNumericId_returns400() throws Exception {
        mockMvc.perform(get("/api/products/abc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"));

        mockMvc.perform(get("/api/products/0"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"));

        mockMvc.perform(get("/api/products/-42"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"));
    }

    @Test
    @DisplayName("GET /api/products/search returns 400 INVALID_INPUT for missing or blank query")
    void searchProducts_blankOrMissingQuery_returns400() throws Exception {
        mockMvc.perform(get("/api/products/search"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"));

        mockMvc.perform(get("/api/products/search").param("q", "   "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"));
    }

    @Test
    @DisplayName("GET /api/products/search returns 400 INVALID_INPUT when max length bound is exceeded")
    void searchProducts_exceedsMaxLength_returns400() throws Exception {
        String tooLong = "a".repeat(81);

        mockMvc.perform(get("/api/products/search").param("q", tooLong))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("maximum length")));
    }

    @Test
    @DisplayName("GET /api/products/search rejects CR/LF characters to prevent log injection")
    void searchProducts_crLfInjection_returns400() throws Exception {
        mockMvc.perform(get("/api/products/search").param("q", "keyboard\r\nINFO Fake log entry"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("CR or LF")));
    }

    @Test
    @DisplayName("GET /api/products/search rejects HTML angle brackets")
    void searchProducts_htmlAngleBrackets_returns400() throws Exception {
        mockMvc.perform(get("/api/products/search").param("q", "<script>alert(1)</script>"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.message", containsString("HTML angle brackets")));
    }

    @Test
    @DisplayName("POST /api/products returns 400 INVALID_INPUT when service validation rejects input")
    void createProduct_invalidServiceInput_returns400() throws Exception {
        when(productService.create(any(CreateProductRequest.class)))
                .thenThrow(new InvalidInputException(ErrorCode.INVALID_INPUT, "name", "name must not contain HTML angle brackets (< or >)."));

        CreateProductRequest request = new CreateProductRequest("KB-01", "<b>Bad</b>", "99.00", "Peripherals");

        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("INVALID_INPUT"));
    }

    @Test
    @DisplayName("POST /api/products returns 400 MALFORMED_REQUEST for invalid JSON syntax")
    void createProduct_malformedJson_returns400() throws Exception {
        mockMvc.perform(post("/api/products")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{ \"sku\": \"KB-01\", "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.errorCode").value("MALFORMED_REQUEST"));
    }

    @Test
    @DisplayName("Unexpected RuntimeException returns 500 INTERNAL_ERROR without leaking stack traces or internal message")
    void getProductById_unexpectedException_returns500WithoutStackTrace() throws Exception {
        when(productService.findById(1L))
                .thenThrow(new RuntimeException("INTERNAL_DB_SECRET: connection string leaked"));

        mockMvc.perform(get("/api/products/1"))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.status").value(500))
                .andExpect(jsonPath("$.errorCode").value("INTERNAL_ERROR"))
                .andExpect(jsonPath("$.message").value("An unexpected internal error occurred. Please try again later."))
                .andExpect(jsonPath("$.timestamp").isNotEmpty())
                .andExpect(content().string(not(containsString("INTERNAL_DB_SECRET"))))
                .andExpect(content().string(not(containsString("RuntimeException"))))
                .andExpect(content().string(not(containsString("at com.example"))));
    }
}
