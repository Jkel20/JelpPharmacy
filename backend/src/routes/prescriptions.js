import express from 'express';
import { Prescription, Product } from '../models/index.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validatePrescription, validateId, validatePagination, handleValidationErrors } from '../middleware/validation.js';

const router = express.Router();

// Get all prescriptions with pagination and filtering
router.get('/', authenticate, validatePagination, handleValidationErrors, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      verificationStatus,
      patientName,
      doctorName,
      startDate,
      endDate,
      priority,
      sortBy = 'createdAt',
      sortOrder = 'desc'
    } = req.query;

    // Build filter query
    const filter = {};
    
    if (status) filter.status = status;
    if (verificationStatus) filter.verificationStatus = verificationStatus;
    if (priority) filter.priority = priority;
    
    if (patientName) {
      filter['patient.name'] = { $regex: patientName, $options: 'i' };
    }
    
    if (doctorName) {
      filter['doctor.name'] = { $regex: doctorName, $options: 'i' };
    }
    
    if (startDate || endDate) {
      filter.prescriptionDate = {};
      if (startDate) filter.prescriptionDate.$gte = new Date(startDate);
      if (endDate) filter.prescriptionDate.$lte = new Date(endDate);
    }

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: sortOptions,
      populate: [
        { path: 'pharmacist', select: 'firstName lastName fullName' },
        { path: 'verifiedBy', select: 'firstName lastName fullName' },
        { path: 'items.product', select: 'name genericName brand' }
      ]
    };

    const prescriptions = await Prescription.paginate(filter, options);

    res.json({
      success: true,
      data: prescriptions
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch prescriptions',
      error: error.message
    });
  }
});

// Get single prescription by ID
router.get('/:id', authenticate, validateId, handleValidationErrors, async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('pharmacist', 'firstName lastName fullName')
      .populate('verifiedBy', 'firstName lastName fullName')
      .populate('items.product', 'name genericName brand dosage pricing')
      .populate('items.dispensed.dispensedBy', 'firstName lastName fullName');
    
    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    res.json({
      success: true,
      data: { prescription }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch prescription',
      error: error.message
    });
  }
});

// Create new prescription
router.post('/', authenticate, requirePermission('pharmacist'), validatePrescription, handleValidationErrors, async (req, res) => {
  try {
    const { items, ...prescriptionData } = req.body;

    // Validate prescription items and products
    const prescriptionItems = [];
    for (const item of items) {
      const product = await Product.findById(item.product);
      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product not found: ${item.product}`
        });
      }

      // Check if product requires prescription
      if (!product.prescriptionRequired) {
        return res.status(400).json({
          success: false,
          message: `${product.name} does not require a prescription`
        });
      }

      prescriptionItems.push({
        ...item,
        productName: product.name
      });
    }

    const prescription = new Prescription({
      ...prescriptionData,
      items: prescriptionItems,
      pharmacist: req.user._id
    });

    await prescription.save();

    // Populate the created prescription
    await prescription.populate([
      { path: 'pharmacist', select: 'firstName lastName fullName' },
      { path: 'items.product', select: 'name genericName brand' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Prescription created successfully',
      data: { prescription }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create prescription',
      error: error.message
    });
  }
});

// Update prescription
router.put('/:id', authenticate, requirePermission('pharmacist'), validateId, handleValidationErrors, async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id);
    
    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    // Only allow updates if prescription is not completed
    if (prescription.status === 'Completed') {
      return res.status(400).json({
        success: false,
        message: 'Cannot update completed prescription'
      });
    }

    // Update prescription
    Object.assign(prescription, req.body);
    await prescription.save();

    res.json({
      success: true,
      message: 'Prescription updated successfully',
      data: { prescription }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update prescription',
      error: error.message
    });
  }
});

// Verify prescription
router.patch('/:id/verify', authenticate, requirePermission('pharmacist'), validateId, handleValidationErrors, async (req, res) => {
  try {
    const { status, rejectionReason } = req.body;

    if (!['Verified', 'Rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification status'
      });
    }

    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    if (prescription.verificationStatus !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: 'Prescription has already been verified'
      });
    }

    prescription.verificationStatus = status;
    prescription.verifiedBy = req.user._id;
    prescription.verifiedAt = new Date();

    if (status === 'Rejected' && rejectionReason) {
      prescription.rejectionReason = rejectionReason;
    }

    await prescription.save();

    res.json({
      success: true,
      message: `Prescription ${status.toLowerCase()} successfully`,
      data: { prescription }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to verify prescription',
      error: error.message
    });
  }
});

// Dispense prescription item
router.patch('/:id/dispense/:itemId', authenticate, requirePermission('pharmacist'), validateId, handleValidationErrors, async (req, res) => {
  try {
    const { quantity } = req.body;

    if (!quantity || quantity <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid quantity is required'
      });
    }

    const prescription = await Prescription.findById(req.params.id);
    if (!prescription) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    if (prescription.verificationStatus !== 'Verified') {
      return res.status(400).json({
        success: false,
        message: 'Prescription must be verified before dispensing'
      });
    }

    const item = prescription.items.id(req.params.itemId);
    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Prescription item not found'
      });
    }

    // Check if quantity exceeds prescribed amount
    const remainingQuantity = item.quantity - item.dispensed.quantity;
    if (quantity > remainingQuantity) {
      return res.status(400).json({
        success: false,
        message: `Cannot dispense ${quantity}. Only ${remainingQuantity} remaining.`
      });
    }

    // Check product stock
    const product = await Product.findById(item.product);
    if (!product) {
      return res.status(400).json({
        success: false,
        message: 'Product not found'
      });
    }

    if (product.inventory.currentStock < quantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient stock. Available: ${product.inventory.currentStock}`
      });
    }

    // Update dispensed information
    item.dispensed.quantity += quantity;
    item.dispensed.date = new Date();
    item.dispensed.dispensedBy = req.user._id;

    // Update item status
    if (item.dispensed.quantity >= item.quantity) {
      item.status = 'Fully Dispensed';
    } else {
      item.status = 'Partially Dispensed';
    }

    // Update product stock
    product.inventory.currentStock -= quantity;
    await product.save();

    await prescription.save();

    res.json({
      success: true,
      message: 'Item dispensed successfully',
      data: { 
        prescription: {
          id: prescription._id,
          prescriptionNumber: prescription.prescriptionNumber,
          overallStatus: prescription.overallStatus
        },
        item: {
          id: item._id,
          productName: item.productName,
          dispensed: item.dispensed,
          status: item.status
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to dispense item',
      error: error.message
    });
  }
});

