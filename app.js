"use strict";
const $ = (s, el = document) => el.querySelector(s);
const NF = new Intl.NumberFormat("cs-CZ", { maximumFractionDigits: 0 });
const DEF = { cat: "pozemek", sub: "stavební", maxPrice: "", minArea: "", maxArea: "", maxDist: "", minScore: "",
  onlyNew: false, onlyDrop: false, onlyView: false, onlyLike: false, showGone: false, showShare: false, src: "", q: "", sort: "score" };
const S = { data: null, byId: {}, tab: "home", f: Object.assign({}, DEF, store("filters") || {}),
  cmp: new Set(store("cmp") || []), map: null, charts: [], baseline: null };
const CAT = { pozemek: "Pozemky", dum: "Domy", byt: "Byty", "": "Vše" };
const SRC = { sreality: "Sreality", idnes: "iDNES", bezrealitky: "Bezrealitky", bazos: "Bazoš", realitycz: "Reality.cz" };
const PART = { cena: "Cena vs. okolí", poloha: "Poloha", vybavenost: "Vybavenost", velikost: "Velikost",
  "sítě": "Sítě", text: "Signály z inzerátu", "výhled": "Výhled", vkus: "Podobnost s oblíbenými" };
const STAGE = { "": "Zvažuji", namiste: "Byl jsem na místě", videno: "Po prohlídce", jednani: "Jednáme", zamitnuto: "Zamítnuto" };
const POI = { school: "Škola", kindergarten: "Školka", shop: "Obchod", small_shop: "Večerka",
  bus_public_transport: "Bus / MHD", train: "Vlak", medic: "Lékař", post_office: "Pošta", playground: "Hřiště",
  restaurant: "Restaurace", atm: "Bankomat" };
const UP = { "Náchod": "https://www.mestonachod.cz/", "Nové Město nad Metují": "https://www.novemestonm.cz/",
  "Dobruška": "https://www.dobruska.cz/", "Jaroměř": "https://www.jaromer-josefov.cz/" };
const CHECK = ["Územní plán: zastavitelná plocha pro RD (ověřeno na stavebním úřadě)",
  "List vlastnictví bez zástav, exekucí a nečekaných věcných břemen", "Přístup z veřejné komunikace (i zimní údržba)",
  "Sítě na hranici – vyjádření ČEZ, VAK/Aqua servis, GasNet", "Mimo záplavové území (POVIS)",
  "Ochranná pásma (VN, plyn, les 50 m, silnice)", "CHKO / Natura 2000 – regulativy vzhledu", "Radonový index ověřen",
  "Svah a orientace (ideálně jih/jihozápad)", "ZPF / BPEJ – výše odvodu za vynětí", "Cena s DPH? (prodává plátce?)",
  "Místní poplatek za zhodnocení pozemku (obec)"];
const INFRA = [
  ["Obchvat Náchoda I/33", "Ve výstavbě, dokončení cca 2027/28. Zrychlí NMnM–Náchod–Polsko; Vysokov a Kramolna u trasy (hluk vs. dostupnost)."],
  ["D11 Hradec – Jaroměř", "V provozu. Jaroměř a Česká Skalice ~25 min od HK, roste poptávka „za Hradcem“."],
  ["D11 Jaroměř – Trutnov", "Ve výstavbě od 4/2026, dokončení podzim 2029."],
  ["Obchvat Jaroměře", "Otevřen 2024 – centrum, Dolany, Svinišťany bez tranzitu."],
  ["Kvasiny / Solnice", "Průmyslová zóna – drží vysoké ceny na Rychnovsku a Dobrušsku."],
  ["NMnM – změna č. 8 ÚP", "V přípravě – může přinést nové zastavitelné plochy. Sledujte veřejné projednání."]];

function store(k, v) {
  try { if (v === undefined) return JSON.parse(localStorage.getItem("pr_" + k)); localStorage.setItem("pr_" + k, JSON.stringify(v)); }
  catch (e) { return null; }
}
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n = v => (v || v === 0) ? NF.format(v) : "–";
const kc = v => v ? NF.format(v) + " Kč" : "cena neuvedena";
const mkc = v => !v ? "–" : v >= 1e6 ? (v / 1e6).toLocaleString("cs-CZ", { maximumFractionDigits: 2 }) + " mil. Kč" : NF.format(v) + " Kč";
const daysSince = d => d ? Math.floor((Date.now() - new Date(d.slice(0, 10)).getTime()) / 864e5) : null;
// odkdy je nemovitost v nabídce (nejstarší inzerát ze všech portálů) a kolik je to dní; u zmizelých do dne zmizení
const began = r => (info(r).since || r.listed_since || r.first_seen).slice(0, 10);
const dom = r => Math.max(0, daysSince(began(r)) - (r.status === "gone" && r.gone_at ? daysSince(r.gone_at) : 0));
// Bazoš po obnovení inzerátu původní den nepíše → jisté je jen „nejméně“
const least = r => info(r).since ? !!info(r).since_min : !!r.listed_min || !r.listed_since;
function age(r) {
  const d = dom(r), x = least(r), t = (x ? "nejméně " : "") + (d < 60 ? pl(d, "den", "dny", "dní") : d < 730 ? pl(Math.floor(d / 30.44), "měsíc", "měsíce", "měsíců") : pl(Math.floor(d / 365.25), "rok", "roky", "let"));
  return r.status === "gone" ? `V nabídce bylo ${t}` : d < 2 ? `Vloženo ${x ? "nejpozději " : ""}${d ? "včera" : "dnes"}` : `V nabídce ${t}`;
}
const RO = !!window.MOBILE; // webová kopie pro mobil: jen k prohlížení
const GOOD = 65, MID = 50, LIKE = 75;
const dcz = d => d ? new Date(d.slice(0, 10)).toLocaleDateString("cs-CZ", { day: "numeric", month: "numeric", year: "numeric" }) : "–";
const pl = (k, a, b, c) => `${n(k)} ${k === 1 ? a : k >= 2 && k <= 4 ? b : c}`;
const info = r => r.score_reasons || {};
const place = r => info(r).place || r.city || "Neznámá obec";
function label(r) {
  const a = r.area ? ` · ${n(r.area)} m²` : "";
  return r.category === "pozemek" ? place(r) + a : `${place(r)} · ${r.category === "byt" ? "byt" + (r.subtype ? " " + r.subtype : "") : "dům"}${a}`;
}
const cssv = k => getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const median = a => { a = a.filter(Boolean).sort((x, y) => x - y); if (!a.length) return null; const m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; };
const ICON = {
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/></svg>',
  down: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.7a2 2 0 0 0-2 1.7l-1.4 9a2 2 0 0 0 2 2.3zM17 2h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"/></svg>',
};

function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200); }

async function load() {
  S.data = RO ? await window.MOBILE.load() : await (await fetch("/api/data")).json();
  S.byId = {}; S.data.listings.forEach(r => S.byId[r.id] = r);
  S.baseline = S.data.listings.reduce((m, r) => !m || r.first_seen < m ? r.first_seen : m, null);
  const last = S.data.runs[0];
  $("#hmeta").textContent = last ? `Aktualizováno ${new Date(last.ts).toLocaleString("cs-CZ", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit" })}` : "";
  $("#refresh span").textContent = S.data.scrape.running ? "Stahuji…" : "Aktualizovat";
}

/* ---------- derived ---------- */
function isNew(r) {
  if (dom(r) <= 7) return true;
  if (dom(r) > 30) return false; // starý inzerát, který se jen znovu objevil
  return S.baseline && r.first_seen.slice(0, 10) > S.baseline.slice(0, 10) && daysSince(r.first_seen) <= 7;
}
function drop(r) {
  const old = Math.max(r.first_price || 0, (r.params || {})["Původní cena"] || 0);
  return old && r.price && r.price <= old * .995 ? { pct: (1 - r.price / old) * 100, old } : null;
}
const LAND = { "stavební": "Stavební pozemek", "komerční": "Komerční pozemek", zahrada: "Zahrada", "zemědělský": "Pole, louka nebo sad", les: "Les", "ostatní": "Ostatní pozemek" };
function kind(r) {
  if (r.category === "pozemek") return LAND[r.subtype] || "Pozemek (typ neuveden)";
  if (r.category === "byt") return "Byt" + (r.subtype ? " " + r.subtype : "");
  const s = (r.subtype || "").toLowerCase(); return !s ? "Dům" : s === "rodinný" ? "Rodinný dům" : s[0].toUpperCase() + s.slice(1);
}
// výhled: co slibuje inzerát, a kolik směrů ze 16 je podle terénu opravdu volných (null = nespočítáno)
const promised = r => !!info(r).view;
const openDirs = r => (r.view || {}).horizon_deg && Object.keys(r.view.horizon_deg).length ? r.view.open_dirs ?? null : null;
function hasView(r) { const o = openDirs(r); return o === null ? promised(r) : o >= 5; }
function lastDrop(r) {
  const h = r.history || []; if (h.length < 2) return null;
  const [a, b] = h.slice(-2); return b[1] <= a[1] * .995 && daysSince(b[0]) <= 14 ? { pct: (1 - b[1] / a[1]) * 100, old: a[1], date: b[0] } : null;
}
const build = r => r.category === "pozemek" && r.subtype === "stavební" && r.status === "active" && !r.hidden && !info(r).share;
function delta(r) { return r.price_m2 && r.median_ref ? (r.price_m2 / r.median_ref - 1) * 100 : null; }
function priceWord(r) {
  const d = delta(r); if (d === null) return r.price ? "" : "Cena není uvedená";
  const p = Math.round(Math.abs(d)); return p <= 5 ? "Cena jako v okolí" : `O ${p} % ${d < 0 ? "levnější" : "dražší"} než okolí`;
}
function scaleHTML(r) {
  const d = delta(r); if (d === null) return "";
  return `<div class="scale" title="Zde ${n(r.price_m2)} Kč/m², běžně v okolí ${n(r.median_ref)} Kč/m²"><u></u><i style="left:${Math.max(4, Math.min(96, 50 + d / 2))}%"></i></div>`;
}
/* růžice výhledu: délka dílku podle výšky obzoru v daném směru, sytá modrá = volno */
const DIRS = { S: "sever", SSV: "severoseverovýchod", SV: "severovýchod", VSV: "východoseverovýchod", V: "východ", VJV: "východojihovýchod", JV: "jihovýchod", JJV: "jihojihovýchod",
  J: "jih", JJZ: "jihojihozápad", JZ: "jihozápad", ZJZ: "západojihozápad", Z: "západ", ZSZ: "západoseverozápad", SZ: "severozápad", SSZ: "severoseverozápad" };
