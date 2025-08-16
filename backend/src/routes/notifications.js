import express from 'express';
import { Product, Prescription, Sale } from '../models/index.js';
import { authenticate } from '../middleware/auth.js';

const router = express.Router();

// Get all notifications for the current user
router.get('/', authenticate, async (req, res) => {
  try {
    const notifications = [];
    
    // Low stock notifications
    const lowStockProducts = await Product.find({
      isActive: true,
      $expr: { $lte: ['$inventory.currentStock', '$inventory.minimumStock'] }
    }).select('name inventory.currentStock inventory.minimumStock');
    
    lowStockProducts.forEach(product => {
      notifications.push({
        id: `low-stock-${product._id}`,
        type: 'warning',
        category: 'inventory',
        title: 'Low Stock Alert',
        message: `${product.name} is running low (${product.inventory.currentStock} remaining)`,
        data: { productId: product._id, currentStock: product.inventory.currentStock },
        createdAt: new Date(),
        priority: 'medium'
      });
    });
    
    // Out of stock notifications
    const outOfStockProducts = await Product.find({
      isActive: true,
      'inventory.currentStock': 0
    }).select('name');
    
    outOfStockProducts.forEach(product => {
      notifications.push({
        id: `out-of-stock-${product._id}`,
        type: 'error',
        category: 'inventory',
        title: 'Out of Stock',
        message: `${product.name} is out of stock`,
        data: { productId: product._id },
        createdAt: new Date(),
        priority: 'high'
      });
    });
    
    // Expiring products (next 30 days)
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    
    const expiringProducts = await Product.find({
      isActive: true,
      'dates.expiryDate': { $lte: thirtyDaysFromNow, $gt: new Date() }
    }).select('name dates.expiryDate inventory.currentStock');
    
    expiringProducts.forEach(product => {
      const daysUntilExpiry = Math.ceil((new Date(product.dates.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
      notifications.push({
        id: `expiring-${product._id}`,
        type: 'warning',
        category: 'expiry',
        title: 'Product Expiring Soon',
        message: `${product.name} expires in ${daysUntilExpiry} days`,
        data: { productId: product._id, expiryDate: product.dates.expiryDate, daysUntilExpiry },
        createdAt: new Date(),
        priority: daysUntilExpiry <= 7 ? 'high' : 'medium'
      });
    });
    
    // Expired products
    const expiredProducts = await Product.find({
      isActive: true,
      'dates.expiryDate': { $lt: new Date() }
    }).select('name dates.expiryDate inventory.currentStock');
    
    expiredProducts.forEach(product => {
      notifications.push({
        id: `expired-${product._id}`,
        type: 'error',
        category: 'expiry',
        title: 'Product Expired',
        message: `${product.name} has expired and should be removed from inventory`,
        data: { productId: product._id, expiryDate: product.dates.expiryDate },
        createdAt: new Date(),
        priority: 'high'
      });
    });
    
    // Pending prescription verifications (for pharmacists)
    if (req.user.role === 'pharmacist' || req.user.role === 'admin') {
      const pendingPrescriptions = await Prescription.find({
        verificationStatus: 'Pending'
      }).select('prescriptionNumber patient.name doctor.name createdAt');
      
      pendingPrescriptions.forEach(prescription => {
        notifications.push({
          id: `pending-prescription-${prescription._id}`,
          type: 'info',
          category: 'prescription',
          title: 'Prescription Awaiting Verification',
          message: `Prescription ${prescription.prescriptionNumber} for ${prescription.patient.name} needs verification`,
          data: { prescriptionId: prescription._id },
          createdAt: prescription.createdAt,
          priority: 'medium'
        });
      });
    }
    
    // Expiring prescriptions (next 7 days)
    const sevenDaysFromNow = new Date();
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
    
    const expiringPrescriptions = await Prescription.find({
      expiryDate: { $lte: sevenDaysFromNow, $gt: new Date() },
      status: { $in: ['Active', 'Partially Filled'] }
    }).select('prescriptionNumber patient.name expiryDate');
    
    expiringPrescriptions.forEach(prescription => {
      const daysUntilExpiry = Math.ceil((new Date(prescription.expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
      notifications.push({
        id: `expiring-prescription-${prescription._id}`,
        type: 'warning',
        category: 'prescription',
        title: 'Prescription Expiring Soon',
        message: `Prescription ${prescription.prescriptionNumber} for ${prescription.patient.name} expires in ${daysUntilExpiry} days`,
        data: { prescriptionId: prescription._id, expiryDate: prescription.expiryDate },
        createdAt: new Date(),
        priority: daysUntilExpiry <= 3 ? 'high' : 'medium'
      });
    });
    
    // Sort notifications by priority and date
    const priorityOrder = { high: 3, medium: 2, low: 1 };
    notifications.sort((a, b) => {
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    
    res.json({
      success: true,
      data: {
        notifications,
        count: notifications.length,
        unreadCount: notifications.length // In a real system, you'd track read status
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notifications',
      error: error.message
    });
  }
});

// Get notification counts by category
router.get('/counts', authenticate, async (req, res) => {
  try {
    const counts = {
      inventory: 0,
      expiry: 0,
      prescription: 0,
      total: 0
    };
    
    // Count low stock and out of stock products
    const lowStockCount = await Product.countDocuments({
      isActive: true,
      $expr: { $lte: ['$inventory.currentStock', '$inventory.minimumStock'] }
    });
    counts.inventory += lowStockCount;
    
    // Count expiring and expired products
    const thirtyDaysFromNow = new Date();
    thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
    
    const expiringCount = await Product.countDocuments({
      isActive: true,
      'dates.expiryDate': { $lte: thirtyDaysFromNow }
    });
    counts.expiry += expiringCount;
    
    // Count pending prescriptions
    if (req.user.role === 'pharmacist' || req.user.role === 'admin') {
      const pendingCount = await Prescription.countDocuments({
        verificationStatus: 'Pending'
      });
      counts.prescription += pendingCount;
      
      // Count expiring prescriptions
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);
      
      const expiringPrescriptionCount = await Prescription.countDocuments({
        expiryDate: { $lte: sevenDaysFromNow, $gt: new Date() },
        status: { $in: ['Active', 'Partially Filled'] }
      });
      counts.prescription += expiringPrescriptionCount;
    }
    
    counts.total = counts.inventory + counts.expiry + counts.prescription;
    
    res.json({
      success: true,
      data: counts
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch notification counts',
      error: error.message
    });
  }
});

// Mark notifications as read (placeholder for future implementation)
router.post('/mark-read', authenticate, async (req, res) => {
  try {
    const { notificationIds } = req.body;
    
    // In a real implementation, you would update the read status in the database
    // For now, we'll just return success
    
    res.json({
      success: true,
      message: 'Notifications marked as read'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to mark notifications as read',
      error: error.message
    });
  }
});

export default router;
