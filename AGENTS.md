# Pocketto

A personal agent in the browser. The UI defaults to English. Czech is the other built-in language. The choice is `locale` in the `zustand` persist key `pocketto` (`localStorage`). On first load, data saved under the old key `kapsa` is copied across when `pocketto` is empty. Add a language in `src/lib/i18n.ts` (`LOCALES`, `LOCALE_META`, `DICTS`).

- `npm run dev` starts Vite through `scripts/with-app-env.mjs` on `0.0.0.0:8080`.
- `npm run build` is `vite build` and then `npm run db:migrate`. Without `DATABASE_URL` the migration prints that it was skipped.
- The chat server function is `src/lib/agent.ts`. Only the server reads `XAI_API_KEY`. It does not belong in the repo. The system prompt follows `locale` and the product name Pocketto.
- Offline commands understand English and Czech. See `src/lib/commands.ts`.
- Mini-apps talk to the host through `window.pocketto`. `window.kapsa` is the same object, so older mini-apps keep working.
- Settings covers language, theme, default chat, notifications, PWA install, and JSON backup export/import. Pocket search, share, and recurring reminders live in `src/components/pocket-view.tsx`.
- Syncing GitHub is manual via `scripts/push-github.sh` (Origin has no live outbound mirror here).
- Do not commit `.env` or other secrets.
