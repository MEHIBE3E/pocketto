import { usePocket } from "@/lib/store";

const MAX_VALUE = 100_000;

function onKapsaMessage(event: MessageEvent) {
  const data = event.data as {
    source?: string;
    appId?: string;
    type?: string;
    key?: string;
    id?: string;
    value?: unknown;
  } | null;
  if (!data || data.source !== "kapsa-app" || typeof data.appId !== "string") return;

  const frames = document.querySelectorAll("iframe[data-kapsa-app]");
  let matched: HTMLIFrameElement | null = null;
  for (const frame of frames) {
    if (frame instanceof HTMLIFrameElement && frame.contentWindow === event.source) {
      matched = frame;
      break;
    }
  }
  if (!matched || matched.dataset.kapsaApp !== data.appId) return;
  if (typeof data.key !== "string" || !data.key) return;
  const key = data.key.slice(0, 80);

  if (data.type === "save") {
    let stored: unknown = data.value ?? null;
    try {
      const serial = JSON.stringify(stored);
      if (!serial || serial.length > MAX_VALUE) return;
      stored = JSON.parse(serial) as unknown;
    } catch {
      return;
    }
    usePocket.getState().saveAppData(data.appId, key, stored);
    return;
  }

  if (data.type === "load" && typeof data.id === "string") {
    const value = usePocket.getState().appData[data.appId]?.[key] ?? null;
    matched.contentWindow?.postMessage(
      { source: "kapsa-host", type: "load", id: data.id, value },
      "*",
    );
  }
}

export function ensureBridge() {
  if (typeof window === "undefined") return;
  const host = window as Window & { __kapsaBridge?: boolean };
  if (host.__kapsaBridge) return;
  host.__kapsaBridge = true;
  window.addEventListener("message", onKapsaMessage);
}

export function withBridge(html: string, appId: string): string {
  const script =
    `<script>(function(appId){` +
    `window.kapsa={` +
    `save:function(key,value){parent.postMessage({source:"kapsa-app",appId:appId,type:"save",key:String(key),value:value},"*");},` +
    `load:function(key){var id=Math.random().toString(36).slice(2);return new Promise(function(resolve){var done=false;function finish(v){if(done)return;done=true;window.removeEventListener("message",onMsg);resolve(v);}function onMsg(e){var d=e.data;if(!d||d.source!=="kapsa-host"||d.type!=="load"||d.id!==id)return;finish(d.value==null?null:d.value);}window.addEventListener("message",onMsg);parent.postMessage({source:"kapsa-app",appId:appId,type:"load",id:id,key:String(key)},"*");setTimeout(function(){finish(null);},500);});}` +
    `};})(${JSON.stringify(appId)});</` +
    `script>`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (tag) => `${tag}${script}`);
  return script + html;
}
