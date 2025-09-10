const logger = require('../config/logger');

/**
 * Custom error classes for different types of API errors
 */

class APIError extends Error {
  constructor(message, statusCode = 500, code = 'API_ERROR') {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends APIError {
  constructor(message, details = []) {
    super(message, 400, 'VALIDATION_ERROR');
    this.details = details;
  }
}

class DuplicateError extends APIError {
  constructor(resource, value) {
    super(`Duplicate ${resource}: ${value}`, 409, 'DUPLICATE_ERROR');
    this.resource = resource;
    this.value = value;
  }
}

class NotFoundError extends APIError {
  constructor(resource, identifier = '') {
    const message = identifier 
      ? `${resource} not found: ${identifier}`
      : `${resource} not found`;
    super(message, 404, 'NOT_FOUND');
    this.resource = resource;
    this.identifier = identifier;
  }
}

class InsufficientFundsError extends APIError {
  constructor(available, required) {
    super(`Insufficient funds. Available: ${available}, Required: ${required}`, 400, 'INSUFFICIENT_FUNDS');
    this.available = available;
    this.required = required;
  }
}

class StockPriceError extends APIError {
  constructor(symbol, reason = 'Price unavailable') {
    super(`Stock price error for ${symbol}: ${reason}`, 503, 'STOCK_PRICE_ERROR');
    this.symbol = symbol;
    this.reason = reason;
  }
}

class LedgerError extends APIError {
  constructor(message, details = {}) {
    super(message, 500, 'LEDGER_ERROR');
    this.details = details;
  }
}

class ExternalServiceError extends APIError {
  constructor(service, message, originalError = null) {
    super(`External service error (${service}): ${message}`, 503, 'EXTERNAL_SERVICE_ERROR');
    this.service = service;
    this.originalError = originalError;
  }
}

/**
 * Utility functions for error handling
 */

class ErrorHandler {
  /**
   * Create a standardized error response
   */
  static createErrorResponse(error, includeStack = false) {
    const response = {
      success: false,
      message: error.message,
      error: error.code || 'UNKNOWN_ERROR',
      timestamp: new Date().toISOString()
    };

    // Add additional details for specific error types
    if (error.details) {
      response.details = error.details;
    }

    if (error.resource) {
      response.resource = error.resource;
    }

    if (error.identifier) {
      response.identifier = error.identifier;
    }

    if (includeStack && error.stack) {
      response.stack = error.stack;
    }

    return response;
  }

  /**
   * Handle async errors in Express routes
   */
  static asyncHandler(fn) {
    return (req, res, next) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }

  /**
   * Log error with context
   */
  static logError(error, context = {}) {
    logger.error('API Error occurred:', {
      message: error.message,
      code: error.code,
      statusCode: error.statusCode,
      stack: error.stack,
      isOperational: error.isOperational,
      context
    });
  }

  /**
   * Handle database errors
   */
  static handleDatabaseError(error) {
    if (error.code === 11000) {
      // MongoDB duplicate key error
      const field = Object.keys(error.keyValue)[0];
      const value = error.keyValue[field];
      return new DuplicateError(field, value);
    }

    if (error.name === 'ValidationError') {
      const details = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message,
        value: err.value
      }));
      return new ValidationError('Database validation failed', details);
    }

    if (error.name === 'CastError') {
      return new ValidationError(`Invalid ${error.path}: ${error.value}`);
    }

    // Return generic database error
    return new APIError('Database operation failed', 500, 'DATABASE_ERROR');
  }

  /**
   * Handle external API errors
   */
  static handleExternalAPIError(service, error) {
    if (error.response) {
      // HTTP error response
      const status = error.response.status;
      const message = error.response.data?.message || error.message;
      return new ExternalServiceError(service, `HTTP ${status}: ${message}`, error);
    }

    if (error.request) {
      // Network error
      return new ExternalServiceError(service, 'Network error - no response received', error);
    }

    // Other error
    return new ExternalServiceError(service, error.message, error);
  }

  /**
   * Handle rate limiting errors
   */
  static handleRateLimitError(retryAfter = null) {
    const message = retryAfter 
      ? `Rate limit exceeded. Retry after ${retryAfter} seconds`
      : 'Rate limit exceeded';
    
    const error = new APIError(message, 429, 'RATE_LIMIT_EXCEEDED');
    if (retryAfter) {
      error.retryAfter = retryAfter;
    }
    return error;
  }

  /**
   * Validate required fields
   */
  static validateRequiredFields(data, requiredFields) {
    const missingFields = [];
    
    for (const field of requiredFields) {
      if (data[field] === undefined || data[field] === null || data[field] === '') {
        missingFields.push(field);
      }
    }

    if (missingFields.length > 0) {
      throw new ValidationError(
        `Missing required fields: ${missingFields.join(', ')}`,
        missingFields.map(field => ({
          field,
          message: 'Field is required'
        }))
      );
    }
  }

  /**
   * Validate numeric ranges
   */
  static validateNumericRange(value, fieldName, min = null, max = null) {
    if (typeof value !== 'number' || isNaN(value)) {
      throw new ValidationError(`${fieldName} must be a valid number`);
    }

    if (min !== null && value < min) {
      throw new ValidationError(`${fieldName} must be at least ${min}`);
    }

    if (max !== null && value > max) {
      throw new ValidationError(`${fieldName} must be at most ${max}`);
    }
  }

  /**
   * Create timeout error
   */
  static createTimeoutError(operation, timeout) {
    return new APIError(
      `Operation timed out: ${operation} (${timeout}ms)`,
      408,
      'TIMEOUT_ERROR'
    );
  }
}

module.exports = {
  APIError,
  ValidationError,
  DuplicateError,
  NotFoundError,
  InsufficientFundsError,
  StockPriceError,
  LedgerError,
  ExternalServiceError,
  ErrorHandler
};
