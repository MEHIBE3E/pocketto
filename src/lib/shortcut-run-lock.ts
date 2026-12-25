const inFlight = new Set<string>();

export function beginShortcutRun(id: string): boolean {
  if (!id || inFlight.has(id)) return false;
  inFlight.add(id);
  return true;
}

export function endShortcutRun(id: string) {
  inFlight.delete(id);
}

export function isShortcutRunInFlight(id: string): boolean {
  return inFlight.has(id);
}
