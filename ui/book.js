/* The rulebook. It is a PDF that belongs to the reader and stays where it is: this file only shows it and jumps to pages. Everything else in the app works without it.
   The numbers are those printed in the book. The cover has none, so page 1 is usually the second page of the PDF (S.off, can be changed in the settings). */
"use strict";
const silent = own => new Proxy(own, { get: (o, k) => k in o ? o[k] : () => null });         /* a part this edition does not have: it answers politely, so the shared code needs no special cases */
const BOOK = { pages: 458, parts: [] };
const Book = (() => {
  const B = $("book"), START = [["What a roleplaying game is", 22], ["Making a character", 41], ["Turns, dice and skill checks", 126], ["How a fight works", 168], ["For the Game Master", 387]];
  let pdf = null, now = 0, act = { changed() { }, link() { } };
  const at = () => `${pdf.url}#page=${now + (S.off ?? 1)}&navpanes=0&view=FitH`;
  function draw() {
    if (pdf) { const f = el("iframe", "xpdf"); f.title = "Your rulebook"; f.src = at(); return B.replaceChildren(f) }
    const d = el("div", "gempty"), b = btn("big", "Choose the PDF", null, choose); d.append(icon("book"), el("h2", "", "Your rulebook goes here"), el("p", "", "This app does not contain the book. If you own it as a PDF, choose it here. It opens in this place, and every page button in the app jumps to the right page. The file stays where it is."), b, el("p", "", "No PDF? Characters, dice, fights, tables, notes and music work without it.")); B.replaceChildren(d);
  }
  async function choose() { const f = await shell.pickBook(); if (!f) return; const r = await shell.useBook(f); if (r.error) return say(r.error); pdf = r.pdf; draw() }
  function list() {         /* the panel at the side: places worth knowing */
    const row = ([t, p]) => { const b = btn("jump", t, null, () => act.link(p)); b.append(el("small", "", "page " + p)); return b }, first = c => c.s.map(s => s.w?.[0]?.[0]).find(Boolean);
    $("toc").replaceChildren(el("h3", "", "Good places to start"), ...START.map(row), el("h3", "", "Where is what"), ...(RULES?.ref || []).map(c => [c.t, first(c)]).filter(r => r[1]).sort((a, b) => a[1] - b[1]).map(row));
  }
  return silent({
    use(o) { pdf = o || null }, choose, get file() { return pdf?.file || "" }, get count() { return BOOK.pages }, get two() { return false }, get first() { return now === 0 }, get end() { return now === BOOK.pages - 1 },
    page: () => now, pages: () => [now], shown: p => p === now, start(_, n, page, on) { now = clamp(page, 0, n - 1); Object.assign(act, on); list(); draw(); act.changed() },
    go(p) { now = clamp(p, 0, BOOK.pages - 1); draw(); act.changed(); return Promise.resolve() }, step(d) { return this.go(now + d) }
  });
})();
const INKS = ["#ffe45c", "#a9ec7b", "#94d2ff", "#ffa6d3", "#ffbd73"], Pop = silent({ open: false }), Player = silent({ playing: false, guest: false, cur: null, section: "", time: 0, place: null, complete: () => true, title: pageName }), Search = silent({ ask: () => Promise.resolve() }), Ribs = silent({}), Phone = silent({});