function viewWord(r) {
  const o = openDirs(r); if (o === null) return "";
  return o >= 13 ? "Volný skoro dokola" : o >= 5 ? `Volný v ${o} směrech ze 16` : o ? `Volný jen v ${o} ${o === 1 ? "směru" : "směrech"} ze 16` : "Okolní terén ho zakrývá";
}
function rose(r, size, letters) {
  if (openDirs(r) === null) return "";
  const h = r.view.horizon_deg, R = 40, pt = (q, a) => `${(q * Math.cos(a)).toFixed(1)} ${(q * Math.sin(a)).toFixed(1)}`;
  const w = Object.keys(DIRS).map((d, i) => {
    const v = h[d] ?? 9, q = Math.max(.14, Math.min(1, 1 - (v - 1) / 9)) * R, a = (i * 22.5 - 100) * Math.PI / 180, b = a + Math.PI / 9;
    return `<path d="M0 0L${pt(q, a)}A${q.toFixed(1)} ${q.toFixed(1)} 0 0 1 ${pt(q, b)}Z" class="${v < 1 ? "o" : ""}"/>`;
  }).join("");
  const t = letters ? [["S", 0, -43], ["V", 48, 4], ["J", 0, 52], ["Z", -48, 4]].map(([c, x, y]) => `<text x="${x}" y="${y}">${c}</text>`).join("") : "";
  const say = `Výhled podle terénu: ${viewWord(r).toLowerCase()}`, b = letters ? 54 : 42;
  return `<svg class="rose" viewBox="${-b} ${-b} ${2 * b} ${2 * b}" width="${size}" height="${size}" role="img" aria-label="${say}"><title>${say}</title><circle r="${R}"/>${w}${t}</svg>`;
}
function base() { return S.data.listings.filter(r => !r.dup_of); }
/* hledání: název obce najde jen tu obec (ne okres ani zmínku v textu), jinak slovo v inzerátu včetně části obce a ulice */
const plain = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const local = r => plain((r.address || "").replace(/,?\s*okres .*$/i, "").replace(/,[^,]*\bkraj$/i, ""));
function searcher(query) {
  const q = plain(query), all = base().filter(r => r.status === "active"); if (!q) return () => true;
  const whole = t => ` ${t} `.includes(` ${q} `), start = t => ` ${t}`.includes(` ${q}`);
  const text = r => plain(`${r.title} ${place(r)} ${r.description || ""}`) + " " + local(r);
  if (/^okres ./.test(q)) return r => whole(plain(`${r.address || ""} okres ${r.district || ""}`));
  if (all.some(r => whole(plain(place(r))))) return r => whole(plain(place(r)));
  if (all.some(r => whole(local(r)))) return r => whole(text(r));
  if (all.filter(r => whole(text(r))).length < 5 && all.some(r => start(plain(place(r))))) return r => start(plain(place(r)));
  return r => start(text(r));
}
function filtered() {
  const f = S.f, q = f.q.trim().toLowerCase();
  let L = base().filter(r => !r.hidden && (f.showGone || r.status === "active"));
  if (f.cat) L = L.filter(r => r.category === f.cat);
  if (f.cat === "pozemek" && f.sub) L = L.filter(r => r.subtype === f.sub);
  if (f.src) L = L.filter(r => r.source === f.src || (r.also_on || []).some(a => a.source === f.src));
  if (f.maxPrice) L = L.filter(r => r.price && r.price <= f.maxPrice * 1e6);
  if (f.minArea) L = L.filter(r => (r.area || 0) >= +f.minArea);
  if (f.maxArea) L = L.filter(r => r.area && r.area <= +f.maxArea);
  if (f.maxDist) L = L.filter(r => r.distance_km != null && r.distance_km <= +f.maxDist);
  if (f.minScore) L = L.filter(r => (r.score || 0) >= +f.minScore);
  if (f.onlyNew) L = L.filter(isNew);
  if (f.onlyDrop) L = L.filter(drop);
  if (f.onlyView) L = L.filter(hasView);
  if (f.onlyLike) L = L.filter(r => (info(r).like || 0) >= LIKE);
  if (!f.showShare) L = L.filter(r => !info(r).share);
  if (q) L = L.filter(searcher(q));
  const key = { score: r => -(r.score || 0), new: r => -new Date(began(r)), old: r => +new Date(began(r)), price: r => r.price || 9e12,
    pm2: r => r.price_m2 || 9e12, dist: r => r.distance_km ?? 999, drop: r => -((drop(r) || {}).pct || 0),
    delta: r => delta(r) ?? 999, like: r => -(info(r).like || 0) }[f.sort];
  return L.sort((a, b) => key(a) - key(b));
}

/* ---------- actions ---------- */
async function flag(id, patch) {
  if (RO) return;
  Object.assign(S.byId[id], patch);
  await fetch("/api/flag", { method: "POST", body: JSON.stringify(Object.assign({ id }, patch)) });
}
function toggleFav(id) {
  const r = S.byId[id], on = !r.fav; flag(id, { fav: on ? 1 : 0, ...(on ? { hidden: 0 } : {}) });
  r.fav = on; if (on) r.hidden = false; toast(on ? "Přidáno do oblíbených – v e-mailu budou zvlášť" : "Odebráno z oblíbených"); render();
}
function hideL(id) {
  const r = S.byId[id], on = !r.hidden; flag(id, { hidden: on ? 1 : 0, ...(on ? { fav: 0 } : {}) });
  r.hidden = on; if (on) r.fav = false; toast(on ? "Skryto – už se neukáže ani v e-mailu" : "Obnoveno"); if (on) closeDetail(); render();
}
function toggleCmp(id) {
  if (S.cmp.has(id)) S.cmp.delete(id); else { if (S.cmp.size >= 4) return toast("Srovnat lze max. 4 nabídky"); S.cmp.add(id); }
  store("cmp", [...S.cmp]); renderTabs(); renderCmpBar();
}

