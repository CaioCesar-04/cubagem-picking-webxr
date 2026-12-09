import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos: o site funciona em https://<usuario>.github.io/<repositorio>/
  base: './',
  build: {
    // O Three.js sozinho tem ~600 kB; o aviso padrão de 500 kB não ajuda aqui
    chunkSizeWarningLimit: 1000,
  },
  server: {
    host: true,
    port: 5173,
  },
});
