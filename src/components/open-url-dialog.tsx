import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { getPendingOpenUrl, resolveOpenUrlConfirm, subscribeOpenUrlConfirm } from "@/lib/open-url-confirm";
import { useI18n } from "@/lib/use-i18n";

export function OpenUrlDialog() {
  const { m } = useI18n();
  const [pending, setPending] = useState(getPendingOpenUrl());

  useEffect(() => subscribeOpenUrlConfirm(() => setPending(getPendingOpenUrl())), []);

  if (!pending) return null;
  const https = pending.url.startsWith("https://");

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-scrim p-4">
      <div className="w-full rounded-[20px] border border-line bg-surface p-4">
        <h2 className="text-lg font-bold text-ink">{m.shortcuts.linkTitle}</h2>
        <p className="mt-3 break-all text-sm text-ink">{pending.url}</p>
        <p className="mt-2 text-sm text-muted">{https ? m.shortcuts.linkBody : m.shortcuts.linkHttpsOnly}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="quiet" className="flex-1" onClick={() => resolveOpenUrlConfirm(false)}>
            {m.shortcuts.linkCancel}
          </Button>
          {https ? (
            <Button variant="primary" className="flex-1" onClick={() => resolveOpenUrlConfirm(true)}>
              {m.shortcuts.linkOpen}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
