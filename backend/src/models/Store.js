import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const storeSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Store name is required'],
    trim: true,
    maxlength: [100, 'Store name cannot exceed 100 characters']
  },
  code: {
    type: String,
    required: [true, 'Store code is required'],
    uppercase: true,
    trim: true,
    maxlength: [10, 'Store code cannot exceed 10 characters']
  },
  address: {
    street: { type: String, trim: true },
    city: { type: String, trim: true },
    region: { type: String, trim: true },
    country: { type: String, default: 'Ghana' },
    postalCode: { type: String, trim: true }
  },
  contact: {
    phone: { type: String, trim: true },
    email: { 
      type: String, 
      trim: true, 
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
    },
    manager: { type: String, trim: true }
  },
  settings: {
    currency: { type: String, default: 'GHS' },
    taxRate: { type: Number, default: 0.125 }, // 12.5% VAT in Ghana
    receiptPrefix: { type: String, default: 'RCP' },
    receiptCounter: { type: Number, default: 1 }
  },
  operatingHours: {
    monday: { open: String, close: String },
    tuesday: { open: String, close: String },
    wednesday: { open: String, close: String },
    thursday: { open: String, close: String },
    friday: { open: String, close: String },
    saturday: { open: String, close: String },
    sunday: { open: String, close: String }
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'maintenance'],
    default: 'active'
  },
  isActive: {
    type: Boolean,
    default: true
  },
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

// Indexes
storeSchema.index({ code: 1 });
storeSchema.index({ name: 1 });
storeSchema.index({ status: 1, isActive: 1 });
storeSchema.index({ 'address.city': 1 });
storeSchema.index({ 'address.region': 1 });

// Virtual for full address
storeSchema.virtual('fullAddress').get(function() {
  const addr = this.address;
  return [addr.street, addr.city, addr.region, addr.country]
    .filter(Boolean)
    .join(', ');
});

// Virtual for active users count
storeSchema.virtual('usersCount', {
  ref: 'User',
  localField: '_id',
  foreignField: 'store',
  count: true
});

// Pre-save middleware
storeSchema.pre('save', function(next) {
  if (this.isNew) {
    // Generate store code if not provided
    if (!this.code) {
      this.code = this.name.substring(0, 3).toUpperCase() + 
                  Math.random().toString(36).substring(2, 5).toUpperCase();
    }
  }
  next();
});

// Static methods
storeSchema.statics.findActive = function() {
  return this.find({ isActive: true, status: 'active' });
};

storeSchema.statics.findByRegion = function(region) {
  return this.find({ 
    'address.region': new RegExp(region, 'i'),
    isActive: true 
  });
};

// Instance methods
storeSchema.methods.generateReceiptNumber = function() {
  const number = this.settings.receiptPrefix + 
                 this.code + 
                 String(this.settings.receiptCounter).padStart(6, '0');
  this.settings.receiptCounter += 1;
  return number;
};

storeSchema.methods.toSafeObject = function() {
  const obj = this.toObject();
  return obj;
};

// Pagination plugin
storeSchema.plugin(mongoosePaginate);

export default mongoose.model('Store', storeSchema);
