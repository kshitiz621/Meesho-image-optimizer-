// UI Components for Meesho AI Optimizer
const UI = {

    // Main Dashboard HTML - no login required
    getDashboardHTML: function() {
        return `
            <div class="modal-content dashboard-modal">
                <!-- Compact Header -->
                <div class="compact-header">
                    <div class="header-left">
                        <span class="logo-icon">🚀</span>
                        <div>
                            <h2>AI Optimizer</h2>
                            <p class="subtitle">Reduce shipping costs</p>
                        </div>
                    </div>
                    <div class="header-right">
                        <button class="close-btn" id="close-modal">×</button>
                    </div>
                </div>

                <!-- Category Selection -->
                <div class="section">
                    <label class="section-label">📁 Category</label>
                    <div class="category-search-container">
                        <input type="text" id="category-search" placeholder="🔍 Search category..." class="search-input">
                        <input type="hidden" id="category-select">
                        <span class="clear-btn" id="category-clear">×</span>
                        <div id="category-dropdown" class="dropdown"></div>
                    </div>
                    <div id="selected-category" class="selected-category hidden">
                        <span class="check-icon">✅</span>
                        <span id="selected-category-name"></span>
                    </div>
                </div>

                <!-- Upload Area -->
                <div id="upload-area" class="upload-area">
                    <input type="file" id="image-input" accept="image/*" hidden>
                    <div class="upload-icon">📁</div>
                    <p class="upload-text">Click or drag image here</p>
                    <p class="upload-hint">JPG, PNG, WebP supported</p>
                </div>

                <!-- Preview -->
                <div id="preview-box" class="preview-box hidden">
                    <img id="preview-img" class="preview-img">
                </div>

                <!-- Settings -->
                <div class="settings-row">
                    <div class="setting">
                        <label>🎯 Target</label>
                        <select id="target-shipping" class="select-input">
                            <option value="30">≤ ₹30</option>
                            <option value="40">≤ ₹40</option>
                            <option value="50">≤ ₹50</option>
                            <option value="60">≤ ₹60</option>
                            <option value="70">≤ ₹70</option>
                            <option value="80" selected>≤ ₹80</option>
                            <option value="90">≤ ₹90</option>
                            <option value="100">≤ ₹100</option>
                        </select>
                    </div>
                    <div class="setting">
                        <label>🔄 Attempts</label>
                        <select id="max-attempts" class="select-input">
                            <option value="50">50</option>
                            <option value="100" selected>100</option>
                            <option value="200">200</option>
                        </select>
                    </div>
                </div>

                <!-- Processing & Results Areas -->
                <div id="processing-area" class="hidden"></div>
                <div id="results-area" class="hidden"></div>

                <!-- Footer -->
                <div class="modal-footer">
                    <span class="footer-text">Current Shipping: <span id="current-shipping" class="highlight">Detecting...</span></span>
                </div>
            </div>
        `;
    },

    // Processing HTML
    getProcessingHTML: function(attempt, max, target, best, elapsed, isPaused) {
        const pct = Math.round((attempt / max) * 100);
        const mins = Math.floor(elapsed / 60);
        const secs = elapsed % 60;
        const timeStr = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;

        return `
            <div class="processing-container">
                <div class="processing-icon">${isPaused ? '⏸️' : '🎯'}</div>
                <h3 class="processing-title ${isPaused ? 'paused' : ''}">${isPaused ? 'Paused' : 'Finding Best Shipping'}</h3>
                <p class="processing-target">Target: ≤ ₹${target}</p>
                <p class="processing-progress">Attempt: ${attempt} / ${max}</p>
                <p class="processing-time">⏱️ ${timeStr}</p>

                ${best !== null && best !== undefined ? `
                    <div class="best-found ${best <= target ? 'target-reached' : ''}">
                        <span class="best-label">Best Found</span>
                        <span class="best-value">₹${best}</span>
                        ${best <= target ? '<span class="target-badge">✅ Target Reached!</span>' : ''}
                    </div>
                ` : attempt > 0 ? `
                    <div class="searching">
                        <span class="search-icon">🔍</span>
                        <span>Searching for results...</span>
                    </div>
                ` : `
                    <div class="searching">
                        <span class="search-icon">⏳</span>
                        <span>Starting optimization...</span>
                    </div>
                `}

                <div class="progress-bar">
                    <div class="progress-fill ${isPaused ? 'paused' : ''}" style="width: ${pct}%"></div>
                </div>
                <span class="progress-pct">${pct}%</span>

                <div class="control-buttons">
                    <button class="btn btn-warning" id="pause-btn">${isPaused ? '▶️ Resume' : '⏸️ Pause'}</button>
                    <button class="btn btn-danger" id="stop-btn">⏹️ Stop</button>
                </div>
            </div>
        `;
    },

    // Results HTML
    getResultsHTML: function(results) {
        if (!results || results.length === 0) {
            return `
                <div class="no-results">
                    <span class="no-results-icon">😕</span>
                    <p>No results found</p>
                    <button class="btn btn-primary" id="retry-btn">🔄 Try Again</button>
                </div>
            `;
        }

        let html = `
            <div class="results-container">
                <div class="results-header">
                    <h3>✅ ${results.length} Results Found</h3>
                    <button class="btn btn-sm btn-outline" id="new-search-btn">🔄 New Search</button>
                </div>
                <div class="results-list">
        `;

        results.slice(0, 10).forEach((r, i) => {
            const isBest = i === 0;
            html += `
                <div class="result-item ${isBest ? 'best' : ''}">
                    <img src="${r.imageUrl}" class="result-img">
                    <div class="result-info">
                        <div class="result-price">
                            <span class="price-value">₹${r.shippingCost}</span>
                            ${isBest ? '<span class="best-tag">BEST</span>' : ''}
                        </div>
                        <span class="result-name">${r.name}</span>
                    </div>
                    <div class="result-actions">
                        <button class="btn btn-sm btn-primary apply-btn" data-index="${i}">Apply</button>
                        <button class="btn btn-sm btn-outline download-btn" data-index="${i}">⬇</button>
                    </div>
                </div>
            `;
        });

        html += `
                </div>
                <div class="results-footer">
                    <button class="btn btn-success btn-full" id="apply-best-btn">✨ Apply Best (₹${results[0]?.shippingCost})</button>
                </div>
            </div>
        `;

        return html;
    },

    // Show notification
    showNotification: function(message, type = 'info') {
        const existing = document.querySelector('.notification');
        if (existing) existing.remove();

        const notif = document.createElement('div');
        notif.className = `notification ${type}`;
        notif.textContent = message;
        document.body.appendChild(notif);

        setTimeout(() => notif.classList.add('show'), 10);
        setTimeout(() => {
            notif.classList.remove('show');
            setTimeout(() => notif.remove(), 300);
        }, 3000);
    }
};

window.UI = UI;
