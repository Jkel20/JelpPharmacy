import express from 'express';
import authRoutes from './auth.js';
import productRoutes from './products.js';
import saleRoutes from './sales.js';
import prescriptionRoutes from './prescriptions.js';
import userRoutes from './users.js';
import supplierRoutes from './suppliers.js';
import reportRoutes from './reports.js';
import notificationRoutes from './notifications.js';
import storeRoutes from './stores.js';
import searchRoutes from './search.js';

const router = express.Router();

// Health check endpoint
router.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// API routes
router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/sales', saleRoutes);
router.use('/prescriptions', prescriptionRoutes);
router.use('/users', userRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/reports', reportRoutes);
router.use('/notifications', notificationRoutes);
router.use('/stores', storeRoutes);
router.use('/search', searchRoutes);

export default router;
