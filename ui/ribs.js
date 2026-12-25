/* Bookmarks: a ribbon at the top of a page. They are kept with the notes: Notes.data.ribs = [{ id, p: page, n: own name, s: the section, at }].
   Those in the expansion books are in Notes.data.more.ribs, with k: the id of the book. The list shows the ones of the rulebook, or in the place DLC those of all expansion books.
   on(page) finds one in the book that lies open; toggle() is for the button and the key: the page under the mouse, else the page on the left. */
"use strict";
const Ribs = (() => {
  const R = $("ribs"), head = el("button", "newrow"), rows = el("div"); let hooks = { go() { } }, over = null, naming = null, shown = null; head.type = "button"; R.append(head, rows);
  const all = () => Book.id ? Notes.data.more.ribs : Notes.data.ribs, on = p => all().find(b => b.p === p && (b.k || "") === Book.id), big = t => t[0].toUpperCase() + t.slice(1), page = b => pageName(b.p, b.k), title = b => b.n || b.s || Player.title(b.p, b.k || "") || big(page(b));
  const target = () => { const P = Book.pages(); return over != null && P.includes(over) ? over : P.includes(Player.on) ? Player.on : Book.page() }, mine = b => (b.k || "") === Book.id;
  function changed(b) { (b.k ? Notes.data.more : Notes.data).ribs.sort((a, b) => a.p - b.p); Notes.touch(); if (mine(b)) Book.paint(b.p); ui() }
  function add(p) {
    const b = { id: uid(), ...(Book.id ? { k: Book.id } : {}), p, n: "", s: Player.title(p, Book.id), at: Date.now() }; if (Player.on === p) { const l = Player.line(Player.cur, Player.time); b.s = Player.section || b.s; if (l && l[1] === p && l.length > 5) b.l = l.slice(2, 6) }
    all().push(b); changed(b); say(`${big(page(b))} has a bookmark now`, "Give it a name", () => rename(b)); return b;
  }
  function remove(b) { const L = (b.k ? Notes.data.more : Notes.data).ribs, i = L.indexOf(b); if (i < 0) return; L.splice(i, 1); changed(b); say(b.n ? `Bookmark “${b.n}” removed` : `Bookmark on ${page(b)} removed`, "Undo", () => { if (!L.some(q => q.p === b.p && q.k === b.k)) L.push(b); changed(b) }) }
  function toggle(p = target()) { const b = on(p); return b ? remove(b) : add(p) }
  const go = b => hooks.go(b.p, b.l && { boxes: [b.p, ...b.l] }, b.k), listen = async b => { const p = go(b); if (!mine(b)) await p; if (!mine(b)) return; if (!b.l || !Player.fromSpot(b.p, b.l[0] + 3, (b.l[1] + b.l[3]) / 2)) Player.fromPage(b.p) };
  function rename(b) { if (!all().includes(b)) return; naming = b; if (!S.side) $("bSide").click(); show(true); const e = rows.querySelector("input"); if (e) { e.scrollIntoView({ block: "nearest" }); e.focus(); e.select() } }

  /* ---- the list ---- */
  function show(yes) { S.ribs = yes; keep(); $("side").classList.toggle("ribs", yes); if (!yes) naming = null; shown = null; ui(); Player.toc(true) }
  function row(b) {
    const d = el("div", "ribrow"); if (naming === b) {         /* its name is being typed. Only this row is drawn anew afterwards, so that a click on another one still counts */
      const i = el("input"); let done = false; i.value = b.n; i.placeholder = b.s || "Name of the bookmark"; i.maxLength = 80; i.setAttribute("aria-label", "Name of the bookmark"); const end = ok => { if (done) return; done = true; if (naming === b) naming = null; const v = i.value.trim(); if (ok && v !== b.n) { b.n = v; Notes.touch(); if (mine(b)) Book.paint(b.p) } d.replaceWith(row(b)) }; i.onkeydown = k => { k.stopPropagation(); if (k.key === "Enter") end(true); if (k.key === "Escape") end(false) }; i.onblur = () => end(true); d.append(icon("rib"), i); return d;
    }
    const t = el("div", "tx"), g = btn("to", "", null, () => go(b)), act = (i, tip, f) => { const x = btn("ib", "", i, f); x.dataset.tip = tip; x.setAttribute("aria-label", `${tip}: ${title(b)}`); return x }; t.append(el("b", "", title(b)), el("small", "", [big(page(b)), b.n && (b.s || Player.title(b.p, b.k || ""))].filter(Boolean).join(" · "))); g.append(icon("rib"), t); g.dataset.tip = "Go to " + page(b);
    d.append(g); if (Player.has(b.k || "")) d.append(act("play", "Read from here", () => listen(b))); d.append(act("pen", "Give it a name", () => rename(b)), act("bin", "Remove", () => remove(b))); return d;
  }
  function ui() {         /* the button above, the third tab and the list */
    const p = target(), b = on(p), B = $("bRib"), n = all().length, pageName = n => Book.name(n); B.setAttribute("aria-pressed", !!b); B.dataset.tip = b ? `Remove the bookmark on ${pageName(p)}` : `Bookmark for ${pageName(p)}`; B.setAttribute("aria-label", B.dataset.tip); $("wRibs").setAttribute("aria-selected", !!S.ribs); $("wRibsN").textContent = n || ""; if (!S.ribs) return;
    head.replaceChildren(icon(b ? "rib" : "plus"), b ? `${big(pageName(p))} has a bookmark` : `Bookmark for ${pageName(p)}`); head.disabled = !!b; const a = document.activeElement, k = Book.id + all().map(q => q.id + q.n).join("\n"); if (k === shown && !naming || naming && a?.tagName === "INPUT" && rows.contains(a)) return;
    shown = k; const top = R.scrollTop; if (n && !Book.id) rows.replaceChildren(...all().map(row)); else if (n) { const K = [...new Set(all().map(b => b.k))].sort((a, b) => (a !== Book.id) - (b !== Book.id) || hooks.book(a).localeCompare(hooks.book(b))); rows.replaceChildren(...K.flatMap(k => [el("h3", "", hooks.book(k)), ...all().filter(b => b.k === k).map(row)])) } else { const e = el("div", "none"); e.append("No bookmarks yet.", el("br"), el("br"), el("b", "", "To set one: "), (PHONE ? "tap the ribbon at the top of the screen." : "click the ribbon at the top corner of a page, or press B.")); rows.replaceChildren(e) } R.scrollTop = top;
  }
  function setup(h) { hooks = h; head.onclick = () => toggle(); $("bRib").onclick = () => toggle(); $("wRibs").onclick = () => show(true); $("side").classList.toggle("ribs", !!S.ribs); const look = n => { if (n !== over) { over = n; ui() } }; $("book").addEventListener("pointermove", e => { if (!e.buttons) look(e.target.closest(".page")?.n ?? null) }); $("view").addEventListener("pointerleave", e => { if (!e.relatedTarget?.closest?.("#tools")) look(null) }); $("tools").addEventListener("pointerleave", e => { if (!e.relatedTarget?.closest?.("#view")) look(null) }); ui() }
  return { setup, on, toggle, go, listen, rename, show, ui, title, target };
})();
