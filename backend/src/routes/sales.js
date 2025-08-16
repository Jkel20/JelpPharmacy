import express from 'express';
import { Sale, Product } from '../models/index.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateSale, validateId, validatePagination, handleValidationErrors } from '../middleware/validation.js';

const router = express.Router();

// Get all sales with pagination and filtering
router.get('/', authenticate, validatePagination, handleValidationErrors, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      startDate,
      endDate,
      cashier,
      customer,
      paymentMethod,
      status,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter query
    const filter = {};
    
    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) filter.createdAt.$lte = new Date(endDate);
    }
    
    if (cashier) filter.cashier = cashier;
    if (customer) filter.customer = customer;
    if (paymentMethod) filter['payment.method'] = paymentMethod;
    if (status) filter.status = status;

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: sortOptions,
      populate: [
        { path: 'cashier', select: 'firstName lastName fullName' },
        { path: 'customer', select: 'firstName lastName fullName phone' },
        { path: 'items.product', select: 'name genericName' }
      ]
    };

    const sales = await Sale.paginate(filter, options);

    res.json({
      success: true,
      data: sales
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sales',
      error: error.message
    });
  }
});

// Get single sale by ID
router.get('/:id', authenticate, validateId, handleValidationErrors, async (req, res) => {
  try {
    const sale = await Sale.findById(req.params.id)
      .populate('cashier', 'firstName lastName fullName')
      .populate('customer', 'firstName lastName fullName phone email')
      .populate('items.product', 'name genericName brand')
      .populate('prescription');
    
    if (!sale) {
      return res.status(404).json({
        success: false,
        message: 'Sale not found'
      });
    }

    res.json({
      success: true,
      data: { sale }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sale',
      error: error.message
    });
  }
});

// Create new sale
router.post('/', authenticate, requirePermission('cashier'), validateSale, handleValidationErrors, async (req, res) => {
  try {
    const { items, customer, customerInfo, prescription, payment, totals, notes } = req.body;

    // Validate and prepare sale items
    const saleItems = [];
    let calculatedSubtotal = 0;

    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product not found: ${item.product}`
        });
      }

      // Check stock availability
      if (product.inventory.currentStock < item.quantity) {
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for ${product.name}. Available: ${product.inventory.currentStock}`
        });
      }

      const totalPrice = item.quantity * item.unitPrice;
      calculatedSubtotal += totalPrice;

      saleItems.push({
        product: product._id,
        productName: product.name,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        totalPrice,
        discount: item.discount || 0,
        batchNumber: product.batchNumber
      });

      // Update product stock
      product.inventory.currentStock -= item.quantity;
      await product.save();
    }

    // Create sale
    const sale = new Sale({
      items: saleItems,
      customer,
      customerInfo,
      cashier: req.user._id,
      prescription,
      totals: {
        subtotal: calculatedSubtotal,
        discount: totals?.discount || 0,
        tax: totals?.tax || 0,
        total: calculatedSubtotal - (totals?.discount || 0) + (totals?.tax || 0)
      },
      payment,
      notes
    });

    await sale.save();

    // Populate the created sale
    await sale.populate([
      { path: 'cashier', select: 'firstName lastName fullName' },
      { path: 'customer', select: 'firstName lastName fullName phone' },
      { path: 'items.product', select: 'name genericName' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Sale created successfully',
      data: { sale }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create sale',
      error: error.message
    });
  }
});

