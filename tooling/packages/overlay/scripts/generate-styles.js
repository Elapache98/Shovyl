import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, "../src");
const css = readFileSync(join(srcDir, "overlay.css"), "utf8");

writeFileSync(
  join(srcDir, "styles.js"),
  `// Generated from overlay.css — do not edit by hand.\nexport const SHOVEL_OVERLAY_CSS = ${JSON.stringify(css)};\n`,
);
