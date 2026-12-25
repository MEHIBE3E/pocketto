import { Button } from "@/components/ui";
import { formatAttachmentSize } from "@/lib/note-attachments";
import { nativeFileSrc } from "@/lib/pocketto-native";
import { deleteNativeAttachment } from "@/lib/share-intake";
import { usePocket } from "@/lib/store";
import { useI18n } from "@/lib/use-i18n";

export function ShareIntake() {
  const pending = usePocket((state) => state.pendingShares);
  const setPendingShares = usePocket((state) => state.setPendingShares);
  const setComposerAttachments = usePocket((state) => state.setComposerAttachments);
  const addNote = usePocket((state) => state.addNote);
  const setView = usePocket((state) => state.setView);
  const setPocketTab = usePocket((state) => state.setPocketTab);
  const createChat = usePocket((state) => state.createChat);
  const setActive = usePocket((state) => state.setActive);
  const { m } = useI18n();

  if (!pending.length) return null;

  const first = pending[0]!;
  const preview = first.kind === "image" ? first.dataUrl || nativeFileSrc(first.uri) : "";

  return (
    <div className="absolute inset-0 z-20 flex items-end bg-scrim p-4">
      <div className="w-full rounded-[20px] border border-line bg-surface p-4">
        <p className="text-sm font-semibold text-ink">{m.pocket.shareIncoming}</p>
        {preview ? (
          <img src={preview} alt={first.name} className="mt-3 max-h-48 w-full rounded-[14px] border border-line object-cover" />
        ) : null}
        <p className="mt-2 truncate text-sm text-ink">{first.name}</p>
        <p className="text-xs text-faint">
          {first.mime} · {formatAttachmentSize(first.size)}
          {pending.length > 1 ? ` · +${pending.length - 1}` : ""}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <Button
            variant="primary"
            onClick={() => {
              addNote(first.name, pending.map((item) => item.name).join("\n"), pending);
              setPendingShares([]);
              setView("pocket");
              setPocketTab("notes");
            }}
          >
            {m.pocket.shareSaveNote}
          </Button>
          <Button
            variant="quiet"
            onClick={() => {
              const id = createChat();
              setActive(id);
              setComposerAttachments(pending);
              setPendingShares([]);
              setView("chat");
            }}
          >
            {m.pocket.shareToChat}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              for (const item of pending) void deleteNativeAttachment(item.uri);
              setPendingShares([]);
            }}
          >
            {m.pocket.shareDiscard}
          </Button>
        </div>
      </div>
    </div>
  );
}
