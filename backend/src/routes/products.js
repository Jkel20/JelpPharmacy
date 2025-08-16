import express from 'express';
import { Product } from '../models/index.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateProduct, validateId, validatePagination, handleValidationErrors } from '../middleware/validation.js';

const router = express.Router();

// Get all products with pagination and filtering
router.get('/', authenticate, validatePagination, handleValidationErrors, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      category,
      search,
      status,
      lowStock,
      expiring,
      sortBy = 'name',
      sortOrder = 'asc'
    } = req.query;

    // Build filter query
    const filter = { isActive: true };
    
    if (category) filter.category = category;
    if (status === 'low-stock') filter['inventory.currentStock'] = { $lte: { $expr: { $field: 'inventory.minimumStock' } } };
    if (status === 'out-of-stock') filter['inventory.currentStock'] = 0;
    
    // Search functionality
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { genericName: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { manufacturer: { $regex: search, $options: 'i' } }
      ];
    }

    // Expiring products filter
    if (expiring) {
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + 90); // Next 90 days
      filter['dates.expiryDate'] = { $lte: expiryDate };
    }

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: sortOptions,
      populate: 'supplier'
    };

    const products = await Product.paginate(filter, options);

    res.json({
      success: true,
      data: products
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch products',
      error: error.message
    });
  }
});

// Get single product by ID
router.get('/:id', authenticate, validateId, handleValidationErrors, async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('supplier');
    
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      data: { product }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch product',
      error: error.message
    });
  }
});

// Create new product
router.post('/', authenticate, requirePermission('pharmacist'), validateProduct, handleValidationErrors, async (req, res) => {
  try {
    const product = new Product(req.body);
    await product.save();

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: { product }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Product with this barcode already exists'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Failed to create product',
      error: error.message
    });
  }
});

// Update product
router.put('/:id', authenticate, requirePermission('pharmacist'), validateId, validateProduct, handleValidationErrors, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      message: 'Product updated successfully',
      data: { product }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update product',
      error: error.message
    });
  }
});

// Update product stock
router.patch('/:id/stock', authenticate, requirePermission('cashier'), validateId, handleValidationErrors, async (req, res) => {
  try {
    const { quantity, operation = 'set' } = req.body;

    if (typeof quantity !== 'number' || quantity < 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid quantity is required'
      });
    }

    const product = await Product.findById(req.params.id);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    // Update stock based on operation
    switch (operation) {
      case 'add':
        product.inventory.currentStock += quantity;
        break;
      case 'subtract':
        if (product.inventory.currentStock < quantity) {
          return res.status(400).json({
            success: false,
            message: 'Insufficient stock'
          });
        }
        product.inventory.currentStock -= quantity;
        break;
      case 'set':
      default:
        product.inventory.currentStock = quantity;
        break;
    }

    await product.save();

    res.json({
      success: true,
      message: 'Stock updated successfully',
      data: { 
        product: {
          id: product._id,
          name: product.name,
          currentStock: product.inventory.currentStock,
          stockStatus: product.stockStatus
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update stock',
      error: error.message
    });
  }
});

// Get low stock products
router.get('/alerts/low-stock', authenticate, async (req, res) => {
  try {
    const products = await Product.find({
      isActive: true,
      $expr: { $lte: ['$inventory.currentStock', '$inventory.minimumStock'] }
    }).select('name inventory.currentStock inventory.minimumStock stockStatus');

    res.json({
      success: true,
      data: { products, count: products.length }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch low stock products',
      error: error.message
    });
  }
});

// Get expiring products
router.get('/alerts/expiring', authenticate, async (req, res) => {
  try {
    const { days = 90 } = req.query;
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + parseInt(days));

    const products = await Product.find({
      isActive: true,
      'dates.expiryDate': { $lte: expiryDate }
    }).select('name dates.expiryDate expiryStatus inventory.currentStock');

    res.json({
      success: true,
      data: { products, count: products.length }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch expiring products',
      error: error.message
    });
  }
});

// Delete product (soft delete)
router.delete('/:id', authenticate, requirePermission('admin'), validateId, handleValidationErrors, async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found'
      });
    }

    res.json({
      success: true,
      message: 'Product deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete product',
      error: error.message
    });
  }
});

// Get product categories
router.get('/meta/categories', authenticate, async (req, res) => {
  try {
    const categories = await Product.distinct('category', { isActive: true });
    
    res.json({
      success: true,
      data: { categories }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch categories',
      error: error.message
    });
  }
});

export default router;
