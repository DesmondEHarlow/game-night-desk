/* The rulebook, and the lists at the side. The rulebook is a PDF that belongs to you and stays where it is. It opens in the same reader as your expansion books (book.js), and everything else in the app works without it.
   Inside the app pages are counted from 0. The numbers you see are those printed in the book: how many pages of the file come before page 1, the app finds out by itself (S.before). S.off: set by hand in the settings. */
"use strict";
const silent = own => new Proxy(own, { get: (o, k) => k in o ? o[k] : () => null });         /* a part this edition does not have: it answers politely, so the shared code needs no special cases */
const BOOK = { pages: 458 };

const Desk = (() => {
  const V = $("moreView"), T = $("toc"), open = new Set(), START = [["What a roleplaying game is", 22], ["Making a character", 41], ["Turns, dice and skill checks", 126], ["How a fight works", 168], ["For the Game Master", 387]];
  /* The core rulebook in two lists: Gameplay has the rules, Lore the world around them. Here are only the printed numbers of the pages where a part begins, its list and what it is about in our own words. The names come from your PDF.
     A number instead of a list: from here on it is that other part again. Where a part begins inside a chapter, the chapter is cut there. MIDDLE: it begins in the middle of this page, so the page belongs to the part before it too */
  const G = "Gameplay", L_ = "Lore", PARTS = [[0, L_, "The cover, the contents and a word from the makers", "Opening"], [5, L_, "A story"], [17, L_, "How the world got this way, and street slang"], [22, G, "What a roleplaying game is, and what the Game Master does"], [24, 17], [27, G, "The Roles, and how to make a character"], [43, G, "Your character’s past, with dice tables"], [71, G, "Stats, skills, weapons, armor and gear"], [107, G, "Cyberware and what it costs you"], [121, L_, "A story from the last big war"], [125, G, "Turns, skill checks and what each Role can do"], [167, G, "Fights, damage and vehicles"], [195, G, "Hacking"], [219, G, "Healing, street drugs and therapy"], [233, L_, "The history, up to the end of the last big war"], [257, L_, "The world now, and its big companies"], [283, L_, "The city: its past, its districts, gangs and people"], [315, L_, "Law, phones, vehicles, news, food and fun"], [333, L_, "How trade works after the war. The price lists are in Gameplay"], [337, G, "Shopping, with all the price lists"], [387, G, "For the Game Master: planning a game, enemies and random encounters"], [425, G, "For the Game Master: ready-made adventures"], [435, L_, "A story: a crew takes a job"], [450, G, "An empty one, to copy or print"], [453, G, "Every word and its page"]], MIDDLE = [24, 337];
  let pdf = null, core = null, opening = null, chapters = [], at = -1, stale = false, auto = "", ticket = 0, want = null, act = { opened() { }, page() { } };         /* core: the rulebook for the reader. at: the number of the chapter that lies open, auto: it was opened by the app. stale: the list did not follow, because somebody was in it with the mouse. want: the printed number of the page somebody asked for before there was a book */
  const blank = { id: "", n: 1, lead: 0, at: 0, save() { }, size: () => [612, 792], words: () => null, name: n => pageName(n), num: n => pageNo(n), find: () => -1, of: "", look: () => "", pic() { const c = el("canvas"); c.done = true; c.drawn = Promise.resolve(); return c } };         /* what the reader gets as long as there is no book */

  /* ---- the PDF ---- */
  function source() {
    if (!pdf || !shell.readPdf) return Promise.resolve(null); return opening ||= Pdf.source("", () => shell.readPdf(pdf.path), { at: S.page, save: p => S.page = p }).then(s => { core = s; chapters = s.error ? [] : sort(cut(s)); at = -1; if (!s.error) setTimeout(() => s.all().catch(() => { }), 500); keep(); Player.toc(); Notes.known(); return s });
  }
  function cut(s) {         /* the contents of the PDF, in chapters. Some files have the name of the book as the only heading above all others */
    const L = s.toc, lv = [1, 2, 3].find(v => L.filter(t => t[2] === v).length > 1) || 1, C = []; for (const [t, p, l] of L) if (l <= lv) C.push({ n: "c" + C.length, title: t, from: p, marks: [] }); else C[C.length - 1]?.marks.push([0, t, p, l - lv]);
    const way = C.map((c, i) => { let b = null; for (let j = 0; j < i; j++) if (C[j].from <= c.from && (!b || C[j].best.n > b.n)) b = C[j].best; return c.best = { n: (b?.n || 0) + 1, c, b } }); let e = way.reduce((a, w) => !a || w.n > a.n ? w : a, null); C.forEach(c => c.loose = true); for (; e; e = e.b) e.c.loose = false;         /* loose: a chapter that does not stand where its page is. Some books collect pages from everywhere at the end, like all the advertisements */
    const L2 = C.filter(c => !c.loose); L2.forEach((c, i) => { c.next = L2[i + 1]?.from ?? s.n; c.where = [[c.from, Math.max(c.from, c.next - 1)]] }); return C;
  }
  function sort(C) {         /* the chapters of the core rulebook become the parts of the two lists. Of any other book they stay as they are, in one list */
    const no = n => n + 1 - before(), by = new Map(PARTS.map(p => [p[0], p])), A = C.filter(c => !c.loose), begins = new Set(A.map(c => no(c.from))); if ([17, 27, 43, 71, 107, 125, 167, 195, 219, 233, 257, 283, 315, 333, 387, 435].filter(n => begins.has(n)).length < 10) return C;
    const P = [], cuts = [], made = new Map(); let cur = null;
    for (const c of A) {
      const whole = !(c.next === c.from), E = [[0, c.title, c.from, 0], ...c.marks]; let deep = 0;         /* deep: this chapter has no part of its own, it goes into the one before */
      for (const e of E) {
        const n = no(e[2]), q = e[3] < 2 && (e[3] || whole) && !cuts.some(k => k.n === n) && by.get(n);
        if (q && q.length > 2) { made.set(n, cur = { n: "p" + n, title: q[3] || e[1], folder: q[1], about: q[2], from: e[2], marks: [], base: e[3] }); P.push(cur); cuts.push({ n, cur, from: e[2], to: e[2] }); deep = 0; if (!q[3]) continue; deep = 1 }
        else if (q && made.has(q[1])) { cur = made.get(q[1]); cuts.push({ n, cur, from: e[2], to: e[2] }) } else if (!e[3]) deep = 1;
        if (!cur) return C; cur.marks.push([0, e[1], e[2], Math.max(1, e[3] + deep - cur.base)]); if (e[3]) cuts[cuts.length - 1].to = Math.max(cuts[cuts.length - 1].to, e[2]);
      }
    }
    cuts.forEach((k, i) => (k.cur.where ||= []).push([k.from, Math.max(k.to, cuts[i + 1] ? cuts[i + 1].from - !MIDDLE.includes(cuts[i + 1].n) : core.n - 1)])); return [...P, ...C.filter(c => c.loose).map(c => ({ ...c, folder: L_ }))];
  }
  async function show(p) {         /* the rulebook opens, at page p or where it was. false: there is nothing to read */
    const my = ++ticket, here = () => my === ticket && S.mode === "book"; if (p != null) want = p + 1 - before();
    if (!core && pdf) { const wait = setTimeout(() => { if (here()) { act.opened(); V.replaceChildren(el("p", "xnone", "Opening your rulebook…")) } }, 250); await source().catch(() => core = { error: "engine" }); clearTimeout(wait); if (!here()) return false }
    if (!core || core.error) { act.opened(); V.replaceChildren(/^(password|engine)$/.test(core?.error) ? Pdf.instead(core.error, { id: "", name: "Your rulebook", url: pdf.url, page: asked() ?? S.page, go: again }) : hello(core?.error)); return false }
    p = asked(); want = null; V.replaceChildren(); Book.open(core, p); act.opened(); return true;
  }
  const asked = () => want == null ? undefined : Math.max(0, pageAt(want));
  function hello(error) {
    const d = el("div", "gempty"), page = want != null ? ` It opens at ${pageName(asked())} then.` : ""; d.append(icon("book"), el("h2", "", error ? "This PDF can’t be opened" : "Your rulebook goes here"), el("p", "", error ? Pdf.why(error) + (error === "guarded" ? " Choose another file." : " Choose it again, or another one.") : "This app does not contain the book. If you own it as a PDF, choose it here. You can turn its pages or scroll, mark text, set bookmarks and search it. The file stays where it is." + page), shell.pickBook ? btn("big", "Choose the PDF", null, choose) : el("p", "", "This works only in the program, not in a browser."), el("p", "", "No PDF? Characters, dice, fights, tables, notes and music work without it.")); return d;
  }
  async function choose() {
    const f = await shell.pickBook(); if (!f) return; const r = await shell.useBook(f); if (r.error) return say(r.error); pdf = r.pdf; Pdf.forget(""); delete S.off; delete S.before?.[""]; S.page = 0; again();
  }
  function again() { core = opening = null; Book.open(blank); Player.toc(); if (S.mode === "book") show() }         /* from the start: another file, or other page numbers */

  /* ---- the list at the side ---- */
  const note = t => el("p", "xnone", t), big = s => s[0].toUpperCase() + s.slice(1), sorted = () => chapters.some(c => c.folder), pages = c => { const [[a, b]] = c.where; return !a && b >= before() ? `${big(pageName(a))} to ${pageName(b)}` : "Pages " + c.where.map(([a, b]) => b > a ? `${pageNo(a)}\u2060–\u2060${pageNo(b)}` : pageNo(a)).join(" and ") };
  function contents() {
    if (!pdf) return [note("The chapters of your rulebook appear here once you have chosen the PDF.")]; if (!core) return [note("Opening your rulebook…")]; if (!chapters.length) return [note(core.error === "password" ? "The chapters of your rulebook appear here once it is open." : core.error ? "The chapters of this PDF can’t be read." : "This PDF has no list of its chapters.")];
    return chapters.filter(c => !c.folder || c.folder === S.folder).map((c, i) => Player.entry(c, { num: i + 1, on: c === chapters[at], open: open.has(c.n), small: c.loose && c.marks.length ? `${c.marks.length} places in the whole book` : c.where?.length > 1 || c.where?.[0][1] > c.from ? pages(c) : big(pageName(c.from)), tip: "Go to " + pageName(c.from), about: c.about, go: () => { if (open.has(c.n) && Book.on && Book.shown(c.from)) { open.delete(c.n); return Player.toc() } open.add(c.n); Player.visit(c); Player.toc() } }));
  }
  function handy() {         /* the last entry of Gameplay: the places one needs most often. Only for the core rulebook, or as long as there is no book: their numbers are printed in it */
    const first = c => c.s.map(s => s.w?.[0]?.[0]).find(Boolean), has = open.has("handy"), is = has === sorted(), d = Player.entry({ n: "handy", title: "Handy pages" }, { small: "Good places to start, and where is what", tip: is ? "Close this list" : "The pages you need most often", open: is, go: () => { has ? open.delete("handy") : open.add("handy"); Player.toc(); if (!is) { const e = T.querySelector("[data-p=handy]"); T.scrollTop += Math.min(e.getBoundingClientRect().top - T.getBoundingClientRect().top - 6, e.offsetHeight) } } }), n = d.querySelector(".n"); n.append(icon("star")); d.classList.add("handy"); if (!is) return d;
    const row = ([t, p]) => { const l = el("li"), b = el("button", "to", t); b.type = "button"; b.append(el("span", "p", String(p))); b.dataset.tip = "Go to page " + p; b.onclick = () => act.page(p); l.append(b); return l }, L = el("ol"); L.append(el("li", "head", "Good places to start"), ...START.map(row), el("li", "head", "Where is what"), ...(RULES?.ref || []).map(c => [c.t, first(c)]).filter(r => r[1]).sort((a, b) => a[1] - b[1]).map(row)); d.append(L); return d;
  }
  function list() {
    const top = T.scrollTop, other = !!core && !core.error && !!chapters.length && !sorted(); if (other) S.folder = G; for (const b of document.querySelectorAll("#which button[data-f]")) { if (b.dataset.f === L_) b.hidden = other; else b.textContent = other ? "Contents" : G; b.setAttribute("aria-selected", !S.ribs && b.dataset.f === S.folder) }         /* other: not the core rulebook */
    T.replaceChildren(...contents(), ...(S.folder === G && !other ? [handy()] : [])); T.scrollTop = top;
  }
  const inside = (c, n) => !c.loose && c.where.some(([a, b]) => n >= a && n <= b), chapter = n => chapters[at] && inside(chapters[at], n) ? at : chapters.findIndex(c => inside(c, n));         /* the number of the chapter page n belongs to, or -1. A page can belong to two: then it stays with the one that lies open */
  function here() {         /* another page lies open: the list opens the chapter it belongs to. busy: somebody is in the list with the mouse, then nothing may jump */
    if (!reading() || !Book.on) return; const i = chapter(sidePage());
    const busy = T.matches(":hover"); if (i !== at || stale && !busy) { const c = chapters[at = i]; stale = busy && !!c?.folder && c.folder !== S.folder; if (!busy) open.delete(auto); auto = ""; if (c && !open.has(c.n)) open.add(auto = c.n); if (!busy && c?.folder && c.folder !== S.folder) { S.folder = c.folder; keep() } list(); const d = T.querySelector(".part.on"); if (d && !busy) T.scrollTop = Math.max(0, d.offsetTop - T.offsetTop - 6) } lightUp(T);
  }
  const reading = () => !!core && !core.error && Book.src === core;

  /* ---- the search (search.js) ---- */
  async function search(q) {
    const s = core || await source(); if (!s || s.error) return { books: [], note: s?.error === "password" ? "Your rulebook has a password. Open it first, then you can search it here." : pdf ? "This PDF can’t be searched." : "Choose the PDF of your rulebook first. Then you can search it here." };
    const F = s.flat(); if (!F) return { books: [], unread: 1 }; const P = Text.hits(F, s.toc, q); return { books: P.length ? [{ b: { id: "", title: "Your rulebook" }, pages: P }] : [] };
  }

  return {
    blank, show, choose, again, list, here, search, readAll: () => source().then(s => s?.all?.()), use(o) { pdf = o || null }, setup(h) { Object.assign(act, h) }, ready: () => source().catch(() => null), get file() { return pdf?.file || "" }, get reading() { return reading() },
    title(n) { const c = chapters[chapter(n)]; return sectionAt(c?.marks, n)?.[1] || c?.title || "" }         /* the section page n belongs to */
  };
})();

