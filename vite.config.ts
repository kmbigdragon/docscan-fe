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
    // `docscan` is linked from ../docscan: let the dev server read its dist/ (docscan.wasm).
    fs: { allow: [searchForWorkspaceRoot(process.cwd()), '../docscan'] },
  },
  // Pre-bundling would move docscan's Emscripten glue away from its .wasm file.
  optimizeDeps: { exclude: ['docscan'] },
  // The scanner worker is an ES module (docscan is ESM with a dynamic import on its Node branch).
  worker: { format: 'es' },
  // The entry chunk is mostly React + Mantine (~185 kB gzip); camera, editor and document
  // screens are already split out with React.lazy.
  build: { chunkSizeWarningLimit: 700 },
})
