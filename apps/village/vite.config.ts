import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained HTML file: easy to host anywhere and to open from a chat link.
export default defineConfig({ plugins: [viteSingleFile()], build: { target: 'es2022', assetsInlineLimit: 1e8 } });
