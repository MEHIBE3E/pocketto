import { existsSync } from "node:fs";
import { dirname, resolve as resolvePath } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const srcRoot = resolvePath(fileURLToPath(new URL(".", import.meta.url)), "../src");

function resolveTs(base) {
  const candidates = [base, `${base}.ts`, `${base}.tsx`, resolvePath(base, "index.ts")];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return pathToFileURL(candidate).href;
  }
  return null;
}

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const mapped = resolveTs(resolvePath(srcRoot, specifier.slice(2)));
    if (mapped) return { shortCircuit: true, url: mapped };
  }
  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL) {
    const parentDir = dirname(fileURLToPath(context.parentURL));
    const mapped = resolveTs(resolvePath(parentDir, specifier));
    if (mapped) return { shortCircuit: true, url: mapped };
  }
  return nextResolve(specifier, context);
}
