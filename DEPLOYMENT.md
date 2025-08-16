# Deployment Guide - Pharmacy Management System

This guide provides step-by-step instructions for deploying the Pharmacy Management System in different environments.

## 🚀 Production Deployment

### Prerequisites
- Ubuntu/CentOS server with root access
- Node.js v18+ installed
- MongoDB Atlas account or local MongoDB
- Domain name (optional)
- SSL certificate (recommended)

### Step 1: Server Setup

```bash
# Update system packages
sudo apt update && sudo apt upgrade -y

# Install Node.js (if not installed)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 for process management
sudo npm install -g pm2

# Install nginx for reverse proxy
sudo apt install nginx -y

# Install certbot for SSL (optional)
sudo apt install certbot python3-certbot-nginx -y
```

### Step 2: Application Deployment

```bash
# Clone the repository
git clone <your-repo-url> /var/www/pharmacy-system
cd /var/www/pharmacy-system

# Install backend dependencies
cd backend
npm ci --only=production

# Create production environment file
sudo nano .env
```

**Production .env file:**
```env
NODE_ENV=production
PORT=5000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/pharmacy
JWT_SECRET=your_super_secure_production_jwt_secret_minimum_32_chars
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
CORS_ORIGIN=https://yourdomain.com
```

### Step 3: Database Setup (MongoDB Atlas)

1. Create MongoDB Atlas account
2. Create a new cluster
3. Create database user with read/write permissions
4. Whitelist your server's IP address
5. Get connection string and update MONGODB_URI in .env

### Step 4: PM2 Configuration

Create PM2 ecosystem file:
```bash
# Create ecosystem.config.js
nano /var/www/pharmacy-system/ecosystem.config.js
```

```javascript
module.exports = {
  apps: [{
    name: 'pharmacy-backend',
    script: './backend/src/server.js',
    cwd: '/var/www/pharmacy-system',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'production',
      PORT: 5000
    },
    error_file: '/var/log/pharmacy/error.log',
    out_file: '/var/log/pharmacy/out.log',
    log_file: '/var/log/pharmacy/combined.log',
    time: true,
    max_memory_restart: '1G',
    node_args: '--max-old-space-size=1024'
  }]
};
```

```bash
# Create log directory
sudo mkdir -p /var/log/pharmacy
sudo chown $USER:$USER /var/log/pharmacy

# Start application with PM2
pm2 start ecosystem.config.js
pm2 save
pm2 startup
```

### Step 5: Nginx Configuration

```bash
# Create nginx configuration
sudo nano /etc/nginx/sites-available/pharmacy-system
```

```nginx
server {
    listen 80;
    server_name yourdomain.com www.yourdomain.com;

    # Frontend static files
    location / {
        root /var/www/pharmacy-system/frontend;
        index index.html;
        try_files $uri $uri/ /index.html;
        
        # Cache static assets
        location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg)$ {
            expires 1y;
            add_header Cache-Control "public, immutable";
        }
    }

    # Backend API proxy
    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 75s;
    }

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "no-referrer-when-downgrade" always;
    add_header Content-Security-Policy "default-src 'self' http: https: data: blob: 'unsafe-inline'" always;
}
```

```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/pharmacy-system /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### Step 6: SSL Certificate (Optional but Recommended)

```bash
# Get SSL certificate using Certbot
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# Auto-renewal
sudo crontab -e
# Add this line:
# 0 12 * * * /usr/bin/certbot renew --quiet
```

### Step 7: Frontend Configuration

Update frontend configuration for production:
```bash
nano /var/www/pharmacy-system/frontend/js/config.js
```

```javascript
// Update API_CONFIG.BASE_URL
const API_CONFIG = {
    BASE_URL: 'https://yourdomain.com/api', // Update this
    TIMEOUT: 30000
};
```

## 🐳 Docker Deployment

### Backend Dockerfile

```dockerfile
# backend/Dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && npm cache clean --force

# Copy source code
COPY . .

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

# Change ownership
RUN chown -R nodejs:nodejs /app
USER nodejs

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD node healthcheck.js

CMD ["npm", "start"]
```

### Docker Compose

```yaml
# docker-compose.yml
version: '3.8'

services:
  backend:
    build: ./backend
    ports:
      - "5000:5000"
    environment:
      - NODE_ENV=production
      - MONGODB_URI=mongodb://mongo:27017/pharmacy
      - JWT_SECRET=your_jwt_secret_here
    depends_on:
      - mongo
    restart: unless-stopped
    volumes:
      - ./logs:/app/logs

  frontend:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./frontend:/usr/share/nginx/html
      - ./nginx.conf:/etc/nginx/nginx.conf
    depends_on:
      - backend
    restart: unless-stopped

  mongo:
    image: mongo:6
    ports:
      - "27017:27017"
    environment:
      - MONGO_INITDB_ROOT_USERNAME=admin
      - MONGO_INITDB_ROOT_PASSWORD=password
      - MONGO_INITDB_DATABASE=pharmacy
    volumes:
      - mongo_data:/data/db
      - ./mongo-init.js:/docker-entrypoint-initdb.d/mongo-init.js:ro
    restart: unless-stopped

volumes:
  mongo_data:
```

```bash
# Deploy with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f

# Scale backend
docker-compose up -d --scale backend=3
```

## 🌐 Cloud Deployment Options

### 1. Heroku Deployment

```bash
# Install Heroku CLI
# Create Heroku app
heroku create pharmacy-system-app

