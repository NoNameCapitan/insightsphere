// Resolve hooks so plain Node (with built-in type stripping) can run the app's
// own TypeScript modules from scripts: "@/x" -> src/x.ts, and extensionless
// relative imports -> ".ts". No build step, no extra dependency.
import { statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = path.resolve(fileURLToPath(new URL("..", import.meta.url)), "src");

const isFile = (file) => { try { return statSync(file).isFile(); } catch { return false; } };

function toUrl(base) {
  const file = [`${base}.ts`, `${base}.tsx`, base, path.join(base, "index.ts")].find(isFile);
  return file ? pathToFileURL(file).href : null;
}

export async function resolve(specifier, context, next) {
  let url = null;
  if (specifier.startsWith("@/")) url = toUrl(path.join(SRC, specifier.slice(2)));
  else if (/^\.\.?\//.test(specifier) && !path.extname(specifier) && context.parentURL?.startsWith("file:")) {
    url = toUrl(path.resolve(path.dirname(fileURLToPath(context.parentURL)), specifier));
  }
  return next(url ?? specifier, context);
}
