// Dashboard Module
class Dashboard {
    constructor() {
        this.refreshInterval = null;
        this.autoRefreshEnabled = true;
    }

    async init() {
        await this.loadDashboardData();
        this.setupAutoRefresh();
    }

    async loadDashboardData() {
        try {
            // Check if user is authenticated before loading data
            if (!authManager.isAuthenticated()) {
                console.warn('User not authenticated, skipping dashboard data load');
                return;
            }

            showLoading('#dashboard-page .dashboard-stats', 'Loading dashboard data...');
            
            const data = await apiService.getDashboardData();
            if (data && data.success) {
                this.updateStats(data.data);
            }
            
            // Load additional dashboard sections
            await Promise.all([
                this.loadRecentSales().catch(e => console.warn('Failed to load recent sales:', e)),
                this.loadLowStockProducts().catch(e => console.warn('Failed to load low stock:', e)),
                this.loadExpiringProducts().catch(e => console.warn('Failed to load expiring products:', e)),
                this.loadRecentPrescriptions().catch(e => console.warn('Failed to load prescriptions:', e))
            ]);
            
        } catch (error) {
            console.error('Dashboard load error:', error);
            // Don't show error toast for dashboard failures during login
            if (authManager.isAuthenticated()) {
                showToast('Failed to load dashboard data', 'error');
            }
        }
    }

    updateStats(data) {
        // Update stat cards
        document.getElementById('today-sales').textContent = 
            Utils.formatCurrency(data.sales?.today?.revenue || 0);
        
        document.getElementById('total-products').textContent = 
            Utils.formatNumber(data.products?.totalProducts || 0);
        
        document.getElementById('pending-prescriptions').textContent = 
            Utils.formatNumber(data.prescriptions?.pendingVerification || 0);
        
        document.getElementById('low-stock-count').textContent = 
            Utils.formatNumber(data.products?.lowStockProducts || 0);
    }

    async loadRecentSales() {
        try {
            const response = await apiService.getSales({ 
                limit: 5, 
                sortBy: 'createdAt', 
                sortOrder: 'desc' 
            });
            
            const salesContainer = document.getElementById('recent-sales');
            
            if (response.data.docs && response.data.docs.length > 0) {
                salesContainer.innerHTML = response.data.docs.map(sale => `
                    <div class="list-item">
                        <div class="item-info">
                            <div class="item-title">${sale.saleNumber}</div>
                            <div class="item-subtitle">
                                ${sale.cashier?.fullName || 'Unknown'} • 
                                ${Utils.formatDate(sale.createdAt, 'DD/MM/YYYY HH:mm')}
                            </div>
                        </div>
                        <div class="item-value">
                            <div class="amount">${Utils.formatCurrency(sale.totals.total)}</div>
                            <div class="status">${Utils.getStatusBadge(sale.status)}</div>
                        </div>
                    </div>
                `).join('');
            } else {
                salesContainer.innerHTML = '<div class="empty-state">No recent sales</div>';
            }
        } catch (error) {
            console.error('Recent sales load error:', error);
            document.getElementById('recent-sales').innerHTML = 
                '<div class="error-state">Failed to load recent sales</div>';
        }
    }

    async loadLowStockProducts() {
        try {
            const response = await apiService.getLowStockProducts();
            const productsContainer = document.getElementById('low-stock-products');
            
            if (response.data.products && response.data.products.length > 0) {
                productsContainer.innerHTML = response.data.products.slice(0, 5).map(product => `
                    <div class="list-item">
                        <div class="item-info">
                            <div class="item-title">${product.name}</div>
                            <div class="item-subtitle">
                                Current: ${product.inventory.currentStock} • 
                                Min: ${product.inventory.minimumStock}
                            </div>
                        </div>
                        <div class="item-value">
                            <div class="status">${Utils.getStatusBadge(product.stockStatus)}</div>
                        </div>
                    </div>
                `).join('');
            } else {
                productsContainer.innerHTML = '<div class="empty-state">No low stock products</div>';
            }
        } catch (error) {
            console.error('Low stock products load error:', error);
            document.getElementById('low-stock-products').innerHTML = 
                '<div class="error-state">Failed to load low stock products</div>';
        }
    }

    async loadExpiringProducts() {
        try {
            const response = await apiService.getExpiringProducts(30);
            const productsContainer = document.getElementById('expiring-products');
            
            if (response.data.products && response.data.products.length > 0) {
                productsContainer.innerHTML = response.data.products.slice(0, 5).map(product => `
                    <div class="list-item">
                        <div class="item-info">
                            <div class="item-title">${product.name}</div>
                            <div class="item-subtitle">
                                Expires: ${Utils.formatDate(product.dates.expiryDate)} • 
                                Stock: ${product.inventory.currentStock}
                            </div>
                        </div>
                        <div class="item-value">
                            <div class="status">${Utils.getStatusBadge(product.expiryStatus)}</div>
                        </div>
                    </div>
                `).join('');
            } else {
                productsContainer.innerHTML = '<div class="empty-state">No expiring products</div>';
            }
        } catch (error) {
            console.error('Expiring products load error:', error);
            document.getElementById('expiring-products').innerHTML = 
                '<div class="error-state">Failed to load expiring products</div>';
        }
    }

    async loadRecentPrescriptions() {
        try {
            const response = await apiService.getPrescriptions({ 
                limit: 5, 
                sortBy: 'createdAt', 
                sortOrder: 'desc' 
            });
            
            const prescriptionsContainer = document.getElementById('recent-prescriptions');
            
            if (response.data.docs && response.data.docs.length > 0) {
                prescriptionsContainer.innerHTML = response.data.docs.map(prescription => `
                    <div class="list-item">
                        <div class="item-info">
                            <div class="item-title">${prescription.prescriptionNumber}</div>
                            <div class="item-subtitle">
                                ${prescription.patient.name} • 
                                Dr. ${prescription.doctor.name}
                            </div>
                        </div>
                        <div class="item-value">
                            <div class="status">${Utils.getStatusBadge(prescription.verificationStatus)}</div>
                        </div>
                    </div>
                `).join('');
            } else {
                prescriptionsContainer.innerHTML = '<div class="empty-state">No recent prescriptions</div>';
            }
        } catch (error) {
            console.error('Recent prescriptions load error:', error);
            document.getElementById('recent-prescriptions').innerHTML = 
                '<div class="error-state">Failed to load recent prescriptions</div>';
        }
    }

    setupAutoRefresh() {
        if (this.autoRefreshEnabled) {
            this.refreshInterval = setInterval(() => {
                this.loadDashboardData();
            }, 300000); // Refresh every 5 minutes
        }
    }

    destroy() {
        if (this.refreshInterval) {
            clearInterval(this.refreshInterval);
            this.refreshInterval = null;
        }
    }
}

// Initialize dashboard
const dashboard = new Dashboard();

// Export dashboard
window.dashboard = dashboard;
