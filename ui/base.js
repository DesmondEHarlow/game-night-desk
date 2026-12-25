/* Small helpers, the saved settings, and the line to the program around the page (Electron). In a plain browser everything is kept in the browser instead. */
"use strict";
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e };
const icon = n => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), u = document.createElementNS("http://www.w3.org/2000/svg", "use"); u.setAttribute("href", "#i-" + n); s.append(u); s.setAttribute("aria-hidden", "true"); return s };
const btn = (cls, text, pic, act) => { const b = el("button", cls); b.type = "button"; if (pic) b.append(icon(pic)); if (text) b.append(el("span", "", text)); if (act) b.onclick = act; return b };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const clock = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0") };
const long = s => s >= 3600 ? Math.floor(s / 3600) + " h " + Math.round(s % 3600 / 60) + " min" : Math.max(1, Math.round(s / 60)) + " min";
/* The numbers that are printed on the pages. n is a page counted from 0, book the id of an expansion book, or "" for the rulebook. before: so many pages come before page 1. In the rulebook that is the cover, expansion books begin with page 1.
   PDFs from this computer can be different, pdf.js finds that out (S.before). S.off: somebody set it by hand for the rulebook. Pages before page 1 get small numbers, like ii */
const before = (book = "") => (book ? null : S.off) ?? S.before?.[book] ?? (book ? 0 : 1), pageAt = (v, book) => v - 1 + before(book), small = n => { let s = ""; for (const [v, r] of [[50, "l"], [40, "xl"], [10, "x"], [9, "ix"], [5, "v"], [4, "iv"], [1, "i"]]) while (n >= v) { s += r; n -= v } return s };
const pageNo = (n, book) => { const v = n + 1 - before(book); return v > 0 ? String(v) : n > 0 ? small(n + 1) : "Cover" }, pageName = (n, book) => { const s = pageNo(n, book); return s === "Cover" ? "the cover" : "page " + s };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const put = (L, i, v) => L.map((o, k) => k === i ? v : o);         /* the same list with one thing changed */
const calm = matchMedia("(prefers-reduced-motion: reduce)"), still = { get matches() { return calm.matches || S.lv === 0 } }, narrow = matchMedia("(max-width:1240px)");         /* narrow: the panels lie over the book, one at a time */
const PHONE = false;         /* this edition is for computers. The shared code asks for it in a few places */
const HERE = PHONE ? "phone" : "computer", tapped = t => PHONE ? t.replace(/\bClick\b/g, "Tap").replace(/\bclick\b/g, "tap") : t;         /* the words for the device it runs on */

/* Saved things are looked at before they are used. A file can be damaged, changed by hand, or come from another version: what fits is kept, small gaps are filled, only the broken pieces stay out.
   A shape: "n" a number, "i" a whole number, "s" a text, "b" yes or no, "a" a list, "o" a thing with names, [shape] a list in which everything fits, { name: shape }. "?" behind a name: may be missing */
const fits = (v, w) => typeof w === "string" ? { n: Number.isFinite(v), i: Number.isInteger(v), s: typeof v === "string", b: typeof v === "boolean", a: Array.isArray(v), o: !!v && typeof v === "object" && !Array.isArray(v) }[w] : Array.isArray(w) ? Array.isArray(v) && v.every(x => fits(x, w[0])) : fits(v, "o") && Object.entries(w).every(([k, q]) => k.endsWith("?") ? v[k.slice(0, -1)] == null || fits(v[k.slice(0, -1)], q) : fits(v[k], q));
const tidy = (v, w) => { if (!fits(v, "o")) return null; for (const [k, q] of Object.entries(w)) { const may = k.endsWith("?"), n = may ? k.slice(0, -1) : k; if (v[n] == null && may || fits(v[n], q)) continue; if (!may) return null; delete v[n] } return v };         /* null: something is missing that has to be there */
const only = (o, w) => { const out = {}; if (fits(o, "o")) for (const k in o) if (fits(o[k], w)) out[k] = o[k]; return out }, apart = L => { const seen = new Set(); for (const q of L) { if (!q.id || seen.has(q.id)) { q.id = uid(); apart.made++ } seen.add(q.id) } return L }; apart.made = 0;         /* apart: no two with the same id. made: so many got a new one, then it is worth saving again */

