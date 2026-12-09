import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3-')) {
            return 'charts';
          }
          if (id.includes('node_modules/framer-motion') || id.includes('node_modules/motion-')) {
            return 'motion';
          }
          if (/node_modules\/(react|react-dom|react-router-dom|scheduler)\//.test(id)) {
            return 'framework';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    proxy: {
      '/api': {
        target: process.env.INTELLIMOCK_BACKEND_URL || 'http://127.0.0.1:3737',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('error', (_error, _request, response) => {
            if (!response || response.headersSent) {
              return;
            }
            response.writeHead(503, { 'Content-Type': 'application/json' });
            response.end(JSON.stringify({
              error: {
                code: 'BACKEND_UNREACHABLE',
                message: "Can't reach the IntelliMock server",
              },
            }));
          });
        },
      },
    },
  },
});