// Update sale status
router.patch('/:id/status', authenticate, requirePermission('pharmacist'), validateId, handleValidationErrors, async (req, res) => {
  try {
    const { status, reason } = req.body;

    if (!['Completed', 'Pending', 'Cancelled', 'Refunded'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    const sale = await Sale.findById(req.params.id);
    if (!sale) {
      return res.status(404).json({
        success: false,
        message: 'Sale not found'
      });
    }

    // Handle refund logic
    if (status === 'Refunded' && sale.status !== 'Refunded') {
      // Restore stock for refunded items
      for (const item of sale.items) {
        const product = await Product.findById(item.product);
        if (product) {
          product.inventory.currentStock += item.quantity;
          await product.save();
        }
      }

      sale.refundInfo = {
        refundedAt: new Date(),
        refundedBy: req.user._id,
        reason,
        amount: sale.totals.total
      };
    }

    sale.status = status;
    await sale.save();

    res.json({
      success: true,
      message: `Sale ${status.toLowerCase()} successfully`,
      data: { sale }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update sale status',
      error: error.message
    });
  }
});

// Get sales summary/statistics
router.get('/reports/summary', authenticate, async (req, res) => {
  try {
    const { startDate, endDate, cashier } = req.query;

    // Build match criteria
    const matchCriteria = { status: 'Completed' };
    
    if (startDate || endDate) {
      matchCriteria.createdAt = {};
      if (startDate) matchCriteria.createdAt.$gte = new Date(startDate);
      if (endDate) matchCriteria.createdAt.$lte = new Date(endDate);
    }
    
    if (cashier) matchCriteria.cashier = cashier;

    const summary = await Sale.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: null,
          totalSales: { $sum: 1 },
          totalRevenue: { $sum: '$totals.total' },
          totalDiscount: { $sum: '$totals.discount' },
          averageSale: { $avg: '$totals.total' },
          paymentMethods: {
            $push: '$payment.method'
          }
        }
      },
      {
        $project: {
          _id: 0,
          totalSales: 1,
          totalRevenue: { $round: ['$totalRevenue', 2] },
          totalDiscount: { $round: ['$totalDiscount', 2] },
          averageSale: { $round: ['$averageSale', 2] },
          paymentMethods: 1
        }
      }
    ]);

    // Payment method breakdown
    const paymentBreakdown = await Sale.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: '$payment.method',
          count: { $sum: 1 },
          total: { $sum: '$totals.total' }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        summary: summary[0] || {
          totalSales: 0,
          totalRevenue: 0,
          totalDiscount: 0,
          averageSale: 0
        },
        paymentBreakdown
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sales summary',
      error: error.message
    });
  }
});

// Get daily sales report
router.get('/reports/daily', authenticate, async (req, res) => {
  try {
    const { date = new Date().toISOString().split('T')[0] } = req.query;
    
    const startDate = new Date(date);
    const endDate = new Date(date);
    endDate.setDate(endDate.getDate() + 1);

    const dailyReport = await Sale.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate, $lt: endDate },
          status: 'Completed'
        }
      },
      {
        $group: {
          _id: { $hour: '$createdAt' },
          salesCount: { $sum: 1 },
          revenue: { $sum: '$totals.total' }
        }
      },
      {
        $sort: { '_id': 1 }
      }
    ]);

    res.json({
      success: true,
      data: { dailyReport, date }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch daily sales report',
      error: error.message
    });
  }
});

// Get top selling products
router.get('/reports/top-products', authenticate, async (req, res) => {
  try {
    const { limit = 10, startDate, endDate } = req.query;

    const matchCriteria = { status: 'Completed' };
    if (startDate || endDate) {
      matchCriteria.createdAt = {};
      if (startDate) matchCriteria.createdAt.$gte = new Date(startDate);
      if (endDate) matchCriteria.createdAt.$lte = new Date(endDate);
    }

    const topProducts = await Sale.aggregate([
      { $match: matchCriteria },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          productName: { $first: '$items.productName' },
          totalQuantity: { $sum: '$items.quantity' },
          totalRevenue: { $sum: '$items.totalPrice' },
          salesCount: { $sum: 1 }
        }
      },
      { $sort: { totalQuantity: -1 } },
      { $limit: parseInt(limit) }
    ]);

    res.json({
      success: true,
      data: { topProducts }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch top products report',
      error: error.message
    });
  }
});

export default router;
