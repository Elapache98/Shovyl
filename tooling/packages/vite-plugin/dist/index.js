// src/index.ts
import { readFileSync } from "fs";
import { createRequire } from "module";
import path from "path";
import { transformAsync } from "@babel/core";
import shovelBabelPlugin from "@shovel/babel-plugin";
var require2 = createRequire(import.meta.url);
var JSX_RE = /\.(jsx|tsx)(\?.*)?$/;
function resolveLoaderBundle() {
  try {
    return readFileSync(require2.resolve("@shovel/loader/shovel.js"), "utf8");
  } catch {
    return null;
  }
}
function shovel(options = {}) {
  const {
    enabled = process.env.SHOVEL_STAGING === "true",
    repo = "",
    baseBranch = "main",
    attributePrefix = "data-shovel",
    exclude = [/node_modules/]
  } = options;
  let root;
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
          jsxDev: true
        },
        resolve: {
          alias: {
            "@shovel/loader": loaderSrc,
            "@shovel/overlay": overlaySrc
          }
        }
      };
    },
    configResolved(config) {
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
              exclude
            }
          ]
        ],
        parserOpts: {
          plugins: ["jsx", "typescript"]
        }
      });
      if (!result?.code) return null;
      return {
        code: result.code,
        map: result.map
      };
    },
    transformIndexHtml(html) {
      if (!enabled) return html;
      const src = isBuild ? "/shovel.js" : "/@shovel/loader.js";
      const attrs = [
        `src="${src}"`,
        isBuild ? "defer" : 'type="module"',
        repo ? `data-repo="${repo}"` : "",
        `data-base-branch="${baseBranch}"`
      ].filter(Boolean).join(" ");
      return html.replace("</body>", `  <script ${attrs}></script>
</body>`);
    },
    configureServer(server) {
      if (!enabled) return;
      server.middlewares.use((req, res, next) => {
        if (req.url?.split("?")[0] === "/@shovel/loader.js") {
          res.setHeader("Content-Type", "application/javascript");
          res.end(`import { bootShovel } from '@shovel/loader';
void bootShovel();`);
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
          "[shovel] Loader bundle not found. Build @shovel/loader before staging builds."
        );
        return;
      }
      this.emitFile({
        type: "asset",
        fileName: "shovel.js",
        source
      });
    }
  };
}
var index_default = shovel;
export {
  index_default as default,
  shovel
};
