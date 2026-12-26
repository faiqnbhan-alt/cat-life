import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { runnerImport, type Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/** Sculpts the cats and people once, here, and ships the result. The page finds the file
 *  through a preload link, so it downloads next to the code. */
const models = (): Plugin => {
  let file = '', data: Uint8Array = new Uint8Array();
  return {
    name: 'cat-life-models', apply: 'build',
    async buildStart() {
      const { module } = await runnerImport<typeof import('./src/characters/bakeAll')>('./src/characters/bakeAll.ts', { configFile: false, logLevel: 'error' });
      data = gzipSync(module.bakeModels(), { level: 9 }); file = `assets/models-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.bin`;
    },
    generateBundle() { this.emitFile({ type: 'asset', fileName: file, source: data }); },
    transformIndexHtml: () => [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', crossorigin: '', href: `./${file}`, 'data-models': '' }, injectTo: 'head' }],
  };
};

export default defineConfig({
  base: './',
  plugins: [react(), models()],
  server: { port: 5180, strictPort: true, host: '127.0.0.1' },
  preview: { port: 5181, strictPort: true, host: '127.0.0.1' },
  build: {
    chunkSizeWarningLimit: 2600,
    // Libraries change rarely, so they get files of their own that stay in the browser's cache.
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/](three|postprocessing|n8ao|@react-three[\\/](?!rapier)|three-)/, priority: 4 }, { name: 'physics', test: /node_modules[\\/](@dimforge|@react-three[\\/]rapier)/, priority: 3 }, { name: 'react', test: /node_modules/, priority: 1 }] } } },
  },
  test: { include: ['tests/unit/**/*.test.ts'], setupFiles: ['tests/unit/seed.ts'], environment: 'node', testTimeout: 60000 },
});
