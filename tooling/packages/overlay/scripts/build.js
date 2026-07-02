import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import "./generate-styles.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, "../src");
const distDir = join(__dirname, "../dist");

mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: [join(srcDir, "index.js")],
  outfile: join(distDir, "shovel-overlay.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["es2022"],
  sourcemap: true,
});

copyFileSync(join(srcDir, "overlay.css"), join(distDir, "shovel-overlay.css"));