/* ---------- layout ---------- */
const PARENT = { map: "list", hidden: "list", cmp: "fav" };
function renderTabs() {
  const favs = base().filter(r => r.fav).length, on = PARENT[S.tab] || S.tab;
  const T = [["home", "Co je nového"], ["list", "Nabídky"], ["fav", `Oblíbené${favs ? ` <span class="cnt">${favs}</span>` : ""}`], ["desky", "Obecní pozemky"], ["market", "Trh a ceny"]];
  $("#tabs").innerHTML = T.map(([k, l]) => `<button class="tab ${on === k ? "on" : ""}" data-tab="${k}" ${on === k ? 'aria-current="page"' : ""}>${l}</button>`).join("");
}
const seg2 = (opts, cur) => `<div class="seg">${opts.map(([k, l]) => `<button data-tab="${k}" class="${cur === k ? "on" : ""}" aria-pressed="${cur === k}">${l}</button>`).join("")}</div>`;
function kpis() {
  const act = base().filter(r => r.status === "active" && !r.hidden);
  const land = act.filter(r => r.category === "pozemek" && r.subtype === "stavební" && !info(r).share);
  const m = median(land.map(r => r.price_m2));
  const newL = land.filter(isNew).length, drops = land.filter(drop).length;
  const gone30 = base().filter(r => r.category === "pozemek" && r.subtype === "stavební" && r.status === "gone" && daysSince(r.gone_at) <= 30).length;
  const best = land.filter(r => (r.score || 0) >= GOOD).length;
  const K = [[land.length, "stavebních pozemků", `${best} se skóre ${GOOD}+`], [n(m) + " Kč", "medián Kč/m² (stavební)", `okruh ${S.data.config.radius_km} km`],
    [newL, "nových za 7 dní", "stavební"], [drops, "zlevněných", "právě v nabídce"], [gone30, "zmizelo za 30 dní", "prodáno / staženo"]];
  return `<div class="kpis">${K.map(([v, l, s]) => `<div class="kpi"><div class="v num">${v}</div><div class="l">${l}</div><div class="s meta">${s}</div></div>`).join("")}</div>`;
}
function filterBar() {
  const f = S.f, seg = (k, opts) => `<div class="seg">${opts.map(([v, l]) => `<button data-f="${k}" data-v="${v}" class="${f[k] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const subs = [["stavební", "Stavební"], ["komerční", "Komerční"], ["zahrada", "Zahrady"], ["zemědělský", "Pole a louky"], ["les", "Lesy"], ["ostatní", "Ostatní"], ["", "Všechny pozemky"]];
  const inp = (k, l, ph, step) => `<label class="frow"><span>${l}</span><input data-i="${k}" type="number" min="0" step="${step || 1}" value="${esc(f[k])}" placeholder="${ph}"></label>`;
  const chip = (k, text, on, body) => `<div class="pop-w"><button class="qchip ${on ? "on" : ""}" data-pop="${k}" aria-expanded="${S.pop === k}">${text} <span aria-hidden="true">▾</span></button>${S.pop === k ? `<div class="popm">${body}</div>` : ""}</div>`;
  const tog = (k, l) => `<button class="qchip ${f[k] ? "on" : ""}" data-q="${k}" aria-pressed="${!!f[k]}">${l}</button>`;
  const chk = (k, l) => `<label class="chk"><input type="checkbox" data-c="${k}" ${f[k] ? "checked" : ""}> ${l}</label>`;
  const what = f.cat === "pozemek" ? (subs.find(x => x[0] === f.sub) || subs[6])[1] : f.cat ? CAT[f.cat] : "Všechno";
  const area = f.minArea && f.maxArea ? `${n(+f.minArea)} až ${n(+f.maxArea)} m²` : f.minArea ? `Od ${n(+f.minArea)} m²` : f.maxArea ? `Do ${n(+f.maxArea)} m²` : "Plocha";
  const hid = base().filter(r => r.hidden).length, more = ["minScore", "src", "showGone", "showShare"].filter(k => f[k]).length;
  const changed = Object.keys(DEF).some(k => k !== "sort" && f[k] !== DEF[k]);
  return `<div class="fbar">
    <input class="fq" data-i="q" type="search" value="${esc(f.q)}" placeholder="Hledat obec nebo slovo" aria-label="Hledat obec nebo slovo">
    ${chip("what", what, true, `<div class="frow">${seg("cat", [["pozemek", "Pozemky"], ["dum", "Domy"], ["byt", "Byty"], ["", "Vše"]])}</div>${f.cat === "pozemek" ? `<div class="opts">${subs.map(([v, l]) => `<button data-f="sub" data-v="${v}" class="${f.sub === v ? "on" : ""}">${l}</button>`).join("")}</div>` : ""}`)}
    ${chip("price", f.maxPrice ? `Do ${String(f.maxPrice).replace(".", ",")} mil. Kč` : "Cena", f.maxPrice, inp("maxPrice", "Nejvýš milionů Kč", "např. 3", "0.1"))}
    ${chip("area", area, f.minArea || f.maxArea, `<div class="two">${inp("minArea", "Od m²", "700")}${inp("maxArea", "Do m²", "2500")}</div>`)}
    ${chip("dist", f.maxDist ? `Do ${f.maxDist} km` : "Vzdálenost", f.maxDist, inp("maxDist", "Nejvýš km od domova", S.data.config.radius_km))}
    ${tog("onlyView", "S výhledem")}${tog("onlyNew", "Nové")}${tog("onlyDrop", "Zlevněné")}${base().some(r => info(r).like != null) ? tog("onlyLike", "Podobné oblíbeným") : ""}
    ${chip("more", more ? `Další (${more})` : "Další", more, `${inp("minScore", "Nejnižší skóre", "0 až 100")}
      <label class="frow"><span>Portál</span><select data-i="src"><option value="">Všechny</option>${Object.entries(SRC).map(([k, v]) => `<option value="${k}" ${f.src === k ? "selected" : ""}>${v}</option>`).join("")}</select></label>
      ${chk("showGone", "I prodané a stažené")}${chk("showShare", "I prodeje podílů")}<button class="link" data-tab="hidden">Skryté nabídky (${hid})</button>`)}
    ${changed ? '<button class="link" data-reset>Zrušit filtr</button>' : ""}
  </div>`;
}
const imgBg = r => { const u = (r.images || [])[0]; return u ? `style="background-image:url('${esc(u)}')"` : ""; };
function news(r) { // krátká zpráva na kartě: stav, novinka, sleva
  const d = drop(r);
  return r.status === "gone" ? '<b class="f-bad">Zmizelo z nabídky</b>' : r.status === "stale" ? '<b class="f-bad">Dlouho neověřeno</b>'
    : [isNew(r) ? '<b class="f-new">Nové</b>' : "", d ? `<b class="f-good">Zlevněno o ${d.pct.toFixed(0)} %</b>` : ""].filter(Boolean).join(" ");
}
const since = r => `vloženo ${least(r) ? "nejpozději " : ""}${dcz(began(r))}`;
// když je inzerát na víc portálech nebo byl vložen znovu, ukázat i jednotlivá data
function ads(r) {
  const A = [r, ...(r.also_on || [])].map(a => [SRC[a.source], (a.since || a.listed_since || "").slice(0, 10), a.since_min || a.listed_min]).filter(a => a[1]);
  return A.some(a => a[1] !== began(r)) ? `. ${A.length > 1 ? "Inzeráty" : "Tento inzerát"}: ${A.map(a => `${a[0]} ${a[2] ? "nejpozději " : ""}${dcz(a[1])}`).join(", ")}` : "";
}
function cardHTML(r) {
  const fl = info(r).flags || [], id = esc(r.id), nw = news(r);
  return `<article class="card ${r.status !== "active" ? "gone" : ""}" data-id="${id}">
    <div class="ph" data-open="${id}" ${imgBg(r)}>${(r.images || []).length ? "" : "<span>Bez fotky</span>"}</div>
    <div class="body">
      <div class="top"><a class="title" href="#/l/${encodeURIComponent(r.id)}"><span class="p num">${r.price ? mkc(r.price) : "Cena na dotaz"}</span><span>${esc(label(r))}</span></a>${rose(r, 56)}</div>
      ${r.price && delta(r) !== null ? `<div>${scaleHTML(r)}<div class="say">${priceWord(r)}</div></div>` : ""}
      ${nw ? `<div class="say">${nw}</div>` : ""}
      ${fl.length ? `<div class="warn">${fl.slice(0, 2).map(x => esc(x[0].toUpperCase() + x.slice(1))).join(", ")}</div>` : ""}
    </div>
    <div class="foot"><span class="meta">${r.distance_km != null ? r.distance_km.toFixed(0) + " km, " : ""}${esc(kind(r).toLowerCase())}<br><span title="Vloženo ${least(r) ? "nejpozději " : ""}${dcz(began(r))}">${age(r)}</span></span>
      <button class="ibtn" data-hide="${id}" title="${r.hidden ? "Obnovit" : "Nelíbí se, skrýt"}" aria-label="${r.hidden ? "Obnovit" : "Nelíbí se, skrýt"}">${ICON.down}</button>
      <button class="ibtn fav ${r.fav ? "on" : ""}" data-fav="${id}" title="${r.fav ? "Odebrat z oblíbených" : "Oblíbit"}" aria-label="${r.fav ? "Odebrat z oblíbených" : "Oblíbit"}" aria-pressed="${!!r.fav}">${ICON.heart}</button></div>
  </article>`;
}

/* ---------- co je nového ---------- */
function rowHTML(r, extra) {
  const img = (r.images || [])[0];
  return `<a class="row" href="#/l/${encodeURIComponent(r.id)}"><span class="thumb" style="${img ? `background-image:url('${esc(img)}')` : ""}"></span>
    <span class="rmain"><b>${esc(label(r))}</b><span class="meta">${esc(kind(r))} · ${extra} · ${age(r).toLowerCase()}</span></span><span class="rprice num">${mkc(r.price)}</span></a>`;
}
function renderHome(M) {
  const L = base().filter(build), by = k => (a, b) => (k(b) || 0) - (k(a) || 0);
  const last = S.prevVisit, fresh = r => last && r.first_seen > last;
  const nw = L.filter(isNew).sort(by(r => r.score)), used = new Set(nw.slice(0, 8).map(r => r.id));
  const like = L.filter(r => !r.fav && !used.has(r.id) && (info(r).like || 0) >= LIKE).sort(by(r => info(r).like + (r.score || 0) / 2)).slice(0, 8);
  const drops = L.filter(lastDrop).sort(by(r => lastDrop(r).pct)).slice(0, 6);
  const favs = base().filter(r => r.fav && r.stage !== "zamitnuto");
  const chg = favs.filter(r => r.status === "gone" || lastDrop(r));
  const N = openNotices().slice(0, 5), cnt = nw.filter(fresh).length;
  const sec = (t, sub, body, go) => `<section class="hsec"><div class="hhead"><h2>${t}</h2>${go || ""}</div>${sub ? `<p class="meta">${sub}</p>` : ""}${body}</section>`;
  const todo = favs.filter(r => r.stage && !["namiste", "videno"].includes(r.stage));
  M.innerHTML = `<div class="hello"><h1>${nw.length ? pl(nw.length, "nový stavební pozemek", "nové stavební pozemky", "nových stavebních pozemků") + " za týden" : "Tento týden žádný nový stavební pozemek"}</h1>
      <p class="meta">${last ? (cnt ? `${pl(cnt, "přibyl", "přibyly", "přibylo")} od vaší poslední návštěvy ${dcz(last)}` : `Od poslední návštěvy ${dcz(last)} nic nepřibylo`) + ". " : ""}V nabídce je ${pl(L.length, "stavební pozemek", "stavební pozemky", "stavebních pozemků")}, běžná cena je ${n(median(L.map(r => r.price_m2)))} Kč/m².</p></div>
    ${sec("Nejlepší z nových", "", nw.length ? `<div class="grid">${nw.slice(0, 8).map(cardHTML).join("")}</div>` : '<div class="empty">Zatím nic nového. Podívejte se níže na podobné vašim oblíbeným.</div>', nw.length > 8 ? `<button class="link" data-show="onlyNew">Všech ${nw.length}</button>` : "")}
    <div class="hcols">
      ${sec("Vaše oblíbené", "", `<div class="rows">${favs.length ? [...new Set([...chg, ...todo, ...favs])].slice(0, 6).map(r => { const d = lastDrop(r); return rowHTML(r, r.status === "gone" ? '<b class="f-bad">zmizelo z nabídky</b>' : d ? `<b class="f-good">zlevněno o ${d.pct.toFixed(0)} %</b>` : esc(STAGE[r.stage || ""])); }).join("") : '<div class="rempty">Klikněte na srdce u pozemku, který se vám líbí. Podle oblíbených se řadí i doporučení.</div>'}</div>`, favs.length ? '<button class="link" data-tab="fav">Všechny</button>' : "")}
      ${sec("Čerstvě zlevněné", "", `<div class="rows">${drops.map(r => { const d = lastDrop(r); return rowHTML(r, `<b class="f-good">−${d.pct.toFixed(0)} %</b> z ${mkc(d.old)} · ${dcz(d.date)}`); }).join("") || '<div class="rempty">Za poslední dva týdny nic nezlevnilo.</div>'}</div>`, '<button class="link" data-show="onlyDrop">Všechny</button>')}
    </div>
    ${like.length ? sec("Podobné vašim oblíbeným", "Plochou, cenou, polohou a výhledem.", `<div class="grid">${like.map(cardHTML).join("")}</div>`, '<button class="link" data-show="onlyLike">Všechny</button>') : ""}
    ${N.length ? sec("Obecní pozemky, které ještě stihnete", "", `<div class="rows">${N.map(x => `<a class="row" href="${esc(x.url)}" target="_blank" rel="noopener"><span class="rmain"><b>${esc(x.town)}</b><span class="meta">${esc(calm(x.title))}</span></span><span class="rprice meta">${until(x)}</span></a>`).join("")}</div>`, '<button class="link" data-tab="desky">Všechny</button>') : ""}`;
}
function grid(L, emptyMsg) {
  return L.length ? `<div class="grid">${L.slice(0, 300).map(cardHTML).join("")}</div>` : `<div class="empty">${emptyMsg}</div>`;
}
function sortSel() {
  const O = [["score", "Nejvyšší skóre"], ["like", "Nejpodobnější oblíbeným"], ["delta", "Nejlevnější vs. okolí"], ["new", "Nejnovější"], ["old", "Nejdéle v nabídce"], ["drop", "Největší sleva"], ["price", "Nejnižší cena"], ["pm2", "Nejnižší Kč/m²"], ["dist", "Nejblíže"]];
  return `<select data-i="sort">${O.map(([v, l]) => `<option value="${v}" ${S.f.sort === v ? "selected" : ""}>${l}</option>`).join("")}</select>`;
}

