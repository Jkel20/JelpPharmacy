// Main Application Module
class PharmacyApp {
    constructor() {
        this.currentPage = 'dashboard';
        this.modules = {};
        this.initialized = false;
    }

    async init() {
        if (this.initialized) return;
        
        try {
            // Test backend connection first
            await this.testBackendConnection();
            
            // Hide loading screen
            setTimeout(() => {
                document.getElementById('loading-screen')?.classList.add('hidden');
            }, 1000);

            // Check authentication
            if (!authManager.isAuthenticated()) {
                document.getElementById('login-screen')?.classList.remove('hidden');
                return;
            }

            // Initialize user info
            await this.initUserInfo();
            
            // Setup navigation
            this.setupNavigation();
            
            // Setup sidebar toggle
            this.setupSidebarToggle();
            
            // Initialize dashboard
            try {
                if (window.dashboard) {
                    await dashboard.init();
                }
            } catch (error) {
                console.error('Dashboard initialization error:', error);
                // Continue with app initialization even if dashboard fails
            }
            
            // Setup search functionality
            this.setupSearch();
            
            this.initialized = true;
            console.log('Pharmacy Management System initialized successfully');
            
        } catch (error) {
            console.error('App initialization error:', error);
            showToast('Failed to initialize application', 'error');
        }
    }

    async initUserInfo() {
        try {
            const user = authManager.user || await authManager.getProfile();
            
            document.getElementById('user-name').textContent = user.fullName || `${user.firstName} ${user.lastName}`;
            document.getElementById('user-role').textContent = Utils.capitalize(user.role);
            
            // Update page title with user role permissions
            this.updateNavigationPermissions(user.role);
            
        } catch (error) {
            console.error('User info initialization error:', error);
        }
    }

    updateNavigationPermissions(role) {
        const navLinks = document.querySelectorAll('.nav-link');
        
        navLinks.forEach(link => {
            const page = link.dataset.page;
            const hasPermission = this.checkPagePermission(page, role);
            
            if (!hasPermission) {
                link.style.display = 'none';
            }
        });
    }

    checkPagePermission(page, role) {
        const pagePermissions = {
            'dashboard': ['admin', 'pharmacist', 'cashier'],
            'inventory': ['admin', 'pharmacist', 'cashier'],
            'sales': ['admin', 'pharmacist', 'cashier'],
            'prescriptions': ['admin', 'pharmacist', 'cashier'],
            'users': ['admin'],
            'suppliers': ['admin', 'pharmacist'],
            'reports': ['admin', 'pharmacist']
        };
        
        return pagePermissions[page]?.includes(role) || false;
    }

    setupNavigation() {
        // Handle navigation link clicks
        document.addEventListener('click', (e) => {
            const navLink = e.target.closest('.nav-link');
            if (navLink) {
                e.preventDefault();
                const page = navLink.dataset.page;
                if (page) {
                    this.navigateToPage(page);
                }
            }
        });
        
        // Handle hash changes
        window.addEventListener('hashchange', () => {
            const hash = window.location.hash.substring(1);
            if (hash) {
                // Find the nav link that matches the hash
                const navLink = document.querySelector(`.nav-link[data-page="${hash}"]`);
                if (navLink) {
                    this.navigateToPage(hash);
                }
            }
        });
        
        // Handle initial load
        const initialHash = window.location.hash.substring(1) || 'dashboard';
        this.navigateToPage(initialHash, false);
    }

