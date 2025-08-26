class TradingAssistantBackground {
    constructor() {
        this.settings = {
            openaiApiKey: process.env.OPENAI_API_KEY || '',
            model: 'gpt-3.5-turbo',
            temperature: 0.7
        };
        
        // Load environment variables
        require('dotenv').config();
        this.isInitialized = false;
        this.initialize();
    }
    
    async initialize() {
        await this.loadSettings();
        this.initializeMessageHandlers();
        this.isInitialized = true;
    }

    initializeMessageHandlers() {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            switch (request.type) {
                case 'PROCESS_PROMPT':
                    this.handleProcessPrompt(request, sender, sendResponse);
                    return true; // Keep the message channel open for async response
                    
                case 'UPDATE_SETTINGS':
                    this.settings = { ...this.settings, ...request.settings };
                    // Save settings to sync storage
                    chrome.storage.sync.set({ settings: this.settings });
                    if (sendResponse) sendResponse({ success: true });
                    return true;
                    
                case 'GET_SETTINGS':
                    if (sendResponse) sendResponse({ success: true, settings: this.settings });
                    return true;
                    
                default:
                    if (sendResponse) sendResponse({ success: false, error: 'Unknown message type' });
                    return false;
            }
        });
        
        // Load settings from storage when extension starts
        chrome.storage.sync.get(['settings'], (result) => {
            if (result.settings) {
                this.settings = { ...this.settings, ...result.settings };
            }
        });
    }

    async loadSettings() {
        return new Promise((resolve) => {
            chrome.storage.sync.get(['settings'], (result) => {
                if (result.settings) {
                    this.settings = { 
                        openaiApiKey: result.settings.openaiApiKey || '',
                        model: result.settings.model || 'gpt-4',
                        temperature: result.settings.temperature || 0.7
                    };
                }
                resolve();
            });
        });
    }

    async handleProcessPrompt(request, sender, sendResponse) {
        try {
            // Ensure settings are loaded
            if (!this.isInitialized) {
                await this.initialize();
            }
            
            const { prompt, context } = request;
            
            if (!this.settings.openaiApiKey) {
                throw new Error('OpenAI API key is not set. Please configure it in the extension settings.');
            }

            const response = await this.callOpenAI(prompt, context);
            
            if (sendResponse) {
                sendResponse({ success: true, response });
            }
        } catch (error) {
            console.error('Error processing prompt:', error);
            if (sendResponse) {
                sendResponse({ 
                    success: false, 
                    error: error.message || 'Failed to process prompt' 
                });
            }
        }
    }

    async callOpenAI(prompt, context = {}) {
        const apiUrl = 'https://api.openai.com/v1/chat/completions';
        
        const messages = [
            {
                role: 'system',
                content: 'You are an AI trading assistant. Provide concise, professional analysis and recommendations.'
            },
            {
                role: 'user',
                content: `Context: ${JSON.stringify(context, null, 2)}\n\nPrompt: ${prompt}`
            }
        ];

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.settings.openaiApiKey}`
            },
            body: JSON.stringify({
                model: this.settings.model,
                messages: messages,
                temperature: this.settings.temperature
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error?.message || 'Failed to fetch from OpenAI API');
        }

        const data = await response.json();
        return data.choices[0]?.message?.content || 'No response from AI';
    }

    preparePrompt(prompt, context = {}) {
        // Add context to the prompt
        let fullPrompt = `You are an AI Trading Assistant. Help the user with trading analysis and actions.\n\n`;
        
        if (context.symbol) {
            fullPrompt += `Current symbol: ${context.symbol}\n`;
        }
        if (context.timeframe) {
            fullPrompt += `Timeframe: ${context.timeframe}\n`;
        }
        if (context.price) {
            fullPrompt += `Current price: ${context.price}\n`;
        }
        
        fullPrompt += `\nUser: ${prompt}\n\n`;
        fullPrompt += `Please provide a helpful response. If the user is asking to perform an action, `;
        fullPrompt += `respond with a JSON object containing 'text' and 'actions' fields.\n`;
        fullPrompt += `Available actions: ["click", "type", "navigate", "analyze"]\n`;
        
        return fullPrompt;
    }

    async callGeminiAPI(prompt) {
        const apiUrl = 'https://generativelanguage.googleapis.com/v1/models/gemini-1.5-pro:generateContent';
        const url = `${apiUrl}?key=${this.settings.apiKey}`;
        
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                contents: [{
                    parts: [{
                        text: prompt
                    }]
                }],
                generationConfig: {
                    temperature: this.settings.temperature,
                    topK: 40,
                    topP: 0.95,
                    maxOutputTokens: 1024,
                },
            }),
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'Failed to call Gemini API');
        }

        const data = await response.json();
        return data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    }

    async callOpenAIAPI(prompt) {
        const response = await fetch('https://api.openai.com/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${this.settings.apiKey}`
            },
            body: JSON.stringify({
                model: this.settings.model,
                messages: [{
                    role: 'user',
                    content: prompt
                }],
                temperature: this.settings.temperature,
                max_tokens: 1000
            })
        });

        if (!response.ok) {
            const error = await response.json();
            throw new Error(error.error?.message || 'Failed to call OpenAI API');
        }

        const data = await response.json();
        return data.choices?.[0]?.message?.content || '';
    }

    parseAIResponse(response) {
        try {
            // Try to parse the response as JSON
            const jsonMatch = response.match(/```(?:json)?\n([\s\S]*?)\n```/);
            if (jsonMatch) {
                return JSON.parse(jsonMatch[1]);
            }
            
            // If no JSON found, return as plain text
            return { text: response };
        } catch (error) {
            console.error('Error parsing AI response:', error);
            return { text: response };
        }
    }

    executeActions(actions, tabId) {
        if (!actions || !Array.isArray(actions)) return;
        
        chrome.tabs.sendMessage(tabId, {
            type: 'EXECUTE_ACTIONS',
            actions: actions
        }).catch(error => {
            console.error('Error executing actions:', error);
        });
    }
}

// Initialize the background service
const tradingAssistant = new TradingAssistantBackground();