/* the app in a plain browser: open ui/index.html. Characters, dice, tables and notes work there too, the books need the program */
const beside = async () => ({ night: true, url: new URL("../data/", location.href).href });
const shell = window.desk || (() => {
  const from = k => { try { return JSON.parse(localStorage.getItem("desk-" + k) || "null") } catch (_) { return null } }, to = k => async n => { if (!shell.asleep) localStorage.setItem("desk-" + k, n); return true };
  return {
    plain: true, asleep: false,
    load: async () => ({ book: await beside(), notes: from("notes"), people: from("people"), music: from("music"), game: from("game"), state: from("state"), version: "in the browser" }),
    saveNotes: to("notes"), savePeople: to("people"), saveMusic: to("music"), saveGame: to("game"), saveState: s => to("state")(s).catch(() => { }), music: async () => ({ dir: "", songs: [], albums: [] }), savePdf: async () => (print(), null), openPdf() { },
    copy: async t => { try { await navigator.clipboard.writeText(t) } catch (_) { const a = el("textarea"); a.value = t; a.style.cssText = "position:fixed;top:0;opacity:0"; document.body.append(a); a.select(); const done = document.execCommand("copy"); a.remove(); return done } }, full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => { }), awake() { }, onFlush() { }, flushed() { },
    /* the app in two tabs: both would save over each other. So only the newest one is used, the others fall asleep: they save nothing more, and f says so */
    alone(f) { const me = uid(); addEventListener("storage", e => { if (e.key !== "desk-open" || !e.newValue || e.newValue === me || shell.asleep) return; shell.asleep = true; f() }); try { localStorage.setItem("desk-open", me) } catch (_) { } }
  };
})();

const addScript = src => new Promise((ok, no) => { const s = el("script"); s.src = src; s.onload = () => { s.remove(); ok() }; s.onerror = () => { s.remove(); no(new Error(src)) }; document.head.append(s) });

/* what the app remembers */
const S = { at: {}, last: null, folder: "Gameplay", vol: 80, mute: false, rate: 1, turn: "page", intro: false, follow: true, marker: true, two: null, flow: false, wide: false, apart: null, zoom: 1, side: true, notes: false, tab: "marks", ink: 0, pen: false, nw: 420, page: 0, night: false, ribs: false, guide: false, mode: "book", who: null, sp: 0, sz: 1, auto: true, music: null, gt: "skills", real: 0, rc: "guns", lv: 2, ck: 0, stay: true }; if (PHONE) S.vol = 100;         /* guide: seen; two: two pages side by side, null: as the window allows it; flow: scroll through a book instead of turning its pages, wide: with two pages side by side; apart: another page lies open than the one that is read, null: not known (saved before 1.6.4); mode: "book", "sheet", "game", "ref", "more" or "music"; who, sp, sz: character, page and size of the sheet; music: see music.js; gt: open part of the game; real: 0 the app rolls, 1 the players roll real dice, 2 everybody does; rc: open part of the reference; lv: how much the computer can do, 0 light, 1 normal, 2 full; ck: the check of the computer was done (check.js) */
function recall(q) {         /* the saved settings over the usual ones, as far as they make sense */
  const FREE = { last: "s", two: "b", apart: "b", who: "s", music: "o", seen: "o", told: "s", xk: "n", asked: ["s"], more: { id: "s", at: "o", pg: "o", zoom: "n" }, before: "o", off: "i" }, ROOM = { vol: [0, 100], rate: [.5, 2], zoom: [.5, 3], sz: [.5, 3], nw: [320, 900], page: [0, 9999, 1], sp: [0, 2, 1], ink: [0, 4, 1], real: [0, 2, 1] }, ONE = { mode: "book sheet game ref more music", gt: "rolls skills combat", turn: "page slide none", folder: "Gameplay Lore" }; if (!fits(q, "o")) return;
  for (const k of Object.keys(q)) { const u = S[k], v = q[k], r = ROOM[k]; if (FREE[k] ? v != null && !fits(v, FREE[k]) : u != null && (v === null || typeof v !== typeof u || Array.isArray(v) !== Array.isArray(u))) continue; if (r && !(v >= r[0] && v <= r[1] && (!r[2] || Number.isInteger(v))) || ONE[k] && !ONE[k].split(" ").includes(v)) continue; S[k] = v } S.at = only(S.at, "n"); if (S.before) S.before = only(S.before, "i"); if (S.more) { S.more.at = only(S.more.at, "n"); S.more.pg = only(S.more.pg, "i"); S.more.zoom = clamp(S.more.zoom, .5, 4) }
}
const dark = () => document.body.classList.contains("night");         /* dark mode: other pictures of the pages and the sheets */
const level = n => { for (const i of [0, 1, 2]) document.body.classList.toggle("lv" + i, i === (S.lv = n)) }, light = () => S.lv === 0, dots = () => Math.min(devicePixelRatio || 1, [1, 1.5, 9][S.lv]);         /* the three levels: light.css, the size and number of pictures in book.js, and what is loaded before anybody asks for it. dots: how fine drawings are */
let stateTimer = 0;
const keep = now => { clearTimeout(stateTimer); const go = () => { stateTimer = 0; shell.saveState(JSON.stringify(S)) }; now ? go() : stateTimer = setTimeout(go, 700) };

