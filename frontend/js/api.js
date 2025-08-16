// API Service Module
class ApiService {
    constructor() {
        this.baseURL = API_CONFIG.BASE_URL;
        this.timeout = API_CONFIG.TIMEOUT;
    }

    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            timeout: this.timeout,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        };

        // Add auth headers if user is authenticated
        if (authManager.isAuthenticated()) {
            config.headers.Authorization = `Bearer ${authManager.token}`;
        }

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                if (response.status === 401) {
                    authManager.handleAuthError({ status: 401 });
                }
                throw new Error(data.message || `HTTP ${response.status}`);
            }

            return data;
        } catch (error) {
            console.error('API Request Error:', error);
            throw error;
        }
    }

    // Generic CRUD operations
    async get(endpoint, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const url = queryString ? `${endpoint}?${queryString}` : endpoint;
        return this.request(url);
    }

    async post(endpoint, data) {
        return this.request(endpoint, {
            method: 'POST',
            body: JSON.stringify(data)
        });
    }

    async put(endpoint, data) {
        return this.request(endpoint, {
            method: 'PUT',
            body: JSON.stringify(data)
        });
    }

    async patch(endpoint, data) {
        return this.request(endpoint, {
            method: 'PATCH',
            body: JSON.stringify(data)
        });
    }

    async delete(endpoint) {
        return this.request(endpoint, {
            method: 'DELETE'
        });
    }

    // Products API
    async getProducts(params = {}) {
        return this.get('/products', params);
    }

    async getProduct(id) {
        return this.get(`/products/${id}`);
    }

    async createProduct(productData) {
        return this.post('/products', productData);
    }

    async updateProduct(id, productData) {
        return this.put(`/products/${id}`, productData);
    }

    async deleteProduct(id) {
        return this.delete(`/products/${id}`);
    }

    async updateProductStock(id, stockData) {
        return this.patch(`/products/${id}/stock`, stockData);
    }

    async getLowStockProducts() {
        return this.get('/products/alerts/low-stock');
    }

    async getExpiringProducts(days = 90) {
        return this.get('/products/alerts/expiring', { days });
    }

    // Sales API
    async getSales(params = {}) {
        return this.get('/sales', params);
    }

    async getSale(id) {
        return this.get(`/sales/${id}`);
    }

    async createSale(saleData) {
        return this.post('/sales', saleData);
    }

    async updateSaleStatus(id, statusData) {
        return this.patch(`/sales/${id}/status`, statusData);
    }

    async getSalesSummary(params = {}) {
        return this.get('/sales/reports/summary', params);
    }

    async getDailySalesReport(date) {
        return this.get('/sales/reports/daily', { date });
    }

    async getTopProducts(params = {}) {
        return this.get('/sales/reports/top-products', params);
    }

    // Prescriptions API
    async getPrescriptions(params = {}) {
        return this.get('/prescriptions', params);
    }

    async getPrescription(id) {
        return this.get(`/prescriptions/${id}`);
    }

    async createPrescription(prescriptionData) {
        return this.post('/prescriptions', prescriptionData);
    }

    async updatePrescription(id, prescriptionData) {
        return this.put(`/prescriptions/${id}`, prescriptionData);
    }

    async verifyPrescription(id, verificationData) {
        return this.patch(`/prescriptions/${id}/verify`, verificationData);
    }

    async dispensePrescriptionItem(prescriptionId, itemId, dispenseData) {
        return this.patch(`/prescriptions/${prescriptionId}/dispense/${itemId}`, dispenseData);
    }

    async getPrescriptionStatistics(params = {}) {
        return this.get('/prescriptions/reports/statistics', params);
    }

    async getExpiringPrescriptions(days = 7) {
        return this.get('/prescriptions/alerts/expiring', { days });
    }

    // Users API
    async getUsers(params = {}) {
        return this.get('/users', params);
    }

    async getUser(id) {
        return this.get(`/users/${id}`);
    }

    async createUser(userData) {
        return this.post('/users', userData);
    }

    async updateUser(id, userData) {
        return this.put(`/users/${id}`, userData);
    }

    async toggleUserStatus(id) {
        return this.patch(`/users/${id}/toggle-status`);
    }

    async resetUserPassword(id, passwordData) {
        return this.patch(`/users/${id}/reset-password`, passwordData);
    }

    async getUserStatistics() {
        return this.get('/users/reports/statistics');
    }

    async getUsersByRole(role) {
        return this.get(`/users/role/${role}`);
    }

    // Suppliers API
    async getSuppliers(params = {}) {
        return this.get('/suppliers', params);
    }

    async getSupplier(id) {
        return this.get(`/suppliers/${id}`);
    }

    async createSupplier(supplierData) {
        return this.post('/suppliers', supplierData);
    }

    async updateSupplier(id, supplierData) {
        return this.put(`/suppliers/${id}`, supplierData);
    }

    async updateSupplierStatus(id, statusData) {
        return this.patch(`/suppliers/${id}/status`, statusData);
    }

    async updateSupplierPerformance(id, performanceData) {
        return this.patch(`/suppliers/${id}/performance`, performanceData);
    }

    async getSupplierStatistics() {
        return this.get('/suppliers/reports/statistics');
    }

    async getTopSuppliers(limit = 10) {
        return this.get('/suppliers/reports/top-performers', { limit });
    }

    // Reports API
    async getDashboardData() {
        return this.get('/reports/dashboard');
    }

    async getSalesAnalytics(params = {}) {
        return this.get('/reports/sales-analytics', params);
    }

    async getInventoryReport(params = {}) {
        return this.get('/reports/inventory', params);
    }

    async getFinancialReport(params = {}) {
        return this.get('/reports/financial', params);
    }

    async getPrescriptionAnalytics(params = {}) {
        return this.get('/reports/prescriptions', params);
    }

    async exportData(type, params = {}) {
        return this.get(`/reports/export/${type}`, params);
    }
}

// Initialize API service
const apiService = new ApiService();

// Export API service
window.apiService = apiService;
