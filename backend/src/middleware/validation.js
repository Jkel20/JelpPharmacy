import { body, param, query, validationResult } from 'express-validator';

// Handle validation errors
export const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

// User validation rules
export const validateUserRegistration = [
  body('firstName')
    .trim()
    .notEmpty()
    .withMessage('First name is required')
    .isLength({ max: 50 })
    .withMessage('First name cannot exceed 50 characters'),
  body('lastName')
    .trim()
    .notEmpty()
    .withMessage('Last name is required')
    .isLength({ max: 50 })
    .withMessage('Last name cannot exceed 50 characters'),
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('role')
    .optional()
    .isIn(['admin', 'pharmacist', 'cashier', 'customer'])
    .withMessage('Invalid role'),
  body('phone')
    .optional()
    .matches(/^[\+]?[1-9][\d]{0,15}$/)
    .withMessage('Please provide a valid phone number')
];

export const validateUserLogin = [
  body('email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid email'),
  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Product validation rules
export const validateProduct = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Product name is required')
    .isLength({ max: 100 })
    .withMessage('Product name cannot exceed 100 characters'),
  body('category')
    .isIn(['Prescription', 'Over-the-Counter', 'Supplements', 'Medical Devices', 'Personal Care', 'Baby Care', 'First Aid', 'Other'])
    .withMessage('Invalid category'),
  body('manufacturer')
    .trim()
    .notEmpty()
    .withMessage('Manufacturer is required'),
  body('batchNumber')
    .trim()
    .notEmpty()
    .withMessage('Batch number is required'),
  body('pricing.costPrice')
    .isFloat({ min: 0 })
    .withMessage('Cost price must be a positive number'),
  body('pricing.sellingPrice')
    .isFloat({ min: 0 })
    .withMessage('Selling price must be a positive number'),
  body('inventory.currentStock')
    .isInt({ min: 0 })
    .withMessage('Current stock must be a non-negative integer'),
  body('inventory.minimumStock')
    .isInt({ min: 0 })
    .withMessage('Minimum stock must be a non-negative integer'),
  body('dates.manufacturingDate')
    .isISO8601()
    .withMessage('Manufacturing date must be a valid date'),
  body('dates.expiryDate')
    .isISO8601()
    .withMessage('Expiry date must be a valid date')
    .custom((value, { req }) => {
      if (new Date(value) <= new Date(req.body.dates.manufacturingDate)) {
        throw new Error('Expiry date must be after manufacturing date');
      }
      return true;
    })
];

// Sale validation rules
export const validateSale = [
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one item is required'),
  body('items.*.product')
    .isMongoId()
    .withMessage('Valid product ID is required'),
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
  body('items.*.unitPrice')
    .isFloat({ min: 0 })
    .withMessage('Unit price must be a positive number'),
  body('payment.method')
    .isIn(['Cash', 'Card', 'Mobile Money', 'Bank Transfer', 'Insurance'])
    .withMessage('Invalid payment method'),
  body('payment.amountPaid')
    .isFloat({ min: 0 })
    .withMessage('Amount paid must be a positive number')
];

// Prescription validation rules
export const validatePrescription = [
  body('patient.name')
    .trim()
    .notEmpty()
    .withMessage('Patient name is required'),
  body('patient.age')
    .optional()
    .isInt({ min: 0, max: 150 })
    .withMessage('Age must be between 0 and 150'),
  body('doctor.name')
    .trim()
    .notEmpty()
    .withMessage('Doctor name is required'),
  body('doctor.licenseNumber')
    .trim()
    .notEmpty()
    .withMessage('Doctor license number is required'),
  body('items')
    .isArray({ min: 1 })
    .withMessage('At least one prescription item is required'),
  body('items.*.product')
    .isMongoId()
    .withMessage('Valid product ID is required'),
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be at least 1'),
  body('items.*.dosage.instructions')
    .trim()
    .notEmpty()
    .withMessage('Dosage instructions are required'),
  body('diagnosis')
    .trim()
    .notEmpty()
    .withMessage('Diagnosis is required'),
  body('expiryDate')
    .isISO8601()
    .withMessage('Expiry date must be a valid date')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Expiry date must be in the future');
      }
      return true;
    })
];

// Supplier validation rules
export const validateSupplier = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Supplier name is required')
    .isLength({ max: 100 })
    .withMessage('Supplier name cannot exceed 100 characters'),
  body('contactPerson.name')
    .trim()
    .notEmpty()
    .withMessage('Contact person name is required'),
  body('contactPerson.phone')
    .trim()
    .notEmpty()
    .withMessage('Contact phone is required'),
  body('contactPerson.email')
    .isEmail()
    .normalizeEmail()
    .withMessage('Please provide a valid contact email'),
  body('address.street')
    .trim()
    .notEmpty()
    .withMessage('Street address is required'),
  body('address.city')
    .trim()
    .notEmpty()
    .withMessage('City is required'),
  body('terms.paymentTerms')
    .optional()
    .isIn(['Cash on Delivery', 'Net 15', 'Net 30', 'Net 60', 'Net 90'])
    .withMessage('Invalid payment terms')
];

// Common validation rules
export const validateId = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ID format')
];

export const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
];
