/* The search in the left panel: every page of your rulebook, or in the place DLC of all expansion books, for these words. Pages with the words in a heading come first (Text.hits). A number opens that page.
   Every place keeps its own question: scope() switches. */
"use strict";
const Search = (() => {
  const Q = $("q"), H = $("hits"), X = $("qx"), TRY = $("tries"), low = Text.low, typed = () => Q.value.replace(/\s+/g, " ").trim();
  const ASK = ["critical injury", "autofire", "facedown", "netrunner"];
  let act = { go() { }, book: () => "", title: () => "" }, where = "", turn = 0, timer = 0, shown = "";
  const kept = { "": "", more: "" }, SAY = { "": ["Search your rulebook", "Search your rulebook, or type a page number"], more: ["Search all expansion books", "Search all expansion books, or type a page number"] };         /* where: "" the rulebook, "more" the expansion books */
  function scope(v) { if (v === where) return; kept[where] = Q.value; where = v; Q.value = kept[v]; Q.placeholder = SAY[v][0]; Q.setAttribute("aria-label", SAY[v][1]); shown = ""; H.replaceChildren(); clearTimeout(timer); grow(); search() }

  /* ---- what is shown ---- */
  const marked = x => { const s = el("span", "x"); for (const [t, m] of x) if (t) s.append(m ? el("mark", "", t) : t); return s }, head = t => H.append(el("h3", "", t));
  function row(o) {         /* one result: a click opens the page and shows the words on it */
    const d = el("div", "hitrow"), b = el("button", "hit"), l = el("span", "l"); b.type = "button"; l.append(o.t ? el("b", "", o.t) : el("small", "", o.up), el("span", "p", pageName(o.p, o.id))); b.append(l); if (o.x) b.append(marked(o.x));
    b.onclick = () => { H.querySelector(".hitrow.at")?.classList.remove("at"); d.classList.add("at"); remember(); act.go(o.p, o.at, o.id) }; d.append(b); (o.to || H).append(d);
  }
  /* the books, the best ones first, each with the pages that fit */
  const more = new Set();         /* books of which all pages are shown */
  function drawMore(q, r) {
    H.dataset.q = q; H.replaceChildren(); H.scrollTop = 0; if (q !== shown) more.clear(); shown = q; const n = Book.on && /^(?:p(?:age|g|\.)?\s*)?\d{1,3}$/i.test(q) ? Book.src.find(q) : -1; if (n >= 0) { head("Go to"); row({ id: Book.id, t: act.book(Book.id), p: n }) }
    if (!r) return H.append(el("p", "", q.length < 2 ? "Keep typing…" : "Looking…")); let left = 400;
    for (const { b, pages: P } of r.books) {
      const d = el("div", "bookhits"), h = btn("bk", b.title, "book", () => { remember(); act.go(P[0]?.n || 0, P[0] && { t: P[0].w }, b.id) }); if (P.length) h.append(el("output", "", P.length)); d.append(h); H.append(d); const all = more.has(b.id), few = Math.min(P.length, left, all ? 200 : r.books.length < 3 ? 12 : 3); left -= few;
      for (const p of P.slice(0, few)) { const i = Math.max(0, p.i), a = Math.max(0, p.t.lastIndexOf(" ", Math.max(0, i - 34)) + 1), z = i + p.w.length, e = p.t.indexOf(" ", z + 50); row({ id: b.id, p: p.n, to: d, up: act.title(p.n, b.id), t: p.head || "", at: p.head ? { t: p.head, or: p.w } : { t: p.w }, x: [[(a ? "…" : "") + p.t.slice(a, i), 0], [p.w, 1], [p.t.slice(z, e < 0 ? undefined : e) + (e < 0 ? "" : "…"), 0]] }) }
      if (P.length > few && !all) d.append(btn("lnk more", `Show all ${P.length}`, null, () => { more.add(b.id); const y = H.scrollTop; drawMore(q, r); H.scrollTop = y })); if (left <= 0) { H.append(el("p", "", "There is more. Add another word to find less.")); break }
    } if (!r.books.length && n < 0) H.append(el("p", "", r.note || (where ? "Not in any expansion book. Try another word, or fewer." : "Not in this book. Try another word, or fewer."))); if (r.unread) H.append(el("p", "", r.unread === 1 ? "Still reading a PDF…" : `Still reading ${r.unread} PDFs…`));
  }
  function remember() { const q = shown; if (where || q.length < 3 || /^\D{0,5}\d+$/.test(q)) return; S.asked = [q, ...(S.asked || []).filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 5); keep() }

  /* ---- typing ---- */
  function search() {
    const q = typed(), on = q.length > 0, my = ++turn; X.hidden = !on; H.hidden = !on; $("toc").hidden = $("shelf").hidden = $("which").hidden = on; tries(); if (!on) { H.replaceChildren(); shown = ""; return Promise.resolve() }
    if (q.length < 2 && !/\d/.test(q)) { drawMore(q); return Promise.resolve() } const by = where ? More : act.own;
    return by.search(q).then(r => { if (my !== turn) return; drawMore(q, r); if (r.unread) by.readAll().then(() => { if (my === turn) by.search(q).then(r => { if (my === turn) drawMore(q, { ...r, unread: 0 }) }) }) });         /* unread: some PDFs are still being read. Then it looks once more */
  }
  function tries() {         /* the box is empty: what was asked before, and examples */
    const on = !where && document.activeElement === Q && !typed(); if (on === !TRY.hidden) return; TRY.hidden = !on; if (!on) return; TRY.replaceChildren(); const old = S.asked || [], put = (t, L) => { TRY.append(el("h3", "", t)); for (const q of L) TRY.append(btn("", q, "find", () => { Q.value = q; grow(); Q.focus(); search() })) }; if (old.length) put("You searched", old); const more = ASK.filter(q => !old.some(x => x.toLowerCase() === q.toLowerCase())).slice(0, old.length ? Math.max(1, 4 - old.length) : 4); if (more.length) put("For example", more);
  }
  const grow = () => { Q.style.height = "0"; Q.style.height = Math.min(Q.scrollHeight, 116) + "px" }, clear = () => { Q.value = ""; grow(); clearTimeout(timer); search() };
  Q.oninput = () => { if (/\n/.test(Q.value)) Q.value = Q.value.replace(/\s*\n\s*/g, " "); grow(); clearTimeout(timer); if (!typed()) return void search(); X.hidden = false; tries(); timer = setTimeout(search, 110) };
  Q.onkeydown = e => {
    e.stopPropagation(); if (e.key === "Escape") { e.preventDefault(); typed() ? clear() : Q.blur() } if (e.key === "ArrowDown" && Q.value.slice(Q.selectionStart).trim() === "" || e.key === "Tab" && !e.shiftKey && H.querySelector(".hit") && !H.hidden) { const b = TRY.hidden ? H.querySelector(".hit") : TRY.querySelector("button"); if (b) { e.preventDefault(); b.focus() } }
    if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); clearTimeout(timer); if (typed()) search().then(() => { const b = H.querySelector(".hit"); if (b) { b.click(); Q.blur() } }) }
  };
  Q.onfocus = tries; Q.onblur = () => setTimeout(tries, 150); X.onclick = () => { clear(); Q.focus() }; TRY.onpointerdown = e => e.preventDefault();
  for (const box of [H, TRY]) box.onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (e.key === "Escape") { e.stopPropagation(); Q.focus(); return } if (!d) return; e.preventDefault(); e.stopPropagation(); const A = [...box.querySelectorAll(box === H ? ".hit" : "button")], x = A[A.indexOf(document.activeElement) + d]; x ? x.focus() : d < 0 && Q.focus() };

  return { setup(handlers) { Object.assign(act, handlers) }, focus() { Q.focus(); Q.select() }, ask(q) { Q.value = q; grow(); return search() }, scope, get where() { return where }, get question() { return where ? kept[""] : Q.value } };         /* question: what stands in the box of the rulebook */
})();
