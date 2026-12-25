import { useMemo, useRef, useState } from "react";
import * as Switch from "@radix-ui/react-switch";
import { Info, Mic, X } from "lucide-react";
import { Button, TextInput } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fill } from "@/lib/i18n";
import { requestOpenUrlConfirm } from "@/lib/open-url-confirm";
import { isAndroidNative, PockettoNative } from "@/lib/pocketto-native";
import { hasAnyProviderKey } from "@/lib/providers";
import { actionSentence, blankAction } from "@/lib/shortcut-copy";
import { runShortcut, shortcutTemplates, validateShortcutDraft, type ShortcutStepResult } from "@/lib/shortcuts";
import { draftShortcutFromSentence } from "@/lib/shortcuts-ai";
import { usePocket } from "@/lib/store";
import type { Shortcut, ShortcutAction, ShortcutDraftBody, ShortcutTrigger } from "@/lib/types";
import { useI18n } from "@/lib/use-i18n";
import { listenOnce, speechSupported } from "@/lib/voice";

type PreviewState = {
  draft: ShortcutDraftBody;
  savedId?: string;
  editingStepId?: string;
};

const ACTION_CHOICES: ShortcutAction["kind"][] = [
  "create_reminder",
  "create_note",
  "daily_overview",
  "create_event",
  "complete_reminder",
  "notify",
  "open_url",
];