// Get prescription statistics
router.get('/reports/statistics', authenticate, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const matchCriteria = {};
    if (startDate || endDate) {
      matchCriteria.prescriptionDate = {};
      if (startDate) matchCriteria.prescriptionDate.$gte = new Date(startDate);
      if (endDate) matchCriteria.prescriptionDate.$lte = new Date(endDate);
    }

    const statistics = await Prescription.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: null,
          totalPrescriptions: { $sum: 1 },
          pendingVerification: {
            $sum: { $cond: [{ $eq: ['$verificationStatus', 'Pending'] }, 1, 0] }
          },
          verified: {
            $sum: { $cond: [{ $eq: ['$verificationStatus', 'Verified'] }, 1, 0] }
          },
          rejected: {
            $sum: { $cond: [{ $eq: ['$verificationStatus', 'Rejected'] }, 1, 0] }
          },
          active: {
            $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] }
          },
          completed: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] }
          },
          partiallyFilled: {
            $sum: { $cond: [{ $eq: ['$status', 'Partially Filled'] }, 1, 0] }
          }
        }
      }
    ]);

    // Priority breakdown
    const priorityBreakdown = await Prescription.aggregate([
      { $match: matchCriteria },
      {
        $group: {
          _id: '$priority',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        statistics: statistics[0] || {
          totalPrescriptions: 0,
          pendingVerification: 0,
          verified: 0,
          rejected: 0,
          active: 0,
          completed: 0,
          partiallyFilled: 0
        },
        priorityBreakdown
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch prescription statistics',
      error: error.message
    });
  }
});

// Get expiring prescriptions
router.get('/alerts/expiring', authenticate, async (req, res) => {
  try {
    const { days = 7 } = req.query;
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + parseInt(days));

    const expiringPrescriptions = await Prescription.find({
      expiryDate: { $lte: expiryDate },
      status: { $in: ['Active', 'Partially Filled'] }
    })
    .select('prescriptionNumber patient.name expiryDate status')
    .sort({ expiryDate: 1 });

    res.json({
      success: true,
      data: { 
        prescriptions: expiringPrescriptions, 
        count: expiringPrescriptions.length 
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch expiring prescriptions',
      error: error.message
    });
  }
});

export default router;
