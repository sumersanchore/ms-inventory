import { build } from "esbuild";

await build({
  entryPoints: ["src/database/cli.ts"],
  outfile: "dist/db-cli.cjs",
  platform: "node",
  target: "node22",
  bundle: true,
  format: "cjs",
  external: ["pg-native"],
});