    async navigateToPage(page, pushState = true) {
        if (this.currentPage === page) return;
        
        try {
            // Show loading state
            const targetPage = document.getElementById(`${page}-page`);
            if (targetPage) {
                targetPage.innerHTML = '<div class="loading">Loading...</div>';
            }
            
            // Update active nav link
            document.querySelectorAll('.nav-link').forEach(link => {
                link.classList.remove('active');
            });
            const activeLink = document.querySelector(`[data-page="${page}"]`);
            if (activeLink) {
                activeLink.classList.add('active');
            }
            
            // Update page title
            const pageTitle = Utils.capitalize(page);
            const titleElement = document.getElementById('page-title');
            if (titleElement) {
                titleElement.textContent = pageTitle;
            }
            
            // Hide all pages
            document.querySelectorAll('.page').forEach(p => {
                p.classList.remove('active');
            });
            
            // Show target page
            if (targetPage) {
                targetPage.classList.add('active');
                
                // Load page content if needed
                try {
                    await this.loadPageContent(page);
                } catch (err) {
                    console.error(`Error loading page ${page}:`, err);
                    targetPage.innerHTML = `
                        <div class="error-state">
                            <i class="fas fa-exclamation-triangle"></i>
                            <p>Failed to load ${pageTitle}. Please try again.</p>
                            <button class="btn btn-primary" onclick="app.navigateToPage('${page}')">
                                <i class="fas fa-sync"></i> Retry
                            </button>
                        </div>
                    `;
                }
            }
            
            // Update browser history
            if (pushState) {
                history.pushState({ page }, pageTitle, `#${page}`);
            }
            
            this.currentPage = page;
            
        } catch (error) {
            console.error('Navigation error:', error);
            showToast(`Failed to navigate to ${page}`, 'error');
        }
    }

    async loadPageContent(page) {
        const pageElement = document.getElementById(`${page}-page`);
        if (!pageElement) {
            throw new Error(`Page element not found for: ${page}`);
        }
        
        try {
            // Load the page HTML content if not already loaded
            if (!pageElement.dataset.loaded) {
                const response = await fetch(`pages/${page}.html`);
                if (!response.ok) {
                    throw new Error(`Failed to load ${page} page`);
                }
                pageElement.innerHTML = await response.text();
                pageElement.dataset.loaded = 'true';
            }
            
            // Initialize the page module if it exists
            const moduleName = page === 'dashboard' ? 'dashboard' : page;
            const module = window[moduleName];
            
            if (module && typeof module.init === 'function') {
                await module.init();
            }
            
            // Load page-specific data
            switch (page) {
                case 'dashboard':
                    if (window.dashboard?.loadDashboardData) {
                        await dashboard.loadDashboardData();
                    }
                    break;
                    
                case 'inventory':
                    if (window.inventory?.loadInventory) {
                        await inventory.loadInventory();
                    }
                    break;
                    
                case 'sales':
                    if (window.sales?.loadSales) {
                        await sales.loadSales();
                    }
                    break;
                    
                case 'prescriptions':
                    if (window.prescriptions?.loadPrescriptions) {
                        await prescriptions.loadPrescriptions();
                    }
                    break;
                    
                case 'users':
                    if (window.users?.loadUsers) {
                        await users.loadUsers();
                    }
                    break;
                    
                case 'suppliers':
                    if (window.suppliers?.loadSuppliers) {
                        await suppliers.loadSuppliers();
                    }
                    break;
                    
                case 'reports':
                    if (window.reports?.loadReports) {
                        await reports.loadReports();
                    }
                    break;
                    
                case 'search':
                    if (window.search?.init) {
                        await search.init();
                    }
                    break;
            }
            
        } catch (error) {
            console.error(`Error loading ${page} content:`, error);
            throw error; // Re-throw to be caught by navigateToPage
        }
    }

    async loadInventoryModule() {
        try {
            showLoading('#inventory-page', 'Loading inventory...');
            
            if (window.inventoryModule) {
                this.modules.inventory = window.inventoryModule;
                await this.modules.inventory.init();
            } else {
                // Fallback: create basic inventory page
                document.getElementById('inventory-page').innerHTML = `
                    <div class="page-header">
                        <h2>Inventory Management</h2>
                        <button class="btn btn-primary" onclick="showAddProductModal()">
                            <i class="fas fa-plus"></i> Add Product
                        </button>
                    </div>
                    <div class="inventory-content">
                        <div class="inventory-filters">
                            <input type="text" placeholder="Search products..." class="search-input">
                            <select class="filter-select">
                                <option value="">All Categories</option>
                                ${PRODUCT_CATEGORIES.map(cat => `<option value="${cat}">${cat}</option>`).join('')}
                            </select>
                        </div>
                        <div id="products-list" class="products-grid">
                            <div class="loading">Loading products...</div>
                        </div>
                    </div>
                `;
                
                // Load products
                await this.loadProducts();
            }
        } catch (error) {
            console.error('Inventory module load error:', error);
            document.getElementById('inventory-page').innerHTML = 
                '<div class="error-state">Failed to load inventory module</div>';
        }
    }

