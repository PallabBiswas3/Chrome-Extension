class TradingAssistantPopup {
    constructor() {
        this.messages = [];
        this.isProcessing = false;
        this.settings = {
            openaiApiKey: '',
            model: 'gpt-4',
            temperature: 0.7
        };
        this.initializeElements();
        this.setupEventListeners();
        this.loadSettings();
        this.loadMessages();
    }

    initializeElements() {
        this.chatContainer = document.getElementById('chatContainer');
        this.promptInput = document.getElementById('promptInput');
        this.sendButton = document.getElementById('sendButton');
        this.typingIndicator = document.getElementById('typingIndicator');
        this.settingsBtn = document.getElementById('settingsBtn');
    }

    setupEventListeners() {
        this.sendButton.addEventListener('click', () => this.handleSendMessage());
        this.promptInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.handleSendMessage();
            }
        });
        
        // Settings modal event listeners
        this.settingsBtn.addEventListener('click', () => this.openSettings());
        document.getElementById('saveSettings').addEventListener('click', () => this.saveSettings());
        document.getElementById('cancelSettings').addEventListener('click', () => this.closeSettings());
        
        // Close modal when clicking outside
        document.querySelector('.modal').addEventListener('click', (e) => {
            if (e.target === document.querySelector('.modal')) {
                this.closeSettings();
            }
        });
    }

    async handleSendMessage() {
        const prompt = this.promptInput.value.trim();
        if (!prompt || this.isProcessing) return;

        // Add user message to chat
        this.addMessage('user', prompt);
        this.promptInput.value = '';
        this.showTypingIndicator();

        try {
            this.isProcessing = true;
            this.toggleInputs(false);

            // Get current tab context (handle potential errors)
            let context = {};
            try {
                context = await this.getCurrentPageContext();
            } catch (error) {
                console.warn('Could not get page context, continuing without it');
            }
            
            // Send message to background script with error handling
            const response = await this.sendToBackground({
                type: 'PROCESS_PROMPT',
                prompt,
                context
            });

            // Handle the response from background script
            if (!response) {
                throw new Error('No response from background script');
            }
            
            if (!response.success) {
                throw new Error(response.error || 'Unknown error occurred');
            }

            // Add AI response to chat
            this.addMessage('ai', response.response || response.text || 'No response content');
            
        } catch (error) {
            console.error('Error in handleSendMessage:', error);
            this.addMessage('ai', `Error: ${error.message || 'Failed to process your request'}`);
        } finally {
            this.hideTypingIndicator();
            this.toggleInputs(true);
            this.isProcessing = false;
            this.scrollToBottom();
        }
    }

    addMessage(sender, text) {
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${sender}-message`;
        messageDiv.textContent = text;
        this.chatContainer.insertBefore(messageDiv, this.typingIndicator);
        this.scrollToBottom();
        
        // Add to messages array and save
        this.messages.push({ sender, text });
        this.saveMessages();
    }

    showTypingIndicator() {
        this.typingIndicator.style.display = 'flex';
        this.scrollToBottom();
    }

    hideTypingIndicator() {
        this.typingIndicator.style.display = 'none';
    }

    toggleInputs(enabled) {
        this.promptInput.disabled = !enabled;
        this.sendButton.disabled = !enabled;
    }

    scrollToBottom() {
        this.chatContainer.scrollTop = this.chatContainer.scrollHeight;
    }

    async getCurrentPageContext() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            const response = await chrome.tabs.sendMessage(tab.id, { type: 'GET_PAGE_CONTEXT' });
            return response || {};
        } catch (error) {
            console.error('Error getting page context:', error);
            return {};
        }
    }

    sendToBackground(message) {
        return new Promise((resolve, reject) => {
            chrome.runtime.sendMessage(message, (response) => {
                if (chrome.runtime.lastError) {
                    reject(chrome.runtime.lastError);
                } else {
                    resolve(response);
                }
            });
        });
    }

    saveMessages() {
        chrome.storage.local.set({ chatMessages: this.messages });
    }

    async loadMessages() {
        const result = await chrome.storage.local.get('chatMessages');
        this.messages = result.chatMessages || [];
        
        // Render existing messages
        this.messages.forEach(msg => {
            const messageDiv = document.createElement('div');
            messageDiv.className = `message ${msg.sender}-message`;
            messageDiv.textContent = msg.text;
            this.chatContainer.insertBefore(messageDiv, this.typingIndicator);
        });
        
        this.scrollToBottom();
    }

    async loadSettings() {
        return new Promise((resolve) => {
            chrome.storage.sync.get(['settings'], (result) => {
                if (result.settings) {
                    this.settings = { ...this.settings, ...result.settings };
                    // Update UI if settings modal is open
                    if (document.getElementById('openaiApiKey')) {
                        document.getElementById('openaiApiKey').value = this.settings.openaiApiKey || '';
                        document.getElementById('aiModel').value = this.settings.model || 'gpt-4';
                    }
                }
                resolve();
            });
        });
    }
    
    async saveSettings() {
        this.settings = {
            ...this.settings,
            openaiApiKey: document.getElementById('openaiApiKey').value.trim(),
            model: document.getElementById('aiModel').value
        };
        
        // Save to Chrome storage
        await chrome.storage.sync.set({ settings: this.settings });
        
        // Send settings to background script
        chrome.runtime.sendMessage({
            type: 'UPDATE_SETTINGS',
            settings: this.settings
        });
        
        this.closeSettings();
        this.showMessage('Settings saved successfully!', 'success');
    }
    
    showMessage(message, type = 'info') {
        const messageEl = document.createElement('div');
        messageEl.className = `message ${type}`;
        messageEl.textContent = message;
        document.body.appendChild(messageEl);
        
        setTimeout(() => {
            messageEl.remove();
        }, 3000);
    }
    
    openSettings() {
        document.getElementById('settingsModal').style.display = 'flex';
        // Populate current settings
        document.getElementById('openaiApiKey').value = this.settings.openaiApiKey || '';
        document.getElementById('aiModel').value = this.settings.model || 'gpt-4';
    }
    
    closeSettings() {
        document.getElementById('settingsModal').style.display = 'none';
    }

    async checkApiKey() {
        const result = await chrome.storage.local.get('apiKey');
        if (!result.apiKey) {
            this.openSettings();
        }
    }

    async openSettings() {
        // Get current settings first
        const settings = await chrome.storage.local.get(['apiKey', 'model', 'temperature']);
        
        // Show a form to edit settings
        const apiKey = prompt('Please enter your API key:', settings.apiKey || '');
        if (apiKey !== null) {  // User didn't click Cancel
            // Save all settings with defaults
            await chrome.storage.local.set({
                apiKey: apiKey.trim(),
                model: settings.model || 'gemini-1.5-pro-latest',
                temperature: settings.temperature || 0.7
            });
            
            // Reload settings in background script
            chrome.runtime.sendMessage({ type: 'RELOAD_SETTINGS' });
            
            this.addMessage('ai', 'API key and settings saved! How can I assist you with your trading today?');
        }
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.tradingAssistant = new TradingAssistantPopup();
});
