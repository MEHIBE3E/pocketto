# Pocketto

Pocketto is a personal agent in the browser. It chats, keeps a small team of bots, runs mini-apps, and stores a pocket of reminders, notes, and calendar events on this device. On an iPhone it connects to Siri through Shortcuts: a sentence opens as a link and Pocketto handles it here.

No credits, no subscription, and no API key in the browser. Pocket data stays in this browser (`localStorage`, key `pocketto`). Longer model replies come from the server only when the deployment has `XAI_API_KEY`. Without that key, sentences such as “Remind me tomorrow at 9 to buy milk”, a note, an event, a daily overview, and the sample mini-apps still work. The same sentences work in Czech.

The interface is English by default. Czech is included. Switch it in Settings (the gear in the status bar). The choice is saved with the rest of the pocket and sets `<html lang>`.

## Run locally

You need Node.js 22.

```bash
npm install
npm run dev
```

The app listens on `http://127.0.0.1:8080`.

Production build:

```bash
npm run build
npm run preview
```

The preview listens on `http://127.0.0.1:8081`.

Without `DATABASE_URL`, the migration step is skipped. Pocketto stores the pocket in the browser, so it runs without Postgres.

## Deploy

The build targets Vercel (Nitro, Node 22). Set only what you want to turn on:

| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | Postgres. Without it, migration is skipped. |
| `XAI_API_KEY` | Server-side model chat. It never reaches the browser. |
| `XAI_MODEL` | Optional. Otherwise `grok-4`. |

Secrets do not belong in git.

## Screens

- **Chat** — Pocketto, or a chosen bot.
- **Bots** — Ada, Milo, Nora, Leoš, a shared team, and a bot of your own.
- **Apps** — Shopping, Habits, Focus. A custom mini-app is created in chat when the server has a model.
- **Pocket** — reminders, notes, calendar, capabilities, and the Siri / Auto panel.
- **Settings** — language. English and Czech today; another language is a catalog entry in `src/lib/i18n.ts`.

On a wide screen the iOS and Android frames sit side by side. On a narrow screen there is one, and the switch is in the status bar.

## Česky

Pocketto je osobní agent v prohlížeči: rozhovor, boti, miniaplikace a místní kapsa. Výchozí jazyk rozhraní je angličtina, čeština je v Nastavení. Data zůstávají v prohlížeči. Bez `XAI_API_KEY` fungují věty jako „Připomeň mi zítra v 9 koupit mléko“. Lokálně: `npm install`, pak `npm run dev` na portu 8080.
