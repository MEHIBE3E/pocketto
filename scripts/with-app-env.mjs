#!/usr/bin/env node
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

function readAppEnv() {
  try {
    const parsed = JSON.parse(readFileSync(join(root, ".grok", "app-env.json"), "utf8"));
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const env = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (key.startsWith("VITE_") && typeof value === "string") env[key] = value;
    }
    return env;
  } catch {
    return {};
  }
}

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error("usage: node scripts/with-app-env.mjs <command> [args…]");
  process.exit(2);
}

const child = spawn(command, args, {
  stdio: "inherit",
  env: { ...readAppEnv(), ...process.env },
  cwd: root,
});

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
