import pomXml from '@/pom.xml?raw';
import readmeMd from '@/README.md?raw';
import applicationYml from '@/src/main/resources/application.yml?raw';
import logbackXml from '@/src/main/resources/logback-spring.xml?raw';
import catalogApplicationJava from '@/src/main/java/com/example/catalog/CatalogApplication.java?raw';
import globalExceptionHandlerJava from '@/src/main/java/com/example/catalog/advice/GlobalExceptionHandler.java?raw';
import productControllerJava from '@/src/main/java/com/example/catalog/controller/ProductController.java?raw';
import productServiceJava from '@/src/main/java/com/example/catalog/service/ProductService.java?raw';
import inputValidatorJava from '@/src/main/java/com/example/catalog/validation/InputValidator.java?raw';
import apiErrorResponseJava from '@/src/main/java/com/example/catalog/exception/ApiErrorResponse.java?raw';
import errorCodeJava from '@/src/main/java/com/example/catalog/exception/ErrorCode.java?raw';
import invalidInputExceptionJava from '@/src/main/java/com/example/catalog/exception/InvalidInputException.java?raw';
import productNotFoundExceptionJava from '@/src/main/java/com/example/catalog/exception/ProductNotFoundException.java?raw';
import productJava from '@/src/main/java/com/example/catalog/model/Product.java?raw';
import createProductRequestJava from '@/src/main/java/com/example/catalog/model/CreateProductRequest.java?raw';
import productControllerTestJava from '@/src/test/java/com/example/catalog/controller/ProductControllerTest.java?raw';
import inputValidatorTestJava from '@/src/test/java/com/example/catalog/validation/InputValidatorTest.java?raw';

export interface ProjectFile {
  path: string;
  label: string;
  group: 'Build & Docs' | 'Advice & Validation' | 'Controller & Service' | 'Domain & Exceptions' | 'Resources' | 'Automated Tests';
  language: 'java' | 'xml' | 'yaml' | 'markdown';
  content: string;
}

export const PROJECT_FILES: ProjectFile[] = [
  {
    path: 'src/main/java/com/example/catalog/advice/GlobalExceptionHandler.java',
    label: 'GlobalExceptionHandler.java',
    group: 'Advice & Validation',
    language: 'java',
    content: globalExceptionHandlerJava,
  },
  {
    path: 'src/main/java/com/example/catalog/validation/InputValidator.java',
    label: 'InputValidator.java',
    group: 'Advice & Validation',
    language: 'java',
    content: inputValidatorJava,
  },
  {
    path: 'src/main/java/com/example/catalog/controller/ProductController.java',
    label: 'ProductController.java',
    group: 'Controller & Service',
    language: 'java',
    content: productControllerJava,
  },
  {
    path: 'src/main/java/com/example/catalog/service/ProductService.java',
    label: 'ProductService.java',
    group: 'Controller & Service',
    language: 'java',
    content: productServiceJava,
  },
  {
    path: 'src/main/java/com/example/catalog/CatalogApplication.java',
    label: 'CatalogApplication.java',
    group: 'Controller & Service',
    language: 'java',
    content: catalogApplicationJava,
  },
  {
    path: 'src/main/java/com/example/catalog/exception/ApiErrorResponse.java',
    label: 'ApiErrorResponse.java',
    group: 'Domain & Exceptions',
    language: 'java',
    content: apiErrorResponseJava,
  },
  {
    path: 'src/main/java/com/example/catalog/exception/ErrorCode.java',
    label: 'ErrorCode.java',
    group: 'Domain & Exceptions',
    language: 'java',
    content: errorCodeJava,
  },
  {
    path: 'src/main/java/com/example/catalog/exception/InvalidInputException.java',
    label: 'InvalidInputException.java',
    group: 'Domain & Exceptions',
    language: 'java',
    content: invalidInputExceptionJava,
  },
  {
    path: 'src/main/java/com/example/catalog/exception/ProductNotFoundException.java',
    label: 'ProductNotFoundException.java',
    group: 'Domain & Exceptions',
    language: 'java',
    content: productNotFoundExceptionJava,
  },
  {
    path: 'src/main/java/com/example/catalog/model/Product.java',
    label: 'Product.java',
    group: 'Domain & Exceptions',
    language: 'java',
    content: productJava,
  },
  {
    path: 'src/main/java/com/example/catalog/model/CreateProductRequest.java',
    label: 'CreateProductRequest.java',
    group: 'Domain & Exceptions',
    language: 'java',
    content: createProductRequestJava,
  },
  {
    path: 'src/main/resources/logback-spring.xml',
    label: 'logback-spring.xml',
    group: 'Resources',
    language: 'xml',
    content: logbackXml,
  },
  {
    path: 'src/main/resources/application.yml',
    label: 'application.yml',
    group: 'Resources',
    language: 'yaml',
    content: applicationYml,
  },
  {
    path: 'src/test/java/com/example/catalog/controller/ProductControllerTest.java',
    label: 'ProductControllerTest.java',
    group: 'Automated Tests',
    language: 'java',
    content: productControllerTestJava,
  },
  {
    path: 'src/test/java/com/example/catalog/validation/InputValidatorTest.java',
    label: 'InputValidatorTest.java',
    group: 'Automated Tests',
    language: 'java',
    content: inputValidatorTestJava,
  },
  {
    path: 'pom.xml',
    label: 'pom.xml',
    group: 'Build & Docs',
    language: 'xml',
    content: pomXml,
  },
  {
    path: 'README.md',
    label: 'README.md',
    group: 'Build & Docs',
    language: 'markdown',
    content: readmeMd,
  },
];