function render() {
  if (!S.data) return;
  renderTabs(); S.charts.forEach(c => c.destroy()); S.charts = [];
  const M = $("#main");
  if (S.map && S.tab !== "map") { S.map.remove(); S.map = null; }
  const act = document.activeElement, keep = act && act.dataset && act.dataset.i;
  const listBar = L => `${filterBar()}<div class="toolbar">${seg2([["list", "Seznam"], ["map", "Mapa"]], S.tab)}<span class="count">${pl(L.length, "nabídka", "nabídky", "nabídek")}</span><span class="hspacer"></span>${sortSel()}</div>`;
  if (S.tab === "home") renderHome(M);
  else if (S.tab === "list") { const L = filtered(); M.innerHTML = listBar(L) + grid(L, "Filtru nic neodpovídá. Zkuste ho povolit."); }
  else if (S.tab === "map") { const L = filtered(); M.innerHTML = `${listBar(L)}<div class="mapw"><div class="mlist" id="mlist"></div><div id="map"></div></div>`; renderMap(L); }
  else if (S.tab === "fav") renderFav(M);
  else if (S.tab === "cmp") renderCompare(M);
  else if (S.tab === "hidden") {
    M.innerHTML = `<div class="toolbar"><button class="btn" data-tab="list">Zpět na nabídky</button><span class="count">Skryté nabídky nechodí ani do e-mailu. Palcem dolů je obnovíte.</span></div>` + grid(base().filter(r => r.hidden), "Nic skrytého.");
  } else if (S.tab === "market") renderMarket(M);
  else if (S.tab === "desky") renderNotices(M);
  if (keep && document.activeElement === document.body) { const x = $(`[data-i="${keep}"]`); if (x) x.focus(); }
  renderCmpBar();
}
function renderCmpBar() {
  let b = $("#cmpbar"); if (!b) { b = document.createElement("div"); b.id = "cmpbar"; b.className = "cmpbar"; document.body.appendChild(b); }
  b.innerHTML = S.cmp.size && S.tab !== "cmp" && S.tab !== "fav" ? `<button class="btn primary" data-tab="cmp">Srovnat (${S.cmp.size})</button>` : "";
}

/* ---------- oblíbené jako postup ---------- */
const favTabs = () => seg2([["fav", "Postup"], ["cmp", `Srovnání${S.cmp.size ? ` (${S.cmp.size})` : ""}`]], S.tab);
function favCard(r) {
  const id = esc(r.id), d = lastDrop(r);
  return `<article class="card fcard ${r.status !== "active" ? "gone" : ""}" draggable="true" data-drag="${id}">
    <div class="ph" data-open="${id}" ${imgBg(r)}></div>
    <div class="body"><div class="top"><a class="title" draggable="false" href="#/l/${encodeURIComponent(r.id)}"><span class="p num">${r.price ? mkc(r.price) : "Cena na dotaz"}</span><span>${esc(label(r))}</span></a>${rose(r, 44)}</div>
      ${r.status === "gone" ? '<div class="say"><b class="f-bad">Zmizelo z nabídky</b></div>' : d ? `<div class="say"><b class="f-good">Zlevněno o ${d.pct.toFixed(0)} %</b></div>` : ""}
      <div class="meta">${age(r)}</div>
      ${r.note ? `<div class="note">${esc(r.note)}</div>` : ""}
      <select data-stage="${id}" aria-label="Stav">${Object.entries(STAGE).map(([k, l]) => `<option value="${k}" ${(r.stage || "") === k ? "selected" : ""}>${l}</option>`).join("")}</select>
      <label class="chk"><input type="checkbox" data-cmp="${id}" ${S.cmp.has(r.id) ? "checked" : ""}> Srovnat</label></div></article>`;
}
function renderFav(M) {
  const L = base().filter(r => r.fav).sort((a, b) => (b.score || 0) - (a.score || 0)), of = k => L.filter(r => (r.stage || "") === k), no = of("zamitnuto");
  if (!L.length) { M.innerHTML = grid([], "Zatím žádné oblíbené. Klikněte na srdce u nabídky."); return; }
  M.innerHTML = `<div class="toolbar">${favTabs()}<span class="count">${RO ? "Oblíbené a jejich stav se mění na Macu." : "Kartu přetáhněte do dalšího sloupce, nebo změňte stav přímo na ní."}</span></div>
    <div class="board">${["", "namiste", "videno", "jednani"].map(k => `<section class="bcol" data-col="${k}"><h2>${STAGE[k]} <span class="meta">${of(k).length || ""}</span></h2>${of(k).map(favCard).join("")}</section>`).join("")}</div>
    <details class="more" data-col="zamitnuto"><summary>Zamítnuté (${no.length})</summary><div class="grid">${no.map(favCard).join("")}</div></details>`;
}
const colOf = e => S.drag && e.target.closest ? e.target.closest("[data-col]") : null;
const unmark = keep => document.querySelectorAll(".over").forEach(x => x !== keep && x.classList.remove("over"));
document.addEventListener("dragstart", e => { const c = e.target.closest && e.target.closest("[data-drag]"); if (c) { e.dataTransfer.setData("text/plain", c.dataset.drag); e.dataTransfer.effectAllowed = "move"; S.drag = c.dataset.drag; } });
document.addEventListener("dragover", e => { const c = colOf(e); unmark(c); if (c) { e.preventDefault(); c.classList.add("over"); } });
document.addEventListener("dragend", () => { S.drag = null; unmark(); });
document.addEventListener("drop", e => { const c = colOf(e); if (!c) return; e.preventDefault(); const id = S.drag; S.drag = null; setStage(id, c.dataset.col); });
function setStage(id, k) { if (RO) return; if ((S.byId[id].stage || "") !== k) { flag(id, { stage: k }); toast("Přesunuto: " + STAGE[k]); } render(); }

/* ---------- mapa se seznamem ---------- */
const mil = v => v ? (v / 1e6).toLocaleString("cs-CZ", { maximumFractionDigits: v < 1e7 ? 2 : 1 }) + " mil." : "Na dotaz";
function renderMap(all) {
  const L = all.filter(r => r.lat), cfg = S.data.config, G = window.L;
  if (S.map) { S.map.remove(); S.map = null; }
  const m = S.map = G.map("map", { scrollWheelZoom: true }).setView([cfg.home.lat, cfg.home.lon], 11);
  const dark = matchMedia("(prefers-color-scheme: dark)").matches && document.documentElement.dataset.theme !== "light" || document.documentElement.dataset.theme === "dark";
  const osm = G.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "© OpenStreetMap", maxZoom: 19, className: dark ? "tiles-dark" : "" });
  const air = G.tileLayer("https://ags.cuzk.gov.cz/arcgis1/rest/services/ORTOFOTO_WM/MapServer/tile/{z}/{y}/{x}", { attribution: "Ortofoto © ČÚZK", maxZoom: 20, maxNativeZoom: 19 });
  const kn = G.tileLayer.wms("https://services.cuzk.cz/wms/wms.asp", { layers: "KN", format: "image/png", transparent: true, version: "1.1.1", minZoom: 16, maxZoom: 20, attribution: "Katastr © ČÚZK" });
  (S.air ? air : osm).addTo(m); if (S.kn) kn.addTo(m);
  G.control.layers({ "Mapa": osm, "Letecká": air }, { "Katastr (po přiblížení)": kn }, { collapsed: false }).addTo(m);
  m.on("baselayerchange", e => { S.air = e.name === "Letecká"; }).on("overlayadd", () => { S.kn = true; }).on("overlayremove", () => { S.kn = false; });
  G.circle([cfg.home.lat, cfg.home.lon], { radius: cfg.radius_km * 1000, color: "#9a5a2b", weight: 1.5, fillOpacity: 0, interactive: false }).addTo(m);
  G.marker([cfg.home.lat, cfg.home.lon], { icon: G.divIcon({ className: "", html: '<div class="pin">⌂</div>', iconSize: [30, 30] }) }).addTo(m).bindTooltip("Domov, " + cfg.home.name);
  const tag = (text, cls) => G.divIcon({ className: "tagw", html: `<div class="tag ${cls || ""}">${text}</div>`, iconSize: [0, 0] });
  // víc pozemků blízko sebe: počet a nejnižší cena
  const group = G.markerClusterGroup ? G.markerClusterGroup({ maxClusterRadius: 88, showCoverageOnHover: false, iconCreateFunction: c => {
    const p = c.getAllChildMarkers().map(x => x.options.price).filter(Boolean); return tag(`${c.getChildCount()}×${p.length ? ` od ${mil(Math.min(...p))}` : ""}`, "many"); } }) : G.layerGroup();
  const mk = {};
  L.forEach(r => {
    mk[r.id] = G.marker([r.lat, r.lon], { icon: tag(mil(r.price)), price: r.price }).addTo(group)
      .bindPopup(`<div class="pop">${(r.images || [])[0] ? `<img src="${esc(r.images[0])}" alt="">` : ""}<b>${mkc(r.price)}</b><div>${esc(label(r))}</div><div class="meta">${esc(kind(r))}, ${age(r).toLowerCase()}</div><a href="#/l/${encodeURIComponent(r.id)}">Otevřít detail</a></div>`);
  });
  group.addTo(m);
  const list = () => {
    if (!$("#mlist")) return;
    const b = m.getBounds(), V = L.filter(r => b.contains([r.lat, r.lon]));
    $("#mlist").innerHTML = `<p class="meta">${V.length ? `Ve výřezu mapy ${pl(V.length, "nabídka", "nabídky", "nabídek")}` : "V tomhle výřezu nic není. Oddalte mapu."}</p>` + V.slice(0, 80).map(r => `<a class="mrow" data-pin="${esc(r.id)}" href="#/l/${encodeURIComponent(r.id)}"><span class="thumb" ${imgBg(r)}></span><span class="rmain"><b>${r.price ? mkc(r.price) : "Cena na dotaz"}</b><span>${esc(label(r))}</span><span class="meta">${[priceWord(r), age(r)].filter(Boolean).join(", ")}</span></span></a>`).join("");
  };
  const mark = (id, on) => { const x = mk[id]; if (!x) return; const v = group.getVisibleParent ? group.getVisibleParent(x) : x, el = v && v.getElement && v.getElement(); if (el) el.firstElementChild.classList.toggle("sel", on), v.setZIndexOffset(on ? 9999 : 0); };
  let pin = null;
  $("#mlist").onmouseover = e => { const a = e.target.closest("[data-pin]"); if (a && pin !== a.dataset.pin) { mark(pin, false); mark(pin = a.dataset.pin, true); } };
  $("#mlist").onmouseleave = () => { mark(pin, false); pin = null; };
  if (S.view) m.setView(S.view[0], S.view[1]); else if (L.length) m.fitBounds(L.map(r => [r.lat, r.lon]), { padding: [30, 30], maxZoom: 13 });
  m.on("moveend", () => { S.view = [m.getCenter(), m.getZoom()]; list(); }); list();
}

