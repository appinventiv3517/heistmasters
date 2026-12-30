import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, path.resolve(__dirname, '..'), '');
  const target = env.VITE_DEV_SERVER_PROXY ?? `http://localhost:${env.PORT ?? 3001}`;
  return {
    plugins: [react()],
    envDir: '..',
    resolve: { alias: { '@heist/shared': path.resolve(__dirname, '../shared/src/index.ts') } },
    server: {
      port: Number(env.CLIENT_PORT ?? 5173),
      proxy: {
        '/socket.io': { target, ws: true, changeOrigin: true },
        '/api': { target, changeOrigin: true },
      },
    },
    build: {
      chunkSizeWarningLimit: 2000,
      rollupOptions: { output: { manualChunks: { phaser: ['phaser'], three: ['three'] } } },
    },
  };
});
