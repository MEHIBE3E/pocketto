import type { MiniApp } from "@/lib/types";

const SHOP_HTML = `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Nákup</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", system-ui, sans-serif; background: #f3f0e8; color: #1c1b19; }
  main { max-width: 32rem; margin: 0 auto; padding: 1.25rem; }
  h1 { font-family: Georgia, serif; font-weight: 500; font-size: 1.75rem; margin: 0 0 1rem; }
  form { display: flex; gap: 0.5rem; }
  form input { flex: 1; min-width: 0; height: 2.75rem; border: 1px solid #ddd6c8; background: #fffdf8; border-radius: 0.5rem; padding: 0 0.75rem; font: inherit; color: inherit; }
  button { height: 2.75rem; border: 0; border-radius: 0.5rem; padding: 0 0.9rem; font: inherit; background: #1c1b19; color: #f3f0e8; cursor: pointer; }
  ul { list-style: none; padding: 0; margin: 1rem 0 0; }
  li { display: flex; align-items: center; gap: 0.75rem; min-height: 2.75rem; border-bottom: 1px solid #e6e0d4; }
  label.row { display: flex; align-items: center; gap: 0.75rem; flex: 1; min-height: 2.75rem; }
  button.ghost { background: transparent; color: #6b645b; }
  .done { text-decoration: line-through; color: #6b645b; }
  p.empty { color: #6b645b; }
</style>
</head>
<body>
<main>
  <h1>Nákup</h1>
  <form id="form">
    <input id="text" placeholder="Přidat položku" autocomplete="off" />
    <button type="submit">Přidat</button>
  </form>
  <p id="empty" class="empty">Nic tu není.</p>
  <ul id="list"></ul>
</main>
<script>
const listEl = document.getElementById("list");
const emptyEl = document.getElementById("empty");
const input = document.getElementById("text");
let items = [];
function render() {
  listEl.replaceChildren();
  emptyEl.hidden = items.length > 0;
  items.forEach((item) => {
    const li = document.createElement("li");
    const label = document.createElement("label");
    label.className = "row";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = !!item.done;
    cb.addEventListener("change", () => { item.done = cb.checked; persist(); render(); });
    const span = document.createElement("span");
    span.textContent = item.text;
    if (item.done) span.className = "done";
    label.append(cb, span);
    const del = document.createElement("button");
    del.type = "button";
    del.className = "ghost";
    del.textContent = "Smazat";
    del.addEventListener("click", () => { items = items.filter((x) => x.id !== item.id); persist(); render(); });
    li.append(label, del);
    listEl.appendChild(li);
  });
}
function persist() { window.kapsa.save("items", items); }
document.getElementById("form").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  items.unshift({ id: String(Date.now()), text: text, done: false });
  input.value = "";
  persist();
  render();
});
window.kapsa.load("items").then((saved) => {
  if (Array.isArray(saved)) items = saved.filter((x) => x && typeof x.text === "string");
  render();
});
</script>
</body>
</html>`;

const HABIT_HTML = `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Návyky</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", system-ui, sans-serif; background: #f3f0e8; color: #1c1b19; }
  main { max-width: 36rem; margin: 0 auto; padding: 1.25rem; }
  h1 { font-family: Georgia, serif; font-weight: 500; font-size: 1.75rem; margin: 0 0 0.25rem; }
  p.lead { margin: 0 0 1rem; color: #6b645b; }
  form { display: flex; gap: 0.5rem; margin-bottom: 0.5rem; }
  input[type="text"] { flex: 1; min-width: 0; height: 2.75rem; border: 1px solid #ddd6c8; background: #fffdf8; border-radius: 0.5rem; padding: 0 0.75rem; font: inherit; }
  button { height: 2.75rem; border: 0; border-radius: 0.5rem; padding: 0 0.9rem; font: inherit; background: #1c1b19; color: #f3f0e8; cursor: pointer; }
  article { border-top: 1px solid #e6e0d4; padding: 0.75rem 0; }
  .days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0.25rem; }
  .days span, .days button { text-align: center; font-size: 0.75rem; }
  .days button { height: 2.25rem; background: #fffdf8; color: #1c1b19; border: 1px solid #ddd6c8; }
  .days button.on { background: #1c1b19; color: #f3f0e8; }
  button.link { background: transparent; color: #6b645b; height: auto; padding: 0.25rem 0; }
</style>
</head>
<body>
<main>
  <h1>Návyky</h1>
  <p class="lead">Sedm dní. Nic se neposílá ven.</p>
  <form id="form">
    <input id="name" type="text" placeholder="Třeba sklenice vody" maxlength="40" />
    <button type="submit">Přidat</button>
  </form>
  <div id="list"></div>
</main>
<script>
const labels = ["po","út","st","čt","pá","so","ne"];
const list = document.getElementById("list");
let habits = [];
function render() {
  list.replaceChildren();
  habits.forEach((habit) => {
    const article = document.createElement("article");
    const title = document.createElement("strong");
    title.textContent = habit.name;
    const days = document.createElement("div");
    days.className = "days";
    labels.forEach((label, index) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      const active = !!habit.days[index];
      if (active) b.className = "on";
      b.addEventListener("click", () => { habit.days[index] = !habit.days[index]; persist(); render(); });
      days.appendChild(b);
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "link";
    remove.textContent = "Smazat";
    remove.addEventListener("click", () => { habits = habits.filter((item) => item.id !== habit.id); persist(); render(); });
    article.append(title, days, remove);
    list.appendChild(article);
  });
}
function persist() { window.kapsa.save("habits", habits); }
document.getElementById("form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = document.getElementById("name").value.trim();
  if (!name) return;
  habits.push({ id: String(Date.now()), name, days: [false,false,false,false,false,false,false] });
  document.getElementById("name").value = "";
  persist();
  render();
});
window.kapsa.load("habits").then((saved) => {
  if (Array.isArray(saved)) habits = saved.filter((item) => item && typeof item.name === "string");
  render();
});
</script>
</body>
</html>`;

