import express from 'express';
import { Supplier } from '../models/index.js';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validateSupplier, validateId, validatePagination, handleValidationErrors } from '../middleware/validation.js';

const router = express.Router();

// Get all suppliers with pagination and filtering
router.get('/', authenticate, validatePagination, handleValidationErrors, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      category,
      search,
      sortBy = 'name',
      sortOrder = 'asc'
    } = req.query;

    // Build filter query
    const filter = {};
    
    if (status) filter.status = status;
    if (category) filter.categories = category;
    
    // Search functionality
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { 'contactPerson.name': { $regex: search, $options: 'i' } }
      ];
    }

    // Sort options
    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const options = {
      page: parseInt(page),
      limit: parseInt(limit),
      sort: sortOptions,
      populate: 'createdBy'
    };

    const suppliers = await Supplier.paginate(filter, options);

    res.json({
      success: true,
      data: suppliers
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch suppliers',
      error: error.message
    });
  }
});

// Get single supplier by ID
router.get('/:id', authenticate, validateId, handleValidationErrors, async (req, res) => {
  try {
    const supplier = await Supplier.findById(req.params.id).populate('createdBy', 'firstName lastName fullName');
    
    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    res.json({
      success: true,
      data: { supplier }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch supplier',
      error: error.message
    });
  }
});

// Create new supplier
router.post('/', authenticate, requirePermission('pharmacist'), validateSupplier, handleValidationErrors, async (req, res) => {
  try {
    const supplier = new Supplier({
      ...req.body,
      createdBy: req.user._id
    });

    await supplier.save();

    // Populate the created supplier
    await supplier.populate('createdBy', 'firstName lastName fullName');

    res.status(201).json({
      success: true,
      message: 'Supplier created successfully',
      data: { supplier }
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Supplier with this code already exists'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Failed to create supplier',
      error: error.message
    });
  }
});

// Update supplier
router.put('/:id', authenticate, requirePermission('pharmacist'), validateId, validateSupplier, handleValidationErrors, async (req, res) => {
  try {
    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('createdBy', 'firstName lastName fullName');

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    res.json({
      success: true,
      message: 'Supplier updated successfully',
      data: { supplier }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update supplier',
      error: error.message
    });
  }
});

// Update supplier status
router.patch('/:id/status', authenticate, requirePermission('admin'), validateId, handleValidationErrors, async (req, res) => {
  try {
    const { status } = req.body;

    if (!['Active', 'Inactive', 'Suspended', 'Blacklisted'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    res.json({
      success: true,
      message: `Supplier status updated to ${status}`,
      data: { 
        supplier: {
          id: supplier._id,
          name: supplier.name,
          code: supplier.code,
          status: supplier.status
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update supplier status',
      error: error.message
    });
  }
});

// Update supplier performance metrics
router.patch('/:id/performance', authenticate, requirePermission('pharmacist'), validateId, handleValidationErrors, async (req, res) => {
  try {
    const { rating, onTimeDelivery, qualityScore } = req.body;

    const updates = {};
    if (rating !== undefined) updates['performance.rating'] = rating;
    if (onTimeDelivery !== undefined) updates['performance.onTimeDelivery'] = onTimeDelivery;
    if (qualityScore !== undefined) updates['performance.qualityScore'] = qualityScore;

    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!supplier) {
      return res.status(404).json({
        success: false,
        message: 'Supplier not found'
      });
    }

    res.json({
      success: true,
      message: 'Supplier performance updated successfully',
      data: { supplier }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update supplier performance',
      error: error.message
    });
  }
});

// Get supplier statistics
router.get('/reports/statistics', authenticate, async (req, res) => {
  try {
    const statistics = await Supplier.aggregate([
      {
        $group: {
          _id: null,
          totalSuppliers: { $sum: 1 },
          activeSuppliers: {
            $sum: { $cond: [{ $eq: ['$status', 'Active'] }, 1, 0] }
          },
          inactiveSuppliers: {
            $sum: { $cond: [{ $eq: ['$status', 'Inactive'] }, 1, 0] }
          },
          suspendedSuppliers: {
            $sum: { $cond: [{ $eq: ['$status', 'Suspended'] }, 1, 0] }
          },
          blacklistedSuppliers: {
            $sum: { $cond: [{ $eq: ['$status', 'Blacklisted'] }, 1, 0] }
          },
          averageRating: { $avg: '$performance.rating' },
          totalOrderValue: { $sum: '$performance.totalValue' }
        }
      }
    ]);

    // Category breakdown
    const categoryBreakdown = await Supplier.aggregate([
      { $unwind: '$categories' },
      {
        $group: {
          _id: '$categories',
          count: { $sum: 1 }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        statistics: statistics[0] || {
          totalSuppliers: 0,
          activeSuppliers: 0,
          inactiveSuppliers: 0,
          suspendedSuppliers: 0,
          blacklistedSuppliers: 0,
          averageRating: 0,
          totalOrderValue: 0
        },
        categoryBreakdown
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch supplier statistics',
      error: error.message
    });
  }
});

// Get top performing suppliers
router.get('/reports/top-performers', authenticate, async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const topSuppliers = await Supplier.find({ status: 'Active' })
      .sort({ 
        'performance.rating': -1, 
        'performance.onTimeDelivery': -1,
        'performance.qualityScore': -1 
      })
      .limit(parseInt(limit))
      .select('name code performance averageOrderValue');

    res.json({
      success: true,
      data: { topSuppliers }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch top performing suppliers',
      error: error.message
    });
  }
});

export default router;
