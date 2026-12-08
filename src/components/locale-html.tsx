import { useEffect } from "react";
import { isLocale, LOCALE_META } from "@/lib/i18n";
import { usePocket } from "@/lib/store";

export function LocaleHtml() {
  const locale = usePocket((state) => state.locale);
  useEffect(() => {
    const apply = (value: string) => {
      document.documentElement.lang = isLocale(value) ? LOCALE_META[value].htmlLang : "en";
    };
    apply(usePocket.getState().locale);
    const unsubHydrate = usePocket.persist.onFinishHydration((state) => apply(state.locale));
    if (usePocket.persist.hasHydrated()) apply(usePocket.getState().locale);
    const unsub = usePocket.subscribe((state) => apply(state.locale));
    return () => {
      unsubHydrate();
      unsub();
    };
  }, [locale]);
  return null;
}