/* The lists at the side: the chapters of a book, and the way to them. This part is called Player because in the shared code it is also the one that reads aloud. Nobody does that in this edition */
const Player = (() => {
  const act = { left() { }, extra: () => null, list() { } }, books = $("shelf");
  const title = (n, id = "") => id ? sectionAt(act.extra(id)?.marks, n)?.[1] || "" : Desk.title(n);         /* the section page n belongs to */
  function toc() { Desk.list(); act.list(); here() }
  function here() {         /* another page or another place lies open */
    Desk.here(); if (Book.on && Book.id) lightUp(books.querySelector(".glist")); const p = Book.on && pageName(Book.page(), Book.id); document.title = p ? `${p[0].toUpperCase()}${p.slice(1)} · ${Book.id ? More.title(Book.id) : "Rulebook"} – Game Night Desk` : "Game Night Desk";
  }
  function visit(c, m) { const n = m ? m[2] : c.from ?? 0; if (Book.on && !Book.shown(n)) act.left(); pick(c.book || "", n, m?.[1]); app(n, m) }
  const app = (n, m) => { Book.go(n); if (m) Book.land(n, () => { const q = Text.find(Book.words(n), m[1]); if (q) Book.find(n, ...q) }) };
  /* one chapter of the rulebook, or one expansion book. o: num, on (it lies open), open (its headings are shown), small (words below the name, or nothing), tip, about (a second line of the tip), go (what a click does) */
  function entry(c, o) {
    const d = el("div", "part"), b = el("button"); d.dataset.p = c.n; d.classList.toggle("on", !!o.on); b.type = "button"; b.append(el("span", "n", o.num ? String(o.num).padStart(2, "0") : ""), el("span", "t", c.title), el("span", "m", ""), o.small ? el("span", "a", o.small) : ""); b.dataset.tip = o.tip; if (o.about) b.dataset.more = o.about; b.setAttribute("aria-expanded", !!o.open); b.onclick = o.go; d.append(b); if (!o.open || !c.marks?.length) return d;
    const L = el("ol"); for (const m of c.marks) if (m[3] < 3) { const l = el("li", m[3] > 1 ? "l2" : ""), q = el("button", "to", m[1]); q.type = "button"; q.onclick = () => visit(c, m); l.dataset.n = m[2]; q.append(el("span", "p", pageNo(m[2], c.book))); q.dataset.tip = "Go to " + pageName(m[2], c.book); l.append(q); L.append(l) } d.append(L); return d;
  }
  document.querySelectorAll("#which button[data-f]").forEach(b => b.onclick = () => { S.folder = b.dataset.f; Ribs.show(false) });
  return silent({ playing: false, guest: false, cur: null, section: "", time: 0, place: null, on: -1, complete: () => true, has: () => false, page: () => Book.page(), setup(h) { Object.assign(act, h) }, title, toc, here, visit, entry });
})(), Phone = silent({});         /* and no phone: this edition is for computers */
