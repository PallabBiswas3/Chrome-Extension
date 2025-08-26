class TradingAssistantContent {
    constructor() {
        this.initializeMessageHandlers();
        this.setupPageMonitoring();
    }

    initializeMessageHandlers() {
        // Listen for messages from the background script
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            switch (request.type) {
                case 'GET_PAGE_CONTEXT':
                    this.getPageContext().then(context => sendResponse(context));
                    return true; // Keep the message channel open for async response
                case 'EXECUTE_ACTIONS':
                    this.executeActions(request.actions).then(result => sendResponse(result));
                    return true; // Keep the message channel open for async response
            }
        });
    }

    setupPageMonitoring() {
        // Monitor for page changes in single-page applications
        const observer = new MutationObserver(() => {
            // Notify the background script that the page has changed
            chrome.runtime.sendMessage({
                type: 'PAGE_UPDATED',
                url: window.location.href
            });
        });

        // Start observing the document with the configured parameters
        observer.observe(document.body, { 
            childList: true, 
            subtree: true,
            attributes: true,
            characterData: true
        });
    }

    async getPageContext() {
        const context = {
            url: window.location.href,
            title: document.title,
            timestamp: new Date().toISOString(),
            tradingView: this.getTradingViewContext(),
            // Add more context extraction as needed
        };

        return context;
    }

    getTradingViewContext() {
        // Extract TradingView specific information
        const context = {};
        
        try {
            // Get current symbol from the chart
            const symbolElement = document.querySelector('[data-name="symbol-search-dialog-input"]');
            if (symbolElement) {
                context.symbol = symbolElement.value || symbolElement.textContent;
            }
            
            // Get current timeframe
            const timeframeElement = document.querySelector('.timeframes-container button[data-active="true"]');
            if (timeframeElement) {
                context.timeframe = timeframeElement.textContent.trim();
            }
            
            // Get current price (this is a simplified example)
            const priceElement = document.querySelector('[data-role="price"]');
            if (priceElement) {
                context.price = priceElement.textContent.trim();
            }
            
            // Get chart type (candlestick, line, etc.)
            const chartTypeElement = document.querySelector('.chart-type-widget .apply-common-tooltip');
            if (chartTypeElement) {
                context.chartType = chartTypeElement.getAttribute('title') || chartTypeElement.textContent.trim();
            }
            
        } catch (error) {
            console.error('Error extracting TradingView context:', error);
        }
        
        return context;
    }

    async executeActions(actions) {
        if (!Array.isArray(actions)) {
            console.error('Invalid actions format');
            return { success: false, error: 'Invalid actions format' };
        }

        const results = [];
        
        for (const action of actions) {
            try {
                let result;
                
                switch (action.type) {
                    case 'click':
                        result = await this.clickElement(action.selector);
                        break;
                        
                    case 'type':
                        result = await this.typeInElement(action.selector, action.text);
                        break;
                        
                    case 'navigate':
                        window.location.href = action.url;
                        result = { success: true };
                        break;
                        
                    case 'analyze':
                        result = await this.analyzeChart(action.analysisType);
                        break;
                        
                    default:
                        result = { 
                            success: false, 
                            error: `Unknown action type: ${action.type}` 
                        };
                }
                
                results.push({
                    action,
                    success: result.success !== false,
                    ...result
                });
                
                // Add a small delay between actions
                await new Promise(resolve => setTimeout(resolve, 500));
                
            } catch (error) {
                console.error(`Error executing action:`, action, error);
                results.push({
                    action,
                    success: false,
                    error: error.message
                });
            }
        }
        
        return { success: results.every(r => r.success), results };
    }

    async clickElement(selector) {
        const element = await this.waitForElement(selector);
        if (!element) {
            return { success: false, error: `Element not found: ${selector}` };
        }
        
        element.click();
        return { success: true };
    }

    async typeInElement(selector, text) {
        const element = await this.waitForElement(selector);
        if (!element) {
            return { success: false, error: `Element not found: ${selector}` };
        }
        
        // Focus the element
        element.focus();
        
        // Clear the input if needed
        element.value = '';
        
        // Type the text with a small delay between characters to simulate real typing
        for (const char of text) {
            element.value += char;
            element.dispatchEvent(new Event('input', { bubbles: true }));
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        
        // Trigger change event
        element.dispatchEvent(new Event('change', { bubbles: true }));
        
        return { success: true };
    }

    async analyzeChart(analysisType) {
        // This is a placeholder for chart analysis logic
        // In a real implementation, this would analyze the chart based on the analysisType
        
        // For now, we'll just return some mock analysis
        const analysisResults = {
            'trend': 'The current trend appears to be bullish with higher highs and higher lows.',
            'support': 'Key support levels are at $120.50 and $118.75.',
            'resistance': 'Immediate resistance is at $125.30, followed by $128.90.',
            'volume': 'Volume is increasing, confirming the current upward movement.',
            'rsi': 'RSI is at 62, indicating slightly overbought conditions.',
            'macd': 'MACD shows a bullish crossover, suggesting upward momentum.'
        };
        
        return { 
            success: true, 
            analysis: analysisResults[analysisType] || 'Analysis not available for this type.' 
        };
    }

    waitForElement(selector, timeout = 5000) {
        return new Promise((resolve) => {
            if (typeof selector !== 'string') {
                resolve(null);
                return;
            }
            
            const element = document.querySelector(selector);
            if (element) {
                resolve(element);
                return;
            }
            
            const observer = new MutationObserver(() => {
                const el = document.querySelector(selector);
                if (el) {
                    observer.disconnect();
                    resolve(el);
                }
            });
            
            observer.observe(document.body, { 
                childList: true, 
                subtree: true 
            });
            
            setTimeout(() => {
                observer.disconnect();
                resolve(null);
            }, timeout);
        });
    }
}

// Initialize the content script when the DOM is fully loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        window.tradingAssistant = new TradingAssistantContent();
    });
} else {
    window.tradingAssistant = new TradingAssistantContent();
}
