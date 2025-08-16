// API Configuration
const API_CONFIG = {
    BASE_URL: process.env.NODE_ENV === 'production' 
        ? window.location.origin + '/api'
        : 'http://localhost:3000/api',
    TIMEOUT: 10000,
    RETRY_ATTEMPTS: 3
};

// Application Configuration
const APP_CONFIG = {
    APP_NAME: 'Pharmacy Management System',
    VERSION: '1.0.0',
    PAGINATION_LIMIT: 10,
    CURRENCY_SYMBOL: '₵',
    DATE_FORMAT: 'DD/MM/YYYY',
    DATETIME_FORMAT: 'DD/MM/YYYY HH:mm'
};

// User Roles and Permissions
const USER_ROLES = {
    ADMIN: 'admin',
    PHARMACIST: 'pharmacist',
    CASHIER: 'cashier',
    CUSTOMER: 'customer'
};

const PERMISSIONS = {
    [USER_ROLES.ADMIN]: ['*'],
    [USER_ROLES.PHARMACIST]: [
        'products:read', 'products:write', 'products:delete',
        'prescriptions:read', 'prescriptions:write', 'prescriptions:verify',
        'sales:read', 'sales:write',
        'suppliers:read', 'suppliers:write',
        'reports:read', 'reports:financial'
    ],
    [USER_ROLES.CASHIER]: [
        'products:read',
        'sales:read', 'sales:write',
        'prescriptions:read', 'prescriptions:dispense'
    ],
    [USER_ROLES.CUSTOMER]: [
        'prescriptions:read'
    ]
};

// Product Categories
const PRODUCT_CATEGORIES = [
    'Prescription',
    'Over-the-Counter',
    'Supplements',
    'Medical Devices',
    'Personal Care',
    'Baby Care',
    'First Aid',
    'Other'
];

// Payment methods
const PAYMENT_METHODS = {
  CASH: 'cash',
  CARD: 'card',
  MOBILE_MONEY: 'mobile_money',
  BANK_TRANSFER: 'bank_transfer',
  INSURANCE: 'insurance'
};

// Currency settings
const CURRENCY = {
  CODE: 'GHS',
  SYMBOL: '₵',
  NAME: 'Ghana Cedis'
};

// Status Options
const STATUSES = {
    SALE: ['Completed', 'Pending', 'Cancelled', 'Refunded'],
    PRESCRIPTION: ['Active', 'Partially Filled', 'Completed', 'Expired', 'Cancelled'],
    VERIFICATION: ['Pending', 'Verified', 'Rejected'],
    SUPPLIER: ['Active', 'Inactive', 'Suspended', 'Blacklisted'],
    STOCK: ['In Stock', 'Low Stock', 'Out of Stock'],
    EXPIRY: ['Good', 'Near Expiry', 'Expiring Soon', 'Expired']
};

// Export configuration
window.API_CONFIG = API_CONFIG;
window.USER_ROLES = USER_ROLES;
window.PERMISSIONS = PERMISSIONS;
window.PRODUCT_CATEGORIES = PRODUCT_CATEGORIES;
window.PAYMENT_METHODS = PAYMENT_METHODS;
window.CURRENCY = CURRENCY;
window.STATUSES = STATUSES;
