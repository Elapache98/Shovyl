import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["cjs", "esm"],
  dts: {
    compilerOptions: {
      skipLibCheck: true,
    },
  },
  clean: true,
  external: [/^@babel\//, /^@shovel\//, /^node:/],
});