    async loadProducts() {
        try {
            const response = await apiService.getProducts({ limit: 50 });
            const productsContainer = document.getElementById('products-list');
            
            if (response.data.docs && response.data.docs.length > 0) {
                productsContainer.innerHTML = response.data.docs.map(product => `
                    <div class="product-card">
                        <div class="product-header">
                            <h4>${product.name}</h4>
                            <span class="product-category">${product.category}</span>
                        </div>
                        <div class="product-details">
                            <div class="detail-row">
                                <span>Brand:</span>
                                <span>${product.brand || 'N/A'}</span>
                            </div>
                            <div class="detail-row">
                                <span>Stock:</span>
                                <span>${product.inventory.currentStock}</span>
                            </div>
                            <div class="detail-row">
                                <span>Price:</span>
                                <span>${Utils.formatCurrency(product.pricing.sellingPrice)}</span>
                            </div>
                            <div class="detail-row">
                                <span>Status:</span>
                                ${Utils.getStatusBadge(product.stockStatus)}
                            </div>
                        </div>
                        <div class="product-actions">
                            <button class="btn btn-sm btn-secondary" onclick="editProduct('${product._id}')">
                                <i class="fas fa-edit"></i> Edit
                            </button>
                            <button class="btn btn-sm btn-primary" onclick="updateStock('${product._id}')">
                                <i class="fas fa-boxes"></i> Stock
                            </button>
                        </div>
                    </div>
                `).join('');
            } else {
                productsContainer.innerHTML = '<div class="empty-state">No products found</div>';
            }
        } catch (error) {
            console.error('Products load error:', error);
            document.getElementById('products-list').innerHTML = 
                '<div class="error-state">Failed to load products</div>';
        }
    }

    async loadSalesModule() {
        document.getElementById('sales-page').innerHTML = `
            <div class="page-header">
                <h2>Sales Management</h2>
                <button class="btn btn-primary" onclick="showNewSaleModal()">
                    <i class="fas fa-plus"></i> New Sale
                </button>
            </div>
            <div class="sales-content">
                <div id="sales-list" class="sales-list">
                    <div class="loading">Loading sales...</div>
                </div>
            </div>
        `;
        
        await this.loadSales();
    }

    async loadSales() {
        try {
            const response = await apiService.getSales({ limit: 20 });
            const salesContainer = document.getElementById('sales-list');
            
            if (response.data.docs && response.data.docs.length > 0) {
                salesContainer.innerHTML = response.data.docs.map(sale => `
                    <div class="sale-card">
                        <div class="sale-header">
                            <h4>${sale.saleNumber}</h4>
                            <span class="sale-date">${Utils.formatDate(sale.createdAt, 'DD/MM/YYYY HH:mm')}</span>
                        </div>
                        <div class="sale-details">
                            <div class="detail-row">
                                <span>Cashier:</span>
                                <span>${sale.cashier?.fullName || 'Unknown'}</span>
                            </div>
                            <div class="detail-row">
                                <span>Items:</span>
                                <span>${sale.items.length}</span>
                            </div>
                            <div class="detail-row">
                                <span>Total:</span>
                                <span>${Utils.formatCurrency(sale.totals.total)}</span>
                            </div>
                            <div class="detail-row">
                                <span>Status:</span>
                                ${Utils.getStatusBadge(sale.status)}
                            </div>
                        </div>
                    </div>
                `).join('');
            } else {
                salesContainer.innerHTML = '<div class="empty-state">No sales found</div>';
            }
        } catch (error) {
            console.error('Sales load error:', error);
            document.getElementById('sales-list').innerHTML = 
                '<div class="error-state">Failed to load sales</div>';
        }
    }

    async loadPrescriptionsModule() {
        document.getElementById('prescriptions-page').innerHTML = `
            <div class="page-header">
                <h2>Prescription Management</h2>
                <button class="btn btn-primary" onclick="showNewPrescriptionModal()">
                    <i class="fas fa-plus"></i> New Prescription
                </button>
            </div>
            <div class="prescriptions-content">
                <div id="prescriptions-list" class="prescriptions-list">
                    <div class="loading">Loading prescriptions...</div>
                </div>
            </div>
        `;
        
        await this.loadPrescriptions();
    }

