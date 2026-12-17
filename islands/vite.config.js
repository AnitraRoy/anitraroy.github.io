import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
const entry = process.env.ENTRY || 'hero'
export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': '"production"' },
  build: {
    lib: { entry: `src/${entry}.jsx`, name: `Island_${entry}`, formats: ['iife'], fileName: () => `${entry}.island.js` },
    outDir: '../scripts', emptyOutDir: false,
  },
})
