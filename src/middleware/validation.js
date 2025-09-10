const Joi = require('joi');
const logger = require('../config/logger');

const schemas = {
  reward: Joi.object({
    userId: Joi.string().required().min(1).max(100),
    stockSymbol: Joi.string().required().uppercase().min(1).max(20),
    quantity: Joi.number().positive().precision(6).required(),
    reason: Joi.string().valid('onboarding', 'referral', 'trading_milestone', 'bonus', 'other').required(),
    rewardedAt: Joi.date().iso().optional(),
    idempotencyKey: Joi.string().optional().min(1).max(200)
  }),

  userId: Joi.object({
    userId: Joi.string().required().min(1).max(100)
  }),

  stockSymbol: Joi.object({
    stockSymbol: Joi.string().required().uppercase().min(1).max(20)
  }),

  refund: Joi.object({
    rewardId: Joi.string().required().min(1).max(200),
    reason: Joi.string().optional().min(1).max(500)
  }),

  priceUpdate: Joi.object({
    symbols: Joi.array().items(Joi.string().uppercase().min(1).max(20)).optional()
  })
};

const validate = (schemaName) => {
  return (req, res, next) => {
    const schema = schemas[schemaName];
    if (!schema) {
      logger.error(`Validation schema '${schemaName}' not found`);
      return res.status(500).json({
        success: false,
        message: 'Internal validation error'
      });
    }

    // Validate request body for POST/PUT requests
    let dataToValidate = req.body;
    
    // For GET requests with params, validate params
    if (req.method === 'GET' && Object.keys(req.params).length > 0) {
      dataToValidate = req.params;
    }

    const { error, value } = schema.validate(dataToValidate, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errorMessages = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      logger.warn(`Validation failed for ${schemaName}:`, errorMessages);

      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errorMessages
      });
    }

    // Replace request data with validated and sanitized data
    if (req.method === 'GET' && Object.keys(req.params).length > 0) {
      req.params = value;
    } else {
      req.body = value;
    }

    next();
  };
};

const validateQuery = (schema) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true
    });

    if (error) {
      const errorMessages = error.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message
      }));

      logger.warn('Query validation failed:', errorMessages);

      return res.status(400).json({
        success: false,
        message: 'Query validation failed',
        errors: errorMessages
      });
    }

    req.query = value;
    next();
  };
};

module.exports = {
  validate,
  validateQuery,
  schemas
};
