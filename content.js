// Meesho AI Optimizer - Content Script
console.log('Meesho AI Optimizer loaded');

// Detect if another Meesho extension is also running
if (window.MeeshoAPI && window.MeeshoAPI !== MeeshoAPI) {
    console.warn('Another Meesho extension detected. Disable it in chrome://extensions');
}

class MeeshoOptimizer {
    constructor() {
        this.currentShippingCost = null;
        this.isProcessing = false;
        this.shouldStop = false;
        this.isPaused = false;
        this.currentResults = [];
        this.lastImageBlob = null;
        this.modal = null;
        this.allCategories = [];
        this.init();
    }

    init() {
        console.log('Initializing Optimizer...');

        try {
            chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
                if (message.action === 'openOptimizer') {
                    this.openModal();
                    sendResponse({ success: true });
                }
                return true;
            });
        } catch (e) {
            console.warn('Could not set up message listener:', e.message);
        }

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => this.setup());
        } else {
            this.setup();
        }

        this.observeUrlChanges();
    }

    observeUrlChanges() {
        let lastUrl = location.href;
        new MutationObserver(() => {
            const url = location.href;
            if (url !== lastUrl) {
                lastUrl = url;
                setTimeout(() => this.setup(), 1000);
            }
        }).observe(document, { subtree: true, childList: true });
    }

    async setup() {
        if (this.isMeeshoPage()) {
            this.waitForElement('#changeFrontImage', () => {
                this.addOptimizerButton();
                this.detectShipping();
            });
        }
    }

    waitForElement(selector, callback, maxAttempts = 20) {
        let attempts = 0;
        const check = () => {
            const element = document.querySelector(selector);
            if (element) {
                callback(element);
            } else if (attempts < maxAttempts) {
                attempts++;
                setTimeout(check, 500);
            }
        };
        check();
    }

    isMeeshoPage() {
        return window.location.href.includes('supplier.meesho.com');
    }

    addOptimizerButton() {
        if (document.querySelector('.optimizer-btn')) return;

        const imageInput = document.querySelector('#changeFrontImage');
        if (!imageInput) return;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'optimizer-btn';
        btn.innerHTML = `
            <div class="optimizer-btn-content">
                <span class="optimizer-btn-icon">🚀</span>
                <div class="optimizer-btn-text">
                    <span class="optimizer-btn-title">AI Shipping Optimizer</span>
                    <span class="optimizer-btn-subtitle">Click to optimize</span>
                </div>
            </div>
        `;
        btn.onclick = () => this.openModal();

        const wrapper = document.createElement('div');
        wrapper.style.margin = '10px 0';
        wrapper.appendChild(btn);

        const parent = imageInput.closest('div') || imageInput.parentElement;
        if (parent) parent.appendChild(wrapper);
    }

    detectShipping() {
        const selectors = [
            'p.MuiTypography-root.MuiTypography-body1.css-v40lxd',
            '[class*="shipping"] span',
            '.MuiTypography-body1'
        ];

        for (const sel of selectors) {
            try {
                const els = document.querySelectorAll(sel);
                for (const el of els) {
                    const txt = el.textContent || '';
                    if (txt.toLowerCase().includes('shipping') && txt.includes('₹')) {
                        const m = txt.match(/₹\s*(\d+)/);
                        if (m) {
                            const cost = parseInt(m[1]);
                            if (cost > 0 && cost < 2000) {
                                this.currentShippingCost = cost;
                                return cost;
                            }
                        }
                    }
                }
            } catch(e) {}
        }
        return this.currentShippingCost;
    }

    async openModal() {
        const existing = document.getElementById('optimizer-modal');
        if (existing) existing.remove();

        this.modal = document.createElement('div');
        this.modal.id = 'optimizer-modal';
        this.modal.className = 'modal-overlay';

        this.modal.innerHTML = UI.getDashboardHTML();
        document.body.appendChild(this.modal);
        this.setupDashboardEvents();

        this.modal.onclick = (e) => {
            if (e.target === this.modal) this.closeModal();
        };

        setTimeout(() => {
            this.detectShipping();
            const el = document.getElementById('current-shipping');
            if (el && this.currentShippingCost) {
                el.textContent = '₹' + this.currentShippingCost;
            }
        }, 100);
    }

    closeModal() {
        if (this.modal) {
            this.modal.remove();
            this.modal = null;
        }
    }

    setupDashboardEvents() {
        const closeBtn = document.getElementById('close-modal');
        if (closeBtn) closeBtn.onclick = () => this.closeModal();

        // Load categories
        this.loadCategoryDropdown();

        // File upload
        const fileInput = document.getElementById('image-input');
        const uploadArea = document.getElementById('upload-area');

        if (fileInput) {
            fileInput.onchange = (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const previewBox = document.getElementById('preview-box');
                const previewImg = document.getElementById('preview-img');
                const uploadArea = document.getElementById('upload-area');
                const settingsRow = document.querySelector('.settings-row');

                if (previewBox && previewImg) {
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                        previewImg.src = ev.target.result;
                        previewBox.classList.remove('hidden');
                        if (uploadArea) uploadArea.classList.add('hidden');
                        if (settingsRow) settingsRow.classList.add('hidden');
                    };
                    reader.readAsDataURL(file);
                }

                setTimeout(() => this.processImage(file), 500);
            };
        }

        if (uploadArea) {
            uploadArea.onclick = () => fileInput?.click();

            uploadArea.ondragover = (e) => {
                e.preventDefault();
                uploadArea.style.borderColor = '#667eea';
                uploadArea.style.background = 'rgba(102,126,234,0.1)';
            };
            uploadArea.ondragleave = () => {
                uploadArea.style.borderColor = 'rgba(102,126,234,0.5)';
                uploadArea.style.background = 'transparent';
            };
            uploadArea.ondrop = (e) => {
                e.preventDefault();
                uploadArea.style.borderColor = 'rgba(102,126,234,0.5)';
                uploadArea.style.background = 'transparent';
                if (e.dataTransfer.files.length && fileInput) {
                    fileInput.files = e.dataTransfer.files;
                    fileInput.dispatchEvent(new Event('change'));
                }
            };
        }
    }

    async loadCategoryDropdown() {
        const categorySearch = document.getElementById('category-search');
        const categoryDropdown = document.getElementById('category-dropdown');
        const categoryClear = document.getElementById('category-clear');

        if (!categorySearch || !categoryDropdown) return;

        if (typeof MeeshoAPI === 'undefined') {
            categorySearch.placeholder = '❌ API not available';
            categorySearch.disabled = true;
            UI.showNotification('MeeshoAPI not loaded. Please refresh the page.', 'error');
            return;
        }

        categorySearch.placeholder = '⏳ Loading categories...';
        categorySearch.disabled = true;

        try {
            const categories = await MeeshoAPI.fetchCategories();

            if (!categories || categories.length === 0) {
                categorySearch.placeholder = '❌ No categories found';
                categorySearch.disabled = false;
                UI.showNotification('Could not load categories. Please refresh the page and try again.', 'error');
                return;
            }

            this.allCategories = categories;
            categorySearch.placeholder = '🔍 Search category...';
            categorySearch.disabled = false;

            console.log('✅ Categories loaded:', categories.length);

            categorySearch.onfocus = () => {
                this.renderCategoryDropdown(this.allCategories.slice(0, 50));
                categoryDropdown.style.display = 'block';
            };

            categorySearch.oninput = () => {
                const query = categorySearch.value.toLowerCase().trim();
                if (categoryClear) categoryClear.style.display = query ? 'block' : 'none';

                if (query.length === 0) {
                    this.renderCategoryDropdown(this.allCategories.slice(0, 50));
                } else {
                    const filtered = this.allCategories.filter(cat =>
                        cat.name.toLowerCase().includes(query) ||
                        cat.parentName.toLowerCase().includes(query)
                    ).slice(0, 30);
                    this.renderCategoryDropdown(filtered);
                }
                categoryDropdown.style.display = 'block';
            };

            if (categoryClear) {
                categoryClear.onclick = () => {
                    categorySearch.value = '';
                    categoryClear.style.display = 'none';
                    document.getElementById('category-select').value = '';
                    document.getElementById('selected-category').classList.add('hidden');
                    this.renderCategoryDropdown(this.allCategories.slice(0, 50));
                };
            }

            document.addEventListener('click', (e) => {
                if (!e.target.closest('#category-search') && !e.target.closest('#category-dropdown')) {
                    categoryDropdown.style.display = 'none';
                }
            });

        } catch (error) {
            console.error('❌ Failed to load categories:', error);
            categorySearch.placeholder = '❌ Error loading categories';
            categorySearch.disabled = false;
            UI.showNotification('Error: ' + error.message, 'error');
        }
    }

    renderCategoryDropdown(categories) {
        const dropdown = document.getElementById('category-dropdown');
        if (!dropdown) return;

        if (categories.length === 0) {
            dropdown.innerHTML = `
                <div style="padding:24px;text-align:center;">
                    <div style="font-size:32px;margin-bottom:12px;">🔍</div>
                    <div style="color:#cbd5e1;font-size:14px;font-weight:500;">No matching categories</div>
                    <div style="color:#94a3b8;font-size:12px;margin-top:4px;">Try a different search term</div>
                </div>
            `;
            return;
        }

        const grouped = {};
        categories.forEach(cat => {
            const parent = cat.parentName || 'Other';
            if (!grouped[parent]) grouped[parent] = [];
            grouped[parent].push(cat);
        });

        let html = '<div style="padding:8px 0;">';

        Object.keys(grouped).sort().forEach(parentName => {
            const cats = grouped[parentName];
            html += `
                <div style="padding:10px 16px 6px;position:sticky;top:0;background:linear-gradient(135deg,#334155,#1e293b);z-index:1;border-bottom:1px solid rgba(124,58,237,0.2);">
                    <div style="display:flex;align-items:center;gap:8px;">
                        <span style="color:#a78bfa;font-size:11px;">📂</span>
                        <span style="color:#c4b5fd;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">${parentName}</span>
                        <span style="color:#64748b;font-size:11px;font-weight:600;">(${cats.length})</span>
                    </div>
                </div>
            `;

            cats.forEach(cat => {
                html += `
                    <div class="cat-item" data-id="${cat.id}" data-name="${cat.name}" data-parent="${cat.parentName}">
                        <div style="display:flex;align-items:center;gap:10px;">
                            <span style="color:#94a3b8;font-size:11px;">›</span>
                            <span style="color:#f1f5f9;font-size:14px;font-weight:500;">${cat.name}</span>
                        </div>
                        <div style="margin-left:22px;margin-top:4px;">
                            <span style="font-size:11px;color:#64748b;font-family:monospace;">ID: ${cat.id}</span>
                        </div>
                    </div>
                `;
            });
        });

        html += '</div>';
        dropdown.innerHTML = html;

        dropdown.querySelectorAll('.cat-item').forEach(item => {
            item.onclick = () => {
                const id = item.dataset.id;
                const name = item.dataset.name;
                const parent = item.dataset.parent;

                document.getElementById('category-select').value = id;
                document.getElementById('category-search').value = name;
                document.getElementById('selected-category').classList.remove('hidden');

                const selectedNameEl = document.getElementById('selected-category-name');
                selectedNameEl.innerHTML = `
                    <span style="color:#c4b5fd;font-weight:600;">${parent}</span>
                    <span style="color:#64748b;margin:0 6px;">›</span>
                    <span style="color:#10b981;font-weight:700;">${name}</span>
                `;

                dropdown.style.display = 'none';
                document.getElementById('category-clear').style.display = 'block';

                if (typeof MeeshoAPI !== 'undefined') {
                    MeeshoAPI.setCategory(parseInt(id));
                }
            };
        });
    }

    async processImage(file) {
        console.log('📤 Processing image:', file.name, file.size, 'bytes');

        // Check category
        const categoryId = document.getElementById('category-select')?.value;
        if (!categoryId) {
            UI.showNotification('⚠️ Please select a category first', 'error');
            return;
        }
        console.log('✅ Category selected:', categoryId);

        // Check if MeeshoAPI is ready
        if (typeof MeeshoAPI === 'undefined') {
            UI.showNotification('❌ MeeshoAPI not loaded. Please refresh the page.', 'error');
            return;
        }

        if (!MeeshoAPI.isReady()) {
            UI.showNotification('⚠️ Supplier ID not detected. Please refresh the page.', 'error');
            return;
        }
        console.log('✅ MeeshoAPI ready');

        this.isProcessing = true;
        this.shouldStop = false;
        this.isPaused = false;
        this.currentResults = [];

        const targetShipping = parseInt(document.getElementById('target-shipping')?.value || 80);
        const maxAttempts = parseInt(document.getElementById('max-attempts')?.value || 100);

        console.log('🎯 Target:', targetShipping, '| Attempts:', maxAttempts);

        // Convert file to blob
        const blob = await this.fileToBlob(file);
        this.lastImageBlob = blob;
        console.log('✅ Image converted to blob');

        // Show processing UI
        const processingArea = document.getElementById('processing-area');
        const resultsArea = document.getElementById('results-area');
        const previewBox = document.getElementById('preview-box');
        const categorySection = document.querySelector('.section');

        if (processingArea) processingArea.classList.remove('hidden');
        if (resultsArea) resultsArea.classList.add('hidden');
        if (previewBox) previewBox.classList.add('hidden');
        if (categorySection) categorySection.classList.add('hidden');

        let startTime = Date.now();
        let lastAttempt = 0;
        let lastBest = null;
        let timerInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - startTime) / 1000);
            this.updateProcessingUI(lastAttempt, maxAttempts, targetShipping, lastBest, elapsed);
        }, 1000);

        try {
            console.log('🚀 Starting smart search...');
            const result = await MeeshoAPI.smartSearch(
                blob,
                targetShipping,
                maxAttempts,
                (attempt, max, best) => {
                    lastAttempt = attempt;
                    lastBest = best;
                    const elapsed = Math.floor((Date.now() - startTime) / 1000);
                    this.updateProcessingUI(attempt, max, targetShipping, best, elapsed);
                    if (attempt % 10 === 0) {
                        console.log(`📊 Progress: ${attempt}/${max} | Best: ₹${best || 'N/A'}`);
                    }
                },
                (found) => {
                    console.log('✅ Target reached:', found);
                    UI.showNotification(`🎉 Target reached! ₹${found.shippingCost}`, 'success');
                },
                () => this.shouldStop,
                () => this.isPaused
            );

            clearInterval(timerInterval);
            console.log('✅ Search completed:', result);

            if (result.success && result.results.length > 0) {
                console.log(`✅ Found ${result.results.length} results`);
                UI.showNotification(`✅ Optimization complete!`, 'success');

                this.currentResults = result.results.map(r => ({
                    ...r,
                    imageUrl: r.dataUrl
                }));
                this.showResults(this.currentResults);
            } else {
                console.warn('⚠️ No results found');
                UI.showNotification('⚠️ No results found. Try again with different settings.', 'error');
                if (processingArea) processingArea.classList.add('hidden');
            }
        } catch (error) {
            clearInterval(timerInterval);
            console.error('❌ Processing error:', error);
            UI.showNotification('❌ Error: ' + error.message, 'error');
            if (processingArea) processingArea.classList.add('hidden');
        }

        this.isProcessing = false;
    }

    fileToBlob(file) {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (e) => {
                fetch(e.target.result)
                    .then(res => res.blob())
                    .then(resolve);
            };
            reader.readAsDataURL(file);
        });
    }

    updateProcessingUI(attempt, max, target, best, elapsed) {
        const processingArea = document.getElementById('processing-area');
        if (!processingArea) return;

        processingArea.innerHTML = UI.getProcessingHTML(attempt, max, target, best, elapsed, this.isPaused);

        // Setup control buttons
        const pauseBtn = document.getElementById('pause-btn');
        const stopBtn = document.getElementById('stop-btn');

        if (pauseBtn) {
            pauseBtn.onclick = () => {
                this.isPaused = !this.isPaused;
                pauseBtn.textContent = this.isPaused ? '▶️ Resume' : '⏸️ Pause';
            };
        }

        if (stopBtn) {
            stopBtn.onclick = () => {
                this.shouldStop = true;
                UI.showNotification('Stopping...', 'info');
            };
        }
    }

    showResults(results) {
        const processingArea = document.getElementById('processing-area');
        const resultsArea = document.getElementById('results-area');

        if (processingArea) processingArea.classList.add('hidden');
        if (resultsArea) {
            resultsArea.classList.remove('hidden');
            resultsArea.innerHTML = UI.getResultsHTML(results);
            this.setupResultsEvents();
        }
    }

    setupResultsEvents() {
        // Apply buttons
        document.querySelectorAll('.apply-btn').forEach(btn => {
            btn.onclick = () => {
                const index = parseInt(btn.dataset.index);
                if (this.currentResults[index]) {
                    this.applyImage(this.currentResults[index]);
                }
            };
        });

        // Download buttons
        document.querySelectorAll('.download-btn').forEach(btn => {
            btn.onclick = () => {
                const index = parseInt(btn.dataset.index);
                if (this.currentResults[index]) {
                    this.downloadImage(this.currentResults[index]);
                }
            };
        });

        // Apply best
        const applyBestBtn = document.getElementById('apply-best-btn');
        if (applyBestBtn && this.currentResults.length > 0) {
            applyBestBtn.onclick = () => this.applyImage(this.currentResults[0]);
        }

        // New search
        const newSearchBtn = document.getElementById('new-search-btn');
        if (newSearchBtn) {
            newSearchBtn.onclick = () => {
                const resultsArea = document.getElementById('results-area');
                const previewBox = document.getElementById('preview-box');
                const uploadArea = document.getElementById('upload-area');
                const settingsRow = document.querySelector('.settings-row');
                const categorySection = document.querySelector('.section');
                const fileInput = document.getElementById('image-input');

                if (resultsArea) resultsArea.classList.add('hidden');
                if (previewBox) previewBox.classList.add('hidden');
                if (uploadArea) uploadArea.classList.remove('hidden');
                if (settingsRow) settingsRow.classList.remove('hidden');
                if (categorySection) categorySection.classList.remove('hidden');
                if (fileInput) fileInput.value = '';

                this.currentResults = [];
            };
        }

        // Retry
        const retryBtn = document.getElementById('retry-btn');
        if (retryBtn) {
            retryBtn.onclick = () => {
                if (this.lastImageBlob) {
                    const file = new File([this.lastImageBlob], 'retry.jpg', { type: 'image/jpeg' });
                    this.processImage(file);
                }
            };
        }
    }

    applyImage(result) {
        const imageUrl = result.imageUrl || result.dataUrl;
        if (!imageUrl) {
            UI.showNotification('No image to apply', 'error');
            return;
        }

        // Find the file input and trigger change
        const fileInput = document.querySelector('#changeFrontImage');
        if (fileInput) {
            fetch(imageUrl)
                .then(res => res.blob())
                .then(blob => {
                    const file = new File([blob], 'optimized.jpg', { type: 'image/jpeg' });
                    const dt = new DataTransfer();
                    dt.items.add(file);
                    fileInput.files = dt.files;
                    fileInput.dispatchEvent(new Event('change', { bubbles: true }));

                    // Wait for price to update, then trigger price box click
                    setTimeout(() => {
                        const priceBox = document.querySelector('[class*="MuiBox-root"]');
                        if (priceBox) {
                            priceBox.click();
                            console.log('✅ Triggered price box update');
                        }
                    }, 1500);

                    UI.showNotification(`✅ Applied! Shipping: ₹${result.shippingCost}`, 'success');
                    this.closeModal();
                })
                .catch(err => {
                    UI.showNotification('Failed to apply image', 'error');
                    console.error(err);
                });
        } else {
            UI.showNotification('Could not find image input', 'error');
        }
    }

    downloadImage(result) {
        const imageUrl = result.imageUrl || result.dataUrl;
        if (!imageUrl) return;

        const link = document.createElement('a');
        link.href = imageUrl;
        link.download = `optimized_${result.shippingCost}_${Date.now()}.jpg`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        UI.showNotification('Image downloaded!', 'success');
    }
}

// Initialize
const optimizer = new MeeshoOptimizer();
window.MeeshoOptimizer = optimizer;
