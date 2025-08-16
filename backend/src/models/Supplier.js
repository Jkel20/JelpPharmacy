import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const supplierSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Supplier name is required'],
    trim: true,
    maxlength: [100, 'Supplier name cannot exceed 100 characters']
  },
  code: {
    type: String,
    required: true,
    trim: true,
    uppercase: true
  },
  contactPerson: {
    name: {
      type: String,
      required: [true, 'Contact person name is required'],
      trim: true
    },
    title: String,
    phone: {
      type: String,
      required: [true, 'Contact phone is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Contact email is required'],
      lowercase: true,
      trim: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
    }
  },
  company: {
    registrationNumber: String,
    taxId: String,
    website: String,
    establishedYear: Number
  },
  address: {
    street: {
      type: String,
      required: [true, 'Street address is required']
    },
    city: {
      type: String,
      required: [true, 'City is required']
    },
    state: String,
    zipCode: String,
    country: {
      type: String,
      default: 'Ghana'
    }
  },
  bankDetails: {
    bankName: String,
    accountNumber: String,
    accountName: String,
    swiftCode: String
  },
  terms: {
    paymentTerms: {
      type: String,
      enum: ['Cash on Delivery', 'Net 15', 'Net 30', 'Net 60', 'Net 90'],
      default: 'Net 30'
    },
    creditLimit: {
      type: Number,
      default: 0,
      min: [0, 'Credit limit cannot be negative']
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative'],
      max: [100, 'Discount cannot exceed 100%']
    }
  },
  categories: [{
    type: String,
    enum: [
      'Prescription Drugs',
      'Over-the-Counter',
      'Medical Devices',
      'Supplements',
      'Personal Care',
      'Baby Care',
      'First Aid',
      'Other'
    ]
  }],
  certifications: [{
    name: String,
    number: String,
    issuedBy: String,
    issuedDate: Date,
    expiryDate: Date,
    document: String // File path or URL
  }],
  performance: {
    rating: {
      type: Number,
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5'],
      default: 3
    },
    totalOrders: {
      type: Number,
      default: 0,
      min: [0, 'Total orders cannot be negative']
    },
    totalValue: {
      type: Number,
      default: 0,
      min: [0, 'Total value cannot be negative']
    },
    onTimeDelivery: {
      type: Number,
      default: 100,
      min: [0, 'On-time delivery percentage cannot be negative'],
      max: [100, 'On-time delivery percentage cannot exceed 100']
    },
    qualityScore: {
      type: Number,
      default: 5,
      min: [1, 'Quality score must be at least 1'],
      max: [5, 'Quality score cannot exceed 5']
    }
  },
  status: {
    type: String,
    enum: ['Active', 'Inactive', 'Suspended', 'Blacklisted'],
    default: 'Active'
  },
  notes: String,
  lastOrderDate: Date,
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full address
supplierSchema.virtual('fullAddress').get(function() {
  const addr = this.address;
  return `${addr.street}, ${addr.city}${addr.state ? ', ' + addr.state : ''}${addr.zipCode ? ' ' + addr.zipCode : ''}, ${addr.country}`;
});

// Virtual for average order value
supplierSchema.virtual('averageOrderValue').get(function() {
  return this.performance.totalOrders > 0 ? 
    (this.performance.totalValue / this.performance.totalOrders).toFixed(2) : 0;
});

// Indexes for efficient queries
supplierSchema.index({ name: 'text' });
supplierSchema.index({ code: 1 });
supplierSchema.index({ status: 1 });
supplierSchema.index({ categories: 1 });
supplierSchema.index({ 'contactPerson.email': 1 });
supplierSchema.index({ createdAt: -1 });

// Plugin for pagination
supplierSchema.plugin(mongoosePaginate);

// Pre-save middleware to generate supplier code
supplierSchema.pre('save', async function(next) {
  if (this.isNew && !this.code) {
    const count = await this.constructor.countDocuments();
    this.code = `SUP${(count + 1).toString().padStart(4, '0')}`;
  }
  next();
});

export default mongoose.model('Supplier', supplierSchema);
