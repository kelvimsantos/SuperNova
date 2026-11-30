import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import mkcert from 'vite-plugin-mkcert';

export default defineConfig({
  plugins: [react(), mkcert()],
  server: {
    host: true,
    https: true,
    port: 5173,
  },
  // three/webgpu usa top-level await (capabilities/WebGPU.js), que exige esnext.
  build: {
    target: 'esnext',
  },
  optimizeDeps: {
    include: [
      'three',
      '@react-three/fiber',
      '@react-three/drei',
      '@react-three/rapier'   // <-- adicionado
    ],
    exclude: ['@react-three/xr'],
    esbuildOptions: {
      target: 'esnext',
    },
  },
});

