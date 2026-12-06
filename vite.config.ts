import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, searchForWorkspaceRoot } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  server: {
    // When docscan is linked from ../docscan instead of installed from a tarball (developing both
    // at once, see README): let the dev server read its dist/ (the .wasm files).
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../docscan'] },
  },
  // Pre-bundling would move the Emscripten glue of docscan and docscan-ml away from their .wasm files.
  optimizeDeps: { exclude: ['docscan', 'docscan-ml'] },
  // The scanner worker is an ES module: docscan and docscan-ml are ESM with a dynamic import on
  // their Node branch, and the worker loads docscan-ml with import() (a chunk of its own).
  worker: { format: 'es' },
  // The entry chunk is mostly React + Mantine (~185 kB gzip); camera, editor and document
  // screens are already split out with React.lazy.
  build: { chunkSizeWarningLimit: 700 },
})
