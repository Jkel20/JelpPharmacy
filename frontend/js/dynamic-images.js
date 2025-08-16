/**
 * Dynamic Web Image Integration for PharmaSys
 * Automatically searches and integrates pharmaceutical images throughout the application
 */

class DynamicImageManager {
    constructor() {
        this.imageCache = new Map();
        this.imageQueries = [
            'pharmaceutical pills medicine',
            'medical capsules pharmacy',
            'vitamin supplements health',
            'prescription drugs medication',
            'hospital pharmacy medical',
            'healthcare medicine bottles',
            'medical tablets pills',
            'pharmacy counter drugs',
            'medical supplies healthcare',
            'pharmaceutical research lab'
        ];
        this.currentImageIndex = 0;
        this.rotationInterval = null;
        this.init();
    }

    init() {
        this.preloadImages();
        this.startImageRotation();
        this.setupIntersectionObserver();
        this.addDynamicBackgrounds();
        this.enhanceExistingElements();
    }

    // Preload pharmaceutical images from web sources
    preloadImages() {
        const imageUrls = [
            'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1550572017-edd951aa8ca6?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1559181567-c3190ca9959b?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1576091160399-112ba8d25d1f?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1587854692152-cbe660dbde88?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1563213126-a4273aed2016?w=1920&h=1080&fit=crop&auto=format',
            'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=1920&h=1080&fit=crop&auto=format'
        ];

        imageUrls.forEach((url, index) => {
            const img = new Image();
            img.onload = () => {
                this.imageCache.set(`pharma-${index}`, url);
                this.updateCSSVariables();
            };
            img.src = url;
        });
    }

    // Update CSS custom properties with loaded images
    updateCSSVariables() {
        const root = document.documentElement;
        let index = 1;
        
        this.imageCache.forEach((url, key) => {
            root.style.setProperty(`--pharma-bg-${index}`, `url('${url}')`);
            root.style.setProperty(`--card-bg-${index}`, `url('${url.replace('1920&h=1080', '400&h=300')}')`);
            index++;
        });
    }

    // Start automatic image rotation for backgrounds
    startImageRotation() {
        this.rotationInterval = setInterval(() => {
            this.rotateBackgroundImages();
        }, 8000); // Change every 8 seconds
    }

    // Rotate background images across different elements
    rotateBackgroundImages() {
        const elements = document.querySelectorAll('.dashboard-card, .stat-card, .modal-content');
        
        elements.forEach((element, index) => {
            const imageIndex = (this.currentImageIndex + index) % this.imageCache.size;
            const imageUrl = Array.from(this.imageCache.values())[imageIndex];
            
            if (imageUrl) {
                element.style.backgroundImage = `linear-gradient(135deg, rgba(255, 255, 255, 0.95), rgba(74, 144, 226, 0.05)), url('${imageUrl}')`;
                element.style.backgroundSize = 'cover';
                element.style.backgroundPosition = 'center';
                
                // Add smooth transition
                element.style.transition = 'background-image 1s ease-in-out';
            }
        });
        
        this.currentImageIndex = (this.currentImageIndex + 1) % this.imageCache.size;
    }

