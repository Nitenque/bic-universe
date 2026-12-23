// Configuration Vite : plugin Vue, balise <model-viewer> et proxy /api vers Node.
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [
    vue({
      template: { compilerOptions: { isCustomElement: tag => tag === 'model-viewer' } },
    }),
  ],
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
});
