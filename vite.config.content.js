import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'

// Vite config specifically for the content script
export default defineConfig({
  plugins: [react()],
  build: {
    emptyOutDir: false, // Don't delete the popup build files!
    rollupOptions: {
      input: resolve(__dirname, 'src/content/index.jsx'),
      output: {
        format: 'iife', // Immediately Invoked Function Expression (No imports/exports!)
        entryFileNames: 'content.js', // Output as content.js
      }
    }
  }
})
