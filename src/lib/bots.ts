import { dict, type Locale } from "@/lib/i18n";
import type { Bot } from "@/lib/types";

const BUILTIN_IDS = ["ada", "milo", "nora", "leos"] as const;
type BuiltinId = (typeof BUILTIN_IDS)[number];

function isBuiltinId(id: string): id is BuiltinId {
  return (BUILTIN_IDS as readonly string[]).includes(id);
}

const english = dict("en").bots;

export const DEFAULT_BOTS: Bot[] = [
  { id: "ada", name: english.ada.name, role: english.ada.role, brief: english.ada.brief, builtin: true },
  { id: "milo", name: english.milo.name, role: english.milo.role, brief: english.milo.brief, builtin: true },
  { id: "nora", name: english.nora.name, role: english.nora.role, brief: english.nora.brief, builtin: true },
  { id: "leos", name: english.leos.name, role: english.leos.role, brief: english.leos.brief, builtin: true },
];

export function presentBot(bot: Bot, locale: Locale | string): Bot {
  if (!bot.builtin || !isBuiltinId(bot.id)) return bot;
  const copy = dict(locale).bots[bot.id];
  return { ...bot, name: copy.name, role: copy.role, brief: copy.brief };
}