/* a short message over the book, with one thing to do about it */
let toastTimer = 0;
function say(text, label, act, ms = 6000) {
  const t = $("toast"); clearTimeout(toastTimer); t.replaceChildren(el("span", "", text));
  if (label) { const b = btn("", label, null, () => { if (t.hidden || !b.isConnected) return; t.hidden = true; act() }); t.append(b) }         /* it works once */
  t.hidden = false; toastTimer = setTimeout(() => t.hidden = true, label ? Math.max(ms, 9000) : ms);
}

/* text for other programs, and a word about whether that worked */
const copyText = t => Promise.resolve(shell.copy(t)).catch(() => false).then(r => say(r === false ? "This browser does not let the app copy text." : "Copied"));

/* The first press counts. Leaving a field draws many places again (a new number, a new name). Then the pressed button is gone before the finger is up, and the browser forgets the click: the new button in its place gets it. The Tab key finds its next stop in the same way */
{
  const CTRL = /^(BUTTON|A|LABEL|SUMMARY|INPUT|SELECT|TEXTAREA)$/, what = e => { while (e && e !== document.body && !e.onclick && !CTRL.test(e.tagName)) e = e.parentElement; return e === document.body ? null : e }, text = e => e.getAttribute("aria-label") || e.textContent, name = e => e.id || e.dataset.f || text(e).replace(/\d+/g, "#");
  const field = () => { const a = document.activeElement; return a?.matches?.("input,textarea,[contenteditable]") ? a : null };
  /* all that are called the same, and what stands around each of them */
  const all = (box, tag, n) => [...box.querySelectorAll(tag)].filter(x => (x.onclick || CTRL.test(tag)) && x.offsetWidth && name(x) === n), look = L => L.map(x => (x.parentElement.closest(".item,li,tr,.tab")?.textContent || "") + "|" + text(x));
  const keep = (b, e) => { const box = b.closest("dialog") || document.body, n = name(b), L = all(box, b.tagName, n); return { b, box, n, i: L.indexOf(b), T: look(L), x: e.clientX, y: e.clientY } };
  /* the new one: the only one with the same things around it, or the one at the same place in a list that has not changed anywhere else. In doubt none, better than a wrong one */
  const once = (T, t) => { const k = T.indexOf(t); return k === T.lastIndexOf(t) ? k : -1 }, twin = q => { const L = all(q.box, q.b.tagName, q.n), T = look(L), me = q.T[q.i], k = once(q.T, me) >= 0 && once(T, me) >= 0 ? T.indexOf(me) : T.length === q.T.length && T.every((t, j) => j === q.i || t === q.T[j]) ? q.i : -1; return L[k]?.disabled ? null : L[k] };
  let last = null; addEventListener("mousedown", e => { const a = field(), b = a && !e.button ? what(e.target) : null; last = b && b !== a ? keep(b, e) : null }, true);
  addEventListener("mouseup", e => { const q = last; last = null; if (!q || q.b.isConnected || Math.hypot(e.clientX - q.x, e.clientY - q.y) > 9) return; const n = twin(q); if (!n) return; if (n.matches("select")) { n.focus(); try { n.showPicker() } catch { } } else /^(text|number|search|password|textarea)$/.test(n.type) ? n.focus() : n.click() }, true);
  addEventListener("keydown", e => {
    const a = e.key === "Tab" && field(); if (!a) return; const L = [...(a.closest("dialog") || document).querySelectorAll("button,input,select,textarea,a[href],[tabindex]")].filter(x => x.tabIndex >= 0 && !x.disabled && x.offsetWidth), b = L[L.indexOf(a) + (e.shiftKey ? -1 : 1)];
    if (b) { const q = keep(b, e); setTimeout(() => { if (!b.isConnected && (document.activeElement || document.body) === document.body) twin(q)?.focus() }) }
  }, true);
}

