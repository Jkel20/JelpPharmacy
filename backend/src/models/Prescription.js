import mongoose from 'mongoose';
import mongoosePaginate from 'mongoose-paginate-v2';

const prescriptionItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  productName: String, // Store for historical records
  dosage: {
    strength: String,
    form: String,
    instructions: {
      type: String,
      required: [true, 'Dosage instructions are required']
    }
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [1, 'Quantity must be at least 1']
  },
  duration: {
    type: String,
    required: [true, 'Treatment duration is required']
  },
  frequency: {
    type: String,
    required: [true, 'Frequency is required']
  },
  dispensed: {
    quantity: {
      type: Number,
      default: 0,
      min: [0, 'Dispensed quantity cannot be negative']
    },
    date: Date,
    dispensedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  status: {
    type: String,
    enum: ['Pending', 'Partially Dispensed', 'Fully Dispensed', 'Cancelled'],
    default: 'Pending'
  }
});

const prescriptionSchema = new mongoose.Schema({
  prescriptionNumber: {
    type: String,
    required: true
  },
  patient: {
    name: {
      type: String,
      required: [true, 'Patient name is required'],
      trim: true
    },
    age: {
      type: Number,
      min: [0, 'Age cannot be negative'],
      max: [150, 'Age cannot exceed 150']
    },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other']
    },
    phone: {
      type: String,
      trim: true
    },
    address: String,
    allergies: [String],
    medicalHistory: String
  },
  doctor: {
    name: {
      type: String,
      required: [true, 'Doctor name is required'],
      trim: true
    },
    licenseNumber: {
      type: String,
      required: [true, 'Doctor license number is required'],
      trim: true
    },
    hospital: String,
    phone: String,
    signature: String // Base64 encoded signature image
  },
  items: [prescriptionItemSchema],
  diagnosis: {
    type: String,
    required: [true, 'Diagnosis is required']
  },
  prescriptionDate: {
    type: Date,
    required: [true, 'Prescription date is required'],
    default: Date.now
  },
  expiryDate: {
    type: Date,
    required: [true, 'Prescription expiry date is required'],
    validate: {
      validator: function(value) {
        return value > this.prescriptionDate;
      },
      message: 'Expiry date must be after prescription date'
    }
  },
  status: {
    type: String,
    enum: ['Active', 'Partially Filled', 'Completed', 'Expired', 'Cancelled'],
    default: 'Active'
  },
  pharmacist: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  verificationStatus: {
    type: String,
    enum: ['Pending', 'Verified', 'Rejected'],
    default: 'Pending'
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  verifiedAt: Date,
  rejectionReason: String,
  notes: String,
  priority: {
    type: String,
    enum: ['Normal', 'Urgent', 'Emergency'],
    default: 'Normal'
  },
  refills: {
    allowed: {
      type: Number,
      default: 0,
      min: [0, 'Refills cannot be negative']
    },
    remaining: {
      type: Number,
      default: 0,
      min: [0, 'Remaining refills cannot be negative']
    }
  },
  insurance: {
    provider: String,
    policyNumber: String,
    coverage: Number // Percentage covered
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for prescription status based on items
prescriptionSchema.virtual('overallStatus').get(function() {
  if (!this.items || this.items.length === 0) return 'Empty';
  
  const allFullyDispensed = this.items.every(item => item.status === 'Fully Dispensed');
  const someDispensed = this.items.some(item => item.status === 'Partially Dispensed' || item.status === 'Fully Dispensed');
  
  if (allFullyDispensed) return 'Completed';
  if (someDispensed) return 'Partially Filled';
  return 'Active';
});

// Virtual for total items count
prescriptionSchema.virtual('totalItems').get(function() {
  return this.items ? this.items.length : 0;
});

// Virtual for dispensed items count
prescriptionSchema.virtual('dispensedItems').get(function() {
  return this.items ? this.items.filter(item => item.status === 'Fully Dispensed').length : 0;
});

// Indexes for efficient queries
prescriptionSchema.index({ prescriptionNumber: 1 });
prescriptionSchema.index({ 'patient.name': 'text' });
prescriptionSchema.index({ 'doctor.name': 1 });
prescriptionSchema.index({ prescriptionDate: -1 });
prescriptionSchema.index({ expiryDate: 1 });
prescriptionSchema.index({ status: 1 });
prescriptionSchema.index({ verificationStatus: 1 });
prescriptionSchema.index({ pharmacist: 1 });

// Plugin for pagination
prescriptionSchema.plugin(mongoosePaginate);

// Pre-save middleware to generate prescription number
prescriptionSchema.pre('save', async function(next) {
  if (this.isNew && !this.prescriptionNumber) {
    const count = await this.constructor.countDocuments();
    const today = new Date();
    const dateStr = today.toISOString().slice(0, 10).replace(/-/g, '');
    this.prescriptionNumber = `RX-${dateStr}-${(count + 1).toString().padStart(4, '0')}`;
  }
  
  // Update overall status based on items
  if (this.items && this.items.length > 0) {
    const allFullyDispensed = this.items.every(item => item.status === 'Fully Dispensed');
    const someDispensed = this.items.some(item => item.status === 'Partially Dispensed' || item.status === 'Fully Dispensed');
    
    if (allFullyDispensed) {
      this.status = 'Completed';
    } else if (someDispensed) {
      this.status = 'Partially Filled';
    } else {
      this.status = 'Active';
    }
  }
  
  next();
});

export default mongoose.model('Prescription', prescriptionSchema);
