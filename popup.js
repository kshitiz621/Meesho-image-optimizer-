// Popup script for Meesho AI Optimizer

document.addEventListener('DOMContentLoaded', () => {
    const openMeeshoBtn = document.getElementById('open-meesho');
    if (openMeeshoBtn) {
        openMeeshoBtn.addEventListener('click', () => {
            chrome.tabs.create({ url: 'https://supplier.meesho.com' });
        });
    }
});
