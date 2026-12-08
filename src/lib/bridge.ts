import { usePocket } from "@/lib/store";

const MAX_VALUE = 100_000;

function onPocketMessage(event: MessageEvent) {
  const data = event.data as {
    source?: string;
    appId?: string;
    type?: string;
    key?: string;
    id?: string;
    value?: unknown;
  } | null;
  if (!data || (data.source !== "pocketto-app" && data.source !== "kapsa-app") || typeof data.appId !== "string") return;

  const frames = document.querySelectorAll("iframe[data-pocketto-app], iframe[data-kapsa-app]");
  let matched: HTMLIFrameElement | null = null;
  for (const frame of frames) {
    if (frame instanceof HTMLIFrameElement && frame.contentWindow === event.source) {
      matched = frame;
      break;
    }
  }
  const frameId = matched?.dataset.pockettoApp || matched?.dataset.kapsaApp;
  if (!matched || frameId !== data.appId) return;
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
    const hostSource = data.source === "kapsa-app" ? "kapsa-host" : "pocketto-host";
    matched.contentWindow?.postMessage(
      { source: hostSource, type: "load", id: data.id, value },
      "*",
    );
  }
}

export function ensureBridge() {
  if (typeof window === "undefined") return;
  const host = window as Window & { __pockettoBridge?: boolean };
  if (host.__pockettoBridge) return;
  host.__pockettoBridge = true;
  window.addEventListener("message", onPocketMessage);
}

export function withBridge(html: string, appId: string): string {
  const script =
    `<script>(function(appId){` +
    `var api={` +
    `save:function(key,value){parent.postMessage({source:"pocketto-app",appId:appId,type:"save",key:String(key),value:value},"*");},` +
    `load:function(key){var id=Math.random().toString(36).slice(2);return new Promise(function(resolve){var done=false;function finish(v){if(done)return;done=true;window.removeEventListener("message",onMsg);resolve(v);}function onMsg(e){var d=e.data;if(!d||(d.source!=="pocketto-host"&&d.source!=="kapsa-host")||d.type!=="load"||d.id!==id)return;finish(d.value==null?null:d.value);}window.addEventListener("message",onMsg);parent.postMessage({source:"pocketto-app",appId:appId,type:"load",id:id,key:String(key)},"*");setTimeout(function(){finish(null);},500);});}` +
    `};window.pocketto=api;window.kapsa=api;})(${JSON.stringify(appId)});</` +
    `script>`;
  if (/<head[^>]*>/i.test(html)) return html.replace(/<head[^>]*>/i, (tag) => `${tag}${script}`);
  return script + html;
}
