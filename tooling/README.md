# Shovel tooling (optional)

For **React + Vite** teams that want automatic `data-shovel-source` stamping on JSX elements, use the packages in this folder:

- `packages/babel-plugin` — stamps JSX at build time
- `packages/vite-plugin` — wires the plugin for staging builds
- `packages/core` — AST rewriting for JSX/TSX source files
- `packages/overlay` / `packages/loader` — earlier modular versions (superseded by root `index.js` for vanilla)

The main Shovel demo is at the repo root: `index.html`, `styles.css` (demo page), `index.css` (editor UI), `index.js`.
