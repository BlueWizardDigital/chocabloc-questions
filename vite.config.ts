import { defineConfig } from 'vite';
import { resolve } from 'path';
import dts from 'vite-plugin-dts';

export default defineConfig({
  plugins: [
    dts({
      include: ['src/**/*.ts'],
      exclude: ['tests/**'],
      outDir: 'dist',
      entryRoot: 'src',
      rollupTypes: false,
      copyDtsFiles: true,
    }),
  ],
  build: {
    target: 'es2019',
    minify: 'esbuild',
    sourcemap: true,
    lib: {
      entry: {
        index: resolve(__dirname, 'src/index.ts'),
        'helpers-only': resolve(__dirname, 'src/helpers-only.ts'),
        full: resolve(__dirname, 'src/full.ts'),
        bridge: resolve(__dirname, 'src/bridge.ts'),
        host: resolve(__dirname, 'src/host.ts'),
        'concept-run': resolve(__dirname, 'src/conceptRun.ts'),
        'level-picker': resolve(__dirname, 'src/levelPicker.ts'),
        'elements/coin-pile': resolve(__dirname, 'src/elements/coin-pile.ts'),
        'elements/canvas-question': resolve(__dirname, 'src/elements/canvas-question.ts'),
        'elements/whiteboard': resolve(__dirname, 'src/elements/whiteboard.ts'),
        'elements/stack-pad': resolve(__dirname, 'src/elements/stack-pad.ts'),
        'elements/number-writer': resolve(__dirname, 'src/elements/number-writer.ts'),
        'number-reader': resolve(__dirname, 'src/number-reader/index.ts'),
        lesson: resolve(__dirname, 'src/lesson/index.ts'),
        help: resolve(__dirname, 'src/help/index.ts'),
        'word-problems/index': resolve(__dirname, 'src/word-problems/index.ts'),
        'word-problems/sample-data': resolve(__dirname, 'src/word-problems/sample-data.ts'),
      },
      formats: ['es', 'cjs'],
      fileName: (format, entryName) =>
        format === 'es' ? `${entryName}.mjs` : `${entryName}.cjs`,
    },
    rollupOptions: {
      output: {
        preserveModules: false,
        chunkFileNames: 'chunks/[name].[hash].mjs',
      },
    },
    emptyOutDir: true,
  },
});
