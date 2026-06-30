# LeetNote Chrome Extension

A Chrome extension that injects a React-based sidebar into LeetCode to scrape problem data (Title, Difficulty, Tags, Description, Code) and save it to a local Markdown dashboard.

**Core Components**

- **In-Page Sidebar (`src/content/`)**
  - Description: Injected directly into the LeetCode DOM using a Shadow DOM to prevent CSS conflicts.
  - Features: Auto-detects SPA routing (URL changes) and provides a preview of scraped problem data.
  
- **Popup Dashboard (`src/App.jsx`)**
  - Description: The main extension UI accessed via the extension icon.
  - Features: Markdown rendering, folder organization, tag filtering, and drag-and-drop reordering.

- **Background Worker (`public/background.js`)**
  - Description: Handles message passing between the injected sidebar and Chrome's Local Storage.

**Installation & Build**
1. **Clone the repository**
   ```bash
   git clone https://github.com/revanthp2313-star/LeetNote
   cd LeetNote
   ```

```bash
# Install dependencies
npm install

# Build the extension
npm run build
```

Open Chrome and navigate to `chrome://extensions`. Enable **Developer Mode** and click **Load unpacked**. Select the generated `dist/` directory.

**Troubleshooting & Notes**

- If the extension UI does not update after a code change, ensure you run `npm run build` again and click the **Reload** button (🔄) on the extension card in `chrome://extensions`.
- The build process uses two separate Vite configurations (`vite.config.js` and `vite.config.content.js`). The content script is compiled as an IIFE to comply with Manifest V3 restrictions on ES modules.
- If LeetCode's SPA routing fails to trigger a scrape, you can manually re-scan the page using the refresh button (🔄) in the injected sidebar.

**Development & Next Steps**

- Add Google OAuth integration for cloud syncing (UI currently implemented in `App.jsx`).
- Integrate an AI assistant directly into the sidebar to provide hints based on the scraped problem description and user code.
- Implement export functionality to download notes as `.md` files.

**Security & Privacy**

- All scraped data is stored locally in the browser using `chrome.storage.local`.
- No data is sent to external servers by default.


