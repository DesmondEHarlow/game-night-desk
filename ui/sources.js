/* Where the pages of a book come from. The reader (book.js) asks a "source" for everything it needs, so all books feel the same in it:
     id            "" for the rulebook, else the id of the expansion book
     n             how many pages it has
     lead          how many of them lie alone at the front: 2 the cover and page 1 behind it, 1 only the cover, 0 none
     size(n)       [width, height] of a page, in any unit
     words(n)      what stands on it (text.js), null: not known
     name(n)       "page 5" or "the cover". num(n): what stands in the page box. find(text): the page somebody typed, or -1. of: the number of the last page
     look(dark, w) which pictures are the right ones now, as a word. w: how wide a page is on the screen, in its smallest points
     pic(n, look, w, h)  the picture: an <img>, or a <canvas> with .drawn (a promise), .done (true when it is drawn), .gone (true when it will never be drawn) and .why (what happened)
     and if it has them: night (false: there are no dark pages), slow (drawing takes time: wait until the window is calm) with kin(look, look) (only the size is another one), many() (so many of its pages stay in memory), sheet(n) and sheets(n) (a character sheet is printed there),
     save(p) (another page lies open), at (the page to begin with), share (and how much of it is above the window), mem (its pages, kept by the reader) */
"use strict";
const image = (src, alt) => { const i = new Image(); i.decoding = "async"; i.draggable = false; i.alt = alt; i.src = src; return i };
const typed = (t, n, book) => { t = t.trim().toLowerCase(); const v = /^\D{0,6}(\d{1,4})$/.exec(t); if (v) return clamp(pageAt(+v[1], book), 0, n - 1); for (let i = 0; i < Math.min(n, before(book)); i++) { const s = pageNo(i, book).toLowerCase(); if (t && (i ? s === t : s.startsWith(t))) return i } return -1 };         /* "187", "p. 187", "cover", "ii". n: so many pages has the book */

/* the section page n belongs to: the first heading on that page, or the last one before it. M: the headings: [second, title, page, level]. Not every list of contents is in the order of the pages */
const sectionAt = (M, n) => { let s = null; for (const m of M || []) if (m[2] <= n && m[3] < 3 && (!s || (m[2] === n ? s[2] < n : m[2] >= s[2]))) s = m; return s };

/* the list at the side shows the section of the book that lies open. For books that nobody reads aloud: else it shows what is being read.
   picked: the heading that was clicked last. It stays lit as long as its page is in the window, also when another heading stands above it */
let picked = null; const pick = (id, n, t) => { picked = { id, n, t } };
function sidePage() { if (picked?.id === Book.id) { if (Book.shown(picked.n)) { picked.seen = true; return picked.n } if (picked.seen) picked = null } return Book.page() }
function lightUp(T) {
  if (!T) return; const n = sidePage(), t = picked?.id === Book.id && picked.n === n && picked.t, on = l => +l.dataset.n === n, L = [...T.querySelectorAll(".part.on li[data-n]")], q = t && L.find(l => on(l) && l.firstChild.firstChild.textContent === t) || L.find(on) || L.reduce((a, l) => +l.dataset.n < n && (!a || +l.dataset.n >= +a.dataset.n) ? l : a, null), old = T.querySelector("li.now"); if (q === old) return; old?.classList.remove("now"); if (!q) return; q.classList.add("now");
  const r = q.getBoundingClientRect(), v = T.getBoundingClientRect(); if (v.height && (r.top < v.top + 30 || r.bottom > v.bottom - 20) && !T.matches(":hover")) T.scrollTop += r.top - v.top - v.height * .35;
}
