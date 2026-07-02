"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/index.ts
var index_exports = {};
__export(index_exports, {
  default: () => index_default,
  shovel: () => shovel
});
module.exports = __toCommonJS(index_exports);
var import_node_fs = require("fs");
var import_node_module = require("module");
var import_node_path = __toESM(require("path"), 1);
var import_core = require("@babel/core");
var import_babel_plugin = __toESM(require("@shovel/babel-plugin"), 1);
var import_meta = {};
var require2 = (0, import_node_module.createRequire)(import_meta.url);
var JSX_RE = /\.(jsx|tsx)(\?.*)?$/;
function resolveLoaderBundle() {
  try {
    return (0, import_node_fs.readFileSync)(require2.resolve("@shovel/loader/shovel.js"), "utf8");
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
      const loaderSrc = import_node_path.default.resolve(appRoot, "../../packages/loader/src/index.js");
      const overlaySrc = import_node_path.default.resolve(appRoot, "../../packages/overlay/src/index.js");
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
      const result = await (0, import_core.transformAsync)(code, {
        filename: id,
        sourceMaps: true,
        plugins: [
          [
            import_babel_plugin.default,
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
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  shovel
});
