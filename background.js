// Background service worker for Meesho AI Optimizer

class BackgroundService {
    constructor() {
        this.initializeListeners();
    }

    initializeListeners() {
        chrome.runtime.onInstalled.addListener((details) => {
            if (details.reason === 'install') {
                this.onInstall();
            }
        });

        chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
            this.handleMessage(message, sender, sendResponse);
            return true;
        });
    }

    onInstall() {
        console.log('Meesho AI Optimizer installed');
        chrome.storage.local.set({
            settings: {
                maxVariations: 100,
                preferredImageFormat: 'jpeg',
                compressionLevel: 0.85
            }
        });
    }

    async handleMessage(message, sender, sendResponse) {
        try {
            switch (message.type) {
                default:
                    sendResponse({ success: false, error: 'Unknown message type' });
            }
        } catch (error) {
            sendResponse({ success: false, error: error.message });
        }
    }
}

new BackgroundService();
