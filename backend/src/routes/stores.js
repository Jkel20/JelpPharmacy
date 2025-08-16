import express from 'express';
import { Store, User } from '../models/index.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { body, validationResult } from 'express-validator';

const router = express.Router();

// Validation middleware
const validateStore = [
  body('name').notEmpty().withMessage('Store name is required').trim(),
  body('code').optional().isLength({ max: 10 }).withMessage('Store code cannot exceed 10 characters'),
  body('address.city').optional().trim(),
  body('address.region').optional().trim(),
  body('contact.phone').optional().isMobilePhone().withMessage('Invalid phone number'),
  body('contact.email').optional().isEmail().withMessage('Invalid email address'),
];

const handleValidationErrors = (req, res, next) => {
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

// Get all stores
router.get('/', authenticate, authorize(['admin', 'pharmacist']), async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search = '',
      status = '',
      region = '',
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    const query = {};

    // Search filter
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { 'address.city': { $regex: search, $options: 'i' } }
      ];
    }

    // Status filter
    if (status) {
      query.status = status;
    }

    // Region filter
    if (region) {
      query['address.region'] = { $regex: region, $options: 'i' };
    }

    // Only show active stores unless admin
    if (req.user.role !== 'admin') {
      query.isActive = true;
    }

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: { [sortBy]: sortOrder === 'desc' ? -1 : 1 },
      populate: [
        { path: 'createdBy', select: 'firstName lastName email' },
        { path: 'usersCount' }
      ]
    };

    const stores = await Store.paginate(query, options);

    res.status(200).json({
      success: true,
      data: stores
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch stores',
      error: error.message
    });
  }
});

// Get store by ID
router.get('/:id', authenticate, async (req, res) => {
  try {
    const store = await Store.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email')
      .populate('usersCount');

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    // Check if user can access this store
    if (req.user.role !== 'admin' && req.user.store && req.user.store.toString() !== store._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this store'
      });
    }

    res.status(200).json({
      success: true,
      data: store
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch store',
      error: error.message
    });
  }
});

// Create new store
router.post('/', authenticate, authorize(['admin']), validateStore, handleValidationErrors, async (req, res) => {
  try {
    const storeData = {
      ...req.body,
      createdBy: req.user._id
    };

    const store = new Store(storeData);
    await store.save();

    res.status(201).json({
      success: true,
      message: 'Store created successfully',
      data: store
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Store code already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create store',
      error: error.message
    });
  }
});

// Update store
router.put('/:id', authenticate, authorize(['admin']), validateStore, handleValidationErrors, async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    Object.assign(store, req.body);
    await store.save();

    res.status(200).json({
      success: true,
      message: 'Store updated successfully',
      data: store
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Store code already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to update store',
      error: error.message
    });
  }
});

// Toggle store status
router.patch('/:id/toggle-status', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    store.isActive = !store.isActive;
    await store.save();

    res.status(200).json({
      success: true,
      message: `Store ${store.isActive ? 'activated' : 'deactivated'} successfully`,
      data: store
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to toggle store status',
      error: error.message
    });
  }
});

// Update store settings
router.patch('/:id/settings', authenticate, authorize(['admin', 'pharmacist']), async (req, res) => {
  try {
    const { currency, taxRate, receiptPrefix } = req.body;
    
    const store = await Store.findById(req.params.id);

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    // Check if user can modify this store
    if (req.user.role !== 'admin' && req.user.store && req.user.store.toString() !== store._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to modify this store'
      });
    }

    if (currency) store.settings.currency = currency;
    if (taxRate !== undefined) store.settings.taxRate = taxRate;
    if (receiptPrefix) store.settings.receiptPrefix = receiptPrefix;

    await store.save();

    res.status(200).json({
      success: true,
      message: 'Store settings updated successfully',
      data: store
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update store settings',
      error: error.message
    });
  }
});

// Get store statistics
router.get('/:id/statistics', authenticate, async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    // Check if user can access this store
    if (req.user.role !== 'admin' && req.user.store && req.user.store.toString() !== store._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this store'
      });
    }

    // Get store statistics
    const [usersCount, productsCount, salesCount] = await Promise.all([
      User.countDocuments({ store: store._id, isActive: true }),
      // You would add Product.countDocuments({ store: store._id }) if products are store-specific
      0, // Placeholder for products count
      // You would add Sale.countDocuments({ store: store._id }) if sales are store-specific
      0  // Placeholder for sales count
    ]);

    const statistics = {
      users: usersCount,
      products: productsCount,
      sales: salesCount,
      receiptCounter: store.settings.receiptCounter
    };

    res.status(200).json({
      success: true,
      data: statistics
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch store statistics',
      error: error.message
    });
  }
});

// Get stores by region
router.get('/region/:region', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const stores = await Store.findByRegion(req.params.region);

    res.status(200).json({
      success: true,
      data: stores
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch stores by region',
      error: error.message
    });
  }
});

// Generate receipt number
router.post('/:id/generate-receipt', authenticate, async (req, res) => {
  try {
    const store = await Store.findById(req.params.id);

    if (!store) {
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    // Check if user can access this store
    if (req.user.role !== 'admin' && req.user.store && req.user.store.toString() !== store._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Access denied to this store'
      });
    }

    const receiptNumber = store.generateReceiptNumber();
    await store.save();

    res.status(200).json({
      success: true,
      data: { receiptNumber }
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to generate receipt number',
      error: error.message
    });
  }
});

export default router;
