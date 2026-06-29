import React from 'react';
import { createRoot } from 'react-dom/client';
import Sidebar from './Sidebar';
import styles from './Sidebar.css?inline';

// Prevent injecting multiple widgets if the script runs twice on the same page
if (!document.getElementById('leetnote-extension-root')) {
  // 1. Create the Host Element
  const host = document.createElement('div');
  host.id = 'leetnote-extension-root';
  // Ensure it overlays on top of everything
  host.style.position = 'fixed';
  host.style.top = '0';
  host.style.right = '0';
  host.style.zIndex = '999999999';
  host.style.pointerEvents = 'none'; // Let clicks pass through the host wrapper itself
  document.body.appendChild(host);

  // 2. Attach Shadow DOM
  const shadow = host.attachShadow({ mode: 'open' });

  // 3. Inject CSS into Shadow DOM
  const styleSheet = document.createElement('style');
  styleSheet.textContent = styles;
  shadow.appendChild(styleSheet);

  // 4. Create the React Mount Point
  const rootElement = document.createElement('div');
  rootElement.style.pointerEvents = 'auto'; // Re-enable clicks for the actual UI
  shadow.appendChild(rootElement);

  // 5. Render the React App
  const root = createRoot(rootElement);
  root.render(
    <React.StrictMode>
      <Sidebar />
    </React.StrictMode>
  );
}