/* ---------- sítě: co o nich inzerát opravdu tvrdí (radar/utilities.py) ---------- */
const NET = ["voda", "elektřina", "kanalizace", "plyn"], NETC = { on: "f-good", edge: "f-good", yes: "f-good", no: "f-bad", own: "f-bad", odd: "f-bad" };
function netHTML(r, u, quote) {
  const x = (info(r).net || {})[u];
  if (!x) return '<span class="meta">Neuvedeno</span>';
  return `<span class="${NETC[x.s] || ""}" title="${esc(x.q)}">${esc(x.t)}</span>${quote ? `<div class="meta">${esc(/^Údaj portálu/.test(x.q) ? x.q : `„${x.q}“`)}</div>` : ""}`;
}

/* ---------- compare ---------- */
function renderCompare(M) {
  const L = [...S.cmp].map(id => S.byId[id]).filter(Boolean);
  if (!L.length) { M.innerHTML = `<div class="toolbar">${favTabs()}</div><div class="empty">Zaškrtněte „Srovnat“ u dvou až čtyř oblíbených, nebo v detailu nabídky.</div>`; return; }
  const rows = [
    ["", r => (r.images || [])[0] ? `<img src="${esc(r.images[0])}">` : "", null],
    ["Nabídka", r => `<a href="#/l/${encodeURIComponent(r.id)}">${esc(label(r))}</a><div class="meta">${esc(kind(r))}</div>`, null],
    ["Skóre", r => Math.round(r.score || 0), "max", r => r.score],
    ["Cena", r => kc(r.price), "min", r => r.price],
    ["Plocha", r => n(r.area) + " m²", "max", r => r.area],
    ["Kč/m²", r => n(r.price_m2), "min", r => r.price_m2],
    ["vs. medián okolí", r => { const d = delta(r); return d == null ? "–" : (d > 0 ? "+" : "") + d.toFixed(0) + " %"; }, "min", r => delta(r)],
    ["Výhled podle terénu", r => rose(r, 72) + `<div class="meta">${viewWord(r) || "nespočítáno"}</div>`, null],
    ["Vzdálenost", r => r.distance_km != null ? r.distance_km.toFixed(1) + " km" : "–", "min", r => r.distance_km],
    ["V nabídce", r => `${age(r).replace("V nabídce ", "")}<div class="meta">${since(r)}</div>`, null],
    ["Zlevněno", r => { const d = drop(r); return d ? "−" + d.pct.toFixed(0) + " %" : "–"; }, null],
    ...NET.map(u => [u[0].toUpperCase() + u.slice(1), r => netHTML(r, u), null]),
    ...Object.keys(PART).map(k => ["› " + PART[k], r => ((r.score_reasons || {}).parts || {})[k] ?? "–", "max", r => ((r.score_reasons || {}).parts || {})[k]]),
    ["Škola", r => (r.poi || {}).school ? n(r.poi.school) + " m" : "–", "min", r => (r.poi || {}).school],
    ["Obchod", r => (r.poi || {}).shop ? n(r.poi.shop) + " m" : "–", "min", r => (r.poi || {}).shop],
    ["Bus", r => (r.poi || {}).bus_public_transport ? n(r.poi.bus_public_transport) + " m" : "–", "min", r => (r.poi || {}).bus_public_transport],
    ["Varování", r => ((r.score_reasons || {}).flags || []).map(esc).join(", ") || "–", null],
    ["Poznámka", r => esc(r.note || ""), null],
    ["", r => `<button class="btn" data-cmp-rm="${esc(r.id)}">Odebrat</button>`, null]];
  const body = rows.map(([label, fmt, best, val]) => {
    let top = null, vs = [];
    if (best && L.length > 1) { vs = L.map(val); const ok = vs.filter(v => v != null); if (ok.length) { const t = best === "max" ? Math.max(...ok) : Math.min(...ok); if (ok.some(v => v !== t)) top = t; } }
    return `<tr><th>${label}</th>${L.map((r, i) => `<td class="${top !== null && vs[i] === top ? "best" : ""}">${fmt(r)}</td>`).join("")}</tr>`;
  }).join("");
  M.innerHTML = `<div class="toolbar">${favTabs()}<span class="count">Zeleně je nejlepší hodnota v řádku.</span></div><div class="cmp"><table>${body}</table></div>`;
}

/* ---------- market ---------- */
function soldPanel() {
  const s = S.data.sold || {}, o = s.okruh;
  if (!o) return `<div class="panel"><h3>Odhad reálných prodejů</h3><div class="sub">Zatím málo dat – počítá se z pozemků, které zmizí z nabídky.</div></div>`;
  const t = Object.entries(s.towns || {}).sort((a, b) => b[1].count - a[1].count).slice(0, 10);
  return `<div class="panel"><h3>Odhad reálných prodejů (${s.days} dní)</h3><div class="sub">Stavební pozemky, které zmizely z nabídky – nejspíš prodané. ${o.count < 15 ? "Data se teprve sbírají." : ""}</div>
    <div class="stats" style="margin:8px 0"><div class="stat"><div class="v num">${o.count}</div><div class="l">zmizelo</div></div><div class="stat"><div class="v num">${n(o.median_m2)} Kč</div><div class="l">medián poslední ceny / m²</div></div>
    <div class="stat"><div class="v num">${o.median_days ?? "–"}</div><div class="l">dní v nabídce (medián)</div></div><div class="stat"><div class="v num">${o.avg_discount.toFixed(1)} %</div><div class="l">průměrná sleva z 1. ceny</div></div></div>
    ${t.length ? `<table class="mtable"><tr><th>Obec</th><th>Zmizelo</th><th>Medián Kč/m²</th></tr>${t.map(([c, x]) => `<tr><td>${esc(c)}</td><td>${x.count}</td><td>${n(x.median_m2)}</td></tr>`).join("")}</table>` : ""}</div>`;
}
function renderMarket(M) {
  const all = base(), act = all.filter(r => r.status === "active" && !info(r).share);
  const land = act.filter(r => r.category === "pozemek" && r.subtype === "stavební" && r.price_m2 >= 150);
  const byCity = {}; land.forEach(r => (byCity[r.city] = byCity[r.city] || []).push(r.price_m2));
  const cities = Object.entries(byCity).filter(([, v]) => v.length >= 2).map(([c, v]) => [c, median(v), v.length]).sort((a, b) => a[1] - b[1]);
  const absorb = ["pozemek", "dum", "byt"].map(c => {
    const g = all.filter(r => r.category === c && r.status === "gone" && daysSince(r.gone_at) <= 60);
    const disc = g.filter(r => r.first_price && r.price && r.price < r.first_price).length;
    return [CAT[c], act.filter(r => r.category === c).length, g.length, median(g.map(dom)), disc,
      median(act.filter(r => r.category === c).map(r => r.price_m2))];
  });
  const towns = S.data.towns || {};
  M.innerHTML = kpis() + `<div class="mgrid">
    <div class="panel wide"><h3>Stavební pozemky – medián Kč/m² podle obce</h3><div class="sub">Aktuální nabídka v okruhu, obce s 2+ inzeráty. Červeně: vaše obec.</div><div class="chartbox"><canvas id="c1"></canvas></div></div>
    <div class="panel"><h3>Cena vs. plocha (stavební)</h3><div class="sub">Každá tečka je pozemek, barva = skóre. Klikněte pro detail.</div><div class="chartbox"><canvas id="c2"></canvas></div></div>
    <div class="panel"><h3>Rozložení Kč/m² (stavební)</h3><div class="sub">Kde leží většina nabídek.</div><div class="chartbox"><canvas id="c3"></canvas></div></div>
    <div class="panel wide"><h3>Vývoj mediánu Kč/m² v čase</h3><div class="sub">Roste s každým denním stažením – po pár týdnech uvidíte trend.</div><div class="chartbox" style="height:240px"><canvas id="c4"></canvas></div></div>
    <div class="panel"><h3>Likvidita trhu (60 dní)</h3><div class="sub">Kolik nabídek zmizelo a jak dlouho byly v nabídce.</div>
      <table class="mtable"><tr><th>Segment</th><th>Aktivní</th><th>Zmizelo</th><th>Medián dní</th><th>Medián Kč/m²</th></tr>
      ${absorb.map(a => `<tr><td>${a[0]}</td><td>${a[1]}</td><td>${a[2]}</td><td>${a[3] ?? "–"}</td><td>${n(a[5])}</td></tr>`).join("")}</table>
      <div class="sub" style="margin-top:10px">Vyjednávání: do 30 dní se slevuje málo, 60–120 dní prostor 5–10 %, nad 180 dní 10–15 %.</div></div>
    ${soldPanel()}
    <div class="panel"><h3>Co hýbe cenami v regionu</h3><div class="infra">${INFRA.map(([t, d]) => `<div><b>${t}</b>${d}</div>`).join("")}</div></div>
    <div class="panel wide"><h3>Profily obcí</h3><div class="sub">Z průzkumu trhu (prosinec 2026).</div><table class="mtable"><tr><th>Obec</th><th>Medián nabídky</th><th>Profil</th></tr>
      ${Object.entries(towns).filter(([k]) => k !== "_meta").map(([k, t]) => `<tr><td><b>${esc(k)}</b></td><td class="num">${byCity[k] ? n(median(byCity[k])) + " Kč/m² (" + byCity[k].length + ")" : t.benchmark_czk_m2_land ? "~" + n(t.benchmark_czk_m2_land) + " Kč/m²" : "–"}</td><td>${esc(t.profile || "")}</td></tr>`).join("")}</table></div>
  </div>`;
  const ink = cssv("--ink"), muted = cssv("--muted"), line = cssv("--line");
  Chart.defaults.color = muted; Chart.defaults.borderColor = line; Chart.defaults.font.family = "-apple-system, BlinkMacSystemFont, sans-serif";
  const home = S.data.config.home.name;
  S.charts.push(new Chart($("#c1"), { type: "bar", data: { labels: cities.map(c => c[0]),
    datasets: [{ data: cities.map(c => Math.round(c[1])), backgroundColor: cities.map(c => c[0] === home ? "#c8202f" : "#7ba884"), borderRadius: 6 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => `${n(c.raw)} Kč/m² · ${cities[c.dataIndex][2]} nabídek` } } },
      scales: { y: { ticks: { callback: v => n(v) } }, x: { ticks: { autoSkip: false, maxRotation: 60 } } } } }));
  const pts = land.filter(r => r.area && r.price && r.area < 20000);
  S.charts.push(new Chart($("#c2"), { type: "scatter", data: { datasets: [{ data: pts.map(r => ({ x: r.area, y: r.price / 1e6, id: r.id })),
    backgroundColor: pts.map(r => r.score >= GOOD ? "#276534" : r.score >= MID ? "#8fb67f" : "#b7bfb2"), pointRadius: 5, pointHoverRadius: 8 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => { const r = S.byId[c.raw.id]; return `${r.city}: ${n(r.area)} m², ${mkc(r.price)}, skóre ${r.score}`; } } } },
      onClick: (e, els) => { if (els.length) location.hash = "#/l/" + encodeURIComponent(pts[els[0].index].id); },
      scales: { x: { title: { display: true, text: "plocha m²" } }, y: { title: { display: true, text: "cena mil. Kč" } } } } }));
  const bins = {}; land.forEach(r => { const b = Math.min(Math.floor(r.price_m2 / 500) * 500, 6000); bins[b] = (bins[b] || 0) + 1; });
  const bk = Object.keys(bins).map(Number).sort((a, b) => a - b);
  S.charts.push(new Chart($("#c3"), { type: "bar", data: { labels: bk.map(b => b >= 6000 ? "6 000+" : `${n(b)}–${n(b + 499)}`),
    datasets: [{ data: bk.map(b => bins[b]), backgroundColor: "#276534", borderRadius: 4 }] },
    options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { title: { display: true, text: "Kč/m²" } } } } }));
  const mk = S.data.market.filter(m => m.area === "okruh");
  const series = {}; mk.forEach(m => { const k = m.category === "pozemek" ? "Pozemky (" + m.subtype + ")" : CAT[m.category]; (series[k] = series[k] || []).push({ x: m.date, y: m.median_m2 }); });
  const colors = ["#276534", "#9a5a2b", "#5b685d"];
  S.charts.push(new Chart($("#c4"), { type: "line", data: { datasets: Object.entries(series).map(([k, v], i) => ({ label: k, data: v, borderColor: colors[i % 3], backgroundColor: colors[i % 3], tension: .3, yAxisID: k.startsWith("Pozemky") ? "y" : "y2" })) },
    options: { maintainAspectRatio: false, parsing: { xAxisKey: "x", yAxisKey: "y" }, scales: { x: { type: "category", labels: [...new Set(mk.map(m => m.date))] },
      y: { position: "left", title: { display: true, text: "pozemky Kč/m²" } }, y2: { position: "right", grid: { display: false }, title: { display: true, text: "domy/byty Kč/m²" } } } } }));
}

