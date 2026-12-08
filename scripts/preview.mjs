#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const pidfile = "/tmp/pocketto-preview.pid";
const action = process.argv[2] || "stop";

function stop() {
  if (!existsSync(pidfile)) return;
  const pid = Number(readFileSync(pidfile, "utf8"));
  try {
    process.kill(pid);
  } catch {
    /* už neběží */
  }
  rmSync(pidfile, { force: true });
}

stop();
if (action === "restart") {
  const child = spawn("npm", ["run", "preview"], {
    cwd: root,
    detached: true,
    stdio: "ignore",
  });
  writeFileSync(pidfile, String(child.pid));
  child.unref();
}
