// Advanced Drug Search System
class DrugSearchManager {
    constructor() {
        this.searchCache = new Map();
        this.searchHistory = Utils.getStorage('search_history', []);
        this.webSearchEnabled = true;
        this.debounceTimer = null;
    }

    // Initialize search functionality
    init() {
        this.setupSearchInterface();
        this.bindEvents();
        this.loadSearchHistory();
    }

    // Setup search interface
    setupSearchInterface() {
        const searchContainer = document.getElementById('search-container');
        if (!searchContainer) return;

        searchContainer.innerHTML = `
            <div class="search-wrapper">
                <div class="search-header">
                    <h2><i class="fas fa-search"></i> Drug & Supplement Search</h2>
                    <p>Search our database and web resources for medicines, supplements, and health products</p>
                </div>
                
                <div class="search-input-container">
                    <div class="search-box">
                        <i class="fas fa-search search-icon"></i>
                        <input 
                            type="text" 
                            id="drug-search-input" 
                            placeholder="Search for drugs, supplements, or health products..."
                            autocomplete="off"
                        >
                        <div class="search-filters">
                            <button class="filter-btn active" data-filter="all">
                                <i class="fas fa-globe"></i> All
                            </button>
                            <button class="filter-btn" data-filter="database">
                                <i class="fas fa-database"></i> Database
                            </button>
                            <button class="filter-btn" data-filter="web">
                                <i class="fas fa-cloud"></i> Web
                            </button>
                        </div>
                    </div>
                    
                    <div class="search-suggestions" id="search-suggestions"></div>
                </div>

                <div class="search-tabs">
                    <button class="tab-btn active" data-tab="results">
                        <i class="fas fa-list"></i> Results
                    </button>
                    <button class="tab-btn" data-tab="history">
                        <i class="fas fa-history"></i> History
                    </button>
                    <button class="tab-btn" data-tab="favorites">
                        <i class="fas fa-star"></i> Favorites
                    </button>
                </div>

                <div class="search-content">
                    <div class="tab-content active" id="results-tab">
                        <div class="search-results" id="search-results">
                            <div class="search-placeholder">
                                <i class="fas fa-search fa-3x"></i>
                                <h3>Start searching for drugs and supplements</h3>
                                <p>Enter a drug name, active ingredient, or condition to find relevant products</p>
                            </div>
                        </div>
                    </div>
                    
                    <div class="tab-content" id="history-tab">
                        <div class="search-history" id="search-history"></div>
                    </div>
                    
                    <div class="tab-content" id="favorites-tab">
                        <div class="search-favorites" id="search-favorites"></div>
                    </div>
                </div>
            </div>
        `;
    }