/* ---------- úřední desky ---------- */
const calm = t => t === t.toUpperCase() ? t[0] + t.slice(1).toLowerCase() : t;
const isoAdd = (d, k) => { const x = new Date(d.slice(0, 10) + "T12:00"); x.setDate(x.getDate() + k); return x; };
// konec lhůty: buď ho obec uvedla, nebo aspoň zákonných 15 dní vyvěšení
const noticeEnd = x => x.valid_until ? isoAdd(x.valid_until, 0) : x.published ? isoAdd(x.published, 15) : null;
const daysLeft = x => { const e = noticeEnd(x), t = new Date(); t.setHours(12, 0, 0, 0); return e ? Math.round((e - t) / 864e5) : -1; };
const until = x => { const e = noticeEnd(x); return e ? `${x.valid_until ? "do" : "nejméně do"} ${e.getDate()}. ${e.getMonth() + 1}.` : ""; };
const forMe = x => !/směn/i.test(`${x.kind || ""} ${x.title}`) && !/předem určen/i.test(x.title);
const openNotices = () => (S.data.notices || []).filter(x => forMe(x) && daysLeft(x) >= 0).sort((a, b) => (a.distance_km ?? 99) - (b.distance_km ?? 99));
function renderNotices(M) {
  const A = openNotices(), rest = (S.data.notices || []).filter(x => !A.includes(x));
  const row = (x, on) => { const pc = JSON.parse(x.parcels || "[]"), d = daysLeft(x);
    return `<a class="nrow" href="${esc(x.url)}" target="_blank" rel="noopener"><span><b>${esc(x.town)}</b> <span class="meta">${x.distance_km != null ? n(x.distance_km) + " km" : ""}</span><br>${esc(calm(x.title))}${pc.length ? `<br><span class="meta">Parcela ${esc(pc.join(", "))}</span>` : ""}</span>
      <span class="nend">${on ? `<span class="nbar"><i class="${d <= 3 ? "hot" : ""}" style="width:${Math.max(4, Math.min(100, d / 30 * 100))}%"></i></span><b>${d === 0 ? "poslední den" : pl(d, "den", "dny", "dní")}</b> <span class="meta">${until(x)}</span>` : `<span class="meta">vyvěšeno ${dcz(x.published)}</span>`}</span></a>`; };
  M.innerHTML = `<div class="hello"><h1>${A.length ? `Ještě stihnete ${pl(A.length, "obecní záměr", "obecní záměry", "obecních záměrů")}` : "Teď žádný obecní pozemek s běžící lhůtou"}</h1>
    <p class="meta">Pozemky, které obce prodávají samy a na realitní portály se často nedostanou. Od nejbližšího. Když obec konec lhůty neuvedla, počítá se zákonných 15 dní od vyvěšení.</p></div>
    ${A.length ? `<div class="rows">${A.map(x => row(x, true)).join("")}</div>` : ""}
    ${rest.length ? `<details class="more"><summary>Starší záměry, směny a prodeje předem určeným zájemcům (${rest.length})</summary><div class="rows">${rest.map(x => row(x, false)).join("")}</div></details>` : ""}`;
}
function risksHTML(r) {
  const k = r.risks || {}, v = r.view || {};
  const rows = [];
  if (v.approx || k.approx) rows.push(["Poloha", "<b>jen přibližná</b> (inzerát uvádí střed obce/ulice) – údaje níže berte s rezervou"]);
  if (v.score != null) rows.push(["Výhled (terén)", `${v.score}/100 – ${esc(v.summary || "")}`]);
  if (v.elev != null) rows.push(["Nadmořská výška", n(v.elev) + " m n. m."]);
  if ("flood" in k) rows.push(["Záplavové území", k.flood ? `<b style="color:var(--bad)">${esc(k.flood)}</b>` : "ne"]);
  if ("protected" in k) rows.push(["Chráněné území", k.protected ? `<b style="color:var(--warn)">${esc(k.protected)}</b>` : "ne"]);
  if ("radon" in k) rows.push(["Radonové riziko", esc(k.radon || "neznámé")]);
  if (k.parcel) rows.push(["Parcela", `${esc(k.parcel.cislo || "")} · k. ú. ${esc(k.parcel.ku || "")}${k.parcel.druh ? " · " + esc(k.parcel.druh) : ""}${k.parcel.url ? ` · <a href="${esc(k.parcel.url)}" target="_blank" rel="noopener">katastr</a>` : ""}`]);
  if (k.landslide) rows.push(["Sesuvy", `<b style="color:var(--warn)">${esc(k.landslide)}</b>`]);
  if (k.landuse_plan) rows.push(["Územní plán", esc(k.landuse_plan)]);
  if (!rows.length) return "";
  return `<div class="dsec"><h3>Rizika a terén (automatická kontrola)</h3><div class="kv">${rows.map(([a, b]) => `<div>${a}</div><div>${b}</div>`).join("")}</div>
    <div class="meta" style="margin-top:6px">Z veřejných map (orientačně, polohy z inzerátů bývají nepřesné) – před koupí vždy ověřit.</div></div>`;
}

