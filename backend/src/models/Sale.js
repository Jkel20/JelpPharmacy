import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const saleItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  productName: String, // Store for historical records
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [1, 'Quantity must be at least 1']
  },
  unitPrice: {
    type: Number,
    required: [true, 'Unit price is required'],
    min: [0, 'Unit price cannot be negative']
  },
  totalPrice: {
    type: Number,
    required: [true, 'Total price is required'],
    min: [0, 'Total price cannot be negative']
  },
  discount: {
    type: Number,
    default: 0,
    min: [0, 'Discount cannot be negative']
  },
  batchNumber: String
});

const saleSchema = new mongoose.Schema({
  saleNumber: {
    type: String,
    required: true
  },
  items: [saleItemSchema],
  customer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  customerInfo: {
    name: String,
    phone: String,
    email: String
  },
  cashier: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  prescription: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription'
  },
  totals: {
    subtotal: {
      type: Number,
      required: true,
      min: [0, 'Subtotal cannot be negative']
    },
    discount: {
      type: Number,
      default: 0,
      min: [0, 'Discount cannot be negative']
    },
    tax: {
      type: Number,
      default: 0,
      min: [0, 'Tax cannot be negative']
    },
    total: {
      type: Number,
      required: true,
      min: [0, 'Total cannot be negative']
    }
  },
  payment: {
    method: {
      type: String,
      enum: ['Cash', 'Card', 'Mobile Money', 'Bank Transfer', 'Insurance'],
      required: true
    },
    amountPaid: {
      type: Number,
      required: true,
      min: [0, 'Amount paid cannot be negative']
    },
    change: {
      type: Number,
      default: 0,
      min: [0, 'Change cannot be negative']
    },
    reference: String, // For card/mobile money transactions
    status: {
      type: String,
      enum: ['Pending', 'Completed', 'Failed', 'Refunded'],
      default: 'Completed'
    }
  },
  status: {
    type: String,
    enum: ['Completed', 'Pending', 'Cancelled', 'Refunded'],
    default: 'Completed'
  },
  notes: String,
  refundInfo: {
    refundedAt: Date,
    refundedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reason: String,
    amount: Number
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for profit calculation
saleSchema.virtual('profit').get(function() {
  // This would need to be calculated based on cost prices
  // Implementation depends on how you track cost prices
  return 0; // Placeholder
});

// Indexes for efficient queries
saleSchema.index({ saleNumber: 1 });
saleSchema.index({ cashier: 1 });
saleSchema.index({ customer: 1 });
saleSchema.index({ createdAt: -1 });
saleSchema.index({ status: 1 });
saleSchema.index({ 'payment.method': 1 });

// Plugin for pagination
saleSchema.plugin(mongoosePaginate);

// Pre-save middleware to generate sale number
saleSchema.pre('save', async function(next) {
  if (this.isNew && !this.saleNumber) {
    const count = await this.constructor.countDocuments();
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    this.saleNumber = `SALE-${dateStr}-${(count + 1).toString().padStart(4, '0')}`;
  }
  
  // Calculate totals
  if (this.items && this.items.length > 0) {
    this.totals.subtotal = this.items.reduce((sum, item) => sum + item.totalPrice, 0);
    this.totals.total = this.totals.subtotal - this.totals.discount + this.totals.tax;
  }
  
  next();
});

export default mongoose.model('Sale', saleSchema);