const FOCUS_HTML = `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Soustředění</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: Georgia, serif; background: #f3f0e8; color: #1c1b19; }
  main { max-width: 24rem; margin: 0 auto; padding: 2rem 1.25rem; text-align: center; }
  h1 { font-weight: 500; font-size: 1.75rem; margin: 0 0 1.5rem; }
  p.time { font-variant-numeric: tabular-nums; font-size: 4rem; margin: 0 0 1.5rem; }
  button { height: 2.75rem; border: 0; border-radius: 0.5rem; padding: 0 1rem; font: inherit; background: #1c1b19; color: #f3f0e8; cursor: pointer; margin: 0 0.25rem; }
  button.ghost { background: transparent; color: #1c1b19; border: 1px solid #ddd6c8; }
</style>
</head>
<body>
<main>
  <h1>Soustředění</h1>
  <p id="time" class="time">25:00</p>
  <button id="toggle" type="button">Spustit</button>
  <button id="reset" class="ghost" type="button">Reset</button>
</main>
<script>
const LENGTH = 25 * 60;
let left = LENGTH;
let timer = null;
const timeEl = document.getElementById("time");
const toggle = document.getElementById("toggle");
function paint() {
  const m = String(Math.floor(left / 60)).padStart(2, "0");
  const s = String(left % 60).padStart(2, "0");
  timeEl.textContent = m + ":" + s;
  toggle.textContent = timer ? "Pauza" : "Spustit";
}
function persist() { window.kapsa.save("left", left); }
toggle.addEventListener("click", () => {
  if (timer) { clearInterval(timer); timer = null; paint(); return; }
  timer = setInterval(() => {
    left = Math.max(0, left - 1);
    if (left === 0) { clearInterval(timer); timer = null; }
    paint();
    persist();
  }, 1000);
  paint();
});
document.getElementById("reset").addEventListener("click", () => {
  if (timer) { clearInterval(timer); timer = null; }
  left = LENGTH;
  paint();
  persist();
});
window.kapsa.load("left").then((saved) => {
  if (typeof saved === "number" && saved >= 0 && saved <= LENGTH) left = saved;
  paint();
});
</script>
</body>
</html>`;

const createdAt = Date.UTC(2026, 11, 8);

export const SAMPLE_APPS: MiniApp[] = [
  {
    id: "app-shop",
    name: "Nákup",
    description: "Seznam, který zůstane v tomto prohlížeči.",
    html: SHOP_HTML,
    pinned: true,
    builtin: true,
    createdAt,
  },
  {
    id: "app-habits",
    name: "Návyky",
    description: "Týdenní mřížka. Bez účtu.",
    html: HABIT_HTML,
    pinned: false,
    builtin: true,
    createdAt: createdAt + 1,
  },
  {
    id: "app-focus",
    name: "Soustředění",
    description: "Dvacet pět minut ticha.",
    html: FOCUS_HTML,
    pinned: false,
    builtin: true,
    createdAt: createdAt + 2,
  },
];
