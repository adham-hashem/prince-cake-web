import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2020',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        // Stable vendor chunks cache across deploys; app code changes don't invalidate them
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\/]node_modules[\/](react|react-dom|scheduler|react-router|react-router-dom)[\/]/.test(id)) return 'react-vendor';
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('react-toastify')) return 'toastify';
          if (id.includes('@vercel')) return 'vercel';
          if (id.includes('@react-oauth')) return 'oauth';
          return 'vendor';
        },
      },
    },
  },
  optimizeDeps: { exclude: ['lucide-react'] },
});
