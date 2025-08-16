import express from 'express';
import { Sale, Product, Prescription, User, Supplier } from '../models/index.js';
import { authenticate, requirePermission } from '../middleware/auth.js';

const router = express.Router();

// Dashboard overview statistics
router.get('/dashboard', authenticate, async (req, res) => {
  try {
    const today = new Date();
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const startOfYear = new Date(today.getFullYear(), 0, 1);

    // Today's sales
    const todaySales = await Sale.aggregate([
      {
        $match: {
          createdAt: { $gte: startOfDay },
          status: 'Completed'
        }
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          revenue: { $sum: '$totals.total' }
        }
      }
    ]);

    // Monthly sales
    const monthlySales = await Sale.aggregate([
      {
        $match: {
          createdAt: { $gte: startOfMonth },
          status: 'Completed'
        }
      },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          revenue: { $sum: '$totals.total' }
        }
      }
    ]);

    // Product statistics
    const productStats = await Product.aggregate([
      {
        $group: {
          _id: null,
          totalProducts: { $sum: 1 },
          lowStockProducts: {
            $sum: {
              $cond: [
                { $lte: ['$inventory.currentStock', '$inventory.minimumStock'] },
                1,
                0
              ]
            }
          },
          outOfStockProducts: {
            $sum: {
              $cond: [{ $eq: ['$inventory.currentStock', 0] }, 1, 0]
            }
          }
        }
      }
    ]);

    // Expiring products (next 30 days)
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    
    const expiringProducts = await Product.countDocuments({
      'dates.expiryDate': { $lte: thirtyDaysFromNow },
      isActive: true
    });

    // Prescription statistics
    const prescriptionStats = await Prescription.aggregate([
      {
        $group: {
          _id: null,
          totalPrescriptions: { $sum: 1 },
          pendingVerification: {
            $sum: { $cond: [{ $eq: ['$verificationStatus', 'Pending'] }, 1, 0] }
          },
          activePrescriptions: {
            $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] }
          }
        }
      }
    ]);

    // User statistics
    const userStats = await User.aggregate([
      {
        $group: {
          _id: null,
          totalUsers: { $sum: 1 },
          activeUsers: {
            $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
          }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        sales: {
          today: todaySales[0] || { count: 0, revenue: 0 },
          monthly: monthlySales[0] || { count: 0, revenue: 0 }
        },
        products: productStats[0] || {
          totalProducts: 0,
          lowStockProducts: 0,
          outOfStockProducts: 0
        },
        expiringProducts,
        prescriptions: prescriptionStats[0] || {
          totalPrescriptions: 0,
          pendingVerification: 0,
          activePrescriptions: 0
        },
        users: userStats[0] || {
          totalUsers: 0,
          activeUsers: 0
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard data',
      error: error.message
    });
  }
});

// Sales analytics
router.get('/sales-analytics', authenticate, async (req, res) => {
  try {
    const { period = 'monthly', year = new Date().getFullYear() } = req.query;

    let groupBy, matchDate;
    const startDate = new Date(year, 0, 1);
    const endDate = new Date(year, 11, 31, 23, 59, 59);

    if (period === 'daily') {
      groupBy = {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' },
        day: { $dayOfMonth: '$createdAt' }
      };
    } else if (period === 'weekly') {
      groupBy = {
        year: { $year: '$createdAt' },
        week: { $week: '$createdAt' }
      };
    } else {
      groupBy = {
        year: { $year: '$createdAt' },
        month: { $month: '$createdAt' }
      };
    }

    const salesData = await Sale.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate, $lte: endDate },
          status: 'Completed'
        }
      },
      {
        $group: {
          _id: groupBy,
          totalSales: { $sum: 1 },
          totalRevenue: { $sum: '$totals.total' },
          averageOrderValue: { $avg: '$totals.total' }
        }
      },
      { $sort: { '_id.year': 1, '_id.month': 1, '_id.day': 1, '_id.week': 1 } }
    ]);

    res.json({
      success: true,
      data: { salesData, period, year }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch sales analytics',
      error: error.message
    });
  }
});