# Set environment variables
heroku config:set NODE_ENV=production
heroku config:set JWT_SECRET=your_jwt_secret
heroku config:set MONGODB_URI=your_mongodb_atlas_uri

# Deploy
git push heroku main
```

**Procfile:**
```
web: npm start
```

### 2. AWS EC2 Deployment

1. Launch EC2 instance (Ubuntu 20.04)
2. Configure security groups (ports 22, 80, 443)
3. Follow the production deployment steps above
4. Use AWS RDS for MongoDB or MongoDB Atlas

### 3. DigitalOcean Droplet

1. Create Ubuntu droplet
2. Follow production deployment steps
3. Use DigitalOcean Managed MongoDB or MongoDB Atlas

### 4. Vercel (Frontend Only)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy frontend
cd frontend
vercel --prod
```

**vercel.json:**
```json
{
  "rewrites": [
    { "source": "/api/(.*)", "destination": "https://your-backend-url/api/$1" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```

## 🔧 Monitoring & Maintenance

### PM2 Monitoring

```bash
# Monitor processes
pm2 monit

# View logs
pm2 logs

# Restart application
pm2 restart pharmacy-backend

# Update application
git pull
npm ci --only=production
pm2 restart pharmacy-backend
```

### Log Rotation

```bash
# Setup logrotate
sudo nano /etc/logrotate.d/pharmacy-system
```

```
/var/log/pharmacy/*.log {
    daily
    missingok
    rotate 52
    compress
    delaycompress
    notifempty
    create 644 $USER $USER
    postrotate
        pm2 reloadLogs
    endscript
}
```

### Database Backup

```bash
# MongoDB backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
mongodump --uri="your_mongodb_uri" --out="/backup/pharmacy_$DATE"
tar -czf "/backup/pharmacy_$DATE.tar.gz" "/backup/pharmacy_$DATE"
rm -rf "/backup/pharmacy_$DATE"

# Keep only last 7 days
find /backup -name "pharmacy_*.tar.gz" -mtime +7 -delete
```

### Health Checks

Create health check endpoint:
```javascript
// backend/healthcheck.js
const http = require('http');

const options = {
  hostname: 'localhost',
  port: process.env.PORT || 5000,
  path: '/api/health',
  method: 'GET',
  timeout: 2000
};

const req = http.request(options, (res) => {
  if (res.statusCode === 200) {
    process.exit(0);
  } else {
    process.exit(1);
  }
});

req.on('error', () => {
  process.exit(1);
});

req.on('timeout', () => {
  req.destroy();
  process.exit(1);
});

req.end();
```

## 🚨 Troubleshooting

### Common Issues

1. **502 Bad Gateway**
   - Check if backend is running: `pm2 status`
   - Check nginx configuration: `sudo nginx -t`
   - Check logs: `pm2 logs`

2. **Database Connection Issues**
   - Verify MongoDB URI
   - Check network connectivity
   - Verify database credentials

3. **CORS Errors**
   - Update CORS_ORIGIN in .env
   - Restart application: `pm2 restart pharmacy-backend`

4. **SSL Certificate Issues**
   - Renew certificate: `sudo certbot renew`
   - Check certificate status: `sudo certbot certificates`

### Performance Optimization

1. **Enable Gzip Compression**
```nginx
# Add to nginx configuration
gzip on;
gzip_vary on;
gzip_min_length 1024;
gzip_types text/plain text/css text/xml text/javascript application/javascript application/json;
```

2. **Database Indexing**
```javascript
// Ensure indexes are created
db.products.createIndex({ name: "text", description: "text" });
db.products.createIndex({ category: 1, isActive: 1 });
db.sales.createIndex({ createdAt: -1 });
db.prescriptions.createIndex({ status: 1, createdAt: -1 });
```

3. **Caching Strategy**
- Implement Redis for session storage
- Cache frequently accessed data
- Use CDN for static assets

## 📊 Monitoring Tools

### Recommended Tools
- **PM2 Plus**: Process monitoring
- **New Relic**: Application performance monitoring
- **DataDog**: Infrastructure monitoring
- **Sentry**: Error tracking
- **MongoDB Compass**: Database monitoring

### Basic Monitoring Script

```bash
#!/bin/bash
# monitoring.sh

# Check if backend is running
if ! pm2 describe pharmacy-backend > /dev/null 2>&1; then
    echo "Backend is down, restarting..."
    pm2 restart pharmacy-backend
fi

# Check disk space
DISK_USAGE=$(df / | tail -1 | awk '{print $5}' | sed 's/%//')
if [ $DISK_USAGE -gt 80 ]; then
    echo "Disk usage is above 80%: $DISK_USAGE%"
fi

# Check memory usage
MEMORY_USAGE=$(free | grep Mem | awk '{printf("%.2f", $3/$2 * 100.0)}')
if (( $(echo "$MEMORY_USAGE > 80" | bc -l) )); then
    echo "Memory usage is above 80%: $MEMORY_USAGE%"
fi
```

Add to crontab:
```bash
# Check every 5 minutes
*/5 * * * * /path/to/monitoring.sh >> /var/log/monitoring.log 2>&1
```

This deployment guide covers all major deployment scenarios and provides comprehensive instructions for production deployment, monitoring, and maintenance.
