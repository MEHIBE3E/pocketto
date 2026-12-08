import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui";
import { ensureBridge, withBridge } from "@/lib/bridge";
import { presentSample } from "@/lib/sample-apps";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";

export function AppsView() {
  const apps = usePocket((state) => state.apps);
  const openAppId = usePocket((state) => state.openAppId);
  const setOpenApp = usePocket((state) => state.setOpenApp);
  const deleteApp = usePocket((state) => state.deleteApp);
  const togglePin = usePocket((state) => state.togglePin);
  const restoreSamples = usePocket((state) => state.restoreSamples);
  const { locale, m } = useI18n();
  const found = apps.find((app) => app.id === openAppId) ?? null;
  const open = found ? presentSample(found, locale) : null;
  const ordered = [...apps]
    .map((app) => presentSample(app, locale))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt);

  if (open) {
    return (
      <AppFrame
        appId={open.id}
        name={open.name}
        html={open.html}
        pinned={open.pinned}
        builtin={open.builtin}
        onBack={() => setOpenApp(null)}
        onDelete={() => deleteApp(open.id)}
        onPin={() => togglePin(open.id)}
      />
    );
  }

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center border-b border-line px-4">
        <h1 className="font-medium">{m.apps.title}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
          <p className="text-sm text-muted">{m.apps.intro}</p>
          {ordered.length === 0 ? (
            <p className="text-sm text-faint">{m.apps.empty}</p>
          ) : (
            <ul className="grid grid-cols-1 gap-3">
              {ordered.map((app) => (
                <li key={app.id}>
                  <button
                    type="button"
                    onClick={() => setOpenApp(app.id)}
                    className="flex h-full w-full flex-col rounded-xl border border-line bg-surface p-4 text-left"
                  >
                    <span className="text-sm text-faint">{app.pinned ? m.apps.pinned : app.builtin ? m.apps.sample : m.apps.fromChat}</span>
                    <span className="mt-1 text-lg">{app.name}</span>
                    <span className="mt-2 text-sm text-muted">{app.description}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Button variant="ghost" className="self-start px-0" onClick={() => restoreSamples()}>
            {m.apps.restore}
          </Button>
        </div>
      </div>
    </section>
  );
}

function AppFrame({
  appId,
  name,
  html,
  pinned,
  builtin,
  onBack,
  onDelete,
  onPin,
}: {
  appId: string;
  name: string;
  html: string;
  pinned: boolean;
  builtin: boolean;
  onBack: () => void;
  onDelete: () => void;
  onPin: () => void;
}) {
  const [doc, setDoc] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { m } = useI18n();

  useEffect(() => {
    ensureBridge();
    setDoc(withBridge(html, appId));
  }, [appId, html]);

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line px-2">
        <button type="button" className="grid h-11 w-11 place-items-center" aria-label={m.apps.back} onClick={onBack}>
          <ArrowLeft className="size-5" strokeWidth={1.75} />
        </button>
        <h1 className="min-w-0 flex-1 truncate font-medium">{name}</h1>
        <Button variant="ghost" onClick={onPin}>
          {pinned ? m.apps.unpin : m.apps.pin}
        </Button>
        {builtin ? null : confirmDelete ? (
          <Button variant="danger" onClick={onDelete}>
            {m.apps.delete}
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
            {m.apps.delete}
          </Button>
        )}
      </header>
      <div className="min-h-0 flex-1 bg-raised">
        {doc ? (
          <iframe
            title={name}
            data-pocketto-app={appId}
            data-kapsa-app={appId}
            sandbox="allow-scripts allow-forms"
            srcDoc={doc}
            className="h-full w-full border-0 bg-white"
          />
        ) : null}
      </div>
    </section>
  );
}
