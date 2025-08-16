import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { User } from './src/models/index.js';

dotenv.config();

async function debugAuth() {
    try {
        // Connect to MongoDB
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('Connected to MongoDB');

        // Find the admin user
        const user = await User.findOne({ email: 'admin@pharmacy.com' }).select('+password');
        
        if (!user) {
            console.log('❌ User not found');
            return;
        }

        console.log('✅ User found:', {
            email: user.email,
            role: user.role,
            isActive: user.isActive,
            hasPassword: !!user.password,
            passwordLength: user.password ? user.password.length : 0
        });

        // Test password comparison
        const testPassword = 'admin123';
        const isValid = await user.comparePassword(testPassword);
        console.log(`Password comparison result: ${isValid}`);

        // Test manual bcrypt comparison
        const manualCompare = await bcrypt.compare(testPassword, user.password);
        console.log(`Manual bcrypt comparison: ${manualCompare}`);

        // Test if password is hashed
        console.log('Password starts with $2a$ (bcrypt hash):', user.password.startsWith('$2a$'));

    } catch (error) {
        console.error('Debug error:', error);
    } finally {
        await mongoose.disconnect();
        console.log('Disconnected from MongoDB');
    }
}

debugAuth();
