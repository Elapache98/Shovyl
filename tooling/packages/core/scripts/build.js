import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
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

const dts = `export interface ShovelLocation {
  file: string;
  line: number;
  column: number;
}

export interface StyleChange {
  property: string;
  value: string;
}

export type EditTarget = "inline" | "className" | "unsupported";

export function parseLocation(sourceAttr: string): ShovelLocation;
export function detectEditTarget(source: string, location: ShovelLocation): EditTarget;
export function applyStyleChange(
  source: string,
  location: ShovelLocation,
  change: StyleChange,
): string;
export function applyStyleChanges(
  source: string,
  location: ShovelLocation,
  changes: StyleChange[],
): string;
export function propertyToTailwindClass(property: string, value: string): string | null;
`;

writeFileSync(join(distDir, "index.d.ts"), dts);
