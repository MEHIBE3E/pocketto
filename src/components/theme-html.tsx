import { useEffect } from "react";
import { usePocket } from "@/lib/store";
import type { AccentId, ThemeMode } from "@/lib/types";

function resolveTheme(theme: ThemeMode): "light" | "dark" {
  if (theme === "light" || theme === "dark") return theme;
  if (typeof window === "undefined") return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(theme: ThemeMode) {
  const resolved = resolveTheme(theme);
  document.documentElement.dataset.theme = resolved;
  document.documentElement.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "light" ? "#f7f3ec" : "#12131a");
}

function applyAccent(accent: AccentId) {
  document.documentElement.dataset.accent = accent || "coral";
}

export function ThemeHtml() {
  const theme = usePocket((state) => state.theme);
  const accent = usePocket((state) => state.accent);

  useEffect(() => {
    applyTheme(usePocket.getState().theme);
    applyAccent(usePocket.getState().accent);
    const unsubHydrate = usePocket.persist.onFinishHydration((state) => {
      applyTheme(state.theme);
      applyAccent(state.accent);
    });
    if (usePocket.persist.hasHydrated()) {
      applyTheme(usePocket.getState().theme);
      applyAccent(usePocket.getState().accent);
    }
    const unsub = usePocket.subscribe((state, previous) => {
      if (state.theme !== previous.theme) applyTheme(state.theme);
      if (state.accent !== previous.accent) applyAccent(state.accent);
    });
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onMedia = () => {
      if (usePocket.getState().theme === "system") applyTheme("system");
    };
    media.addEventListener("change", onMedia);
    return () => {
      unsubHydrate();
      unsub();
      media.removeEventListener("change", onMedia);
    };
  }, [theme, accent]);

  return null;
}