    async loadPrescriptions() {
        try {
            const response = await apiService.getPrescriptions({ limit: 20 });
            const prescriptionsContainer = document.getElementById('prescriptions-list');
            
            if (response.data.docs && response.data.docs.length > 0) {
                prescriptionsContainer.innerHTML = response.data.docs.map(prescription => `
                    <div class="prescription-card">
                        <div class="prescription-header">
                            <h4>${prescription.prescriptionNumber}</h4>
                            <span class="prescription-date">${Utils.formatDate(prescription.prescriptionDate)}</span>
                        </div>
                        <div class="prescription-details">
                            <div class="detail-row">
                                <span>Patient:</span>
                                <span>${prescription.patient.name}</span>
                            </div>
                            <div class="detail-row">
                                <span>Doctor:</span>
                                <span>Dr. ${prescription.doctor.name}</span>
                            </div>
                            <div class="detail-row">
                                <span>Items:</span>
                                <span>${prescription.items.length}</span>
                            </div>
                            <div class="detail-row">
                                <span>Status:</span>
                                ${Utils.getStatusBadge(prescription.verificationStatus)}
                            </div>
                        </div>
                    </div>
                `).join('');
            } else {
                prescriptionsContainer.innerHTML = '<div class="empty-state">No prescriptions found</div>';
            }
        } catch (error) {
            console.error('Prescriptions load error:', error);
            document.getElementById('prescriptions-list').innerHTML = 
                '<div class="error-state">Failed to load prescriptions</div>';
        }
    }

    async loadUsersModule() {
        document.getElementById('users-page').innerHTML = `
            <div class="page-header">
                <h2>User Management</h2>
                <button class="btn btn-primary" onclick="showNewUserModal()">
                    <i class="fas fa-plus"></i> Add User
                </button>
            </div>
            <div class="users-content">
                <div id="users-list" class="users-list">
                    <div class="loading">Loading users...</div>
                </div>
            </div>
        `;
        
        await this.loadUsers();
    }

    async loadUsers() {
        try {
            const response = await apiService.getUsers({ limit: 50 });
            const usersContainer = document.getElementById('users-list');
            
            if (response.data.docs && response.data.docs.length > 0) {
                usersContainer.innerHTML = response.data.docs.map(user => `
                    <div class="user-card">
                        <div class="user-avatar">
                            <i class="fas fa-user"></i>
                        </div>
                        <div class="user-info">
                            <h4>${user.fullName}</h4>
                            <p>${user.email}</p>
                            <span class="user-role">${Utils.capitalize(user.role)}</span>
                            ${Utils.getStatusBadge(user.isActive ? 'Active' : 'Inactive')}
                        </div>
                        <div class="user-actions">
                            <button class="btn btn-sm btn-secondary" onclick="editUser('${user._id}')">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn btn-sm ${user.isActive ? 'btn-danger' : 'btn-success'}" 
                                    onclick="toggleUserStatus('${user._id}')">
                                <i class="fas fa-${user.isActive ? 'ban' : 'check'}"></i>
                            </button>
                        </div>
                    </div>
                `).join('');
            } else {
                usersContainer.innerHTML = '<div class="empty-state">No users found</div>';
            }
        } catch (error) {
            console.error('Users load error:', error);
            document.getElementById('users-list').innerHTML = 
                '<div class="error-state">Failed to load users</div>';
        }
    }

    async loadSuppliersModule() {
        document.getElementById('suppliers-page').innerHTML = `
            <div class="page-header">
                <h2>Supplier Management</h2>
                <button class="btn btn-primary" onclick="showNewSupplierModal()">
                    <i class="fas fa-plus"></i> Add Supplier
                </button>
            </div>
            <div class="suppliers-content">
                <div id="suppliers-list" class="suppliers-list">
                    <div class="loading">Loading suppliers...</div>
                </div>
            </div>
        `;
        
        await this.loadSuppliers();
    }

