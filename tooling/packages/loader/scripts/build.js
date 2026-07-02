import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, "../src");
const distDir = join(__dirname, "../dist");

mkdirSync(distDir, { recursive: true });

await build({
  entryPoints: [join(srcDir, "index.js")],
  outfile: join(distDir, "index.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["es2022"],
  sourcemap: true,
});

await build({
  entryPoints: [join(srcDir, "boot.js")],
  outfile: join(distDir, "shovel.js"),
  bundle: true,
  format: "iife",
  globalName: "Shovel",
  platform: "browser",
  target: ["es2022"],
  sourcemap: true,
});

writeFileSync(
  join(distDir, "index.d.ts"),
  `export function bootShovel(): void;\nexport function hasStampedElements(): boolean;\n`,
);