export function ShortcutsPanel() {
  const { locale, m } = useI18n();
  const shortcuts = usePocket((state) => state.shortcuts);
  const providers = usePocket((state) => state.providers);
  const siriLog = usePocket((state) => state.siriLog);
  const addShortcut = usePocket((state) => state.addShortcut);
  const updateShortcut = usePocket((state) => state.updateShortcut);
  const deleteShortcut = usePocket((state) => state.deleteShortcut);
  const toggleShortcut = usePocket((state) => state.toggleShortcut);
  const setNotice = usePocket((state) => state.setNotice);
  const keyed = hasAnyProviderKey(providers);
  const android = isAndroidNative();
  const [sentence, setSentence] = useState("");
  const [generating, setGenerating] = useState(false);
  const [aiError, setAiError] = useState(false);
  const [rejected, setRejected] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [testSteps, setTestSteps] = useState<ShortcutStepResult[] | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const sentenceRef = useRef<HTMLInputElement>(null);
  const templates = useMemo(() => shortcutTemplates(locale), [locale]);
  const templateMeta = [
    { name: m.shortcuts.templateMorningStart, body: m.shortcuts.templateMorningStartBody },
    { name: m.shortcuts.templateShareNote, body: m.shortcuts.templateShareNoteBody },
    { name: m.shortcuts.templateTomorrow, body: m.shortcuts.templateTomorrowBody },
    { name: m.shortcuts.templateEvening, body: m.shortcuts.templateEveningBody },
    { name: m.shortcuts.templateFind, body: m.shortcuts.templateFindBody },
  ];
  const history = siriLog.filter((entry) => entry.shortcutId);

  function openPreview(draft: ShortcutDraftBody, savedId?: string) {
    setPreview({ draft: { ...draft, actions: draft.actions.map((action) => ({ ...action })) }, savedId });
    setTestSteps(null);
    setRejected(null);
  }

  function openBlank() {
    openPreview({
      name: locale === "cs" ? "Nová zkratka" : "New shortcut",
      enabled: true,
      trigger: { kind: "manual" },
      actions: [],
    });
  }

  async function propose() {
    if (!sentence.trim()) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setGenerating(true);
    setAiError(false);
    setRejected(null);
    try {
      const result = await draftShortcutFromSentence(sentence, controller.signal);
      if (controller.signal.aborted) return;
      if (!result.ok) {
        if (result.unsupportedRequest || /sms|wifi|unsupported|nepodpor/i.test(result.reason)) {
          setRejected(result.reason);
        } else {
          setAiError(true);
        }
        return;
      }
      openPreview(result.draft);
    } catch {
      if (!controller.signal.aborted) setAiError(true);
    } finally {
      if (abortRef.current === controller) setGenerating(false);
    }
  }

  async function tryDraft() {
    if (!preview) return;
    const parsed = validateShortcutDraft(preview.draft);
    if (!parsed.ok) return;
    const fake: Shortcut = {
      id: preview.savedId ?? "preview",
      ...parsed.draft,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setTestSteps(fake.actions.map((action) => ({ id: action.id, kind: action.kind, status: "waiting", detail: "" })));
    const result = await runShortcut(fake, {
      dryRun: true,
      confirmOpenUrl: requestOpenUrlConfirm,
    });
    setTestSteps(result.steps);
  }

  function saveDraft() {
    if (!preview) return;
    const parsed = validateShortcutDraft(preview.draft);
    if (!parsed.ok) return;
    if (preview.savedId) updateShortcut(preview.savedId, parsed.draft);
    else addShortcut(parsed.draft);
    setPreview(null);
  }

  return (
    <section className="flex flex-col gap-4">
      <h2 className="text-lg font-bold text-ink">{m.shortcuts.section}</h2>

      {keyed ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted">{m.shortcuts.sentenceLabel}</p>
          <div className="flex gap-2">
            <input
              ref={sentenceRef}
              value={sentence}
              onChange={(event) => setSentence(event.target.value)}
              placeholder={m.shortcuts.sentencePlaceholder}
              aria-label={m.shortcuts.sentenceLabel}
              className="h-11 w-full min-w-0 rounded-[14px] border border-line bg-surface px-3 text-base text-ink outline-none placeholder:text-faint"
            />
            <button
              type="button"
              className="grid size-11 shrink-0 place-items-center rounded-[14px] border border-line bg-surface"
              aria-label={m.shortcuts.dictate}
              onClick={() => {
                if (!speechSupported()) return;
                listenOnce(locale, (text) => setSentence(text));
              }}
            >
              <Mic className="size-4" strokeWidth={1.75} />
            </button>
          </div>
          {generating ? (
            <div>
              <div className="think mb-2 h-2.5 rounded-md bg-raised" />
              <div className="think mb-2 h-2.5 rounded-md bg-raised" />
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted">{m.shortcuts.generating}</p>
                <Button
                  variant="ghost"
                  onClick={() => {
                    abortRef.current?.abort();
                    setGenerating(false);
                  }}
                >
                  {m.shortcuts.cancel}
                </Button>
              </div>
            </div>
          ) : (
            <Button variant="primary" className="self-start" disabled={!sentence.trim()} onClick={() => void propose()}>
              {m.shortcuts.propose}
            </Button>
          )}
          <p className="text-xs text-faint">{m.shortcuts.proposeHint}</p>
          {aiError ? (
            <div className="rounded-[14px] border border-danger/50 bg-danger/10 p-3">
              <p className="font-medium text-ink">{m.shortcuts.aiErrorTitle}</p>
              <p className="mt-1 text-sm text-muted">{m.shortcuts.aiErrorBody}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button variant="quiet" onClick={() => void propose()}>
                  {m.shortcuts.retry}
                </Button>
                <Button variant="ghost" onClick={openBlank}>
                  {m.shortcuts.buildManually}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {rejected ? (
        <div className="rounded-[14px] border border-line bg-surface p-3">
          <div className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0 text-muted" strokeWidth={1.75} />
            <div>
              <p className="font-medium text-ink">{m.shortcuts.rejectedTitle}</p>
              <p className="mt-1 text-sm text-muted">{m.shortcuts.rejectedBody}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              variant="quiet"
              onClick={() => {
                setRejected(null);
                sentenceRef.current?.focus();
              }}
            >
              {m.shortcuts.tryDifferently}
            </Button>
            <Button variant="ghost" onClick={() => setRejected(null)}>
              {m.shortcuts.pickTemplate}
            </Button>
          </div>
        </div>
      ) : null}

      <Button variant="quiet" className="self-start" onClick={openBlank}>
        {m.shortcuts.manualEntry}
      </Button>

      <div className="flex flex-col gap-3">
        {templates.map((template, index) => (
          <article key={template.name} className="rounded-lg border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-medium">{templateMeta[index]?.name ?? template.name}</p>
                <p className="mt-1 text-sm text-muted">{templateMeta[index]?.body}</p>
              </div>
              <TriggerChip kind={template.trigger.kind} label={triggerText(template.trigger.kind, m.shortcuts)} />
            </div>
            <Button variant="ghost" className="mt-2 px-0" onClick={() => openPreview(template)}>
              {m.shortcuts.useTemplate}
            </Button>
          </article>
        ))}
      </div>

      {shortcuts.length === 0 ? (
        <div className="rounded-[14px] border border-line bg-surface p-4">
          <p className="font-medium text-ink">{m.shortcuts.emptyTitle}</p>
          <p className="mt-1 text-sm text-muted">{m.shortcuts.emptyBody}</p>
          <Button variant="quiet" className="mt-3" onClick={openBlank}>
            {m.shortcuts.manualEntry}
          </Button>
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {shortcuts.map((shortcut) => (
            <li key={shortcut.id} className="rounded-[14px] border border-line p-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <TriggerChip kind={shortcut.trigger.kind} label={triggerText(shortcut.trigger.kind, m.shortcuts)} />
                  <p className={cn("mt-2 font-medium", !shortcut.enabled && "text-muted")}>{shortcut.name}</p>
                </div>
                <Switch.Root
                  checked={shortcut.enabled}
                  onCheckedChange={(value) => toggleShortcut(shortcut.id, value)}
                  className="relative h-6 w-11 shrink-0 rounded-full bg-raised data-[state=checked]:bg-accent"
                  aria-label={shortcut.enabled ? m.shortcuts.enabled : m.shortcuts.disabled}
                >
                  <Switch.Thumb className="block size-5 translate-x-0.5 rounded-full bg-ink transition-transform data-[state=checked]:translate-x-5 data-[state=checked]:bg-accent-ink" />
                </Switch.Root>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  disabled={!shortcut.enabled}
                  onClick={() => void runShortcut(shortcut, { confirmOpenUrl: requestOpenUrlConfirm })}
                >
                  {m.shortcuts.run}
                </Button>
                {android ? (
                  <Button
                    variant="quiet"
                    onClick={() => {
                      void PockettoNative.pinShortcut({ id: shortcut.id, label: shortcut.name }).then((result) => {
                        if (!result.supported) setNotice(m.shortcuts.pinUnsupported);
                      });
                    }}
                  >
                    {m.shortcuts.pin}
                  </Button>
                ) : null}
                <Button
                  variant="ghost"
                  onClick={() => {
                    openPreview(shortcut, shortcut.id);
                  }}
                >
                  {m.shortcuts.edit}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    if (!window.confirm(m.shortcuts.deleteConfirm)) return;
                    deleteShortcut(shortcut.id);
                  }}
                >
                  {m.shortcuts.delete}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div>
        <h3 className="text-sm font-bold text-ink">{m.shortcuts.history}</h3>
        {history.length ? (
          <ul className="mt-2 flex flex-col gap-2">
            {history.map((entry) => (
              <li key={entry.id} className="rounded-md bg-surface px-3 py-2 text-sm">
                <p className="font-medium">{entry.phrase}</p>
                <p className="text-faint">
                  {new Date(entry.at).toLocaleString(locale === "cs" ? "cs-CZ" : "en-US", {
                    hour: "2-digit",
                    minute: "2-digit",
                    day: "numeric",
                    month: "numeric",
                  })}
                  {" · "}
                  <span className={entry.ok === false ? "text-danger" : "shortcut-status-ok"}>
                    {entry.ok === false ? m.shortcuts.statusError : m.shortcuts.statusOk}
                  </span>
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-faint">{m.shortcuts.historyEmpty}</p>
        )}
      </div>

      {preview ? (
        <div className="fixed inset-0 z-20 flex items-end justify-center bg-scrim p-3 md:items-center">
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-[20px] border border-line bg-canvas">
            <div className="flex items-center justify-between px-4 pt-4">
              <h3 className="text-lg font-bold">{m.shortcuts.previewTitle}</h3>
              <button type="button" className="grid size-11 place-items-center" aria-label={m.shortcuts.close} onClick={() => setPreview(null)}>
                <X className="size-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-3">
            <label className="mt-3 block text-sm text-muted">
              {m.shortcuts.name}
              <TextInput
                className="mt-1"
                value={preview.draft.name}
                onChange={(event) => setPreview({ ...preview, draft: { ...preview.draft, name: event.target.value } })}
              />
            </label>
            <p className="mt-3 text-sm text-muted">{m.shortcuts.trigger}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(["manual", "schedule", "share_text", "morning_open"] as ShortcutTrigger["kind"][]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={cn(
                    "h-11 rounded-full border px-3 text-sm",
                    preview.draft.trigger.kind === kind ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface text-ink",
                  )}
                  onClick={() =>
                    setPreview({
                      ...preview,
                      draft: {
                        ...preview.draft,
                        trigger:
                          kind === "schedule"
                            ? { kind, repeat: "daily", at: preview.draft.trigger.kind === "schedule" ? preview.draft.trigger.at : new Date().toISOString() }
                            : { kind },
                      },
                    })
                  }
                >
                  {triggerText(kind, m.shortcuts)}
                </button>
              ))}
            </div>
            {preview.draft.trigger.kind === "schedule" ? (
              <label className="mt-2 block text-sm text-muted">
                {m.shortcuts.scheduleTime}
                <input
                  type="time"
                  className="mt-1 h-11 w-full rounded-[14px] border border-line bg-surface px-3 text-sm text-ink"
                  value={timeValue(preview.draft.trigger.at)}
                  onChange={(event) => {
                    if (preview.draft.trigger.kind !== "schedule") return;
                    const [hour, minute] = event.target.value.split(":").map(Number);
                    const date = new Date(preview.draft.trigger.at);
                    date.setHours(hour || 0, minute || 0, 0, 0);
                    setPreview({
                      ...preview,
                      draft: { ...preview.draft, trigger: { ...preview.draft.trigger, at: date.toISOString() } },
                    });
                  }}
                />
              </label>
            ) : null}
            <p className="mt-4 text-sm font-bold">{m.shortcuts.steps}</p>
            <ol className="mt-2 flex flex-col gap-2">
              {preview.draft.actions.map((action, index) => (
                <li key={action.id} className="rounded-[14px] border border-line p-3">
                  <p className="text-sm text-ink">
                    {index + 1}. {actionSentence(action, locale)}
                  </p>
                  {testSteps?.find((step) => step.id === action.id) ? (
                    <p className="mt-1 text-xs text-muted">
                      {statusLabel(testSteps.find((step) => step.id === action.id)?.status ?? "waiting", m.shortcuts)}
                      {testSteps.find((step) => step.id === action.id)?.detail
                        ? ` · ${testSteps.find((step) => step.id === action.id)?.detail}`
                        : ""}
                    </p>
                  ) : null}
                  <div className="mt-2 flex gap-2">
                    <Button variant="ghost" onClick={() => setPreview({ ...preview, editingStepId: action.id })}>
                      {m.shortcuts.editStep}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={() =>
                        setPreview({
                          ...preview,
                          draft: { ...preview.draft, actions: preview.draft.actions.filter((item) => item.id !== action.id) },
                        })
                      }
                    >
                      {m.shortcuts.deleteStep}
                    </Button>
                  </div>
                  {preview.editingStepId === action.id ? (
                    <StepEditor
                      action={action}
                      onChange={(next) =>
                        setPreview({
                          ...preview,
                          editingStepId: action.id,
                          draft: {
                            ...preview.draft,
                            actions: preview.draft.actions.map((item) => (item.id === action.id ? next : item)),
                          },
                        })
                      }
                    />
                  ) : null}
                </li>
              ))}
            </ol>
            <p className="mt-2 text-xs text-faint">{fill(m.shortcuts.stepCount, { n: preview.draft.actions.length })}</p>
            <Button
              variant="quiet"
              className="mt-2"
              disabled={preview.draft.actions.length >= 8}
              onClick={() =>
                setPreview({
                  ...preview,
                  draft: { ...preview.draft, actions: [...preview.draft.actions, blankAction("daily_overview", locale)] },
                })
              }
            >
              {m.shortcuts.addStep}
            </Button>
            {preview.draft.actions.length >= 8 ? <p className="mt-1 text-xs text-faint">{m.shortcuts.stepLimit}</p> : null}
            {preview.draft.actions.length < 8 ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {ACTION_CHOICES.map((kind) => (
                  <Button
                    key={kind}
                    variant="ghost"
                    onClick={() =>
                      setPreview({
                        ...preview,
                        draft: { ...preview.draft, actions: [...preview.draft.actions, blankAction(kind, locale)] },
                      })
                    }
                  >
                    {actionSentence(blankAction(kind, locale), locale)}
                  </Button>
                ))}
              </div>
            ) : null}
            </div>
            <div className="border-t border-line px-4 py-3">
              <div className="flex gap-2">
                <Button variant="quiet" className="flex-1" onClick={() => void tryDraft()} disabled={!preview.draft.actions.length}>
                  {m.shortcuts.try}
                </Button>
                <Button
                  variant="primary"
                  className="flex-1"
                  disabled={!validateShortcutDraft(preview.draft).ok}
                  onClick={saveDraft}
                >
                  {m.shortcuts.save}
                </Button>
              </div>
              <p className="mt-2 text-xs text-faint">{m.shortcuts.saveHint}</p>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}

function TriggerChip({ kind, label }: { kind: ShortcutTrigger["kind"]; label: string }) {
  const tone =
    kind === "schedule"
      ? "shortcut-trigger-schedule"
      : kind === "share_text"
        ? "shortcut-trigger-share"
        : kind === "morning_open"
          ? "shortcut-trigger-morning"
          : "shortcut-trigger-manual";
  return <span className={cn("inline-flex h-7 items-center rounded-full px-2 text-xs font-bold", tone)}>{label}</span>;
}

function triggerText(
  kind: ShortcutTrigger["kind"],
  labels: { triggerManual: string; triggerSchedule: string; triggerShare: string; triggerMorning: string },
) {
  if (kind === "schedule") return labels.triggerSchedule;
  if (kind === "share_text") return labels.triggerShare;
  if (kind === "morning_open") return labels.triggerMorning;
  return labels.triggerManual;
}

function statusLabel(
  status: ShortcutStepResult["status"],
  labels: { statusOk: string; statusError: string; statusRunning: string; statusPending: string },
) {
  if (status === "ok") return labels.statusOk;
  if (status === "error") return labels.statusError;
  if (status === "running") return labels.statusRunning;
  return labels.statusPending;
}

function timeValue(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "20:00";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

function StepEditor({ action, onChange }: { action: ShortcutAction; onChange: (action: ShortcutAction) => void }) {
  if (action.kind === "create_reminder") {
    return (
      <div className="mt-2 flex flex-col gap-2">
        <TextInput value={action.title} onChange={(event) => onChange({ ...action, title: event.target.value })} />
        <TextInput value={action.when} onChange={(event) => onChange({ ...action, when: event.target.value })} />
      </div>
    );
  }
  if (action.kind === "create_note") {
    return (
      <div className="mt-2 flex flex-col gap-2">
        <TextInput value={action.title} onChange={(event) => onChange({ ...action, title: event.target.value })} />
        <TextInput value={action.body} onChange={(event) => onChange({ ...action, body: event.target.value })} />
      </div>
    );
  }
  if (action.kind === "open_url") {
    return <TextInput className="mt-2" value={action.url} onChange={(event) => onChange({ ...action, url: event.target.value })} />;
  }
  if (action.kind === "complete_reminder") {
    return <TextInput className="mt-2" value={action.matchTitle} onChange={(event) => onChange({ ...action, matchTitle: event.target.value })} />;
  }
  if (action.kind === "notify") {
    return (
      <div className="mt-2 flex flex-col gap-2">
        <TextInput value={action.title} onChange={(event) => onChange({ ...action, title: event.target.value })} />
        <TextInput value={action.body} onChange={(event) => onChange({ ...action, body: event.target.value })} />
      </div>
    );
  }
  if (action.kind === "create_event") {
    return (
      <div className="mt-2 flex flex-col gap-2">
        <TextInput value={action.title} onChange={(event) => onChange({ ...action, title: event.target.value })} />
        <TextInput value={action.date} onChange={(event) => onChange({ ...action, date: event.target.value })} />
        <TextInput value={action.time} onChange={(event) => onChange({ ...action, time: event.target.value })} />
      </div>
    );
  }
  if (action.kind === "ai_prompt") {
    return <TextInput className="mt-2" value={action.prompt} onChange={(event) => onChange({ ...action, prompt: event.target.value })} />;
  }
  return null;
}
