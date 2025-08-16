import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { User, Product, Store } from './src/models/index.js';
import { connectDB } from './src/config/db.js';

dotenv.config();

const seedData = async () => {
  try {
    await connectDB();
    console.log('Connected to database for seeding...');

    // Clear existing data
    await User.deleteMany({});
    await Product.deleteMany({});
    await Store.deleteMany({});
    console.log('Cleared existing data...');

    // Create admin user
    const admin = await User.create({
      firstName: 'Admin',
      lastName: 'User',
      email: 'admin@pharmacy.com',
      password: 'admin123',
      role: 'admin',
      phone: '+233241111111',
      isActive: true,
      isEmailVerified: true
    });

    // Create default store with admin as creator
    const defaultStore = await Store.create({
      name: 'Main Pharmacy',
      code: 'MAIN001',
      address: {
        street: '123 Independence Avenue',
        city: 'Accra',
        region: 'Greater Accra',
        country: 'Ghana'
      },
      contact: {
        phone: '+233241234567',
        email: 'main@pharmacy.com'
      },
      settings: {
        taxRate: 12.5,
        currency: 'GHS',
        receiptPrefix: 'RCP'
      },
      operatingHours: {
        monday: { open: '08:00', close: '20:00', isOpen: true },
        tuesday: { open: '08:00', close: '20:00', isOpen: true },
        wednesday: { open: '08:00', close: '20:00', isOpen: true },
        thursday: { open: '08:00', close: '20:00', isOpen: true },
        friday: { open: '08:00', close: '20:00', isOpen: true },
        saturday: { open: '08:00', close: '18:00', isOpen: true },
        sunday: { open: '10:00', close: '16:00', isOpen: true }
      },
      createdBy: admin._id
    });

    // Update admin with store reference
    admin.stores = [defaultStore._id];
    await admin.save();

    // Create pharmacist user
    const pharmacist = await User.create({
      firstName: 'John',
      lastName: 'Pharmacist',
      email: 'pharmacist@pharmacy.com',
      password: 'pharm123',
      role: 'pharmacist',
      phone: '+233242222222',
      isActive: true,
      isEmailVerified: true,
      store: defaultStore._id,
      stores: [defaultStore._id],
      licenseNumber: 'PHARM001'
    });

    // Create cashier user
    const cashier = await User.create({
      firstName: 'Jane',
      lastName: 'Cashier',
      email: 'cashier@pharmacy.com',
      password: 'cash123',
      role: 'cashier',
      phone: '+233243333333',
      isActive: true,
      isEmailVerified: true,
      store: defaultStore._id,
      stores: [defaultStore._id]
    });

    // Create sample products
    const products = [
      {
        name: 'Paracetamol 500mg',
        category: 'Over-the-Counter',
        manufacturer: 'Ghana Pharmaceuticals',
        batchNumber: 'PAR001',
        barcode: '123456789001',
        pricing: {
          costPrice: 2.50,
          sellingPrice: 4.00,
          wholesalePrice: 3.00
        },
        inventory: {
          currentStock: 500,
          minimumStock: 50,
          maximumStock: 1000
        },
        dates: {
          manufacturingDate: new Date('2024-01-01'),
          expiryDate: new Date('2026-01-01')
        },
        store: defaultStore._id
      },
      {
        name: 'Amoxicillin 250mg',
        category: 'Prescription',
        manufacturer: 'PharmaCorp Ghana',
        batchNumber: 'AMX001',
        barcode: '123456789002',
        pricing: {
          costPrice: 8.00,
          sellingPrice: 12.00,
          wholesalePrice: 10.00
        },
        inventory: {
          currentStock: 200,
          minimumStock: 30,
          maximumStock: 500
        },
        dates: {
          manufacturingDate: new Date('2024-02-01'),
          expiryDate: new Date('2026-02-01')
        },
        store: defaultStore._id,
        requiresPrescription: true
      },
      {
        name: 'Vitamin C 1000mg',
        category: 'Supplements',
        manufacturer: 'Health Plus Ghana',
        batchNumber: 'VTC001',
        barcode: '123456789003',
        pricing: {
          costPrice: 15.00,
          sellingPrice: 25.00,
          wholesalePrice: 20.00
        },
        inventory: {
          currentStock: 150,
          minimumStock: 25,
          maximumStock: 300
        },
        dates: {
          manufacturingDate: new Date('2024-03-01'),
          expiryDate: new Date('2026-03-01')
        },
        store: defaultStore._id
      },
      {
        name: 'Blood Pressure Monitor',
        category: 'Medical Devices',
        manufacturer: 'MedTech Ghana',
        batchNumber: 'BPM001',
        barcode: '123456789004',
        pricing: {
          costPrice: 80.00,
          sellingPrice: 120.00,
          wholesalePrice: 100.00
        },
        inventory: {
          currentStock: 25,
          minimumStock: 5,
          maximumStock: 50
        },
        dates: {
          manufacturingDate: new Date('2024-01-15'),
          expiryDate: new Date('2029-01-15')
        },
        store: defaultStore._id
      },
      {
        name: 'Antiseptic Solution',
        category: 'First Aid',
        manufacturer: 'SafeCare Ghana',
        batchNumber: 'ANT001',
        barcode: '123456789005',
        pricing: {
          costPrice: 6.00,
          sellingPrice: 10.00,
          wholesalePrice: 8.00
        },
        inventory: {
          currentStock: 75,
          minimumStock: 15,
          maximumStock: 200
        },
        dates: {
          manufacturingDate: new Date('2024-04-01'),
          expiryDate: new Date('2026-04-01')
        },
        store: defaultStore._id
      }
    ];

    await Product.insertMany(products);

    console.log('✅ Seed data created successfully!');
    console.log(`✅ Created ${products.length} products`);
    console.log('✅ Created 3 users (admin, pharmacist, cashier)');
    console.log('✅ Created default store');
    console.log('\n🔐 Login Credentials:');
    console.log('Admin: admin@pharmacy.com / admin123');
    console.log('Pharmacist: pharmacist@pharmacy.com / pharm123');
    console.log('Cashier: cashier@pharmacy.com / cash123');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    process.exit(1);
  }
};

seedData();