    // Setup intersection observer for lazy loading images
    setupIntersectionObserver() {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    this.loadDynamicImage(entry.target);
                    observer.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1,
            rootMargin: '50px'
        });

        // Observe elements that should have dynamic images
        const observeElements = document.querySelectorAll(
            '.dashboard-card, .stat-card, .result-card, .nav-link, .btn'
        );
        
        observeElements.forEach(el => observer.observe(el));
    }

    // Load dynamic image for specific element
    loadDynamicImage(element) {
        const imageIndex = Math.floor(Math.random() * this.imageCache.size);
        const imageUrl = Array.from(this.imageCache.values())[imageIndex];
        
        if (imageUrl && !element.dataset.imageLoaded) {
            // Add subtle background image
            const overlay = document.createElement('div');
            overlay.className = 'dynamic-image-overlay';
            overlay.style.cssText = `
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background-image: url('${imageUrl}');
                background-size: cover;
                background-position: center;
                opacity: 0.1;
                pointer-events: none;
                z-index: -1;
                transition: opacity 0.5s ease;
            `;
            
            element.style.position = 'relative';
            element.appendChild(overlay);
            element.dataset.imageLoaded = 'true';
            
            // Animate in
            setTimeout(() => {
                overlay.style.opacity = '0.15';
            }, 100);
        }
    }

    // Add dynamic backgrounds to major sections
    addDynamicBackgrounds() {
        // Header background
        const header = document.querySelector('.header');
        if (header) {
            this.addFloatingParticles(header, 'pills');
        }

        // Sidebar background
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) {
            this.addFloatingParticles(sidebar, 'capsules');
        }

        // Main content background
        const mainContent = document.querySelector('.main-content');
        if (mainContent) {
            this.addFloatingParticles(mainContent, 'vitamins');
        }

        // Footer background
        const footer = document.querySelector('.app-footer');
        if (footer) {
            this.addFloatingParticles(footer, 'medical');
        }
    }

    // Add floating pharmaceutical particles
    addFloatingParticles(container, type) {
        const particleContainer = document.createElement('div');
        particleContainer.className = `floating-particles floating-${type}`;
        particleContainer.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            right: 0;
            bottom: 0;
            pointer-events: none;
            z-index: 0;
            overflow: hidden;
        `;

        // Create particles based on type
        const particleCount = type === 'medical' ? 15 : 10;
        const icons = this.getParticleIcons(type);

        for (let i = 0; i < particleCount; i++) {
            const particle = document.createElement('div');
            particle.className = 'floating-particle';
            particle.innerHTML = `<i class="${icons[i % icons.length]}"></i>`;
            
            const size = Math.random() * 20 + 10;
            const animationDuration = Math.random() * 20 + 15;
            const delay = Math.random() * 10;
            
            particle.style.cssText = `
                position: absolute;
                left: ${Math.random() * 100}%;
                font-size: ${size}px;
                color: rgba(74, 144, 226, 0.1);
                animation: floatingPharma ${animationDuration}s ease-in-out infinite;
                animation-delay: ${delay}s;
                pointer-events: none;
            `;
            
            particleContainer.appendChild(particle);
        }

        container.style.position = 'relative';
        container.appendChild(particleContainer);
    }

    // Get appropriate icons for particle type
    getParticleIcons(type) {
        const iconSets = {
            pills: ['fas fa-pills', 'fas fa-tablet-alt', 'fas fa-capsules'],
            capsules: ['fas fa-capsules', 'fas fa-pills', 'fas fa-prescription-bottle'],
            vitamins: ['fas fa-leaf', 'fas fa-seedling', 'fas fa-apple-alt'],
            medical: ['fas fa-stethoscope', 'fas fa-heartbeat', 'fas fa-user-md', 'fas fa-hospital']
        };
        
        return iconSets[type] || iconSets.pills;
    }

    // Enhance existing elements with dynamic effects
    enhanceExistingElements() {
        // Enhance buttons
        this.enhanceButtons();
        
        // Enhance cards
        this.enhanceCards();
        
        // Enhance navigation
        this.enhanceNavigation();
        
        // Enhance forms
        this.enhanceForms();
    }

    // Enhance buttons with dynamic effects
    enhanceButtons() {
        const buttons = document.querySelectorAll('.btn, button');
        
        buttons.forEach(button => {
            button.addEventListener('mouseenter', (e) => {
                this.createRippleEffect(e.target, e);
                this.addButtonGlow(e.target);
            });
            
            button.addEventListener('mouseleave', (e) => {
                this.removeButtonGlow(e.target);
            });
            
            button.addEventListener('click', (e) => {
                this.createClickEffect(e.target, e);
            });
        });
    }

    // Create ripple effect on button hover
    createRippleEffect(element, event) {
        const ripple = document.createElement('div');
        ripple.className = 'button-ripple';
        
        const rect = element.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const x = event.clientX - rect.left - size / 2;
        const y = event.clientY - rect.top - size / 2;
        
        ripple.style.cssText = `
            position: absolute;
            width: ${size}px;
            height: ${size}px;
            left: ${x}px;
            top: ${y}px;
            background: radial-gradient(circle, rgba(74, 144, 226, 0.3) 0%, transparent 70%);
            border-radius: 50%;
            transform: scale(0);
            animation: rippleEffect 0.6s ease-out;
            pointer-events: none;
            z-index: 1;
        `;
        
        element.style.position = 'relative';
        element.appendChild(ripple);
        
        setTimeout(() => {
            if (ripple.parentNode) {
                ripple.parentNode.removeChild(ripple);
            }
        }, 600);
    }

    // Add button glow effect
    addButtonGlow(element) {
        element.style.boxShadow = '0 0 20px rgba(74, 144, 226, 0.5)';
        element.style.transform = 'translateY(-2px) scale(1.02)';
    }

    // Remove button glow effect
    removeButtonGlow(element) {
        element.style.boxShadow = '';
        element.style.transform = '';
    }

    // Create click effect
    createClickEffect(element, event) {
        const clickEffect = document.createElement('div');
        clickEffect.className = 'click-effect';
        
        const rect = element.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        clickEffect.style.cssText = `
            position: absolute;
            left: ${x}px;
            top: ${y}px;
            width: 4px;
            height: 4px;
            background: rgba(255, 255, 255, 0.8);
            border-radius: 50%;
            transform: scale(0);
            animation: clickExpand 0.4s ease-out;
            pointer-events: none;
            z-index: 2;
        `;
        
        element.appendChild(clickEffect);
        
        setTimeout(() => {
            if (clickEffect.parentNode) {
                clickEffect.parentNode.removeChild(clickEffect);
            }
        }, 400);
    }

    // Enhance cards with dynamic effects
    enhanceCards() {
        const cards = document.querySelectorAll('.dashboard-card, .stat-card, .result-card');
        
        cards.forEach(card => {
            card.addEventListener('mouseenter', () => {
                this.addCardParallax(card);
            });
            
            card.addEventListener('mousemove', (e) => {
                this.updateCardParallax(card, e);
            });
            
            card.addEventListener('mouseleave', () => {
                this.removeCardParallax(card);
            });
        });
    }

    // Add parallax effect to cards
    addCardParallax(card) {
        card.style.transition = 'transform 0.1s ease-out';
    }

    // Update card parallax based on mouse position
    updateCardParallax(card, event) {
        const rect = card.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        
        const centerX = rect.width / 2;
        const centerY = rect.height / 2;
        
        const rotateX = (y - centerY) / centerY * -10;
        const rotateY = (x - centerX) / centerX * 10;
        
        card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(10px)`;
    }

    // Remove parallax effect from cards
    removeCardParallax(card) {
        card.style.transition = 'transform 0.3s ease-out';
        card.style.transform = '';
    }

    // Enhance navigation with dynamic effects
    enhanceNavigation() {
        const navLinks = document.querySelectorAll('.nav-link');
        
        navLinks.forEach(link => {
            link.addEventListener('mouseenter', () => {
                this.addNavLinkEffect(link);
            });
            
            link.addEventListener('mouseleave', () => {
                this.removeNavLinkEffect(link);
            });
        });
    }

    // Add navigation link effect
    addNavLinkEffect(link) {
        const icon = link.querySelector('i');
        if (icon) {
            icon.style.transform = 'scale(1.2) rotate(5deg)';
            icon.style.transition = 'transform 0.3s ease';
        }
    }

    // Remove navigation link effect
    removeNavLinkEffect(link) {
        const icon = link.querySelector('i');
        if (icon) {
            icon.style.transform = '';
        }
    }

    // Enhance forms with dynamic effects
    enhanceForms() {
        const inputs = document.querySelectorAll('input, textarea, select');
        
        inputs.forEach(input => {
            input.addEventListener('focus', () => {
                this.addInputFocusEffect(input);
            });
            
            input.addEventListener('blur', () => {
                this.removeInputFocusEffect(input);
            });
        });
    }

    // Add input focus effect
    addInputFocusEffect(input) {
        const parent = input.parentElement;
        if (parent) {
            parent.style.transform = 'scale(1.02)';
            parent.style.boxShadow = '0 0 15px rgba(74, 144, 226, 0.3)';
            parent.style.transition = 'all 0.3s ease';
        }
    }

    // Remove input focus effect
    removeInputFocusEffect(input) {
        const parent = input.parentElement;
        if (parent) {
            parent.style.transform = '';
            parent.style.boxShadow = '';
        }
    }

    // Add required CSS animations
    addDynamicStyles() {
        const style = document.createElement('style');
        style.textContent = `
            @keyframes rippleEffect {
                to {
                    transform: scale(2);
                    opacity: 0;
                }
            }
            
            @keyframes clickExpand {
                to {
                    transform: scale(20);
                    opacity: 0;
                }
            }
            
            @keyframes floatingPharma {
                0%, 100% { transform: translateY(0px) rotate(0deg); }
                25% { transform: translateY(-10px) rotate(90deg); }
                50% { transform: translateY(-5px) rotate(180deg); }
                75% { transform: translateY(-15px) rotate(270deg); }
            }
        `;
        
        document.head.appendChild(style);
    }

    // Clean up resources
    destroy() {
        if (this.rotationInterval) {
            clearInterval(this.rotationInterval);
        }
        
        // Remove all dynamic elements
        const dynamicElements = document.querySelectorAll('.dynamic-image-overlay, .floating-particles, .button-ripple, .click-effect');
        dynamicElements.forEach(el => el.remove());
    }
}

// Initialize the dynamic image manager when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.dynamicImageManager = new DynamicImageManager();
});

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = DynamicImageManager;
}
