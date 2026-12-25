/* PDFs from this computer in the same reader as all other books. The PDF engine (PDFium, pdfwork.js) works beside the page, in a worker, so that nothing stutters while it draws.
   Pdf.source(id, load, o) gives a source for the reader (sources.js says what that is), or { error: "password", "guarded" (a copy protection that only other programs know), "damaged", "file" or "engine" }.
     Pdf.instead(error, o) is what stands in its place then: a field for the password, or what is wrong.
     load(): brings the file, as bytes. o: { at, save: as in sources.js, links: what Text.refs() needs, ready(): its words are known now }
   A source has two things more: toc, the contents from the PDF: [[title, page, level]], and all(), a promise: every page was read. flat() has the text to search in then. */
"use strict";
const Pdf = (() => {
  const TALL = 3400, ROOM = [90e6, 200e6, 420e6], LATE = 90000;         /* TALL: a page is never drawn higher than this. ROOM: so many bytes of drawn pages stay in memory, by level. LATE: an engine that says nothing for so long hangs */
  let W = null, run = 0, begun = null, count = 0, now = null, burst = 0, last = 0, watch = 0; const line = [], open = [], keys = new Map();         /* keys: the passwords somebody has typed, by book. They are never written down, and gone when the app is closed. run: the engine was started so many times. now: the wish it works on. line: the others, the most urgent one first. open: the books it holds */
  function start() {
    return begun ||= (async () => {
      const q = await shell.engine?.(); if (!q) throw new Error("engine"); const w = new Worker(URL.createObjectURL(new Blob([`function engine(Module){${q.engine}\n}\n${q.text}\n${q.work}`], { type: "text/javascript" })));
      await new Promise((ok, no) => { w.onerror = e => { e.preventDefault(); no(new Error("engine")) }; w.onmessage = e => e.data.ready ? ok() : no(new Error("engine")); w.postMessage({ wasm: q.wasm.buffer }, [q.wasm.buffer]) });
      w.onmessage = e => { const m = e.data; if (m.gone) return stop(); clearTimeout(watch); const t = now; now = null; if (t) m.error ? t.no(new Error(m.error)) : t.ok(m.r); next() }; w.onerror = e => { e.preventDefault(); stop() }; W = w; run++;
    })().catch(e => { begun = null; throw e });
  }
  function stop(late) { clearTimeout(watch); W?.terminate(); W = null; begun = null; open.length = 0; const t = now, all = line.splice(0); now = null; t?.no(new Error(late ? "slow" : "gone")); for (const q of all) q.no(new Error("gone")) }         /* it broke down, or hangs. The next wish starts it again */
  function ask(what, { rank = 0, fresh, move = [] } = {}) { return new Promise((ok, no) => { const t = { k: ++count, what, rank, fresh, move, ok, no }; let i = line.length; while (i && line[i - 1].rank > rank) i--; line.splice(i, 0, t); next() }) }
  function next() { while (!now && W && line.length) { const t = line.shift(); if (t.fresh && !t.fresh()) { t.ok(null); continue } now = t; watch = setTimeout(stop, LATE, true); W.postMessage({ k: t.k, ask: t.what }, t.move) } }

  async function source(id, load, o = {}) {
    let doc = 0, known = -1, size = 0, opening = null; const again = f => async (...a) => { for (let n = 0; ; n++) try { await begin(); return await f(...a) } catch (e) { if (!/^(gone|closed)$/.test(e.message) || n > 1) throw e } };         /* closed: other books were opened meanwhile, and the engine had no room for this one any more */
    function begin() {         /* the engine has this book open. Only a few at a time: the others are opened again when they are needed */
      const i = open.indexOf(book); if (doc && known === run && W) { if (i >= 0) open.push(open.splice(i, 1)[0]); return Promise.resolve(null) }
      return opening ||= (async () => { await start(); const b = await load(); if (!b || !b.length) throw new Error("file"); size = b.length; const r = await ask(["open", b, keys.get(id)], { rank: -9e9, move: [b.buffer] }); if (r.error) throw new Error(r.error); doc = r.doc; known = run; open.push(book); while (open.length > 1 && (open.length > 4 || open.reduce((a, q) => a + q.size, 0) > 5e8)) { const q = open.shift(); ask(["close", q.doc], { rank: -8e9 }).catch(() => { }); q.shut() } return r })().finally(() => opening = null);
    }
    const book = { get doc() { return doc }, get size() { return size }, shut() { doc = 0 } }; let r; try { r = await begin() } catch (e) { return { error: /^(password|guarded|damaged|file|engine)$/.test(e.message) ? e.message : "engine" } }
    const n = r.n, at = v => { const i = pageAt(v, id); return v > 0 && i >= 0 && i < n ? i : -1 }, draw = again((p, w, h, dark, rank, fresh) => ask(["draw", doc, p, w, h, dark], { rank, fresh })); let T = null, reading = null, flat = null, want = "";
    if (r.pre == null || r.pre === (id ? 0 : 1)) delete S.before?.[id]; else (S.before ||= {})[id] = r.pre;         /* so many pages before page 1 */
    const s = {
      id, n, get lead() { const b = before(id); return n < 3 ? 0 : b % 2 === 0 ? 1 : b > 0 ? 2 : 0 }, at: clamp(o.at || 0, 0, n - 1), save: o.save, toc: r.toc, size: p => r.sizes[p], words(p) { const w = T?.[p]; return w ? Text.refs(w, { pages: n, at, core: 0, ...o.links }) : null },
      name: p => pageName(p, id), num: p => pageNo(p, id), find: t => typed(t, n, id), get of() { return pageNo(n - 1, id) },
      look: (dark, w) => (dark ? "d" : "l") + Math.round(w), slow: true, kin: (a, b) => a[0] === b[0], many: () => { const w = +want.slice(1) || 900; return clamp(Math.floor(ROOM[S.lv] / (w * w * 1.3 * 4)), 4, 26) },
      pic(p, look, w, h) {
        const c = el("canvas"), k = Math.min(1, TALL / Math.max(w, h)), t = performance.now(); want = look; if (t - last > 40) burst++; last = t; c.setAttribute("role", "img"); c.setAttribute("aria-label", s.name(p)); c.done = c.gone = false;         /* what is wanted later goes first: somebody has moved on. gone: this one will never be drawn. Something else was wanted, or it went wrong (why) */
        c.drawn = draw(p, Math.round(w * k), Math.round(h * k), look[0] === "d", ++count - burst * 1e5, () => want === look).then(b => {
          if (!b) return c.gone = true; c.width = b.width; c.height = b.height; const x = c.getContext("2d", { alpha: false, willReadFrequently: true }); x?.drawImage(b, 0, 0); b.close();         /* willReadFrequently: it stays in normal memory. On the graphics card it is gone as soon as the driver starts again, and nobody says so */
          c.done = x?.getImageData(c.width >> 1, c.height >> 1, 1, 1).data[3] === 255; if (!c.done) { c.gone = true; c.why = "no memory" }         /* without room for it nothing is drawn, without a word */
        }).catch(e => { c.gone = true; c.why = e.message }); return c;
      },
      all: () => reading ||= (async () => { const read = again(p => ask(["read", doc, p], { rank: 1e9 + p })), done = again(async () => { const t = await ask(["text", doc, before(id), n], { rank: 2e9 }); if (!t) throw new Error("gone"); return t }); for (let turn = 0; turn < 3; turn++) { for (let p = 0; p < n; p++) await read(p); try { T = await done(); break } catch (e) { if (turn > 1) throw e } } o.ready?.(s); if (Book.src === s) { for (const p of Book.pages()) Book.paint(p) } })().catch(e => { reading = null; throw e }),
      flat: () => T && (flat ||= T.map(w => { const f = Text.flat(w); return { s: f.s, low: f.low } }))
    }; return s;
  }
  /* name: what the book is called in a sentence. go(): try again, there is a password now. url, page: for the last way out, when our engine does not run on this computer: the viewer that is part of the program */
  const why = error => error === "guarded" ? "It has a copy protection that this app does not know." : "The file may be damaged, or it is not there any more.";
  function instead(error, { id, name, url, page, go }) {
    if (error === "engine" && url) { const f = el("iframe", "xpdf"); f.title = name; f.src = `${url}#${page == null ? "" : `page=${page + 1}&`}navpanes=0&view=FitH`; return f }
    const d = el("div", "gempty"), locked = error === "password"; d.append(icon("book"), el("h2", "", name + (locked ? " has a password" : " can’t be opened"))); if (!locked) { d.append(el("p", "", why(error))); return d }
    const wrong = keys.delete(id), i = el("input", "key"), b = btn("big", "Open the book", null, () => { if (!i.value) return i.focus(); keys.set(id, i.value); b.disabled = i.disabled = true; go() }); i.type = "password"; i.autocomplete = "off"; i.spellcheck = false; i.setAttribute("aria-label", "Password of the book"); i.placeholder = "Password";
    i.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); b.click() } if (e.key === "Escape") i.blur() }; const p = el("p", wrong ? "wrong" : "", wrong ? "That was not the right password. Please try it again." : "Type it here, then it opens like every other book. The app forgets it when you close it."); if (wrong) { p.setAttribute("role", "alert"); setTimeout(() => i.isConnected && i.focus()) } d.append(p, i, b); return d;
  }
  return { source, start, instead, why, forget: id => keys.delete(id) };
})();
