export interface ProductItem {
  id: number;
  sku: string;
  name: string;
  price: number;
  category: string;
}

export interface ApiErrorPayload {
  status: number;
  errorCode: string;
  message: string;
  path: string;
  timestamp: string;
}

export interface LogbackEntry {
  id: string;
  timestamp: string;
  thread: string;
  level: 'INFO' | 'WARN' | 'ERROR';
  logger: string;
  message: string;
  stackTrace?: string;
}

export interface ExecutionResult {
  httpStatus: number;
  statusText: string;
  responseBody: unknown;
  logEntry: LogbackEntry;
}

export const INITIAL_PRODUCTS: ProductItem[] = [
  { id: 1, sku: 'KB-75-PRO', name: 'Mechanical Keyboard 75%', price: 149.0, category: 'Peripherals' },
  { id: 2, sku: 'MS-ERG-02', name: 'Precision Wireless Mouse', price: 79.5, category: 'Peripherals' },
  { id: 3, sku: 'MON-27-4K', name: '27-Inch 4K Reference Monitor', price: 429.0, category: 'Displays' },
];

const POSITIVE_ID_REGEX = /^[1-9][0-9]{0,18}$/;
const SKU_REGEX = /^[A-Za-z0-9-]+$/;
const PRICE_REGEX = /^(0|[1-9][0-9]{0,9})(\.[0-9]{1,2})?$/;

export function sanitizeForLog(value: string | null | undefined): string {
  if (value === null || value === undefined) {
    return '<null>';
  }
  return value.replace(/[\r\n\t\x00-\x1F\x7F]/g, '_');
}

