# Pharmacy Management System

A comprehensive web-based pharmacy management system built with Node.js, Express.js, MongoDB, and vanilla JavaScript. This system streamlines pharmacy operations including inventory management, sales tracking, prescription handling, user management, and comprehensive reporting.

## 🚀 Features

### Core Functionality
- **Inventory Management**: Track products, stock levels, expiry dates, and categories
- **Sales Processing**: Complete POS system with multiple payment methods
- **Prescription Management**: Digital prescription handling with verification workflow
- **User Management**: Role-based access control (Admin, Pharmacist, Cashier, Customer)
- **Reporting & Analytics**: Comprehensive reports on sales, inventory, and prescriptions
- **Supplier Management**: Track suppliers and their performance metrics
- **Notification System**: Real-time alerts for low stock, expiring products, and pending prescriptions

### Technical Features
- **RESTful API**: Well-structured backend with comprehensive endpoints
- **Authentication**: JWT-based secure authentication system
- **Role-based Authorization**: Hierarchical permission system
- **Data Validation**: Comprehensive input validation and sanitization
- **Pagination**: Efficient data loading with pagination support
- **Search & Filtering**: Advanced search capabilities across all modules
- **Responsive Design**: Modern, mobile-friendly user interface
- **Real-time Updates**: Live dashboard with auto-refresh capabilities

## 📋 Prerequisites

- **Node.js** v18 or higher
- **MongoDB** (local installation or MongoDB Atlas)
- **Git** (for version control)
- **Modern web browser** (Chrome, Firefox, Safari, Edge)

## 🛠️ Installation & Setup

### Quick Setup (Windows)
```bat
# Clone the repository
git clone <repository-url>
cd pharmacy-management-system

# Run the setup script
setup.bat
```

### Manual Setup

1. **Clone the Repository**
   ```bash
   git clone <repository-url>
   cd pharmacy-management-system
   ```

2. **Backend Setup**
   ```bash
   cd backend
   npm install
   ```

3. **Environment Configuration**
   ```bash
   # Copy environment template
   copy env.sample .env
   
   # Edit .env file with your configuration
   ```

4. **Database Setup**
   ```bash
   # Test MongoDB connection
   node test-connection.js
   
   # Start the backend server
   npm run dev
   ```

5. **Frontend Setup**
   - Open `frontend/index.html` in a web browser
   - Or serve using a local web server:
   ```bash
   
   # Using Node.js http-server
   npx http-server frontend -p 3000
   ```

## ⚙️ Configuration

### Environment Variables
Create `backend/.env` from `backend/env.sample`:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database Configuration
MONGODB_URI=mongodb://127.0.0.1:27017/pharmacy

# Authentication
JWT_SECRET=your_super_secure_jwt_secret_key_here

# Security & Rate Limiting
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
CORS_ORIGIN=*
```

### Database Configuration
- **Local MongoDB**: Install MongoDB locally and use `mongodb://127.0.0.1:27017/pharmacy`
- **MongoDB Atlas**: Create a cluster and use the connection string provided
- **Database Name**: `pharmacy` (automatically created)

## 🏗️ Project Structure

```
pharmacy-management-system/
├── backend/                    # Backend API server
│   ├── src/
│   │   ├── config/            # Database and app configuration
│   │   │   └── db.js
│   │   ├── middleware/        # Express middleware
│   │   │   ├── auth.js        # Authentication middleware
│   │   │   ├── validation.js  # Input validation
│   │   │   └── error.js       # Error handling
│   │   ├── models/            # MongoDB data models
│   │   │   ├── User.js        # User model
│   │   │   ├── Product.js     # Product model
│   │   │   ├── Sale.js        # Sales model
│   │   │   ├── Prescription.js # Prescription model
│   │   │   ├── Supplier.js    # Supplier model
│   │   │   └── index.js       # Model exports
│   │   ├── routes/            # API route handlers
│   │   │   ├── auth.js        # Authentication routes
│   │   │   ├── products.js    # Product management
│   │   │   ├── sales.js       # Sales management
│   │   │   ├── prescriptions.js # Prescription management
│   │   │   ├── users.js       # User management
│   │   │   ├── suppliers.js   # Supplier management
│   │   │   ├── reports.js     # Reports and analytics
│   │   │   ├── notifications.js # Notification system
│   │   │   └── index.js       # Route aggregation
│   │   ├── app.js             # Express app configuration
│   │   └── server.js          # Server entry point
│   ├── package.json           # Dependencies and scripts
│   ├── env.sample             # Environment template
│   └── test-connection.js     # Database connection test
├── frontend/                   # Frontend web application
│   ├── css/
│   │   └── style.css          # Main stylesheet
│   ├── js/
│   │   ├── config.js          # App configuration
│   │   ├── auth.js            # Authentication logic
│   │   ├── api.js             # API service layer
│   │   ├── utils.js           # Utility functions
│   │   ├── dashboard.js       # Dashboard functionality
│   │   └── app.js             # Main application logic
│   └── index.html             # Main HTML file
├── setup.bat                  # Windows setup script
└── README.md                  # This file
```

## 🚦 API Endpoints