/* ---------- detail ---------- */
/* Pro a Ověřit: z důvodů skóre, terénu, rizik a textu inzerátu, bez opakování toho, co je vidět jinde */
function prosCons(r) {
  const P = [], X = [], sr = info(r), k = r.risks || {}, t = ((r.description || "") + " " + JSON.stringify(r.params || {})).toLowerCase(), o = openDirs(r), d = delta(r), dr = drop(r), days = dom(r);
  const cap = s => s[0].toUpperCase() + s.slice(1);
  if (d !== null && d <= -6) P.push(priceWord(r)); else if (d !== null && d >= 15) X.push(priceWord(r));
  if (dr) P.push(`Zlevněno o ${dr.pct.toFixed(0)} % z ${mkc(dr.old)}`);
  if (promised(r) && o !== null) o >= 5 ? P.push("Výhled slibuje inzerát a terén to potvrzuje") : X.push("Výhled slibuje inzerát, ale terén ho nepotvrzuje");
  (sr.reasons || []).forEach(x => {
    const m = x.slice(2);
    if (/než medián|výhled|^terén|^zlevněno|^cena /.test(m)) return;
    if (x[0] === "+") P.push(cap(m).replace(/^([\d.]+) km/, (_, v) => n(+v) + " km")); else if (x[0] === "−") X.push(cap(m));
  });
  (sr.flags || []).forEach(x => X.push(cap(x)));
  if (r.category === "pozemek") {
    if (/územní[^.]{0,30} studi/.test(t)) X.push("Inzerát zmiňuje územní studii, zeptejte se na podmínky stavby");
    if (r.area > 4000) X.push(`Velká plocha, ${n(r.area)} m²`);
  }
  if (k.flood) X.push("Záplavové území: " + k.flood);
  if (k.protected) X.push("Chráněné území: " + k.protected);
  if (k.landslide) X.push("Sesuvy: " + k.landslide);
  if (!r.price) X.push("Cena není uvedená");
  if ((r.view || {}).approx || k.approx) X.push("Poloha v inzerátu je jen přibližná, výhled i rizika ověřte na místě");
  if (days > 180) X.push(`V nabídce už ${least(r) ? "nejméně " : ""}${n(days)} dní, zeptejte se proč`);
  // totéž řečené dvakrát nechat jen jednou, v podrobnější podobě
  const G = [/záplav/i, /chko|chráněn|natura/i, /plocha|přes .*ha/i, /rekreac/i, /svažit|svah/i];
  const uniq = a => a.filter((x, i) => a.indexOf(x) === i && !G.some(g => g.test(x) && a.some((y, j) => g.test(y) && (y.length > x.length || y.length === x.length && j < i))));
  const u = a => uniq(a).slice(0, 7).map(esc);
  return [u(P), u(X)];
}
function openDetail(id) {
  const r = S.byId[id]; if (!r) return;
  const [pros, cons] = prosCons(r), im = r.images || [], sr = info(r), d = drop(r), days = dom(r), town = (S.data.towns || {})[r.city];
  const lat = r.lat, lon = r.lon;
  const nego = days == null ? "" : days < 30 ? "Čerstvá nabídka – sleva zatím nepravděpodobná." : days < 60 ? "Prostor na slevu cca 0–5 %." :
    days < 120 ? "Na trhu 2–4 měsíce – realistický prostor 5–10 %." : days < 180 ? "Dlouho v nabídce – zkuste 10 %." : "Přes půl roku – argumentujte 10–15 % i víc.";
  const links = [[r.url, "Inzerát – " + SRC[r.source]], ...(r.also_on || []).map(a => [a.url, `Také ${SRC[a.source]} (${mkc(a.price)})`])];
  if (lat) links.push([`https://mapy.cz/letecka?x=${lon}&y=${lat}&z=18&source=coor&id=${lon}%2C${lat}`, "Letecká mapa"],
    [`https://mapy.cz/zakladni?x=${lon}&y=${lat}&z=16&source=coor&id=${lon}%2C${lat}`, "Mapy.cz"],
    [`https://www.ikatastr.cz/#kde=${lat},${lon},18`, "Katastr (iKatastr)"], ["https://nahlizenidokn.cuzk.gov.cz/", "Nahlížení do KN"],
    ["https://www.povis.cz/", "Povodně (POVIS)"], ["https://mapy.geology.cz/radon/", "Radon"], ["https://mapy.nature.cz/", "CHKO / Natura"]);
  if (UP[r.city]) links.push([UP[r.city], "Územní plán – " + r.city]);
  const params = Object.entries(r.params || {});
  const poi = Object.entries(r.poi || {}).filter(([k]) => POI[k]).sort((a, b) => a[1] - b[1]);
  const checks = (() => { try { return JSON.parse(r.checklist || "[]"); } catch (e) { return []; } })();
  $("#drawer").innerHTML = `
    <div class="dhead"><button class="btn" data-close>✕</button><h2><span class="kind">${esc(kind(r))}</span>${esc(label(r))}</h2>
      <button class="btn ${r.fav ? "on" : ""}" data-fav="${esc(r.id)}">♥ ${r.fav ? "Oblíbené" : "Oblíbit"}</button>
      <button class="btn danger" data-hide="${esc(r.id)}">${r.hidden ? "Obnovit" : "Nelíbí se"}</button></div>
    ${im.length ? `<div class="hero"><img src="${esc(im[0])}" alt="Fotka 1" data-img="0">${im.length > 1 ? `<div class="gal">${im.slice(1).map((u, i) => `<img src="${esc(u)}" loading="lazy" alt="Fotka ${i + 2}" data-img="${i + 1}">`).join("")}</div>` : ""}</div>` : ""}
    <div class="dsec first">
      ${r.status !== "active" ? `<div class="say">${news(r)}</div>` : ""}
      <div class="dprice num">${r.price ? kc(r.price) : "Cena na dotaz"}</div>
      <div class="dsub">${esc(r.address || r.city || "")}, ${n(r.area)} m²${r.price_m2 ? `, ${n(r.price_m2)} Kč/m²` : ""}${r.land_area && r.category !== "pozemek" ? `, pozemek ${n(r.land_area)} m²` : ""}</div>
      <div class="meta">${r.distance_km != null ? r.distance_km.toFixed(1).replace(".", ",") + " km od domova, " : ""}${SRC[r.source]}${r.agency ? ", " + esc(r.agency) : ""}</div>
      <div class="say"><b>${age(r)}</b><span class="meta">, ${since(r)}${days >= 60 ? `, celkem ${n(days)} dní` : ""}${ads(r)}</span></div>
      ${r.price && delta(r) !== null ? `<div class="dscale">${scaleHTML(r)}<div class="say"><b>${priceWord(r)}</b> <span class="meta">běžně ${n(r.median_ref)} Kč/m²</span></div></div>` : ""}
      ${openDirs(r) !== null ? `<div class="dview">${rose(r, 104, true)}<div><b>${viewWord(r)}</b><div class="meta">${r.view.best_dir ? `Nejlepší směr je ${DIRS[r.view.best_dir]}. ` : ""}Spočítáno z terénu, domy a stromy nevidí.</div></div></div>` : ""}
      <div class="pc">${pros.length ? `<div><h3>Pro</h3><ul>${pros.map(x => `<li>${x}</li>`).join("")}</ul></div>` : ""}${cons.length ? `<div class="x"><h3>Ověřit</h3><ul>${cons.map(x => `<li>${x}</li>`).join("")}</ul></div>` : ""}</div>
      <div class="dact"><a class="btn primary" href="${esc(r.url)}" target="_blank" rel="noopener">Otevřít inzerát</a>
        ${r.fav ? `<label class="stage">Stav <select data-stage="${esc(r.id)}">${Object.entries(STAGE).map(([k, l]) => `<option value="${k}" ${(r.stage || "") === k ? "selected" : ""}>${l}</option>`).join("")}</select></label>` : ""}
        <label class="chk"><input type="checkbox" data-cmp="${esc(r.id)}" ${S.cmp.has(r.id) ? "checked" : ""}> Srovnat</label></div>
    </div>
    <details class="dsec"><summary>Skóre ${Math.round(r.score || 0)} ze 100 a proč</summary><div class="bars">${Object.entries(sr.parts || {}).map(([k, v]) => `<div class="bar"><span>${PART[k] || k}</span><div class="t"><div class="f" style="width:${v}%"></div></div><span class="num">${v}</span></div>`).join("")}</div>
      <div class="reasons">${(sr.reasons || []).map(x => `<div>${esc(x)}</div>`).join("")}</div></details>
    ${r.category === "pozemek" ? `<div class="dsec"><h3>Sítě podle inzerátu</h3><div class="kv">${NET.map(u => `<div>${u[0].toUpperCase() + u.slice(1)}</div><div>${netHTML(r, u, true)}</div>`).join("")}</div></div>` : ""}
    ${risksHTML(r)}
    <div class="dsec"><h3>Vyjednávání</h3><div>${nego}${d ? " Už jednou zlevněno, prodávající je pod tlakem." : ""}</div></div>
    <div class="dsec"><h3>Vývoj ceny</h3>${(r.history || []).length > 1 ? '<div class="chartbox" style="height:180px"><canvas id="ph"></canvas></div>' : `<div class="meta">Cena se zatím nezměnila (sledováno od ${dcz(r.first_seen)}). Při poklesu o ${S.data.config.price_drop_alert_pct} % a víc přijde upozornění.</div>`}</div>
    <div class="dsec"><h3>Odkazy a mapové vrstvy</h3><div class="links">${links.map(([u, l]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(l)}</a>`).join("")}</div></div>
    ${params.length ? `<div class="dsec"><h3>Parametry</h3><div class="kv">${params.map(([k, v]) => `<div>${esc(k)}</div><div>${esc(typeof v === "number" ? kc(v) : v)}</div>`).join("")}</div></div>` : ""}
    ${poi.length ? `<div class="dsec"><h3>Vybavenost v okolí</h3><div class="kv">${poi.map(([k, v]) => `<div>${POI[k]}</div><div class="num">${n(v)} m</div>`).join("")}</div></div>` : ""}
    ${town ? `<div class="dsec"><h3>${esc(r.city)} – profil obce</h3><div>${esc(town.profile || "")}</div>${(town.pros || []).length ? `<div class="reasons" style="margin-top:6px">${town.pros.map(p => "<div>+ " + esc(p) + "</div>").join("")}${(town.cons || []).map(p => "<div>− " + esc(p) + "</div>").join("")}</div>` : ""}</div>` : ""}
    ${r.description ? `<div class="dsec"><h3>Popis</h3><div class="desc" id="desc">${esc(r.description)}</div><button class="btn" style="margin-top:8px" data-more>Zobrazit celý</button></div>` : ""}
    <div class="dsec"><h3>Kolik to bude stát celkem</h3>${costCalc(r)}</div>
    ${r.category === "pozemek" ? `<div class="dsec mine"><h3>Kontrolní seznam před koupí</h3><div class="cl">${CHECK.map((c, i) => `<label><input type="checkbox" data-check="${i}" ${checks.includes(i) ? "checked" : ""}> ${c}</label>`).join("")}</div></div>` : ""}
    <div class="dsec mine"><h3>Moje poznámka</h3><div class="stars" style="margin-bottom:6px">${[1, 2, 3, 4, 5].map(i => `<button data-star="${i}" class="${(r.rating || 0) >= i ? "on" : ""}">★</button>`).join("")}</div>
      <textarea id="note" placeholder="Např. volal jsem makléři, sítě na hranici, sleva možná…">${esc(r.note || "")}</textarea>
      <button class="btn primary" style="margin-top:8px" data-savenote>Uložit poznámku</button></div>`;
  $("#drawer").dataset.id = id;
  $("#drawer").classList.add("open"); $("#scrim").classList.add("open"); $("#drawer").scrollTop = 0;
  updateCalc();
  if ((r.history || []).length > 1) {
    const c = new Chart($("#ph"), { type: "line", data: { labels: r.history.map(h => dcz(h[0])), datasets: [{ data: r.history.map(h => h[1]), borderColor: "#276534", backgroundColor: "rgba(39,101,52,.12)", fill: true, stepped: true }] },
      options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { ticks: { callback: v => mkc(v) } } } } });
    S.charts.push(c);
  }
}
function costCalc(r) {
  const land = r.category === "pozemek";
  return `<div class="calc">
    <div><label>Cena nemovitosti</label><input data-k="price" type="number" value="${r.price || 0}"></div>
    ${land ? `<div><label>Sítě a přípojky</label><select data-k="net"><option value="250000">na hranici (~250 tis.)</option><option value="350000">studna + ČOV (~350 tis.)</option><option value="900000">prodloužit řad (~900 tis.)</option><option value="0">už připojeno</option></select></div>
    <div><label>Projekt, povolení, průzkumy</label><input data-k="proj" type="number" value="250000"></div>` : `<div><label>Rekonstrukce / vybavení</label><input data-k="proj" type="number" value="0"></div><div></div>`}
    <div><label>Vklad KN + úschova + odhad</label><input data-k="fees" type="number" value="17000"></div>
    <div><label>Vlastní zdroje %</label><input data-k="own" type="number" value="20"></div>
    <div><label>Úrok % / roky</label><div class="two"><input data-k="rate" type="number" step="0.1" value="4.9"><input data-k="years" type="number" value="30"></div></div>
  </div>
  ${land ? `<label class="chk" style="margin-top:8px"><input type="checkbox" data-k="vat"> Prodává plátce DPH (+21 % k ceně pozemku)</label>` : ""}
  <div class="total"><span>Celkem</span><span class="num" id="cTotal"></span></div>
  <div class="total" style="border:0;padding-top:2px;font-weight:500"><span>Hypotéka / měsíční splátka</span><span class="num" id="cMort"></span></div>
  <div class="meta">Orientační odhad dle průzkumu trhu 2026. Banky u samotného pozemku často půjčí max. 70–80 % a s vyšší sazbou.</div>`;
}
function updateCalc() {
  const D = $("#drawer"); if (!$("#cTotal", D)) return;
  const v = k => { const el = $(`[data-k="${k}"]`, D); return !el ? 0 : el.type === "checkbox" ? el.checked : +el.value || 0; };
  const price = v("price") * (v("vat") ? 1.21 : 1);
  const total = price + v("net") + v("proj") + v("fees");
  const loan = total * (1 - v("own") / 100), r = v("rate") / 1200, N = v("years") * 12;
  const pay = r ? loan * r / (1 - Math.pow(1 + r, -N)) : loan / N;
  $("#cTotal", D).textContent = kc(total);
  $("#cMort", D).textContent = `${mkc(loan)} → ${kc(pay)} / měs.`;
}
/* ---------- fotky na celou obrazovku ---------- */
function openImg(i) {
  const imgs = (S.byId[$("#drawer").dataset.id] || {}).images || []; if (!imgs.length) return;
  S.img = (i + imgs.length) % imgs.length;
  let b = $("#lb"); if (!b) { b = document.createElement("div"); b.id = "lb"; b.className = "lb"; document.body.appendChild(b); }
  b.innerHTML = `<img src="${esc(imgs[S.img])}" alt="Fotka ${S.img + 1}"><span class="lbn">${S.img + 1} / ${imgs.length}</span>
    <button data-lb="x" aria-label="Zavřít">✕</button>${imgs.length > 1 ? '<button data-lb="-1" aria-label="Předchozí">‹</button><button data-lb="1" aria-label="Další">›</button>' : ""}`;
}
function closeImg() { const b = $("#lb"); if (b) b.remove(); S.img = null; }
function closeDetail() {
  closeImg();
  $("#drawer").classList.remove("open"); $("#scrim").classList.remove("open");
  if (location.hash.startsWith("#/l/")) history.replaceState(null, "", "#/" + S.tab);
}

/* ---------- events ---------- */
document.addEventListener("click", e => {
  const t = e.target.closest("[data-tab],[data-f],[data-fav],[data-hide],[data-open],[data-close],[data-reset],[data-more],[data-star],[data-savenote],[data-cmp-rm],[data-q],[data-pop],[data-show],[data-img],[data-lb]");
  if (S.pop && !e.target.closest(".pop-w")) { S.pop = null; if (!t) { render(); return; } }
  if (!t) { if (e.target.id === "scrim") closeDetail(); if (e.target.id === "lb") closeImg(); return; }
  const ds = t.dataset;
  if (ds.lb) ds.lb === "x" ? closeImg() : openImg(S.img + +ds.lb);
  else if (ds.img !== undefined) openImg(+ds.img);
  else if (ds.q) { S.f[ds.q] = !S.f[ds.q]; store("filters", S.f); render(); }
  else if (ds.pop) { S.pop = S.pop === ds.pop ? null : ds.pop; render(); const x = $(".popm input"); if (x) x.focus(); }
  else if (ds.show) { S.f = Object.assign({}, DEF, { [ds.show]: true, sort: ds.show === "onlyLike" ? "like" : ds.show === "onlyDrop" ? "drop" : "score" }); store("filters", S.f); S.tab = "list"; location.hash = "#/list"; render(); window.scrollTo(0, 0); }
  else if (ds.tab) { S.pop = null; S.tab = ds.tab; closeDetail(); location.hash = "#/" + ds.tab; render(); window.scrollTo(0, 0); }
  else if (ds.f) { S.f[ds.f] = ds.v; if (ds.f === "cat") S.f.sub = ds.v === "pozemek" ? "stavební" : ""; store("filters", S.f); render(); }
  else if (ds.fav) { e.stopPropagation(); toggleFav(ds.fav); if ($("#drawer").classList.contains("open")) openDetail(ds.fav); }
  else if (ds.hide) { e.stopPropagation(); hideL(ds.hide); }
  else if (ds.open) location.hash = "#/l/" + encodeURIComponent(ds.open);
  else if (ds.close !== undefined) closeDetail();
  else if (ds.reset !== undefined) { S.f = Object.assign({}, DEF); store("filters", S.f); render(); }
  else if (ds.more !== undefined) { $("#desc").classList.toggle("full"); }
  else if (ds.star) { const id = $("#drawer").dataset.id; flag(id, { rating: +ds.star }); openDetail(id); }
  else if (ds.savenote !== undefined) { const id = $("#drawer").dataset.id; flag(id, { note: $("#note").value }); toast("Poznámka uložena"); }
  else if (ds.cmpRm) { toggleCmp(ds.cmpRm); render(); }
});
document.addEventListener("change", e => {
  const t = e.target, ds = t.dataset;
  if (ds.stage !== undefined) setStage(ds.stage, t.value);
  else if (ds.cmp) { toggleCmp(ds.cmp); t.checked = S.cmp.has(ds.cmp); if (S.tab === "cmp" || S.tab === "fav") render(); }
  else if (ds.c) { S.f[ds.c] = t.checked; store("filters", S.f); render(); }
  else if (ds.i && ds.i !== "q") { S.f[ds.i] = t.value; store("filters", S.f); setTimeout(render); } // až se kurzor přesune do dalšího pole
  else if (ds.check !== undefined) {
    const id = $("#drawer").dataset.id, cl = [...document.querySelectorAll("[data-check]")].filter(x => x.checked).map(x => +x.dataset.check);
    flag(id, { checklist: JSON.stringify(cl) });
  } else if (ds.k) updateCalc();
});
document.addEventListener("input", e => {
  const ds = e.target.dataset;
  if (ds.i === "q") { S.f.q = e.target.value; store("filters", S.f); clearTimeout(S._q); S._q = setTimeout(() => { const pos = e.target.selectionStart; render(); const q = $('[data-i="q"]'); if (q) { q.focus(); q.setSelectionRange(pos, pos); } }, 250); }
  else if (ds.k) updateCalc();
});
document.addEventListener("keydown", e => { 
  if (S.img != null) { if (e.key === "Escape") closeImg(); else if (e.key === "ArrowRight") openImg(S.img + 1); else if (e.key === "ArrowLeft") openImg(S.img - 1); return; }
  if (e.key === "Escape") { if (S.pop) { S.pop = null; render(); } else closeDetail(); } });
$("#refresh").onclick = async () => {
  if (S.data.cloud) {
    const r = await fetch("/api/scrape", { method: "POST" }).then(r => r.json()).catch(() => ({}));
    toast(r.ok ? "Spuštěno na GitHubu – nová data tu budou za ~20–30 min" : "Nepodařilo se spustit: " + (r.error || "")); return;
  }
  await fetch("/api/scrape", { method: "POST" }); toast("Stahuji nové nabídky… (pár minut)"); $("#refresh span").textContent = "Stahuji…";
  const poll = setInterval(async () => { await load(); if (!S.data.scrape.running) { clearInterval(poll); render(); toast("Hotovo – data aktualizována"); } }, 6000);
};
$("#theme").onclick = () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  document.documentElement.dataset.theme = cur === "dark" ? "light" : "dark"; store("theme", document.documentElement.dataset.theme); render();
};
function route() {
  const h = decodeURIComponent(location.hash.slice(2));
  if (h.startsWith("l/")) { if (S.byId[h.slice(2)]) openDetail(h.slice(2)); }
  else { const tab = h || "home"; if (tab !== S.tab) { S.tab = tab; render(); window.scrollTo(0, 0); } closeDetail(); }
}
window.addEventListener("hashchange", route);
/* otevřená stránka si sama vezme nová data; nepřekreslí se, když je otevřený detail nebo se zrovna píše */
const stamp = () => JSON.stringify([(S.data.cloud || {}).remote, (S.data.runs[0] || {}).ts, S.data.listings.length]);
let lastCheck = Date.now(), waiting = false;
async function autoRefresh() {
  if (document.hidden || !S.data || S.data.scrape.running) return;
  lastCheck = Date.now(); const before = stamp();
  try { await load(); } catch (e) { return; }
  if (stamp() !== before) waiting = true;
  const busy = location.hash.startsWith("#/l/") || S.pop || S.drag || S.tab === "map" || /^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName);
  if (waiting && !busy) { waiting = false; render(); toast("Načtena nová data"); }
}
if (!RO) setInterval(autoRefresh, 3 * 60e3);
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - lastCheck > (RO ? 30 : 1) * 60e3) autoRefresh(); });
(async () => {
  const th = store("theme"); if (th) document.documentElement.dataset.theme = th;
  // „od poslední návštěvy“: nová návštěva začíná po 4 hodinách, obnovení stránky ji neposune
  const v = store("visit") || {}, nowIso = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 19);
  if (!v.last || Date.now() - (v.t || 0) > 4 * 36e5) { v.prev = v.last || null; } v.last = nowIso; v.t = Date.now(); store("visit", v); S.prevVisit = v.prev;
  await load(); const h = location.hash.slice(2); if (h && !h.startsWith("l/")) S.tab = h; render(); route();
})();
