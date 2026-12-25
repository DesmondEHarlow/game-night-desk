/* The expansion books: PDFs that belong to you. They stand apart from the rulebook, but open in the same reader (book.js), with the same tools and the same search (search.js).
   The program finds them by their names, or in a folder called “Expansion books” (main.js), or you add them by hand. The files stay where they are. Highlights and bookmarks are kept with your notes. The free books that can be downloaded get their proper names and are sorted into groups (data/books.js). */
"use strict";
const More = (() => {
  const V = $("moreView"), NAV = $("shelf"), ORDER = ["Rules", "For the Game Master", "Weapons and gear", "People and enemies", "Adventures", "Places", "Extras for the big books", "Lists", "My own books"], sources = new Map(), parts = new Map(), M = () => S.more ||= { id: "", at: {}, pg: {}, zoom: 1 };
  let all = [], cur = null, opened = new Set(), folded = false, looked = false, scanned = 0, ticket = 0, hooks = { opened() { }, left() { }, known() { } };         /* all: the books. cur: the one that was opened last. folded: its headings are hidden. opened: these groups are shown */
  const find = id => all.find(b => b.id === id), title = id => id ? find(id)?.title || "A book that is not here any more" : "Your rulebook";

  async function source(b) {         /* a book for the reader. Its words are read right after it was opened, so the search knows them */
    let s = sources.get(b.id); if (s) return s; s = await Pdf.source(b.id, () => shell.readPdf(b.path), { at: M().pg[b.id] || 0, save: p => { M().pg[b.id] = p; keep() }, links: { core: BOOK.pages } }); if (s.error) return s; setTimeout(() => s.all().catch(() => { }), 500); sources.set(b.id, s); return s;
  }
  function part(id) {         /* a book for the list at the side */
    const b = find(id), s = sources.get(id), old = parts.get(id); if (!b) return null; if (old && old.src === s) return old; const p = { n: "x:" + id, book: id, title: b.title, src: s, marks: s?.toc.map(([t, pg, lv]) => [0, t, pg, lv]) }; parts.set(id, p); return p;
  }

  /* ---- which books are there ---- */
  const named = b => { const [title, group] = window.BOOKS?.[b.id.replace("pdf:", "")] || []; return title ? { ...b, title, group } : b }, groups = () => ORDER.map(g => [g, all.filter(b => (ORDER.includes(b.group) ? b.group : "My own books") === g)]).filter(g => g[1].length);
  async function look(scan) {         /* the program looks for them at the start, when somebody opens this place, and when a book was added */
    const old = JSON.stringify(all); if (shell.moreBooks && (scan || !scanned)) { scanned = Date.now(); all = await shell.moreBooks([], []).then(L => L.map(named).sort((a, b) => a.title.localeCompare(b.title)), () => all) }
    const first = !looked; looked = true; if (JSON.stringify(all) === old && !first) return; setTimeout(() => hooks.known()); if (cur && !find(cur.id)) cur = null; if (S.mode !== "more") return; if (cur) Player.toc(); else open();         /* first: nothing found is news too, the page says "looking" until then */
  }
  async function add() { const f = await shell.addMore(); if (!f) return; await look(true); const b = all.find(b => b.path === f); if (!b) return say("A book with this name is on the list already."); if (S.mode === "more") show(b.id) }

  /* ---- the list on the left ---- */
  function draw() {
    const top = NAV.querySelector(".glist")?.scrollTop || 0, G = groups(), one = G.length === 1, L = el("div", one ? "glist one" : "glist");         /* one: there is only one group, then it needs no name */
    for (const [g, K] of G) {
      const on = one || opened.has(g), t = btn("xgroup", g, on ? "down" : "right", () => { on ? opened.delete(g) : opened.add(g); Player.toc() }); t.setAttribute("aria-expanded", on); t.append(el("output", "", K.length)); if (!one) L.append(t); if (on) for (const b of K) L.append(row(b));
    }
    if (!all.length) L.append(el("p", "xnone", looked ? "No expansion books here yet." : "Looking for expansion books…")); if (shell.addMore) { const a = btn("newrow", "Add a book you own", "plus", add); a.dataset.tip = "Choose a PDF. It opens here like all the others"; L.append(a) } NAV.replaceChildren(L); L.scrollTop = top; $("wBooks").setAttribute("aria-selected", !S.ribs);
  }
  function row(b) {
    const p = part(b.id), is = cur?.id === b.id, n = p.src?.n, many = p.marks?.length > 1, d = Player.entry(p, { on: is, open: is && !folded && many, small: n && n + (n === 1 ? " page" : " pages"), tip: is ? "Go to page 1" : "Open this book", go: () => { if (!is) { hooks.left(); return show(b.id) } if (!folded && many && Book.shown(0)) { folded = true; return Player.toc() } folded = false; if (More.reading) Player.visit(p); Player.toc() } });
    d.dataset.id = b.id; if (is) d.append(off(b)); return d;
  }
  function off(b) {
    const d = el("div", "xacts"), x = btn("btn", "Take it off the list", "x", async () => { x.disabled = true; await shell.hideMore(b.path); await look(true); say(`“${b.title}” is off the list. The file itself was not touched.`) }); d.append(x); return d;
  }

  /* ---- opening one ---- */
  function open(id, p) {         /* this one, or the one that was open the last time, or the first */
    const b = find(id || M().id) || groups()[0]?.[1][0]; if (b) return show(b.id, p); const d = el("div", "gempty"); d.append(icon("book"), el("h2", "", looked ? "No expansion books found" : "Looking for expansion books…")); if (looked) d.append(el("p", "", shell.addMore ? "Put the PDFs into a folder called “Expansion books” on your desktop, or press “Add a book you own”." : "This works only in the program, not in a browser.")); V.replaceChildren(d); hooks.opened(); Player.toc(); return Promise.resolve(false);
  }
  async function show(id, p) {
    const b = find(id); if (!b) return false; const my = ++ticket, here = () => my === ticket && S.mode === "more"; cur = b; M().id = id; folded = false; opened.add(groups().find(g => g[1].includes(b))?.[0]); keep(); Player.toc();
    let s = sources.get(id); if (!s) { const wait = setTimeout(() => { if (here()) { hooks.opened(); V.replaceChildren(el("p", "xnone", `Opening “${b.title}”…`)) } }, 250); s = await source(b).catch(() => ({ error: "engine" })); clearTimeout(wait); if (!here()) return false }
    if (s.error) { hooks.opened(); V.replaceChildren(Pdf.instead(s.error, { id, name: `“${b.title}”`, url: b.url, go: () => here() && show(id, p) })); return false }
    V.replaceChildren(); Book.open(s, p); hooks.opened(); Player.toc(); NAV.querySelector(".part.on")?.scrollIntoView({ block: "nearest" }); return true;
  }

  /* ---- the search: every book, every page (Text.hits) ---- */
  async function search(q) {
    const W = Text.low(q).trim().split(/\s+/).filter(Boolean), R = []; let unread = 0;
    for (const b of all) { const s = sources.get(b.id), T = s?.flat() || null, name = Text.low(b.title), fits = W.every(x => Text.word(name, x) >= 0), P = T ? Text.hits(T, s.toc, q) : []; if (!T) unread++; if (fits || P.length) R.push({ b, name: fits, best: Math.max(0, ...P.map(p => p.v || +p.exact)), pages: P }) }
    R.sort((x, y) => y.name - x.name || y.best - x.best || y.pages.length - x.pages.length); return { books: R, unread };
  }
  async function readAll() { for (const b of all) { const s = await source(b).catch(() => null); if (s && !s.error) await s.all().catch(() => { }) } }         /* the words of all books: only when somebody searches */

  return {
    setup(h) { Object.assign(hooks, h); $("wBooks").onclick = () => Ribs.show(false); look() }, open(id, p) { const r = open(id, p); if (looked && Date.now() - scanned > 60000) look(true); return r }, draw: () => S.mode === "more" && draw(), show, look, add, groups, part, title, search, readAll, find,
    get books() { return all }, get cur() { return cur }, get reading() { return !!cur && Book.id === cur.id }
  };
})();
