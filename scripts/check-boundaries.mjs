import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const restricted = /^(?:node:|pg(?:\/|$)|server-only$|next\/server$|@\/database(?:\/|$)|@\/server(?:\/|$)|@\/lib\/config(?:\/|$))/;
const browserRoots = ["src/client/", "src/hooks/", "src/components/", "src/lib/domain/", "src/offline/", "src/sw/", "src/validations/"];
const violations = [];

for (const entry of readdirSync("src", { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.tsx?$/.test(entry.name)) continue;
  const file = path.join(entry.parentPath, entry.name).split(path.sep).join("/");
  const content = readFileSync(file, "utf-8");
  if (!browserRoots.some((root) => file.startsWith(root)) && !/^\s*["']use client["']/.test(content)) continue;

  for (const dependency of ts.preProcessFile(content, true, true).importedFiles) {
    const name = dependency.fileName;
    const resolved = name.startsWith(".") ? "@/" + path.posix.normalize(path.posix.join(path.posix.dirname(file), name)).slice(4) : name;
    if (restricted.test(resolved) || (file.startsWith("src/lib/domain/") && /^next(?:\/|$)/.test(name))) {
      violations.push(`${file}: browser-safe code imports ${name}`);
    }
  }
}

if (violations.length > 0) {
  console.error(violations.join("\n"));
  process.exitCode = 1;
} else {
  console.log("Browser import boundaries verified.");
}