// Inventory report
router.get('/inventory', authenticate, async (req, res) => {
  try {
    const { category, status } = req.query;

    const filter = { isActive: true };
    if (category) filter.category = category;

    let products = await Product.find(filter)
      .select('name category inventory.currentStock inventory.minimumStock dates.expiryDate pricing.sellingPrice stockStatus expiryStatus')
      .sort({ name: 1 });

    // Filter by status if specified
    if (status) {
      products = products.filter(product => {
        if (status === 'low-stock') return product.stockStatus === 'Low Stock';
        if (status === 'out-of-stock') return product.stockStatus === 'Out of Stock';
        if (status === 'expiring') return product.expiryStatus === 'Expiring Soon';
        if (status === 'expired') return product.expiryStatus === 'Expired';
        return true;
      });
    }

    // Calculate inventory value
    const totalValue = products.reduce((sum, product) => {
      return sum + (product.inventory.currentStock * product.pricing.sellingPrice);
    }, 0);

    // Category breakdown
    const categoryBreakdown = await Product.aggregate([
      { $match: filter },
      {
        $group: {
          _id: '$category',
          count: { $sum: 1 },
          totalStock: { $sum: '$inventory.currentStock' },
          value: {
            $sum: {
              $multiply: ['$inventory.currentStock', '$pricing.sellingPrice']
            }
          }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        products,
        summary: {
          totalProducts: products.length,
          totalValue: Math.round(totalValue * 100) / 100
        },
        categoryBreakdown
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch inventory report',
      error: error.message
    });
  }
});

// Financial report
router.get('/financial', authenticate, requirePermission('pharmacist'), async (req, res) => {
  try {
    const { startDate, endDate, period = 'monthly' } = req.query;

    const matchCriteria = { status: 'Completed' };
    if (startDate || endDate) {
      matchCriteria.createdAt = {};
      if (startDate) matchCriteria.createdAt.$gte = new Date(startDate);
      if (endDate) matchCriteria.createdAt.$lte = new Date(endDate);
    }

    // Revenue and profit analysis
    const financialData = await Sale.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$totals.total' },
          totalDiscount: { $sum: '$totals.discount' },
          totalTax: { $sum: '$totals.tax' },
          totalTransactions: { $sum: 1 },
          averageTransaction: { $avg: '$totals.total' }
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

    // Top selling products by revenue
    const topProducts = await Sale.aggregate([
      { $match: matchCriteria },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          productName: { $first: '$items.productName' },
          totalQuantity: { $sum: '$items.quantity' },
          totalRevenue: { $sum: '$items.totalPrice' }
        }
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      success: true,
      data: {
        summary: financialData[0] || {
          totalRevenue: 0,
          totalDiscount: 0,
          totalTax: 0,
          totalTransactions: 0,
          averageTransaction: 0
        },
        paymentBreakdown,
        topProducts
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch financial report',
      error: error.message
    });
  }
});

// Prescription analytics
router.get('/prescriptions', authenticate, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const matchCriteria = {};
    if (startDate || endDate) {
      matchCriteria.prescriptionDate = {};
      if (startDate) matchCriteria.prescriptionDate.$gte = new Date(startDate);
      if (endDate) matchCriteria.prescriptionDate.$lte = new Date(endDate);
    }

    // Prescription statistics
    const prescriptionStats = await Prescription.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: null,
          totalPrescriptions: { $sum: 1 },
          verified: {
            $sum: { $cond: [{ $eq: ['$verificationStatus', 'Verified'] }, 1, 0] }
          },
          pending: {
            $sum: { $cond: [{ $eq: ['$verificationStatus', 'Pending'] }, 1, 0] }
          },
          rejected: {
            $sum: { $cond: [{ $eq: ['$verificationStatus', 'Rejected'] }, 1, 0] }
          },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] }
          }
        }
      }
    ]);

    // Most prescribed medications
    const topMedications = await Prescription.aggregate([
      { $match: matchCriteria },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          productName: { $first: '$items.productName' },
          prescriptionCount: { $sum: 1 },
          totalQuantity: { $sum: '$items.quantity' }
        }
      },
      { $sort: { prescriptionCount: -1 } },
      { $limit: 10 }
    ]);

    // Doctor activity
    const doctorActivity = await Prescription.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: '$doctor.name',
          prescriptionCount: { $sum: 1 },
          licenseNumber: { $first: '$doctor.licenseNumber' }
        }
      },
      { $sort: { prescriptionCount: -1 } },
      { $limit: 10 }
    ]);

    res.json({
      success: true,
      data: {
        statistics: prescriptionStats[0] || {
          totalPrescriptions: 0,
          verified: 0,
          pending: 0,
          rejected: 0,
          completed: 0
        },
        topMedications,
        doctorActivity
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch prescription analytics',
      error: error.message
    });
  }
});

// Export data for external reporting
router.get('/export/:type', authenticate, requirePermission('admin'), async (req, res) => {
  try {
    const { type } = req.params;
    const { startDate, endDate, format = 'json' } = req.query;

    let data;
    const dateFilter = {};
    if (startDate || endDate) {
      dateFilter.createdAt = {};
      if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
      if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
    }

    switch (type) {
      case 'sales':
        data = await Sale.find(dateFilter)
          .populate('cashier', 'firstName lastName')
          .populate('customer', 'firstName lastName')
          .select('-__v');
        break;
      
      case 'products':
        data = await Product.find({ isActive: true })
          .populate('supplier', 'name')
          .select('-__v');
        break;
      
      case 'prescriptions':
        data = await Prescription.find(dateFilter)
          .populate('pharmacist', 'firstName lastName')
          .select('-__v');
        break;
      
      default:
        return res.status(400).json({
          success: false,
          message: 'Invalid export type'
        });
    }

    if (format === 'csv') {
      // Convert to CSV format (simplified)
      const csv = data.map(item => JSON.stringify(item)).join('\n');
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=${type}_export.csv`);
      return res.send(csv);
    }

    res.json({
      success: true,
      data,
      exportInfo: {
        type,
        count: data.length,
        exportedAt: new Date(),
        dateRange: { startDate, endDate }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to export data',
      error: error.message
    });
  }
});

export default router;
