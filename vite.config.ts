import { defineConfig } from 'vite';

export default defineConfig({
  root: 'client',
  server: {
    port: 41009,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:42009',
        changeOrigin: true
      }
    }
  }
});
