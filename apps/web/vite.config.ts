import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Vite yapılandırması:
 * base: './' ayarı, Electron'un dist/index.html dosyasını file:// protokolüyle
 * yüklerken CSS ve JS varlıklarını sorunsuz çözmesi için zorunludur.
 */
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
  },
});
