// Production Configuration and Optimizations
class ProductionConfig {
    constructor() {
        this.isProduction = window.location.protocol === 'https:' || window.location.hostname !== 'localhost';
        this.init();
    }

    init() {
        if (this.isProduction) {
            this.enableProductionFeatures();
            this.setupErrorReporting();
            this.setupPerformanceMonitoring();
            this.setupSecurityHeaders();
        }
    }

    enableProductionFeatures() {
        // Disable console logs in production
        if (this.isProduction) {
            console.log = () => {};
            console.debug = () => {};
            console.info = () => {};
        }

        // Enable service worker for offline support
        this.registerServiceWorker();
    }

    setupErrorReporting() {
        // Global error handler for production
        window.addEventListener('error', (event) => {
            this.logError('JavaScript Error', {
                message: event.message,
                filename: event.filename,
                lineno: event.lineno,
                colno: event.colno,
                stack: event.error?.stack,
                url: window.location.href,
                userAgent: navigator.userAgent
            });
        });

        // Unhandled promise rejection handler
        window.addEventListener('unhandledrejection', (event) => {
            this.logError('Unhandled Promise Rejection', {
                reason: event.reason,
                url: window.location.href,
                userAgent: navigator.userAgent
            });
        });
    }

    setupPerformanceMonitoring() {
        // Monitor page load performance
        if ('performance' in window) {
            window.addEventListener('load', () => {
                setTimeout(() => {
                    const perfData = performance.getEntriesByType('navigation')[0];
                    if (perfData) {
                        this.logPerformance({
                            loadTime: perfData.loadEventEnd - perfData.loadEventStart,
                            domContentLoaded: perfData.domContentLoadedEventEnd - perfData.domContentLoadedEventStart,
                            firstPaint: performance.getEntriesByName('first-paint')[0]?.startTime,
                            firstContentfulPaint: performance.getEntriesByName('first-contentful-paint')[0]?.startTime
                        });
                    }
                }, 0);
            });
        }
    }

    setupSecurityHeaders() {
        // Check for security headers
        fetch('/api/health')
            .then(response => {
                const securityHeaders = {
                    'X-Frame-Options': response.headers.get('X-Frame-Options'),
                    'X-Content-Type-Options': response.headers.get('X-Content-Type-Options'),
                    'X-XSS-Protection': response.headers.get('X-XSS-Protection'),
                    'Strict-Transport-Security': response.headers.get('Strict-Transport-Security')
                };
                
                console.log('Security Headers:', securityHeaders);
            })
            .catch(error => {
                console.warn('Could not check security headers:', error);
            });
    }

    async registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            try {
                const registration = await navigator.serviceWorker.register('/sw.js');
                console.log('Service Worker registered:', registration);
            } catch (error) {
                console.warn('Service Worker registration failed:', error);
            }
        }
    }

    logError(type, data) {
        // Send error to backend for logging
        if (this.isProduction) {
            fetch('/api/logs/error', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('pharmacy_token')}`
                },
                body: JSON.stringify({
                    type,
                    data,
                    timestamp: new Date().toISOString(),
                    url: window.location.href
                })
            }).catch(() => {
                // Silently fail if logging fails
            });
        }
    }

    logPerformance(data) {
        // Send performance data to backend
        if (this.isProduction) {
            fetch('/api/logs/performance', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('pharmacy_token')}`
                },
                body: JSON.stringify({
                    ...data,
                    timestamp: new Date().toISOString(),
                    url: window.location.href
                })
            }).catch(() => {
                // Silently fail if logging fails
            });
        }
    }

    // Production utility methods
    static sanitizeInput(input) {
        if (typeof input !== 'string') return input;
        return input
            .replace(/[<>]/g, '')
            .trim();
    }

    static validateData(data, schema) {
        // Basic data validation for production
        for (const [key, rules] of Object.entries(schema)) {
            if (rules.required && !data[key]) {
                throw new Error(`${key} is required`);
            }
            if (data[key] && rules.type && typeof data[key] !== rules.type) {
                throw new Error(`${key} must be of type ${rules.type}`);
            }
        }
        return true;
    }
}

// Initialize production configuration
const productionConfig = new ProductionConfig();

// Export for use in other modules
window.ProductionConfig = ProductionConfig;
window.productionConfig = productionConfig;