function formatLogbackTimestamp(date: Date): string {
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}.${pad(date.getMilliseconds(), 3)}`;
}

class MirrorInvalidInputError extends Error {
  constructor(
    public readonly errorCode: string,
    public readonly httpStatus: number,
    public readonly field: string,
    message: string
  ) {
    super(message);
  }
}

class MirrorProductNotFoundError extends Error {
  constructor(public readonly productId: number) {
    super(`Product not found for id: ${productId}`);
  }
}

function requireBaseSafety(value: string | undefined | null, fieldName: string, maxLength: number): string {
  if (value === null || value === undefined || value.trim().length === 0) {
    throw new MirrorInvalidInputError('INVALID_INPUT', 400, fieldName, `${fieldName} must not be null or blank.`);
  }
  if (value.includes('\r') || value.includes('\n')) {
    throw new MirrorInvalidInputError(
      'INVALID_INPUT',
      400,
      fieldName,
      `${fieldName} must not contain CR or LF line-break characters.`
    );
  }
  if (value.includes('<') || value.includes('>')) {
    throw new MirrorInvalidInputError(
      'INVALID_INPUT',
      400,
      fieldName,
      `${fieldName} must not contain HTML angle brackets (< or >).`
    );
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new MirrorInvalidInputError(
      'INVALID_INPUT',
      400,
      fieldName,
      `${fieldName} exceeds maximum length of ${maxLength} characters.`
    );
  }
  return trimmed;
}

function requireValidPositiveId(rawId: string, fieldName: string): number {
  const normalized = requireBaseSafety(rawId, fieldName, 19);
  if (!POSITIVE_ID_REGEX.test(normalized)) {
    throw new MirrorInvalidInputError(
      'INVALID_INPUT',
      400,
      fieldName,
      `${fieldName} must be a positive integer without leading zeros.`
    );
  }
  const parsed = Number(normalized);
  if (!Number.isSafeInteger(parsed)) {
    throw new MirrorInvalidInputError('INVALID_INPUT', 400, fieldName, `${fieldName} exceeds valid 64-bit integer range.`);
  }
  return parsed;
}

function requireValidSku(sku: string, fieldName: string): string {
  const normalized = requireBaseSafety(sku, fieldName, 32);
  if (!SKU_REGEX.test(normalized)) {
    throw new MirrorInvalidInputError(
      'INVALID_INPUT',
      400,
      fieldName,
      `${fieldName} must contain only letters, digits, or hyphens.`
    );
  }
  return normalized.toUpperCase();
}

function requireValidPrice(rawPrice: string, fieldName: string): number {
  const normalized = requireBaseSafety(rawPrice, fieldName, 15);
  if (!PRICE_REGEX.test(normalized)) {
    throw new MirrorInvalidInputError(
      'INVALID_INPUT',
      400,
      fieldName,
      `${fieldName} must be a valid decimal amount with up to 2 decimal places.`
    );
  }
  const num = Number(normalized);
  if (num <= 0) {
    throw new MirrorInvalidInputError('INVALID_INPUT', 400, fieldName, `${fieldName} must be greater than zero.`);
  }
  return Number(num.toFixed(2));
}

export function executeGetProduct(
  rawId: string,
  catalog: ProductItem[]
): ExecutionResult {
  const now = new Date();
  const path = `/api/products/${rawId}`;
  const safePath = sanitizeForLog(path);

  try {
    const id = requireValidPositiveId(rawId, 'id');
    const found = catalog.find((item) => item.id === id);
    if (!found) {
      throw new MirrorProductNotFoundError(id);
    }
    return {
      httpStatus: 200,
      statusText: '200 OK',
      responseBody: found,
      logEntry: {
        id: crypto.randomUUID(),
        timestamp: formatLogbackTimestamp(now),
        thread: 'http-nio-8080-exec-1',
        level: 'INFO',
        logger: 'c.e.c.controller.ProductController',
        message: `Fetched product id=${id} path=${safePath}`,
      },
    };
  } catch (err) {
    return mapToGlobalHandler(err, safePath, now);
  }
}

export function executeSearchProducts(
  rawQuery: string,
  catalog: ProductItem[]
): ExecutionResult {
  const now = new Date();
  const safePath = '/api/products/search';

  try {
    const validQuery = requireBaseSafety(rawQuery, 'q', 80);
    const lower = validQuery.toLowerCase();
    const matches = catalog.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        p.sku.toLowerCase().includes(lower) ||
        p.category.toLowerCase().includes(lower)
    );
    return {
      httpStatus: 200,
      statusText: '200 OK',
      responseBody: matches,
      logEntry: {
        id: crypto.randomUUID(),
        timestamp: formatLogbackTimestamp(now),
        thread: 'http-nio-8080-exec-2',
        level: 'INFO',
        logger: 'c.e.catalog.service.ProductService',
        message: `Searching catalog with sanitizedQuery='${sanitizeForLog(lower)}' matches=${matches.length}`,
      },
    };
  } catch (err) {
    return mapToGlobalHandler(err, safePath, now);
  }
}

export function executeCreateProduct(
  rawJson: string,
  catalog: ProductItem[]
): { result: ExecutionResult; created?: ProductItem } {
  const now = new Date();
  const safePath = '/api/products';

  try {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      const errorResponse: ApiErrorPayload = {
        status: 400,
        errorCode: 'MALFORMED_REQUEST',
        message: 'Malformed JSON request body.',
        path: safePath,
        timestamp: now.toISOString(),
      };
      return {
        result: {
          httpStatus: 400,
          statusText: '400 Bad Request',
          responseBody: errorResponse,
          logEntry: {
            id: crypto.randomUUID(),
            timestamp: formatLogbackTimestamp(now),
            thread: 'http-nio-8080-exec-3',
            level: 'WARN',
            logger: 'c.e.c.advice.GlobalExceptionHandler',
            message: `Malformed request payload at path=${safePath}: JSON parse error`,
          },
        },
      };
    }

    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new MirrorInvalidInputError('INVALID_INPUT', 400, 'request', 'Request body must be a JSON object.');
    }

    const body = parsed as Record<string, unknown>;
    const asString = (v: unknown) => (typeof v === 'string' ? v : v === null || v === undefined ? '' : String(v));

    const sku = requireValidSku(asString(body.sku), 'sku');
    const name = requireBaseSafety(asString(body.name), 'name', 100);
    const price = requireValidPrice(asString(body.price), 'price');
    const category = requireBaseSafety(asString(body.category), 'category', 50);

    if (catalog.some((p) => p.sku.toUpperCase() === sku)) {
      throw new MirrorInvalidInputError(
        'DUPLICATE_SKU',
        409,
        'sku',
        `A product with SKU '${sku}' already exists.`
      );
    }

    const nextId = catalog.reduce((max, p) => Math.max(max, p.id), 0) + 1;
    const created: ProductItem = { id: nextId, sku, name, price, category };

    return {
      created,
      result: {
        httpStatus: 201,
        statusText: '201 Created',
        responseBody: created,
        logEntry: {
          id: crypto.randomUUID(),
          timestamp: formatLogbackTimestamp(now),
          thread: 'http-nio-8080-exec-3',
          level: 'INFO',
          logger: 'c.e.catalog.service.ProductService',
          message: `Created product id=${created.id} sku=${sanitizeForLog(created.sku)}`,
        },
      },
    };
  } catch (err) {
    return { result: mapToGlobalHandler(err, safePath, now) };
  }
}

export function executeUnexpectedException(): ExecutionResult {
  const now = new Date();
  const safePath = '/api/products/1';
  const errorResponse: ApiErrorPayload = {
    status: 500,
    errorCode: 'INTERNAL_ERROR',
    message: 'An unexpected internal error occurred. Please try again later.',
    path: safePath,
    timestamp: now.toISOString(),
  };

  return {
    httpStatus: 500,
    statusText: '500 Internal Server Error',
    responseBody: errorResponse,
    logEntry: {
      id: crypto.randomUUID(),
      timestamp: formatLogbackTimestamp(now),
      thread: 'http-nio-8080-exec-4',
      level: 'ERROR',
      logger: 'c.e.c.advice.GlobalExceptionHandler',
      message: `Unhandled internal exception processing request path=${safePath}`,
      stackTrace: [
        'java.lang.RuntimeException: Simulated downstream repository timeout (jdbc:postgresql://internal:5432/catalog)',
        '\tat com.example.catalog.service.ProductService.findById(ProductService.java:42)',
        '\tat com.example.catalog.controller.ProductController.getProductById(ProductController.java:33)',
        '\tat org.springframework.web.servlet.FrameworkServlet.service(FrameworkServlet.java:885)',
      ].join('\n'),
    },
  };
}

function mapToGlobalHandler(err: unknown, safePath: string, now: Date): ExecutionResult {
  if (err instanceof MirrorProductNotFoundError) {
    const body: ApiErrorPayload = {
      status: 404,
      errorCode: 'PRODUCT_NOT_FOUND',
      message: err.message,
      path: safePath,
      timestamp: now.toISOString(),
    };
    return {
      httpStatus: 404,
      statusText: '404 Not Found',
      responseBody: body,
      logEntry: {
        id: crypto.randomUUID(),
        timestamp: formatLogbackTimestamp(now),
        thread: 'http-nio-8080-exec-1',
        level: 'WARN',
        logger: 'c.e.c.advice.GlobalExceptionHandler',
        message: `Resource not found: productId=${err.productId} path=${safePath}`,
      },
    };
  }

  if (err instanceof MirrorInvalidInputError) {
    const body: ApiErrorPayload = {
      status: err.httpStatus,
      errorCode: err.errorCode,
      message: err.message,
      path: safePath,
      timestamp: now.toISOString(),
    };
    return {
      httpStatus: err.httpStatus,
      statusText: err.httpStatus === 409 ? '409 Conflict' : '400 Bad Request',
      responseBody: body,
      logEntry: {
        id: crypto.randomUUID(),
        timestamp: formatLogbackTimestamp(now),
        thread: 'http-nio-8080-exec-2',
        level: 'WARN',
        logger: 'c.e.c.advice.GlobalExceptionHandler',
        message: `Input validation failed: field=${sanitizeForLog(err.field)} path=${safePath} reason=${sanitizeForLog(err.message)}`,
      },
    };
  }

  return executeUnexpectedException();
}