    async loadSuppliers() {
        try {
            const response = await apiService.getSuppliers({ limit: 50 });
            const suppliersContainer = document.getElementById('suppliers-list');
            
            if (response.data.docs && response.data.docs.length > 0) {
                suppliersContainer.innerHTML = response.data.docs.map(supplier => `
                    <div class="supplier-card">
                        <div class="supplier-header">
                            <h4>${supplier.name}</h4>
                            <span class="supplier-code">${supplier.code}</span>
                        </div>
                        <div class="supplier-details">
                            <div class="detail-row">
                                <span>Contact:</span>
                                <span>${supplier.contactPerson.name}</span>
                            </div>
                            <div class="detail-row">
                                <span>Phone:</span>
                                <span>${supplier.contactPerson.phone}</span>
                            </div>
                            <div class="detail-row">
                                <span>Status:</span>
                                ${Utils.getStatusBadge(supplier.status)}
                            </div>
                        </div>
                    </div>
                `).join('');
            } else {
                suppliersContainer.innerHTML = '<div class="empty-state">No suppliers found</div>';
            }
        } catch (error) {
            console.error('Suppliers load error:', error);
            document.getElementById('suppliers-list').innerHTML = 
                '<div class="error-state">Failed to load suppliers</div>';
        }
    }

    async loadReportsModule() {
        document.getElementById('reports-page').innerHTML = `
            <div class="page-header">
                <h2>Reports & Analytics</h2>
            </div>
            <div class="reports-content">
                <div class="reports-grid">
                    <div class="report-card">
                        <h3>Sales Report</h3>
                        <p>View detailed sales analytics and trends</p>
                        <button class="btn btn-primary" onclick="generateSalesReport()">Generate</button>
                    </div>
                    <div class="report-card">
                        <h3>Inventory Report</h3>
                        <p>Current stock levels and product analytics</p>
                        <button class="btn btn-primary" onclick="generateInventoryReport()">Generate</button>
                    </div>
                    <div class="report-card">
                        <h3>Financial Report</h3>
                        <p>Revenue, profit and financial analytics</p>
                        <button class="btn btn-primary" onclick="generateFinancialReport()">Generate</button>
                    </div>
                </div>
            </div>
        `;
    }

    setupSidebarToggle() {
        const toggleBtn = document.querySelector('.sidebar-toggle');
        const sidebar = document.querySelector('.sidebar');
        
        if (toggleBtn && sidebar) {
            toggleBtn.addEventListener('click', () => {
                sidebar.classList.toggle('open');
            });
        }
    }

    setupSearch() {
        const searchInput = document.querySelector('.search-box input');
        if (searchInput) {
            searchInput.addEventListener('input', Utils.debounce((e) => {
                this.performSearch(e.target.value);
            }, 300));
        }
    }

    async performSearch(query) {
        if (!query.trim()) return;
        
        try {
            // Implement global search functionality
            console.log('Searching for:', query);
            // This would search across products, sales, prescriptions, etc.
        } catch (error) {
            console.error('Search error:', error);
        }
    }

    async testBackendConnection() {
        try {
            console.log('Testing backend connection...');
            this.updateConnectionStatus('connecting', 'Connecting...');
            
            const response = await fetch(`${API_CONFIG.BASE_URL}/health`);
            const data = await response.json();
            
            if (response.ok) {
                console.log('✅ Backend connection successful:', data);
                this.updateConnectionStatus('connected', 'Connected');
                this.updateDashboardStatus('Connected', 'success');
                // Show success message
                if (window.showToast) {
                    showToast('Backend connected successfully', 'success');
                }
            } else {
                console.error('❌ Backend connection failed:', data);
                this.updateConnectionStatus('disconnected', 'Connection Failed');
                this.updateDashboardStatus('Failed', 'error');
                throw new Error('Backend health check failed');
            }
        } catch (error) {
            console.error('❌ Backend connection error:', error);
            this.updateConnectionStatus('disconnected', 'Disconnected');
            this.updateDashboardStatus('Disconnected', 'error');
            // Show error message
            if (window.showToast) {
                showToast('Cannot connect to backend server', 'error');
            }
            // Still continue with app initialization
        }
    }

    updateConnectionStatus(status, text) {
        const statusElement = document.getElementById('connection-status');
        const indicator = document.getElementById('status-indicator');
        const textElement = document.getElementById('status-text');
        
        if (statusElement && indicator && textElement) {
            statusElement.className = `connection-status ${status}`;
            textElement.textContent = text;
        }
    }

    updateDashboardStatus(status, type) {
        const statusElement = document.getElementById('backend-status');
        if (statusElement) {
            statusElement.textContent = status;
            statusElement.className = type === 'success' ? 'text-success' : 'text-error';
        }
    }
}

// Initialize application
const app = new PharmacyApp();

// Auto-initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});

// Export app
window.app = app;
