import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Product name is required'],
    trim: true,
    maxlength: [100, 'Product name cannot exceed 100 characters']
  },
  genericName: {
    type: String,
    trim: true,
    maxlength: [100, 'Generic name cannot exceed 100 characters']
  },
  brand: {
    type: String,
    trim: true,
    maxlength: [50, 'Brand name cannot exceed 50 characters']
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    enum: [
      'Prescription',
      'Over-the-Counter',
      'Supplements',
      'Medical Devices',
      'Personal Care',
      'Baby Care',
      'First Aid',
      'Other'
    ]
  },
  description: {
    type: String,
    maxlength: [500, 'Description cannot exceed 500 characters']
  },
  manufacturer: {
    type: String,
    required: [true, 'Manufacturer is required'],
    trim: true
  },
  batchNumber: {
    type: String,
    required: [true, 'Batch number is required'],
    trim: true
  },
  barcode: {
    type: String,
    sparse: true,
    trim: true
  },
  dosage: {
    strength: String,
    form: {
      type: String,
      enum: ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Ointment', 'Drops', 'Inhaler', 'Other']
    },
    instructions: String
  },
  pricing: {
    costPrice: {
      type: Number,
      required: [true, 'Cost price is required'],
      min: [0, 'Cost price cannot be negative']
    },
    sellingPrice: {
      type: Number,
      required: [true, 'Selling price is required'],
      min: [0, 'Selling price cannot be negative']
    },
    markup: {
      type: Number,
      default: function() {
        return ((this.pricing.sellingPrice - this.pricing.costPrice) / this.pricing.costPrice * 100).toFixed(2);
      }
    }
  },
  inventory: {
    currentStock: {
      type: Number,
      required: [true, 'Current stock is required'],
      min: [0, 'Stock cannot be negative'],
      default: 0
    },
    minimumStock: {
      type: Number,
      required: [true, 'Minimum stock level is required'],
      min: [0, 'Minimum stock cannot be negative'],
      default: 10
    },
    maximumStock: {
      type: Number,
      min: [0, 'Maximum stock cannot be negative']
    },
    reorderLevel: {
      type: Number,
      min: [0, 'Reorder level cannot be negative']
    }
  },
  dates: {
    manufacturingDate: {
      type: Date,
      required: [true, 'Manufacturing date is required']
    },
    expiryDate: {
      type: Date,
      required: [true, 'Expiry date is required'],
      validate: {
        validator: function(value) {
          return value > this.dates.manufacturingDate;
        },
        message: 'Expiry date must be after manufacturing date'
      }
    }
  },
  supplier: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Supplier'
  },
  prescriptionRequired: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  images: [String],
  tags: [String]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for stock status
productSchema.virtual('stockStatus').get(function() {
  if (this.inventory.currentStock === 0) return 'Out of Stock';
  if (this.inventory.currentStock <= this.inventory.minimumStock) return 'Low Stock';
  return 'In Stock';
});

// Virtual for expiry status
productSchema.virtual('expiryStatus').get(function() {
  const today = new Date();
  const expiryDate = new Date(this.dates.expiryDate);
  const daysToExpiry = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
  
  if (daysToExpiry < 0) return 'Expired';
  if (daysToExpiry <= 30) return 'Expiring Soon';
  if (daysToExpiry <= 90) return 'Near Expiry';
  return 'Good';
});

// Virtual for profit margin
productSchema.virtual('profitMargin').get(function() {
  return this.pricing.sellingPrice - this.pricing.costPrice;
});

// Indexes for efficient queries
productSchema.index({ name: 'text', genericName: 'text', brand: 'text' });
productSchema.index({ category: 1 });
productSchema.index({ 'dates.expiryDate': 1 });
productSchema.index({ 'inventory.currentStock': 1 });
productSchema.index({ isActive: 1 });

// Plugin for pagination
productSchema.plugin(mongoosePaginate);

// Pre-save middleware to update markup
productSchema.pre('save', function(next) {
  if (this.pricing.costPrice && this.pricing.sellingPrice) {
    this.pricing.markup = ((this.pricing.sellingPrice - this.pricing.costPrice) / this.pricing.costPrice * 100).toFixed(2);
  }
  next();
});

export default mongoose.model('Product', productSchema);
