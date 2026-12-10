import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// The built app may load only its own files: no scripts, fonts or images from anywhere else
// (CLAUDE.md 4.1 and 11). Added only to the packaged build, because the dev server injects
// an inline script for hot reload.
const contentSecurityPolicy: Plugin = {
  name: 'plop-content-security-policy',
  apply: 'build',
  transformIndexHtml(html: string) {
    const policy = [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: blob:",
      "connect-src 'none'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'none'",
    ].join('; ');
    return html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}">`);
  },
};

export default defineConfig({
  main: {
    build: { lib: { entry: resolve(__dirname, 'src/platform/main/index.ts') } },
  },
  preload: {
    build: { lib: { entry: resolve(__dirname, 'src/platform/preload/index.ts') } },
  },
  renderer: {
    root: resolve(__dirname, 'src'),
    build: { rollupOptions: { input: resolve(__dirname, 'src/index.html') } },
    plugins: [react(), contentSecurityPolicy],
  },
});
