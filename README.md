# Shovel

Visual QA to PR pipeline for designers and engineers. **Four files. No build step.**

**Integrating Shovel into another codebase?** See [docs/SHOVEL_INTEGRATION.md](docs/SHOVEL_INTEGRATION.md) (agent-oriented how-to + Cursor rule template).

## Project structure

```
Shovel/
  index.html   ← page markup (add data-shovel-source on elements)
  styles.css   ← demo page styles
  index.css    ← Shovel editor UI styles
  index.js     ← Shovel editor + GitHub PR logic
```

## Run locally

```bash
npm install   # once
npm run dev   # opens the browser; auto-refreshes when you save files
```

**Leave that terminal tab running.** Edit `index.html` or `styles.css` in your editor — the browser updates on save. No manual refresh needed.

- **CSS changes** update instantly (no full page reload)
- **HTML / JS changes** reload the page automatically

Open http://localhost:5173 if the browser didn’t open on its own.

## Edit the demo UI

**Markup** — [`index.html`](index.html)

**Styles** — [`styles.css`](styles.css) (demo page) and [`index.css`](index.css) (Shovel editor UI)

Each editable element has a `data-shovel-source` attribute pointing to its CSS rule:

```html
<button class="hero__cta" data-shovel-source="styles.css:.hero__cta" data-shovel-tag="button">
  Get started
</button>
```

```css
.hero__cta {
  background: #0f172a;
  /* Shovel edits this rule when you submit a PR */
}
```

## Designer workflow

1. Open the staging/local URL
2. Click the **shovel button** (bottom-right)
3. Click any element on the page
4. Edit CSS in the side panel (live preview)
5. Enter GitHub `org/repo` + PAT → **Submit PR**

PRs update `styles.css` directly.

## Stamping elements

Add to any HTML element you want editable:

- `data-shovel-source="styles.css:.your-class"` — maps to a CSS selector in styles.css
- `data-shovel-tag="button"` — shown in the editor (optional)

## React / Vite teams

The previous monorepo packages (`@shovel/babel-plugin`, `@shovel/vite-plugin`) for auto-stamping JSX live in [`tooling/`](tooling/) for framework integrations. The vanilla demo above does not need them.
