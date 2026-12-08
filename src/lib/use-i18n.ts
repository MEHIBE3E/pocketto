import { dict } from "@/lib/i18n";
import { usePocket } from "@/lib/store";

export function useI18n() {
  const locale = usePocket((state) => state.locale);
  const setLocale = usePocket((state) => state.setLocale);
  return { locale, setLocale, m: dict(locale) };
}
