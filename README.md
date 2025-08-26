# AI-Powered Trading Assistant

A Chrome extension that provides AI-powered analysis and automation for TradingView and other trading platforms.

## 🚀 Features

- **AI-Powered Analysis**: Get insights and analysis on trading charts using advanced AI models
- **Multi-LLM Support**: Works with Google Gemini, OpenAI GPT, and Anthropic Claude
- **Context-Aware**: Understands your current chart and trading context
- **Interactive Chat**: Natural language interface for asking questions and getting trading insights
- **Action Automation**: Execute trading actions directly through natural language commands
- **Secure**: Your API keys and data stay on your device

## 🛠 Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/ai-trading-assistant.git
   cd ai-trading-assistant
   ```

2. **Load the extension in Chrome**
   - Open Chrome and navigate to `chrome://extensions/`
   - Enable "Developer mode" (toggle in the top-right corner)
   - Click "Load unpacked" and select the `ai-trading-assistant-impl` directory

3. **Configure your API key**
   - Click on the extension icon in your toolbar
   - Click the settings (⚙️) button
   - Enter your API key (Gemini, OpenAI, or Anthropic)
   - Select your preferred AI model

## 🔑 API Key Setup

### Google Gemini
1. Go to [Google AI Studio](https://makersuite.google.com/)
2. Create an API key
3. Copy the key and paste it into the extension settings

### OpenAI
1. Go to [OpenAI API Keys](https://platform.openai.com/api-keys)
2. Create a new secret key
3. Copy the key and paste it into the extension settings

## 💻 Usage

1. Navigate to TradingView or your preferred trading platform
2. Click on the extension icon in your browser toolbar
3. Ask questions or request analysis in natural language, for example:
   - "What's the current trend?"
   - "Set a stop loss at $120"
   - "Analyze the RSI and MACD indicators"
   - "What are the support and resistance levels?"

## 🏗 Project Structure

```
ai-trading-assistant-impl/
├── manifest.json          # Extension configuration
├── popup/                # Popup UI
│   ├── popup.html        # Popup interface
│   └── popup.js          # Popup logic and API integration
├── js/                   # Core extension scripts
│   ├── background.js     # Background service worker
│   └── content.js        # Content script for page interaction
└── icons/                # Extension icons
```

## 🔧 Development

### Prerequisites
- Node.js and npm (for development tools)
- Chrome browser

### Building
1. Install dependencies:
   ```bash
   npm install
   ```

2. Build the extension:
   ```bash
   npm run build
   ```

3. Load the `dist` directory as an unpacked extension in Chrome

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
