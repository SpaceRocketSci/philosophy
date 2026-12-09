import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

const monacoRoot = new URL('./node_modules/monaco-editor/esm/vs/', import.meta.url);

export default defineConfig({
  root: './web',
  plugins: [react(), tailwindcss()],
  base: './',
  resolve: {
    alias: [
      { find: 'monaco-editor/esm/vs/editor/editor.api', replacement: fileURLToPath(new URL('editor/editor.api.js', monacoRoot)) },
      { find: 'monaco-editor/esm/vs/editor/common/commands/shiftCommand', replacement: fileURLToPath(new URL('editor/common/commands/shiftCommand.js', monacoRoot)) },
    ],
  },
  server: { proxy: { '/api': 'http://127.0.0.1:3000', '/uploads': 'http://127.0.0.1:3000' } },
  build: { outDir: '../dist', emptyOutDir: true }
});