/* a small menu at a button. closeMenu() closes the one that is open */
let closeMenu = () => { };
function popMenu(at, ...rows) {
  closeMenu(); const M = el("div", "menu"); M.append(...rows.filter(Boolean)); document.body.append(M); const r = at.getBoundingClientRect(), put = () => { if (!M.isConnected) return; M.style.left = clamp(r.right - M.offsetWidth, 8, innerWidth - M.offsetWidth - 8) + "px"; M.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - M.offsetHeight - 8)) + "px" }; put(); new ResizeObserver(put).observe(M);         /* it gets its look after this, and may grow then */
  const wide = innerWidth, gone = () => { if (innerWidth !== wide) shut() }, off = e => { if (!M.contains(e.target)) shut() }, esc = e => { if (e.key === "Escape") { e.stopPropagation(); shut() } };         /* every menu closes only itself: one that was closed before it began to listen must not close the later ones */
  const shut = () => { M.remove(); removeEventListener("pointerdown", off, true); removeEventListener("keydown", esc, true); removeEventListener("resize", gone); if (closeMenu === shut) closeMenu = () => { } }; closeMenu = shut; addEventListener("resize", gone); setTimeout(() => { if (!M.isConnected) return; addEventListener("pointerdown", off, true); addEventListener("keydown", esc, true) }); M.querySelector("button:not(.ink)").focus(); return M;
}

/* names and keys of the buttons, shown after a moment on the button. Also for places on a page (book.js) */
const Tip = (() => {
  let wait = 0, on = null; const T = $("tip"), hide = () => { clearTimeout(wait); on = null; T.hidden = true };
  function show(r, fill, beside) {         /* r: the place it belongs to. beside: to the right of it, so that a list stays readable */
    T.replaceChildren(...fill); T.hidden = false; const w = T.offsetWidth, h = T.offsetHeight, x = beside ? r.right + 10 : r.left + r.width / 2 - w / 2, y = beside ? r.top + r.height / 2 - h / 2 : r.bottom + 8 + h > innerHeight ? r.top - h - 8 : r.bottom + 8; T.style.left = clamp(x, 6, innerWidth - w - 6) + "px"; T.style.top = clamp(y, 6, innerHeight - h - 6) + "px";
  }
  const soon = (key, f) => { if (on === key) return; on = key; clearTimeout(wait); wait = setTimeout(f, T.hidden ? 450 : 60) };
  document.addEventListener("pointerover", e => {
    const b = e.target.closest?.("[data-tip]"); if (!b) return hide();
    soon(b, () => { if (!b.isConnected) return; const L = [b.dataset.tip], list = b.closest("#side"); if (b.dataset.key) L.push(el("kbd", "", b.dataset.key)); if (b.dataset.more) L.push(el("div", "", b.dataset.more)); const r = b.getBoundingClientRect(); show(list ? { top: r.top, bottom: r.bottom, height: r.height, right: list.getBoundingClientRect().right } : r, L, !!list) });
  });
  document.addEventListener("pointerdown", hide, true); document.addEventListener("keydown", hide, true); addEventListener("blur", hide);
  document.querySelectorAll("[data-tip]").forEach(b => { if (!b.textContent.trim() && !b.getAttribute("aria-label")) b.setAttribute("aria-label", b.dataset.tip) });
  return { show, soon, hide };
})();
