# Kapsa

Kapsa je osobní agent v prohlížeči. Umí rozhovor, boty, miniaplikace a místní kapsu s připomínkami, poznámkami a kalendářem. Na iPhonu se napojuje na Siri přes Zkratky: věta se otevře odkazem a Kapsa ji vyřídí přímo tady.

Žádné kredity, předplatné ani vlastní API klíč v prohlížeči. Data kapsy zůstávají v tomto prohlížeči (localStorage). Delší odpovědi modelu jdou jen ze serveru, a jen když nasazení má proměnnou `XAI_API_KEY`. Bez ní fungují věty jako „Připomeň mi zítra v 9 koupit mléko“, poznámka, událost, přehled dne a ukázkové miniaplikace.

## Lokálně

Potřebuješ Node.js 22.

```bash
npm install
npm run dev
```

Aplikace poslouchá na `http://127.0.0.1:8080`.

Produkční sestavení:

```bash
npm run build
npm run preview
```

Náhled běží na `http://127.0.0.1:8081`.

Když není `DATABASE_URL`, migrační krok se přeskočí a místní záloha přes PGLite se použije jen tam, kde se server na databázi opravdu ptá. Kapsa sama ukládá kapsu do prohlížeče, takže bez Postgresu jde spustit hned.

## Nasazení

Sestavení cílí na Vercel (Nitro, runtime Node 22). Na projektu nastav jen to, co chceš zapnout:

| Proměnná | K čemu je |
| --- | --- |
| `DATABASE_URL` | Postgres. Bez ní se migrace přeskočí. |
| `XAI_API_KEY` | Rozhovor přes model na serveru. Do prohlížeče se nedostane. |
| `XAI_MODEL` | Volitelně, jinak `grok-4`. |

Tajné hodnoty nepatří do gitu.

## Obrazovky

- **Rozhovor** — Kapsa, nebo vybraný bot.
- **Boti** — Ada, Milo, Nora, Leoš, společný tým a vlastní bot.
- **Aplikace** — Nákup, Návyky, Soustředění. Vlastní miniaplikace vznikne v rozhovoru, když server má model.
- **Kapsa** — připomínky, poznámky, kalendář, schopnosti a panel Siri / Auto.

Na široké obrazovce jsou vedle sebe rámeček iOS a Android. Na úzké je jeden, přepínač je v horní liště.