    // Bind search events
    bindEvents() {
        const searchInput = document.getElementById('drug-search-input');
        const filterBtns = document.querySelectorAll('.filter-btn');
        const tabBtns = document.querySelectorAll('.tab-btn');

        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.handleSearchInput(e));
            searchInput.addEventListener('keydown', (e) => this.handleKeyDown(e));
            searchInput.addEventListener('focus', () => this.showSuggestions());
        }

        filterBtns.forEach(btn => {
            btn.addEventListener('click', (e) => this.handleFilterChange(e));
        });

        tabBtns.forEach(btn => {
            btn.addEventListener('click', (e) => this.handleTabChange(e));
        });

        // Close suggestions when clicking outside
        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-input-container')) {
                this.hideSuggestions();
            }
        });
    }

    // Handle search input with debouncing
    handleSearchInput(e) {
        const query = e.target.value.trim();
        
        clearTimeout(this.debounceTimer);
        this.debounceTimer = setTimeout(() => {
            if (query.length >= 2) {
                this.performSearch(query);
                this.updateSuggestions(query);
            } else {
                this.clearResults();
            }
        }, 300);
    }

    // Handle keyboard navigation
    handleKeyDown(e) {
        const suggestions = document.querySelectorAll('.suggestion-item');
        const activeSuggestion = document.querySelector('.suggestion-item.active');
        
        switch (e.key) {
            case 'ArrowDown':
                e.preventDefault();
                this.navigateSuggestions(suggestions, 'down');
                break;
            case 'ArrowUp':
                e.preventDefault();
                this.navigateSuggestions(suggestions, 'up');
                break;
            case 'Enter':
                e.preventDefault();
                if (activeSuggestion) {
                    this.selectSuggestion(activeSuggestion.textContent);
                } else {
                    this.performSearch(e.target.value.trim());
                }
                break;
            case 'Escape':
                this.hideSuggestions();
                break;
        }
    }

    // Navigate through suggestions
    navigateSuggestions(suggestions, direction) {
        const current = document.querySelector('.suggestion-item.active');
        let index = current ? Array.from(suggestions).indexOf(current) : -1;
        
        if (current) current.classList.remove('active');
        
        if (direction === 'down') {
            index = (index + 1) % suggestions.length;
        } else {
            index = index <= 0 ? suggestions.length - 1 : index - 1;
        }
        
        if (suggestions[index]) {
            suggestions[index].classList.add('active');
        }
    }

    // Perform comprehensive search
    async performSearch(query) {
        if (!query) return;

        this.showLoading();
        this.addToSearchHistory(query);

        const activeFilter = document.querySelector('.filter-btn.active').dataset.filter;
        const results = {
            database: [],
            web: [],
            total: 0
        };

        try {
            // Search database
            if (activeFilter === 'all' || activeFilter === 'database') {
                results.database = await this.searchDatabase(query);
            }

            // Search web
            if (activeFilter === 'all' || activeFilter === 'web') {
                results.web = await this.searchWeb(query);
            }

            results.total = results.database.length + results.web.length;
            this.displayResults(results, query);

        } catch (error) {
            console.error('Search error:', error);
            this.showError('Search failed. Please try again.');
        }
    }

    // Search local database
    async searchDatabase(query) {
        try {
            const response = await API.request(`/products/search?q=${encodeURIComponent(query)}&limit=20`);
            return response.data.docs || [];
        } catch (error) {
            console.error('Database search error:', error);
            return [];
        }
    }

    // Search web for medicines and supplements
    async searchWeb(query) {
        try {
            // Perform web search with images
            const searchResults = await this.performWebSearch(query, true);
            return searchResults;
        } catch (error) {
            console.error('Web search error:', error);
            return [];
        }
    }

    // Fetch web results (mock implementation - would integrate with real API)
    async fetchWebResults(query) {
        // This would integrate with APIs like:
        // - FDA Drug Database
        // - RxNorm API
        // - OpenFDA API
        // - PubChem API
        
        // Mock data for demonstration
        const mockResults = [
            {
                id: 'web_1',
                name: 'Paracetamol 500mg',
                type: 'Medicine',
                description: 'Pain reliever and fever reducer',
                activeIngredient: 'Acetaminophen',
                manufacturer: 'Various',
                indication: 'Pain, fever',
                dosage: '500mg tablets',
                source: 'FDA Database',
                url: 'https://example.com/paracetamol',
                image: 'https://via.placeholder.com/100x100?text=PAR'
            },
            {
                id: 'web_2',
                name: 'Vitamin D3 1000 IU',
                type: 'Supplement',
                description: 'Essential vitamin for bone health',
                activeIngredient: 'Cholecalciferol',
                manufacturer: 'Various',
                indication: 'Vitamin D deficiency',
                dosage: '1000 IU capsules',
                source: 'NIH Database',
                url: 'https://example.com/vitamin-d3',
                image: 'https://via.placeholder.com/100x100?text=VD3'
            }
        ];

        // Filter mock results based on query
        return mockResults.filter(item => 
            item.name.toLowerCase().includes(query.toLowerCase()) ||
            item.activeIngredient.toLowerCase().includes(query.toLowerCase()) ||
            item.indication.toLowerCase().includes(query.toLowerCase())
        );
    }

    // Render search results with enhanced display and image galleries
    renderResults(databaseResults, webResults) {
        const resultsContainer = document.getElementById('search-results');
        
        if (!databaseResults.length && !webResults.length) {
            resultsContainer.innerHTML = `
                <div class="no-results fade-in">
                    <i class="fas fa-search fa-3x pulse"></i>
                    <h3>No results found</h3>
                    <p>Try different keywords or check your spelling</p>
                    <div class="search-suggestions-alt">
                        <button class="suggestion-btn hover-lift" onclick="drugSearch.performSearch('paracetamol')">Try "Paracetamol"</button>
                        <button class="suggestion-btn hover-lift" onclick="drugSearch.performSearch('vitamin d')">Try "Vitamin D"</button>
                        <button class="suggestion-btn hover-lift" onclick="drugSearch.performSearch('antibiotics')">Try "Antibiotics"</button>
                    </div>
                </div>
            `;
            return;
        }

        let html = `
            <div class="results-header slide-down">
                <h3>Search Results (${databaseResults.length + webResults.length} found)</h3>
                <div class="results-actions">
                    <button class="btn btn-outline hover-lift" onclick="drugSearch.showImageGallery()">
                        <i class="fas fa-images"></i> View Images
                    </button>
                    <button class="btn btn-outline hover-lift" onclick="drugSearch.exportResults()">
                        <i class="fas fa-download"></i> Export
                    </button>
                    <button class="btn btn-outline hover-lift" onclick="drugSearch.clearResults()">
                        <i class="fas fa-times"></i> Clear
                    </button>
                </div>
            </div>
        `;

        // Database results section
        if (databaseResults.length > 0) {
            html += `
                <div class="results-section fade-in-up">
                    <h4><i class="fas fa-database"></i> Database Results (${databaseResults.length})</h4>
                    <div class="results-grid">
            `;
            
            databaseResults.forEach((result, index) => {
                html += this.renderResultCard(result, 'database', index);
            });
            
            html += `</div></div>`;
        }

        // Web results section
        if (webResults.length > 0) {
            html += `
                <div class="results-section fade-in-up">
                    <h4><i class="fas fa-globe"></i> Web Results (${webResults.length})</h4>
                    <div class="results-grid">
            `;
            
            webResults.forEach((result, index) => {
                html += this.renderResultCard(result, 'web', index);
            });
            
            html += `</div></div>`;
        }

        resultsContainer.innerHTML = html;
        this.initializeImageLazyLoading();
    }

    // Render database item
    renderDatabaseItem(item) {
        const stockStatus = this.getStockStatus(item.quantity);
        const expiryStatus = this.getExpiryStatus(item.expiryDate);

        return `
            <div class="result-card database-result" data-id="${item._id}">
                <div class="result-header">
                    <h5>${item.name}</h5>
                    <div class="result-badges">
                        <span class="badge badge-primary">Database</span>
                        <span class="badge badge-${stockStatus.class}">${stockStatus.text}</span>
                    </div>
                </div>
                <div class="result-body">
                    <div class="result-info">
                        <p><strong>Category:</strong> ${item.category}</p>
                        <p><strong>Price:</strong> ${Utils.formatCurrency(item.price)}</p>
                        <p><strong>Quantity:</strong> ${item.quantity}</p>
                        <p><strong>Expiry:</strong> ${Utils.formatDate(item.expiryDate)} 
                           <span class="badge badge-${expiryStatus.class}">${expiryStatus.text}</span>
                        </p>
                        ${item.description ? `<p><strong>Description:</strong> ${item.description}</p>` : ''}
                    </div>
                </div>
                <div class="result-actions">
                    <button class="btn btn-sm btn-primary" onclick="drugSearch.viewDetails('${item._id}', 'database')">
                        <i class="fas fa-eye"></i> View
                    </button>
                    <button class="btn btn-sm btn-success" onclick="drugSearch.addToCart('${item._id}')">
                    </button>
                </div>
            </div>
        `;
    }

    // Render image section with lazy loading and gallery support
    renderImageSection(result) {
        if (result.primaryImage || (result.images && result.images.length > 0)) {
            const primaryImage = result.primaryImage || (result.images && result.images[0] ? result.images[0].url : null);
            const imageCount = result.images ? result.images.length : 1;
            
            return `
                <div class="result-image-container">
                    <div class="result-image">
                        <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='80' height='80'%3E%3Crect width='80' height='80' fill='%23f0f0f0'/%3E%3C/svg%3E" 
                             data-src="${primaryImage}" 
                             alt="${result.name}" 
                             class="lazy-image image-hover-zoom"
                             loading="lazy">
                        <div class="image-loading-spinner">
                            <i class="fas fa-spinner fa-spin"></i>
                        </div>
                    </div>
                    ${imageCount > 1 ? `
                        <div class="image-count-badge">
                            <i class="fas fa-images"></i> ${imageCount}
                        </div>
                    ` : ''}
                </div>
            `;
        }
        return `
            <div class="result-image-container">
                <div class="result-image no-image">
                    <i class="fas fa-pills fa-2x"></i>
                    <span>No Image</span>
                </div>
            </div>
        `;
    }

    // Initialize lazy loading for images
    initializeImageLazyLoading() {
        const lazyImages = document.querySelectorAll('.lazy-image');
        
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        const spinner = img.parentElement.querySelector('.image-loading-spinner');
                        
                        img.src = img.dataset.src;
                        img.classList.add('fade-in');
                        
                        img.onload = () => {
                            if (spinner) spinner.style.display = 'none';
                            img.classList.add('loaded');
                        };
                        
                        img.onerror = () => {
                            if (spinner) spinner.style.display = 'none';
                            img.parentElement.innerHTML = `
                                <div class="image-error">
                                    <i class="fas fa-exclamation-triangle"></i>
                                    <span>Image not available</span>
                                </div>
                            `;
                        };
                        
                        observer.unobserve(img);
                    }
                });
            });
            
            lazyImages.forEach(img => imageObserver.observe(img));
        } else {
            // Fallback for browsers without IntersectionObserver
            lazyImages.forEach(img => {
                img.src = img.dataset.src;
            });
        }
    }

    // Show image gallery modal
    async showImageGallery() {
        const query = document.getElementById('search-input').value;
        if (!query) return;

        try {
            const images = await this.searchImages(query, 20);
            this.displayImageGalleryModal(images, query);
        } catch (error) {
            console.error('Image gallery error:', error);
            showToast('Failed to load image gallery', 'error');
        }
    }

    // Display image gallery modal
    displayImageGalleryModal(images, query) {
        const modal = document.createElement('div');
        modal.className = 'modal image-gallery-modal fade-in';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3><i class="fas fa-images"></i> Images for "${query}"</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <div class="image-gallery-grid">
                        ${images.map((img, index) => `
                            <div class="gallery-item hover-lift" style="animation-delay: ${index * 0.05}s">
                                <img src="${img.thumbnail}" 
                                     data-full="${img.url}" 
                                     alt="${img.title}"
                                     class="gallery-image"
                                     onclick="drugSearch.showFullImage('${img.url}', '${img.title}')">
                                <div class="gallery-item-info">
                                    <h5>${img.title}</h5>
                                    <p>${img.source}</p>
                                    <div class="gallery-tags">
                                        ${img.tags ? img.tags.map(tag => `<span class="tag">${tag}</span>`).join('') : ''}
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Close modal on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    // Show individual image modal
    showImageModal(resultId) {
        const result = this.lastResults.find(r => r.id === resultId);
        if (!result || !result.images) return;

        this.displayImageGalleryModal(result.images, result.name);
    }

    // Show full size image
    showFullImage(imageUrl, title) {
        const modal = document.createElement('div');
        modal.className = 'modal full-image-modal fade-in';
        modal.innerHTML = `
            <div class="modal-content full-image-content">
                <div class="modal-header">
                    <h3>${title}</h3>
                    <button class="modal-close" onclick="this.closest('.modal').remove()">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
                <div class="modal-body">
                    <img src="${imageUrl}" alt="${title}" class="full-size-image zoom-on-hover">
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    // Get stock status
    getStockStatus(quantity) {
        if (quantity === 0) return { class: 'danger', text: 'Out of Stock' };
        if (quantity < 10) return { class: 'warning', text: 'Low Stock' };
        return { class: 'success', text: 'In Stock' };
    }

    // Get expiry status
    getExpiryStatus(expiryDate) {
        const days = Utils.getDaysUntil(expiryDate);
        if (days < 0) return { class: 'danger', text: 'Expired' };
        if (days < 30) return { class: 'warning', text: 'Expiring Soon' };
        return { class: 'success', text: 'Good' };
    }

    // Update search suggestions
    async updateSuggestions(query) {
        const suggestionsContainer = document.getElementById('search-suggestions');
        
        try {
            const suggestions = await this.getSuggestions(query);
            
            if (suggestions.length > 0) {
                suggestionsContainer.innerHTML = suggestions
                    .map(suggestion => `
                        <div class="suggestion-item" onclick="drugSearch.selectSuggestion('${suggestion}')">
                            <i class="fas fa-search"></i>
                            <span>${suggestion}</span>
                        </div>
                    `).join('');
                suggestionsContainer.classList.add('show');
            } else {
                this.hideSuggestions();
            }
        } catch (error) {
            console.error('Suggestions error:', error);
        }
    }

    // Get search suggestions
    async getSuggestions(query) {
        // Combine database suggestions with common drug names
        const commonDrugs = [
            'Paracetamol', 'Ibuprofen', 'Aspirin', 'Amoxicillin', 'Vitamin C',
            'Vitamin D', 'Calcium', 'Iron', 'Zinc', 'Magnesium', 'Omega 3',
            'Probiotics', 'Multivitamin', 'Folic Acid', 'B Complex'
        ];

        const filtered = commonDrugs.filter(drug => 
            drug.toLowerCase().includes(query.toLowerCase())
        );

        // Add search history suggestions
        const historyMatches = this.searchHistory.filter(term =>
            term.toLowerCase().includes(query.toLowerCase())
        ).slice(0, 3);

        return [...new Set([...filtered.slice(0, 5), ...historyMatches])];
    }

    // Show/hide suggestions
    showSuggestions() {
        const input = document.getElementById('drug-search-input');
        if (input.value.length >= 2) {
            this.updateSuggestions(input.value);
        }
    }

    hideSuggestions() {
        const suggestionsContainer = document.getElementById('search-suggestions');
        suggestionsContainer.classList.remove('show');
    }

    // Select suggestion
    selectSuggestion(suggestion) {
        const searchInput = document.getElementById('drug-search-input');
        searchInput.value = suggestion;
        this.hideSuggestions();
        this.performSearch(suggestion);
    }

    // Handle filter changes
    handleFilterChange(e) {
        document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
        e.target.classList.add('active');
        
        const query = document.getElementById('drug-search-input').value.trim();
        if (query) {
            this.performSearch(query);
        }
    }

    // Handle tab changes
    handleTabChange(e) {
        const tabName = e.target.dataset.tab;
        
        document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
        
        e.target.classList.add('active');
        document.getElementById(`${tabName}-tab`).classList.add('active');
        
        if (tabName === 'history') {
            this.loadSearchHistory();
        } else if (tabName === 'favorites') {
            this.loadFavorites();
        }
    }

    // Search history management
    addToSearchHistory(query) {
        if (!this.searchHistory.includes(query)) {
            this.searchHistory.unshift(query);
            this.searchHistory = this.searchHistory.slice(0, 20); // Keep last 20
            Utils.setStorage('search_history', this.searchHistory);
        }
    }

    loadSearchHistory() {
        const historyContainer = document.getElementById('search-history');
        
        if (this.searchHistory.length === 0) {
            historyContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-history fa-2x"></i>
                    <h3>No search history</h3>
                    <p>Your recent searches will appear here</p>
                </div>
            `;
            return;
        }

        historyContainer.innerHTML = `
            <div class="history-header">
                <h4>Recent Searches</h4>
                <button class="btn btn-sm btn-outline" onclick="drugSearch.clearHistory()">
                    <i class="fas fa-trash"></i> Clear All
                </button>
            </div>
            <div class="history-list">
                ${this.searchHistory.map(term => `
                    <div class="history-item">
                        <i class="fas fa-history"></i>
                        <span onclick="drugSearch.selectSuggestion('${term}')">${term}</span>
                        <button class="remove-btn" onclick="drugSearch.removeFromHistory('${term}')">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                `).join('')}
            </div>
        `;
    }

    clearHistory() {
        this.searchHistory = [];
        Utils.removeStorage('search_history');
        this.loadSearchHistory();
        showToast('Search history cleared', 'success');
    }

    removeFromHistory(term) {
        this.searchHistory = this.searchHistory.filter(t => t !== term);
        Utils.setStorage('search_history', this.searchHistory);
        this.loadSearchHistory();
    }

    // Favorites management
    addToFavorites(id, type) {
        const favorites = Utils.getStorage('search_favorites', []);
        const favorite = { id, type, timestamp: new Date() };
        
        if (!favorites.find(f => f.id === id && f.type === type)) {
            favorites.push(favorite);
            Utils.setStorage('search_favorites', favorites);
            showToast('Added to favorites', 'success');
        } else {
            showToast('Already in favorites', 'info');
        }
    }

    loadFavorites() {
        const favoritesContainer = document.getElementById('search-favorites');
        const favorites = Utils.getStorage('search_favorites', []);
        
        if (favorites.length === 0) {
            favoritesContainer.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-star fa-2x"></i>
                    <h3>No favorites yet</h3>
                    <p>Star items from search results to save them here</p>
                </div>
            `;
            return;
        }

        favoritesContainer.innerHTML = `
            <div class="favorites-header">
                <h4>Favorite Items</h4>
                <button class="btn btn-sm btn-outline" onclick="drugSearch.clearFavorites()">
                    <i class="fas fa-trash"></i> Clear All
                </button>
            </div>
            <div class="favorites-list">
                ${favorites.map(fav => `
                    <div class="favorite-item">
                        <i class="fas fa-star"></i>
                        <span>${fav.id} (${fav.type})</span>
                        <small>${Utils.formatDate(fav.timestamp)}</small>
                        <button class="remove-btn" onclick="drugSearch.removeFromFavorites('${fav.id}', '${fav.type}')">
                            <i class="fas fa-times"></i>
                        </button>
                    </div>
                `).join('')}
            </div>
        `;
    }

    clearFavorites() {
        Utils.removeStorage('search_favorites');
        this.loadFavorites();
        showToast('Favorites cleared', 'success');
    }

    removeFromFavorites(id, type) {
        const favorites = Utils.getStorage('search_favorites', []);
        const updated = favorites.filter(f => !(f.id === id && f.type === type));
        Utils.setStorage('search_favorites', updated);
        this.loadFavorites();
    }

    // Utility methods
    showLoading() {
        const resultsContainer = document.getElementById('search-results');
        resultsContainer.innerHTML = `
            <div class="loading-state">
                <i class="fas fa-spinner fa-spin fa-2x"></i>
                <h3>Searching...</h3>
                <p>Looking through database and web resources</p>
            </div>
        `;
    }

    showError(message) {
        const resultsContainer = document.getElementById('search-results');
        resultsContainer.innerHTML = `
            <div class="error-state">
                <i class="fas fa-exclamation-triangle fa-2x"></i>
                <h3>Search Error</h3>
                <p>${message}</p>
                <button class="btn btn-primary" onclick="location.reload()">
                    <i class="fas fa-refresh"></i> Retry
                </button>
            </div>
        `;
    }

    clearResults() {
        const resultsContainer = document.getElementById('search-results');
        resultsContainer.innerHTML = `
            <div class="search-placeholder">
                <i class="fas fa-search fa-3x"></i>
                <h3>Start searching for drugs and supplements</h3>
                <p>Enter a drug name, active ingredient, or condition to find relevant products</p>
            </div>
        `;
    }

    // Action methods
    viewDetails(id, type) {
        // Implementation for viewing detailed information
        showModal('Product Details', `Loading details for ${type} item ${id}...`);
    }

    addToCart(id) {
        // Implementation for adding to cart
        showToast('Added to cart', 'success');
    }

    requestQuote(id) {
        // Implementation for requesting quote
        showModal('Request Quote', `Request quote form for item ${id}`);
    }

    exportResults() {
        // Implementation for exporting results
        showToast('Results exported', 'success');
    }
}

// Initialize search system
const drugSearch = new DrugSearchManager();

// Export to global scope
window.drugSearch = drugSearch;
window.DrugSearchManager = DrugSearchManager;
