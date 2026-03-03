// Meesho API Integration for Credits Extension
const MeeshoAPI = {
    endpoints: {
        uploadImage: 'https://supplier.meesho.com/catalogingapi/api/singleCatalogUpload/uploadSingleCatalogImages',
        fetchDuplicatePid: 'https://supplier.meesho.com/catalogingapi/api/priceRecommendation/fetchDuplicatePid',
        getTransferPrice: 'https://supplier.meesho.com/catalogingapi/api/singleCatalogUpload/getTransferPrice',
        fetchCategories: 'https://supplier.meesho.com/catalogingapi/api/bulkCatalogUpload/fetchCategoryTreeOld'
    },

    cache: {
        supplierId: null,
        supplierTag: null,
        categoryId: null,
        browserId: null,
        price: 100,
        categories: null
    },

    badgeCache: {},

    init: function() {
        this.detectAllValues();
        console.log('📦 MeeshoAPI initialized');
    },

    detectAllValues: function() {
        this.cache.browserId = this.getCookie('browser_id') || '';
        const urlMatch = window.location.href.match(/\/cataloging\/([^\/]+)/);
        if (urlMatch) this.cache.supplierTag = urlMatch[1];
        this.cache.supplierId = this.detectSupplierId();
        this.cache.price = this.detectPrice();
        console.log('🔍 Detected:', {
            supplierId: this.cache.supplierId,
            supplierTag: this.cache.supplierTag,
            browserId: this.cache.browserId ? 'Yes' : 'No'
        });
    },

    getCookie: function(name) {
        const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
        return match ? decodeURIComponent(match[2]) : '';
    },

    detectSupplierId: function() {
        try {
            const mpCookie = this.getCookie('mp_a66867feba42257f4b46689d52d48f86_mixpanel');
            if (mpCookie) {
                const decoded = JSON.parse(mpCookie);
                if (decoded.Supplier_id) {
                    console.log('✅ Supplier ID from cookie:', decoded.Supplier_id);
                    return decoded.Supplier_id;
                }
            }
        } catch(e) {
            console.warn('Cookie parse error:', e);
        }

        try {
            const keys = Object.keys(localStorage);
            for (const key of keys) {
                if (key.includes('supplier') || key.includes('user')) {
                    const val = localStorage.getItem(key);
                    if (val) {
                        const parsed = JSON.parse(val);
                        if (parsed.supplier_id || parsed.supplierId) {
                            const id = parsed.supplier_id || parsed.supplierId;
                            console.log('✅ Supplier ID from localStorage:', id);
                            return id;
                        }
                    }
                }
            }
        } catch(e) {}
        
        console.warn('⚠️ Supplier ID not found');
        return null;
    },

    detectPrice: function() {
        const inputs = document.querySelectorAll('input');
        for (const inp of inputs) {
            const name = (inp.name || '').toLowerCase();
            if ((name.includes('price') || name === 'mrp') && inp.value && parseInt(inp.value) > 0) {
                return parseInt(inp.value);
            }
        }
        return 100;
    },

    setCategory: function(id) {
        this.cache.categoryId = parseInt(id);
        console.log('📁 Category set:', id);
    },

    getHeaders: function() {
        return {
            'accept': 'application/json, text/plain, */*',
            'content-type': 'application/json;charset=UTF-8',
            'client-type': 'd-web',
            'client-package-version': '1.0.1',
            'browser-id': this.cache.browserId || '',
            'identifier': this.cache.supplierTag || '',
            'supplier-id': this.cache.supplierId ? String(this.cache.supplierId) : ''
        };
    },

    fetchCategories: async function() {
        if (this.cache.categories) {
            console.log('📂 Using cached categories:', this.cache.categories.length);
            return this.cache.categories;
        }
        console.log('🔄 Fetching categories from API...');
        try {
            if (!this.cache.supplierId) {
                console.error('❌ Cannot fetch categories: Supplier ID not found');
                throw new Error('Supplier ID not detected. Please refresh the page.');
            }
            const resp = await fetch(this.endpoints.fetchCategories, {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ bulk_upload_enabled: false, supplier_id: this.cache.supplierId, identifier: this.cache.supplierTag }),
                credentials: 'include'
            });
            if (!resp.ok) throw new Error(`API returned ${resp.status}: ${resp.statusText}`);
            const result = await resp.json();
            if (result.items?.length > 0) {
                const subCat = result.items.find(i => i.type === 'sub-sub-category');
                if (subCat?.data) {
                    this.cache.categories = subCat.data.map(c => ({ id: parseInt(c.id), name: c.name, parentName: c.parent_name }));
                    console.log('✅ Loaded', this.cache.categories.length, 'categories');
                    return this.cache.categories;
                }
            }
            console.warn('⚠️ No categories found in response');
            return [];
        } catch(e) { console.error('❌ Categories fetch error:', e); throw e; }
    },

    getCategories: function() { return this.cache.categories || []; },

    uploadImage: async function(blob, filename) {
        const formData = new FormData();
        formData.append('file', blob, filename || 'img-' + Date.now() + '.jpg');
        formData.append('data', 'undefined');
        try {
            const resp = await fetch(this.endpoints.uploadImage, {
                method: 'POST',
                headers: {
                    'accept': 'application/json, text/plain, */*',
                    'browser-id': this.cache.browserId || '',
                    'client-type': 'd-web',
                    'client-package-version': '1.0.1',
                    'identifier': this.cache.supplierTag || '',
                    'supplier-id': this.cache.supplierId ? String(this.cache.supplierId) : ''
                },
                body: formData,
                credentials: 'include'
            });
            if (!resp.ok) return null;
            const result = await resp.json();
            return result.image;
        } catch(e) { return null; }
    },

    fetchDuplicatePid: async function(imageUrl, categoryId) {
        const sscatId = categoryId || this.cache.categoryId || 18044;
        try {
            const resp = await fetch(this.endpoints.fetchDuplicatePid, {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify({ is_old_image_match_enabled: true, sscat_id: sscatId, image_url: imageUrl }),
                credentials: 'include'
            });
            if (!resp.ok) return null;
            const result = await resp.json();
            return result.data?.duplicate_pid || null;
        } catch(e) { return null; }
    },

    getShippingCharges: async function(imageUrl) {
        const sscatId = this.cache.categoryId || 18044;
        let duplicatePid = null;
        if (imageUrl) duplicatePid = await this.fetchDuplicatePid(imageUrl, sscatId);
        try {
            const body = { sscat_id: sscatId, gst_percentage: 0, price: this.cache.price, supplier_id: this.cache.supplierId, gst_type: 'GSTIN', image_url: imageUrl };
            if (duplicatePid) body.duplicate_pid = duplicatePid;
            const resp = await fetch(this.endpoints.getTransferPrice, {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify(body),
                credentials: 'include'
            });
            if (!resp.ok) return null;
            const result = await resp.json();
            return { shippingCharges: result.shipping_charges, duplicatePid };
        } catch(e) { return null; }
    },

    smartSearch: async function(originalBlob, targetShipping, maxAttempts, onProgress, onFound, shouldStopFn, isPausedFn) {
        this.detectAllValues();
        await this.preloadBadges();
        const results = [];
        let bestResult = null;
        let attempt = 0;
        while (attempt < maxAttempts) {
            if (shouldStopFn && shouldStopFn()) break;
            if (isPausedFn && isPausedFn()) { await new Promise(r => setTimeout(r, 200)); continue; }
            attempt++;
            if (onProgress) onProgress(attempt, maxAttempts, bestResult?.shippingCost);
            try {
                const variation = await this.generateVariation(originalBlob, attempt);
                if (!variation) continue;
                const imageUrl = await this.uploadImage(variation.blob, `v${attempt}.jpg`);
                if (!imageUrl) continue;
                const priceData = await this.getShippingCharges(imageUrl);
                if (!priceData?.shippingCharges) continue;
                const result = { name: `Var-${attempt}`, dataUrl: variation.dataUrl, shippingCost: priceData.shippingCharges, duplicatePid: priceData.duplicatePid, isVerified: !!priceData.duplicatePid };
                results.push(result);
                if (!bestResult || result.shippingCost < bestResult.shippingCost) bestResult = result;
                if (priceData.duplicatePid && priceData.shippingCharges <= targetShipping) { if (onFound) onFound(result); break; }
                await new Promise(r => setTimeout(r, 30));
            } catch(e) { console.error(`[${attempt}]`, e.message); }
        }
        results.sort((a, b) => a.shippingCost - b.shippingCost);
        return { success: results.length > 0, results: results.slice(0, 20), bestResult, targetReached: bestResult?.shippingCost <= targetShipping, attempts: attempt };
    },

    preloadBadges: async function() {
        const promises = [];
        for (let i = 1; i <= 25; i++) promises.push(this.loadBadge(i));
        await Promise.allSettled(promises);
    },

    generateVariation: async function(originalBlob, seed) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            const objectUrl = URL.createObjectURL(originalBlob);
            img.onload = async () => {
                try {
                    const w = img.width, h = img.height;
                    const strategy = seed % 10;
                    let border;
                    switch(strategy) {
                        case 0: border = 8 + Math.floor(Math.random() * 8); break;
                        case 1: border = 12 + Math.floor(Math.random() * 10); break;
                        case 2: border = 15 + Math.floor(Math.random() * 15); break;
                        case 3: border = 20 + Math.floor(Math.random() * 20); break;
                        case 4: border = 35 + Math.floor(Math.random() * 25); break;
                        default: border = 10 + Math.floor(Math.random() * 40);
                    }
                    const finalW = w + border * 2, finalH = h + border * 2;
                    const canvas = document.createElement('canvas');
                    canvas.width = finalW;
                    canvas.height = finalH;
                    const ctx = canvas.getContext('2d');

                    // PURE SOLID COLORS ONLY - NO GRADIENTS, NO WHITE, NO PASTELS
                    const colors = [
                        '#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF',
                        '#00FFFF', '#000000', '#FF8000', '#8000FF', '#00FF80',
                        '#FF0080', '#0080FF', '#80FF00', '#FF007F', '#7F00FF',
                        '#00FF7F', '#FF7F00', '#007FFF', '#7FFF00'
                    ];
                    const borderColor = colors[Math.floor(Math.random() * colors.length)];

                    // SOLID FILL - single color, no gradient
                    ctx.fillStyle = borderColor;
                    ctx.fillRect(0, 0, finalW, finalH);
                    console.log('🎨 Border:', borderColor, border + 'px');

                    ctx.drawImage(img, border, border, w, h);

                    const badgeCount = 1 + Math.floor(Math.random() * 3);
                    await this.addBadges(ctx, finalW, finalH, border, badgeCount);
                    this.addNoise(ctx, finalW, finalH, seed);

                    const quality = 0.75 + Math.random() * 0.2;
                    canvas.toBlob(blob => {
                        URL.revokeObjectURL(objectUrl);
                        resolve({ blob, dataUrl: canvas.toDataURL('image/jpeg', quality) });
                    }, 'image/jpeg', quality);
                } catch(e) { URL.revokeObjectURL(objectUrl); reject(e); }
            };
            img.onerror = () => { URL.revokeObjectURL(objectUrl); reject(new Error('Load failed')); };
            img.src = objectUrl;
        });
    },

    addBadges: async function(ctx, w, h, border, count) {
        const positions = [
            { x: border + 5, y: border + 5 },
            { x: w - border - 80, y: border + 5 },
            { x: border + 5, y: h - border - 80 },
            { x: w - border - 80, y: h - border - 80 }
        ].sort(() => Math.random() - 0.5);
        for (let i = 0; i < count && i < positions.length; i++) {
            const num = 1 + Math.floor(Math.random() * 25);
            const size = 40 + Math.floor(Math.random() * 60);
            try {
                const badge = await this.loadBadge(num);
                if (badge) ctx.drawImage(badge, positions[i].x, positions[i].y, size, size);
            } catch(e) {}
        }
    },

    addNoise: function(ctx, w, h, seed) {
        const data = ctx.getImageData(0, 0, w, h);
        const d = data.data;
        for (let i = 0; i < 50; i++) {
            const px = Math.floor(Math.random() * (d.length / 4)) * 4;
            d[px] = (d[px] + seed + i) % 256;
        }
        ctx.putImageData(data, 0, 0);
    },

    loadBadge: async function(num) {
        if (this.badgeCache[num]) return this.badgeCache[num];
        return new Promise(resolve => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => { this.badgeCache[num] = img; resolve(img); };
            img.onerror = () => resolve(null);
            img.src = chrome.runtime.getURL('Badge/badge' + num + '.png');
        });
    },

    isReady: function() { this.detectAllValues(); return this.cache.supplierId !== null; }
};

MeeshoAPI.init();
window.MeeshoAPI = MeeshoAPI;
