// Authentication Module
class AuthManager {
    constructor() {
        this.token = localStorage.getItem('pharmacy_token');
        this.user = JSON.parse(localStorage.getItem('pharmacy_user') || 'null');
    }

    async login(email, password) {
        try {
            const response = await apiService.post('/auth/login', { email, password });

            if (response.success) {
                this.setToken(response.data.token);
                this.setUser(response.data.user);
                return { success: true, user: response.data.user };
            }

            return { success: false, message: response.message };
        } catch (error) {
            console.error('Login error:', error);
            return { success: false, message: error.message || 'Login failed. Please try again.' };
        }
    }

    async logout() {
        try {
            if (this.token) {
                await fetch(`${API_CONFIG.BASE_URL}/auth/logout`, {
                    method: 'POST',
                    headers: {
                        'Authorization': `Bearer ${this.token}`,
                        'Content-Type': 'application/json'
                    }
                });
            }
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            // Clear local storage
            this.token = null;
            this.user = null;
            localStorage.removeItem('pharmacy_token');
            localStorage.removeItem('pharmacy_user');
        }
    }

    async getProfile() {
        try {
            const response = await fetch(`${API_CONFIG.BASE_URL}/auth/profile`, {
                headers: {
                    'Authorization': `Bearer ${this.token}`
                }
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Failed to fetch profile');
            }

            this.user = data.data.user;
            localStorage.setItem('pharmacy_user', JSON.stringify(this.user));

            return data.data.user;
        } catch (error) {
            console.error('Profile fetch error:', error);
            throw error;
        }
    }

    async updateProfile(profileData) {
        try {
            const response = await fetch(`${API_CONFIG.BASE_URL}/auth/profile`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(profileData)
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Failed to update profile');
            }

            this.user = data.data.user;
            localStorage.setItem('pharmacy_user', JSON.stringify(this.user));

            return data.data.user;
        } catch (error) {
            console.error('Profile update error:', error);
            throw error;
        }
    }

    async changePassword(currentPassword, newPassword) {
        try {
            const response = await fetch(`${API_CONFIG.BASE_URL}/auth/change-password`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${this.token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ currentPassword, newPassword })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Failed to change password');
            }

            return data;
        } catch (error) {
            console.error('Password change error:', error);
            throw error;
        }
    }

    setToken(token) {
        this.token = token;
        localStorage.setItem('pharmacy_token', token);
    }

    setUser(user) {
        this.user = user;
        localStorage.setItem('pharmacy_user', JSON.stringify(user));
    }

    isAuthenticated() {
        return !!(this.token && this.user);
    }

    hasPermission(permission) {
        if (!this.user) return false;
        
        const userPermissions = PERMISSIONS[this.user.role] || [];
        return userPermissions.includes('*') || userPermissions.includes(permission);
    }

    getAuthHeaders() {
        return {
            'Authorization': `Bearer ${this.token}`,
            'Content-Type': 'application/json'
        };
    }

    handleAuthError(error) {
        if (error.status === 401 || error.message?.includes('token')) {
            this.logout();
            window.location.reload();
        }
    }
}

// Initialize auth manager
const authManager = new AuthManager();

// Login form handler
document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('login-form');
    const togglePassword = document.querySelector('.toggle-password');
    const passwordInput = document.getElementById('password');

    // Toggle password visibility
    if (togglePassword) {
        togglePassword.addEventListener('click', function() {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            
            const icon = this.querySelector('i');
            icon.classList.toggle('fa-eye');
            icon.classList.toggle('fa-eye-slash');
        });
    }

    // Handle login form submission
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const email = document.getElementById('email').value;
            const password = document.getElementById('loginPassword').value;
            const submitBtn = loginForm.querySelector('.login-btn');
            
            // Show loading state
            const originalText = submitBtn.innerHTML;
            submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing In...';
            submitBtn.disabled = true;

            try {
                const result = await authManager.login(email, password);
                
                if (result.success) {
                    // Hide login screen and show main app
                    document.getElementById('login-screen').classList.add('hidden');
                    document.getElementById('main-app').classList.remove('hidden');
                    
                    // Initialize the application
                    if (window.app && window.app.init) {
                        await window.app.init();
                    }
                    
                    showToast('Login successful!', 'success');
                } else {
                    showToast(result.message || 'Invalid email or password', 'error');
                }
            } catch (error) {
                console.error('Login error:', error);
                showToast('Login failed. Please try again.', 'error');
            } finally {
                // Restore button state
                submitBtn.innerHTML = originalText;
                submitBtn.disabled = false;
            }
        });
    }

    // Handle logout
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', async function() {
            try {
                await authManager.logout();
                
                // Show login screen and hide main app
                document.getElementById('main-app').classList.add('hidden');
                document.getElementById('login-screen').classList.remove('hidden');
                
                showToast('Logged out successfully', 'info');
            } catch (error) {
                console.error('Logout error:', error);
                showToast('Logout failed', 'error');
            }
        });
    }

    // Check if user is already authenticated
    if (authManager.isAuthenticated()) {
        document.getElementById('login-screen').classList.add('hidden');
        document.getElementById('main-app').classList.remove('hidden');
    }
});

// Export auth manager
window.authManager = authManager;
