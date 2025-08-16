# Production Deployment Guide

## 🚀 **Pharmacy Management System - Production Ready**

This guide covers deploying your Pharmacy Management System to production with enterprise-grade security, performance, and reliability.

## 📋 **Prerequisites**

- **Server**: Ubuntu 20.04+ or CentOS 8+ (recommended)
- **Node.js**: Version 18+ LTS
- **MongoDB**: Atlas cluster or local installation
- **Domain**: SSL certificate required
- **Memory**: Minimum 2GB RAM
- **Storage**: Minimum 20GB SSD

## 🔧 **Installation Steps**

### **Step 1: Server Setup**

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18 LTS
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2 globally
sudo npm install -g pm2

# Install Nginx
sudo apt install nginx -y

# Install Certbot for SSL
sudo apt install certbot python3-certbot-nginx -y
```

### **Step 2: Application Deployment**

```bash
# Clone repository
git clone https://github.com/yourusername/pharmacy-management-system.git
cd pharmacy-management-system

# Install dependencies
cd backend
npm ci --only=production

# Create production environment
cp env.production .env
# Edit .env with your production values

# Create required directories
mkdir -p logs uploads

# Set permissions
sudo chown -R $USER:$USER logs uploads
chmod 755 logs uploads
```

### **Step 3: Environment Configuration**

Edit `backend/.env` with production values:

```env
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/pharmacy
JWT_SECRET=your-super-secure-jwt-secret-here
CORS_ORIGIN=https://yourdomain.com
LOG_LEVEL=info
```

### **Step 4: Start Application**

```bash
# Start with PM2
pm2 start ecosystem.config.js --env production

# Save PM2 configuration
pm2 save
pm2 startup

# Check status
pm2 status
pm2 logs pharmacy-api
```

### **Step 5: Nginx Configuration**

```bash
# Copy Nginx config
sudo cp nginx.conf /etc/nginx/sites-available/pharmacy
sudo ln -s /etc/nginx/sites-available/pharmacy /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
sudo systemctl enable nginx
```

### **Step 6: SSL Certificate**

```bash
# Get SSL certificate
sudo certbot --nginx -d yourdomain.com

# Auto-renewal
sudo crontab -e
# Add: 0 12 * * * /usr/bin/certbot renew --quiet
```

## 🐳 **Docker Deployment (Alternative)**

### **Option 1: Docker Compose**

```bash
# Build and start
docker-compose up -d --build

# Check logs
docker-compose logs -f pharmacy-app

# Scale if needed
docker-compose up -d --scale pharmacy-app=3
```

### **Option 2: Docker Swarm**

```bash
# Initialize swarm
docker swarm init

# Deploy stack
docker stack deploy -c docker-compose.yml pharmacy

# Check services
docker service ls
docker service ps pharmacy_pharmacy-app
```

## 🔒 **Security Hardening**

### **Firewall Configuration**

```bash
# UFW firewall
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable

# Or iptables
sudo iptables -A INPUT -p tcp --dport 22 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 80 -j ACCEPT
sudo iptables -A INPUT -p tcp --dport 443 -j ACCEPT
sudo iptables -P INPUT DROP
```

### **Security Headers**

The application already includes:
- Helmet.js for security headers
- CORS protection
- Rate limiting
- XSS protection
- Content Security Policy

### **Database Security**

- Use MongoDB Atlas with IP whitelisting
- Enable MongoDB authentication
- Use strong passwords
- Regular security updates

## 📊 **Monitoring & Logging**

### **PM2 Monitoring**

```bash
# Web interface
pm2 web

# Monitor processes
pm2 monit

# View logs
pm2 logs --lines 100
```

### **Application Logs**

```bash
# View application logs
tail -f logs/combined.log
tail -f logs/error.log

# Log rotation (add to crontab)
0 0 * * * find /path/to/logs -name "*.log" -mtime +7 -delete
```

### **System Monitoring**

```bash
# Install monitoring tools
sudo apt install htop iotop nethogs -y

# Monitor system resources
htop
iotop
nethogs
```

## 🔄 **Deployment Automation**

### **GitHub Actions Workflow**

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy to Production

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Deploy to server
        uses: appleboy/ssh-action@v0.1.5
        with:
          host: ${{ secrets.HOST }}
          username: ${{ secrets.USERNAME }}
          key: ${{ secrets.KEY }}
          script: |
            cd /var/www/pharmacy
            git pull origin main
            npm ci --only=production
            pm2 reload ecosystem.config.js --env production
```

### **Deployment Script**

Create `deploy.sh`:

```bash
#!/bin/bash
set -e

echo "Starting deployment..."

# Pull latest changes
git pull origin main

# Install dependencies
npm ci --only=production

# Restart application
pm2 reload ecosystem.config.js --env production

# Check health
sleep 5
curl -f http://localhost:3000/health || exit 1

echo "Deployment completed successfully!"
```

## 🚨 **Troubleshooting**

### **Common Issues**

1. **Port already in use**
   ```bash
   sudo netstat -tulpn | grep :3000
   sudo kill -9 <PID>
   ```

2. **Permission denied**
   ```bash
   sudo chown -R $USER:$USER /var/www/pharmacy
   chmod -R 755 /var/www/pharmacy
   ```

3. **MongoDB connection failed**
   - Check IP whitelist in MongoDB Atlas
   - Verify connection string
   - Check network connectivity

4. **PM2 not starting**
   ```bash
   pm2 delete all
   pm2 start ecosystem.config.js --env production
   ```

### **Health Checks**

```bash
# Application health
curl http://localhost:3000/health

# Nginx status
sudo systemctl status nginx

# PM2 status
pm2 status
pm2 logs --lines 50
```

## 📈 **Performance Optimization**

### **Database Optimization**

- Enable MongoDB indexes
- Use connection pooling
- Monitor slow queries

### **Application Optimization**

- Enable compression
- Use PM2 clustering
- Implement caching (Redis)

### **Nginx Optimization**

- Enable gzip compression
- Use HTTP/2
- Implement caching headers

## 🔄 **Backup & Recovery**

### **Database Backup**

```bash
# MongoDB backup
mongodump --uri="mongodb+srv://username:password@cluster.mongodb.net/pharmacy"

# Automated backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
mongodump --uri="$MONGODB_URI" --out="/backup/mongo_$DATE"
tar -czf "/backup/mongo_$DATE.tar.gz" "/backup/mongo_$DATE"
rm -rf "/backup/mongo_$DATE"
```

### **Application Backup**

```bash
# Backup application files
tar -czf "/backup/app_$(date +%Y%m%d_%H%M%S).tar.gz" /var/www/pharmacy

# Backup logs
tar -czf "/backup/logs_$(date +%Y%m%d_%H%M%S).tar.gz" /var/www/pharmacy/logs
```

## 📞 **Support & Maintenance**

### **Regular Maintenance**

- Weekly: Check logs and performance
- Monthly: Update dependencies
- Quarterly: Security audit
- Annually: Full system review

### **Contact Information**

- **Technical Support**: support@yourdomain.com
- **Emergency**: +233 XX XXX XXXX
- **Documentation**: https://docs.yourdomain.com

---

## 🎯 **Production Checklist**

- [ ] Server hardened and secured
- [ ] SSL certificate installed
- [ ] Environment variables configured
- [ ] Database connection tested
- [ ] Application started with PM2
- [ ] Nginx configured and tested
- [ ] Firewall configured
- [ ] Monitoring enabled
- [ ] Backup strategy implemented
- [ ] Health checks passing
- [ ] Performance tested
- [ ] Security audit completed

**Your Pharmacy Management System is now production-ready! 🚀**
