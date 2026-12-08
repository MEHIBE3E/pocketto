# Kapsa

Osobní agent v prohlížeči. Rozhraní je česky. Data kapsy jsou v localStorage (`zustand` persist, klíč `kapsa`).

- `npm run dev` spouští Vite přes `scripts/with-app-env.mjs` na `0.0.0.0:8080`.
- `npm run build` je `vite build` a pak `npm run db:migrate`. Bez `DATABASE_URL` migrace skončí zprávou, že se přeskočila.
- Serverová funkce rozhovoru je `src/lib/agent.ts`. Klíč `XAI_API_KEY` čte jen server. Do repozitáře nepatří.
- Necommituj `.env` ani jiné tajné hodnoty.
