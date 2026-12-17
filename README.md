# Catalog Error Handling — Level 3 Spring Boot Application

A clean **Spring Boot 3.4 (Java 21, Maven)** reference service demonstrating centralized exception handling with `@RestControllerAdvice`, structured JSON error payloads, **SLF4J + Logback** (`logback-spring.xml`) server-side logging without leaking stack traces to API consumers, strict input validation, and automated **JUnit 5 + MockMvc** tests.

---

## Project Structure

```text
├── pom.xml
├── README.md
└── src
    ├── main
    │   ├── java/com/example/catalog
    │   │   ├── CatalogApplication.java
    │   │   ├── advice/
    │   │   │   └── GlobalExceptionHandler.java      # @RestControllerAdvice + SLF4J logger
    │   │   ├── controller/
    │   │   │   └── ProductController.java           # REST endpoints & boundary checks
    │   │   ├── exception/
    │   │   │   ├── ApiErrorResponse.java            # Uniform JSON error response record
    │   │   │   ├── ErrorCode.java                   # HTTP status & error code mapping
    │   │   │   ├── InvalidInputException.java       # 400 / 409 domain validation exception
    │   │   │   └── ProductNotFoundException.java    # 404 domain lookup exception
    │   │   ├── model/
    │   │   │   ├── CreateProductRequest.java        # Incoming JSON payload record
    │   │   │   └── Product.java                     # Domain model record
    │   │   ├── service/
    │   │   │   └── ProductService.java              # In-memory catalog & business rules
    │   │   └── validation/
    │   │       └── InputValidator.java              # Strict input checks & log sanitizer
    │   └── resources
    │       ├── application.yml                      # Disables Whitelabel/stacktrace leakage
    │       └── logback-spring.xml                   # Console + rolling file SLF4J appenders
    └── test
        └── java/com/example/catalog
            ├── controller/
            │   └── ProductControllerTest.java       # JUnit 5 + MockMvc integration tests
            └── validation/
                └── InputValidatorTest.java          # Unit tests for validation boundaries
```

---

## How `@RestControllerAdvice` & Logback Work Together

1. **Boundary Input Validation (`InputValidator`)**:
   Every controller and service entry point validates inputs *before* processing:
   - **Null / blank checks** on IDs, search queries, SKUs, names, categories, and prices.
   - **Max length bounds** (`id` <= 19 digits, `sku` <= 32, `q` <= 80, `name` <= 100, `category` <= 50).
   - **CR/LF rejection** (`\r`, `\n`) to block HTTP header splitting and log forging.
   - **HTML angle-bracket rejection** (`<`, `>`) to neutralize markup/XSS payloads at the API boundary.
   - **Strict numeric & format checks** (positive 64-bit integer IDs without leading zeros; positive decimal prices with at most 2 decimal places; alphanumeric-hyphen SKUs).

2. **Centralized `@RestControllerAdvice` (`GlobalExceptionHandler`)**:
   - `ProductNotFoundException` -> HTTP `404` (`PRODUCT_NOT_FOUND`), logged at `WARN` without stack trace noise.
   - `InvalidInputException` -> HTTP `400` (`INVALID_INPUT`) or `409` (`DUPLICATE_SKU`), logged at `WARN` with sanitized fields.
   - `HttpMessageNotReadableException` / binding errors -> HTTP `400` (`MALFORMED_REQUEST` / `INVALID_INPUT`).
   - Unexpected `Exception` -> HTTP `500` (`INTERNAL_ERROR`) returning a generic message (`"An unexpected internal error occurred. Please try again later."`).

3. **SLF4J + Logback (`logback-spring.xml` & `application.yml`)**:
   - `application.yml` explicitly sets `server.error.include-stacktrace: never` and disables the Whitelabel error page so Spring never exposes stack traces or class names.
   - `GlobalExceptionHandler` logs unexpected exceptions at `ERROR` (`log.error("Unhandled internal exception processing request path={}", safePath, ex)`) so full stack traces are captured **only** in console/rolling log files (`logs/catalog-app.log`), while user-supplied strings are passed through `InputValidator.sanitizeForLog(...)` first.

---

## Running the Application & Tests (Maven)

> **Prerequisites:** Java 21+ and Maven 3.9+

### Run the Automated Test Suite
```bash
mvn test
```

### Run the Spring Boot Application
```bash
mvn spring-boot:run
```
The API listens on `http://localhost:8080`.

### Build an Executable JAR
```bash
mvn clean package
java -jar target/catalog-error-handling-1.0.0.jar
```

---

## Sample API Requests & Responses

### 1. Valid Product Lookup (`200 OK`)
```bash
curl -s http://localhost:8080/api/products/1
```
```json
{
  "id": 1,
  "sku": "KB-75-PRO",
  "name": "Mechanical Keyboard 75%",
  "price": 149.00,
  "category": "Peripherals"
}
```

### 2. Create Product (`201 Created`)
```bash
curl -s -X POST http://localhost:8080/api/products \
  -H "Content-Type: application/json" \
  -d '{"sku":"DOCK-USB4","name":"USB4 Studio Dock","price":"219.99","category":"Accessories"}'
```

### 3. Missing Resource (`404 Not Found`)
```bash
curl -s http://localhost:8080/api/products/999
```
```json
{
  "status": 404,
  "errorCode": "PRODUCT_NOT_FOUND",
  "message": "Product not found for id: 999",
  "path": "/api/products/999",
  "timestamp": "2026-12-16T20:40:00.124Z"
}
```

### 4. Invalid Input — Non-Numeric ID, CR/LF, or HTML Angle Brackets (`400 Bad Request`)
```bash
curl -s "http://localhost:8080/api/products/search?q=%3Cscript%3Ealert(1)%3C/script%3E"
```
```json
{
  "status": 400,
  "errorCode": "INVALID_INPUT",
  "message": "q must not contain HTML angle brackets (< or >).",
  "path": "/api/products/search",
  "timestamp": "2026-12-16T20:40:01.045Z"
}
```

### 5. Unexpected Server Error (`500 Internal Server Error` — No Stack Trace Leaked)
```json
{
  "status": 500,
  "errorCode": "INTERNAL_ERROR",
  "message": "An unexpected internal error occurred. Please try again later.",
  "path": "/api/products/1",
  "timestamp": "2026-12-16T20:40:02.811Z"
}
```
