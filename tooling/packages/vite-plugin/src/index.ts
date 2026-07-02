import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { transformAsync } from "@babel/core";
import type { Plugin, ResolvedConfig } from "vite";
import shovelBabelPlugin from "@shovel/babel-plugin";

const require = createRequire(import.meta.url);

export interface ShovelVitePluginOptions {
  enabled?: boolean;
  repo?: string;
  baseBranch?: string;
  attributePrefix?: string;
  exclude?: RegExp[];
}

const JSX_RE = /\.(jsx|tsx)(\?.*)?$/;

function resolveLoaderBundle() {
  try {
    return readFileSync(require.resolve("@shovel/loader/shovel.js"), "utf8");
  } catch {
    return null;
  }
}

export function shovel(options: ShovelVitePluginOptions = {}): Plugin {
  const {
    enabled = process.env.SHOVEL_STAGING === "true",
    repo = "",
    baseBranch = "main",
    attributePrefix = "data-shovel",
    exclude = [/node_modules/],
  } = options;

  let root: string;
  let isBuild = false;

  return {
    name: "shovel",
    enforce: "pre",
    config(userConfig, { command }) {
      isBuild = command === "build";
      if (!enabled) return {};

      const appRoot = userConfig.root ?? process.cwd();
      const loaderSrc = path.resolve(appRoot, "../../packages/loader/src/index.js");
      const overlaySrc = path.resolve(appRoot, "../../packages/overlay/src/index.js");

      return {
        esbuild: {
          jsxDev: true,
        },
        resolve: {
          alias: {
            "@shovel/loader": loaderSrc,
            "@shovel/overlay": overlaySrc,
          },
        },
      };
    },
    configResolved(config: ResolvedConfig) {
      root = config.root;
    },
    async transform(code, id) {
      if (!enabled) return null;
      if (!JSX_RE.test(id)) return null;
      if (exclude.some((pattern) => pattern.test(id))) return null;

      const result = await transformAsync(code, {
        filename: id,
        sourceMaps: true,
        plugins: [
          [
            shovelBabelPlugin,
            {
              root,
              attributePrefix,
              exclude,
            },
          ],
        ],
        parserOpts: {
          plugins: ["jsx", "typescript"],
        },
      });

      if (!result?.code) return null;
      return {
        code: result.code,
        map: result.map,
      };
    },
    transformIndexHtml(html) {
      if (!enabled) return html;

      const src = isBuild ? "/shovel.js" : "/@shovel/loader.js";
      const attrs = [
        `src="${src}"`,
        isBuild ? "defer" : 'type="module"',
        repo ? `data-repo="${repo}"` : "",
        `data-base-branch="${baseBranch}"`,
      ]
        .filter(Boolean)
        .join(" ");

      return html.replace("</body>", `  <script ${attrs}></script>\n</body>`);
    },
    configureServer(server) {
      if (!enabled) return;

      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] === "/@shovel/loader.js") {
          res.setHeader("Content-Type", "application/javascript");
          res.end(`import { bootShovel } from '@shovel/loader';\nvoid bootShovel();`);
          return;
        }
        next();
      });
    },
    generateBundle() {
      if (!enabled || !isBuild) return;

      const source = resolveLoaderBundle();
      if (!source) {
        this.warn(
          "[shovel] Loader bundle not found. Build @shovel/loader before staging builds.",
        );
        return;
      }

      this.emitFile({
        type: "asset",
        fileName: "shovel.js",
        source,
      });
    },
  };
}

export default shovel;