### Authentication
- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/profile` - Get user profile
- `PUT /api/auth/profile` - Update profile
- `PUT /api/auth/change-password` - Change password

### Products
- `GET /api/products` - List products with pagination
- `POST /api/products` - Create new product
- `GET /api/products/:id` - Get product details
- `PUT /api/products/:id` - Update product
- `PATCH /api/products/:id/stock` - Update stock levels
- `GET /api/products/alerts/low-stock` - Get low stock alerts
- `GET /api/products/alerts/expiring` - Get expiring products

### Sales
- `GET /api/sales` - List sales with pagination
- `POST /api/sales` - Create new sale
- `GET /api/sales/:id` - Get sale details
- `PATCH /api/sales/:id/status` - Update sale status
- `GET /api/sales/reports/summary` - Sales summary
- `GET /api/sales/reports/daily` - Daily sales report

### Prescriptions
- `GET /api/prescriptions` - List prescriptions
- `POST /api/prescriptions` - Create prescription
- `GET /api/prescriptions/:id` - Get prescription details
- `PATCH /api/prescriptions/:id/verify` - Verify prescription
- `PATCH /api/prescriptions/:id/dispense/:itemId` - Dispense medication

### Users (Admin only)
- `GET /api/users` - List users
- `POST /api/users` - Create user
- `PUT /api/users/:id` - Update user
- `PATCH /api/users/:id/toggle-status` - Toggle user status

### Reports
- `GET /api/reports/dashboard` - Dashboard statistics
- `GET /api/reports/sales-analytics` - Sales analytics
- `GET /api/reports/inventory` - Inventory report
- `GET /api/reports/financial` - Financial report

## 👥 User Roles & Permissions

### Administrator
- Full system access
- User management
- System configuration
- All reports and analytics

### Pharmacist
- Product management
- Prescription verification
- Sales management
- Supplier management
- Financial reports

### Cashier
- Sales processing
- Basic product viewing
- Prescription dispensing
- Basic reports

### Customer
- View own prescriptions
- Basic product information

## 🔧 Development

### Available Scripts

**Backend:**
- `npm run dev` - Start development server with nodemon
- `npm start` - Start production server
- `node test-connection.js` - Test database connection

**Database:**
- The system automatically creates collections and indexes
- Sample data can be added through the admin interface

### Adding New Features

1. **Backend**: Add routes in `src/routes/`, models in `src/models/`
2. **Frontend**: Add JavaScript modules in `js/`, update `app.js`
3. **Styling**: Update `css/style.css` with new component styles

## 🚀 Deployment

### Production Setup

1. **Environment Configuration**
   ```env
   NODE_ENV=production
   MONGODB_URI=your_production_mongodb_uri
   JWT_SECRET=your_production_jwt_secret
   PORT=5000
   ```

2. **Database Setup**
   - Use MongoDB Atlas for production
   - Enable authentication and SSL
   - Set up proper indexes

3. **Frontend Deployment**
   - Serve static files through nginx or Apache
   - Update API_CONFIG.BASE_URL in `config.js`

4. **Backend Deployment**
   - Use PM2 for process management
   - Set up reverse proxy with nginx
   - Enable HTTPS with SSL certificates

### Docker Deployment (Optional)

```dockerfile
# Dockerfile example for backend
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

## 🧪 Testing

### Manual Testing
1. Start the backend server
2. Open the frontend in a browser
3. Test login with demo credentials:
   - **Admin**: admin@pharmacy.com / admin123
   - **Pharmacist**: pharmacist@pharmacy.com / pharm123

### API Testing
Use tools like Postman or curl to test API endpoints:
```bash
# Health check
curl http://localhost:5000/api/health

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@pharmacy.com","password":"admin123"}'
```

## 🐛 Troubleshooting

### Common Issues

1. **MongoDB Connection Failed**
   - Ensure MongoDB is running
   - Check connection string in `.env`
   - Verify network connectivity

2. **CORS Errors**
   - Update `CORS_ORIGIN` in `.env`
   - Ensure frontend and backend URLs match

3. **Authentication Issues**
   - Check JWT_SECRET configuration
   - Verify token expiration settings
   - Clear browser localStorage

4. **Port Already in Use**
   - Change PORT in `.env`
   - Kill existing processes on the port

### Logs and Debugging
- Backend logs are displayed in the console
- Frontend errors appear in browser developer tools
- Enable debug mode by setting `NODE_ENV=development`

## 📈 Performance Optimization

- **Database Indexing**: Indexes are automatically created for frequently queried fields
- **Pagination**: All list endpoints support pagination to handle large datasets
- **Caching**: Consider implementing Redis for session storage in production
- **CDN**: Use CDN for static assets in production

## 🔒 Security Considerations

- **Authentication**: JWT tokens with configurable expiration
- **Authorization**: Role-based access control
- **Input Validation**: Comprehensive validation using express-validator
- **Rate Limiting**: Configurable rate limiting to prevent abuse
- **Password Security**: Bcrypt hashing with salt rounds
- **CORS**: Configurable CORS settings
- **XSS Protection**: Built-in XSS protection middleware

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

For support and questions:
- Create an issue in the repository
- Check the troubleshooting section
- Review the API documentation

## 🎯 Future Enhancements

- **Mobile App**: React Native or Flutter mobile application
- **Barcode Scanning**: Integration with barcode scanners
- **Email Notifications**: Automated email alerts
- **Backup System**: Automated database backups
- **Multi-language Support**: Internationalization
- **Advanced Analytics**: Machine learning for demand forecasting
- **Integration APIs**: Third-party pharmacy systems integration
