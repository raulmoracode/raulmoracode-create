import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"],
  format: "esm",
  platform: "node",
  target: "node24",
  outDir: "dist",
  clean: true,
  dts: false,
  minify: true,
  sourcemap: false,
  fixedExtension: false,
  deps: {
    onlyBundle: false,
  },
});
