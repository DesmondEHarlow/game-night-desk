/* The rulebook, and the lists at the side. The rulebook is a PDF that belongs to you and stays where it is. It opens in the same reader as your expansion books (book.js), and everything else in the app works without it.
   Inside the app pages are counted from 0. The numbers you see are those printed in the book: how many pages of the file come before page 1, the app finds out by itself (S.before). S.off: set by hand in the settings. */
"use strict";
const silent = own => new Proxy(own, { get: (o, k) => k in o ? o[k] : () => null });         /* a part this edition does not have: it answers politely, so the shared code needs no special cases */
const BOOK = { pages: 458 };

const Desk = (() => {
  const V = $("moreView"), T = $("toc"), open = new Set(), START = [["What a roleplaying game is", 22], ["Making a character", 41], ["Turns, dice and skill checks", 126], ["How a fight works", 168], ["For the Game Master", 387]];
  let pdf = null, core = null, opening = null, chapters = [], at = -1, auto = "", ticket = 0, want = null, act = { opened() { }, page() { } };         /* core: the rulebook for the reader. at: the number of the chapter that lies open, auto: it was opened by the app. want: the printed number of the page somebody asked for before there was a book */
  const blank = { id: "", n: 1, lead: 0, at: 0, save() { }, size: () => [612, 792], words: () => null, name: n => pageName(n), num: n => pageNo(n), find: () => -1, of: "", look: () => "", pic() { const c = el("canvas"); c.done = true; c.drawn = Promise.resolve(); return c } };         /* what the reader gets as long as there is no book */

  /* ---- the PDF ---- */
  function source() {
    if (!pdf || !shell.readPdf) return Promise.resolve(null); return opening ||= Pdf.source("", () => shell.readPdf(pdf.path), { at: S.page, save: p => S.page = p }).then(s => { core = s; chapters = s.error ? [] : cut(s); at = -1; if (!s.error) setTimeout(() => s.all().catch(() => { }), 500); keep(); Player.toc(); Notes.known(); return s });
  }
  function cut(s) {         /* the contents of the PDF, in chapters. Some files have the name of the book as the only heading above all others */
    const L = s.toc, lv = [1, 2, 3].find(v => L.filter(t => t[2] === v).length > 1) || 1, C = []; for (const [t, p, l] of L) if (l <= lv) C.push({ n: "c" + C.length, title: t, from: p, marks: [] }); else C[C.length - 1]?.marks.push([0, t, p, l - lv]);
    const way = C.map((c, i) => { let b = null; for (let j = 0; j < i; j++) if (C[j].from <= c.from && (!b || C[j].best.n > b.n)) b = C[j].best; return c.best = { n: (b?.n || 0) + 1, c, b } }); let e = way.reduce((a, w) => !a || w.n > a.n ? w : a, null); C.forEach(c => c.loose = true); for (; e; e = e.b) e.c.loose = false;         /* loose: a chapter that does not stand where its page is. Some books collect pages from everywhere at the end, like all the advertisements */
    const L2 = C.filter(c => !c.loose); L2.forEach((c, i) => c.to = Math.max(c.from, (L2[i + 1]?.from ?? s.n) - 1)); return C;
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
  const note = t => el("p", "xnone", t), row = ([t, p]) => { const b = btn("jump", t, null, () => act.page(p)); b.append(el("small", "", "page " + p)); return b }, big = s => s[0].toUpperCase() + s.slice(1);
  function contents() {
    if (!pdf) return [note("The chapters of your rulebook appear here once you have chosen the PDF.")]; if (!core) return [note("Opening your rulebook…")]; if (!chapters.length) return [note(core.error === "password" ? "The chapters of your rulebook appear here once it is open." : core.error ? "The chapters of this PDF can’t be read." : "This PDF has no list of its chapters. “Handy pages” has the places you need most often.")];
    return chapters.map((c, i) => Player.entry(c, { num: i + 1, on: i === at, open: open.has(c.n), small: c.loose && c.marks.length ? `${c.marks.length} places in the whole book` : c.to > c.from ? (c.from < before() && c.to >= before() ? "Up to page " + pageNo(c.to) : `Pages ${pageNo(c.from)}\u2060–\u2060${pageNo(c.to)}`) : big(pageName(c.from)), tip: "Go to " + pageName(c.from), go: () => { if (open.has(c.n) && Book.on && Book.shown(c.from)) { open.delete(c.n); return Player.toc() } open.add(c.n); Player.visit(c); Player.toc() } }));
  }
  function handy() { const first = c => c.s.map(s => s.w?.[0]?.[0]).find(Boolean); return [el("h3", "", "Good places to start"), ...START.map(row), el("h3", "", "Where is what"), ...(RULES?.ref || []).map(c => [c.t, first(c)]).filter(r => r[1]).sort((a, b) => a[1] - b[1]).map(row)] }
  function list() { const top = T.scrollTop; T.replaceChildren(...(S.folder === "Handy" ? handy() : contents())); T.scrollTop = top }
  const chapter = n => chapters.reduce((a, c, k) => c.from <= n && !c.loose ? k : a, -1);         /* the number of the chapter page n belongs to, or -1 */
  function here() {         /* another page lies open: the list opens the chapter it belongs to. busy: somebody is in the list with the mouse, then nothing may jump */
    if (!reading() || !Book.on) return; const i = chapter(sidePage());
    if (i !== at) { const c = chapters[at = i], busy = T.matches(":hover"); if (!busy) open.delete(auto); auto = ""; if (c && !open.has(c.n)) open.add(auto = c.n); if (S.folder !== "Handy") { list(); const d = T.querySelector(".part.on"); if (d && !busy) T.scrollTop = Math.max(0, d.offsetTop - T.offsetTop - 6) } } if (S.folder !== "Handy") lightUp(T);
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
  function toc() { document.querySelectorAll("#which button[data-f]").forEach(b => b.setAttribute("aria-selected", !S.ribs && b.dataset.f === S.folder)); Desk.list(); act.list(); here() }
  function here() {         /* another page or another place lies open */
    Desk.here(); if (Book.on && Book.id) lightUp(books.querySelector(".glist")); const p = Book.on && pageName(Book.page(), Book.id); document.title = p ? `${p[0].toUpperCase()}${p.slice(1)} · ${Book.id ? More.title(Book.id) : "Rulebook"} – Game Night Desk` : "Game Night Desk";
  }
  function visit(c, m) { const n = m ? m[2] : c.from ?? 0; if (Book.on && !Book.shown(n)) act.left(); pick(c.book || "", n, m?.[1]); app(n, m) }
  const app = (n, m) => { Book.go(n); if (m) Book.land(n, () => { const q = Text.find(Book.words(n), m[1]); if (q) Book.find(n, ...q) }) };
  /* one chapter of the rulebook, or one expansion book. o: num, on (it lies open), open (its headings are shown), small (words below the name, or nothing), tip, go (what a click does) */
  function entry(c, o) {
    const d = el("div", "part"), b = el("button"); d.dataset.p = c.n; d.classList.toggle("on", !!o.on); b.type = "button"; b.append(el("span", "n", o.num ? String(o.num).padStart(2, "0") : ""), el("span", "t", c.title), el("span", "m", ""), o.small ? el("span", "a", o.small) : ""); b.dataset.tip = o.tip; b.setAttribute("aria-expanded", !!o.open); b.onclick = o.go; d.append(b); if (!o.open || !c.marks?.length) return d;
    const L = el("ol"); for (const m of c.marks) if (m[3] < 3) { const l = el("li", m[3] > 1 ? "l2" : ""), q = el("button", "to", m[1]); q.type = "button"; q.onclick = () => visit(c, m); l.dataset.n = m[2]; q.append(el("span", "p", pageNo(m[2], c.book))); q.dataset.tip = "Go to " + pageName(m[2], c.book); l.append(q); L.append(l) } d.append(L); return d;
  }
  document.querySelectorAll("#which button[data-f]").forEach(b => b.onclick = () => { S.folder = b.dataset.f; Ribs.show(false) });
  return silent({ playing: false, guest: false, cur: null, section: "", time: 0, place: null, on: -1, complete: () => true, has: () => false, page: () => Book.page(), setup(h) { Object.assign(act, h) }, title, toc, here, visit, entry });
})(), Phone = silent({});         /* and no phone: this edition is for computers */
