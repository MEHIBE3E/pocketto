type PendingConfirm = {
  url: string;
  label?: string;
  resolve: (ok: boolean) => void;
};

let pending: PendingConfirm | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function getPendingOpenUrl(): { url: string; label?: string } | null {
  return pending ? { url: pending.url, label: pending.label } : null;
}

export function subscribeOpenUrlConfirm(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function requestOpenUrlConfirm(url: string, label?: string): Promise<boolean> {
  if (pending) pending.resolve(false);
  return new Promise((resolve) => {
    pending = { url, label, resolve };
    emit();
  });
}

export function resolveOpenUrlConfirm(ok: boolean) {
  const current = pending;
  pending = null;
  current?.resolve(ok);
  emit();
}
