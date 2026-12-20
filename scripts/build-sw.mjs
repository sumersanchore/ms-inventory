import { createHash } from "node:crypto";
import { cpSync, existsSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(scriptDir, "..");
const nextStaticDir = path.join(webDir, ".next", "static");
const publicDir = path.join(webDir, "public");
const swEntry = path.join(webDir, "src", "sw", "sw.ts");
const swOut = path.join(publicDir, "sw.js");
const manifestOut = path.join(publicDir, "sw-manifest.json");

function walkFiles(dir, baseDir) {
  if (!existsSync(dir)) {
    return [];
  }
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath, baseDir));
    } else if (entry.isFile() && !entry.name.endsWith(".map")) {
      const rel = path.relative(baseDir, fullPath).split(path.sep).join("/");
      results.push(`/_next/static/${rel}`);
    }
  }
  return results;
}

const production = process.argv.includes("--production");
const staticAllowlist = [
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg",
  ...(production ? walkFiles(nextStaticDir, nextStaticDir).sort() : []),
];

const versionHash = createHash("sha256")
  .update(JSON.stringify(staticAllowlist))
  .digest("hex")
  .slice(0, 12);

await build({
  entryPoints: [swEntry],
  outfile: swOut,
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2022"],
  minify: production,
  define: {
    __CACHE_VERSION__: JSON.stringify(versionHash),
    __PRECACHE_ASSETS__: JSON.stringify(staticAllowlist),
  },
});

writeFileSync(
  manifestOut,
  JSON.stringify(
    {
      version: versionHash,
      generatedAt: new Date().toISOString(),
      assets: staticAllowlist,
    },
    null,
    2,
  ),
  "utf8",
);

if (production) {
  const standalone = path.join(webDir, ".next", "standalone");
  if (existsSync(standalone)) {
    for (const file of readdirSync(standalone).filter((name) => /^\.env(?:\.|$)/.test(name))) {
      rmSync(path.join(standalone, file));
    }
    cpSync(nextStaticDir, path.join(standalone, ".next", "static"), { recursive: true });
    cpSync(publicDir, path.join(standalone, "public"), { recursive: true });
    cpSync(path.join(webDir, "src/database/migrations"), path.join(standalone, "src/database/migrations"), { recursive: true });
    cpSync(path.join(webDir, "dist/db-cli.cjs"), path.join(standalone, "db-cli.cjs"));
  }
}
console.log(`Built service worker public/sw.js (version=${versionHash}, assets=${staticAllowlist.length})`);

