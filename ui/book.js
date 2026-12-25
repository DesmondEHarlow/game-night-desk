/* The open book: turning its pages or scrolling through them, and selecting text for the highlighter.
   There is one reader for all books. The rulebook, the expansion books and PDFs only differ in where their pages come from (sources.js, pdf.js).
   Places on a page are always in thousandths of its width and height. */
"use strict";
const INKS = ["#ffe45c", "#a9ec7b", "#94d2ff", "#ffa6d3", "#ffbd73"];
const Book = (() => {
  const view = $("view"), stage = $("stage"), book = $("book"), GAP = 14, on = () => document.body.classList.contains("read");         /* on: a book lies open in the window, and not a character or the game */
  let src = null, N = 1, base = [1541, 2000], R = base[0] / base[1], two = true, flow = false, room = 1000, tall = 700, col = 100, pw = 100, ph = 130, k = -1, slot = { L: null, R: null }, now = null, sel = null, scrolled = -1e9, held = null, look = "";
  const RIB = "M2 -6H34V69L18 56L2 69Z";         /* the ribbon of a bookmark. Its place: .rib in app.css, and in snap() */
  let pics = new Map(), faces = new Map(); const snaps = new Map(), MANY = [6, 14, 26], many = () => src.many ? src.many() : MANY[S.lv];         /* many: so many pages stay in memory */
  const night_ = () => dark() && src.night !== false, words = n => src ? src.words(n) : null, lines = n => Text.lines(words(n)), boxes = (n, a, b) => { const w = words(n); return w ? Text.boxes(w, a, b, night_()) : [] }, text = (n, a, b) => Text.text(words(n), a, b);

  /* ---- which pages lie open together, and how big they are ---- */
  let L = [], of = [], rows = [], span = 0, total = 0; const sizes = new Map();         /* L: [left, right] for every pair. undefined: nothing there, null: inside of the cover, the same page twice: it goes over both sides. of: page -> its number in L. rows: for scrolling, where every pair is */
  const ratio = n => { const [w, h] = src.size(n); return w / h }, wide = n => ratio(n) > 1.35 * R, last = () => L.length - 1, pages = i => L[i] || [undefined, 0], index = p => of[p] ?? 0;
  function bind() {
    L = []; of = []; let n = 0; const add = (a, b) => { for (const p of [a, b]) if (p != null) of[p] = L.length; L.push([a, b]) }; if (!two) { for (; n < N; n++) add(undefined, n); return }
    if (src.lead && !wide(0)) { add(undefined, n++); if (src.lead > 1 && n < N) add(null, n++) } while (n < N) if (wide(n)) { add(n, n); n++ } else { const a = n++; add(a, n < N && !wide(n) ? n++ : undefined) }
  }
  function size(n) {
    let q = sizes.get(n); if (q) return q; const r = ratio(n), same = Math.abs(r / R - 1) < .015; let w = pw, h = ph;
    if (flow) { const a = src.size(n)[0] / base[0]; w = a > 1.05 ? Math.min(col * a, two ? 2 * col : Math.max(col, room * S.zoom)) : col; h = w / (same ? R : r) } else if (!two) { w = same ? col : one(r); h = w / (same ? R : r) } else if (!same) { const most = wide(n) ? 2 * pw : pw; w = Math.min(most, ph * r); h = w / r; if (most - w < .02 * most && ph - h < .02 * ph) { w = most; h = ph } }
    sizes.set(n, q = [Math.round(w), Math.round(h)]); return q;
  }
  const one = r => PHONE ? room : Math.round(Math.min(room, Math.max((tall - 28) * r, Math.min(760, room))) * S.zoom);
  function measure() {
    const W = stage.clientWidth, H = tall = stage.clientHeight; flow = !PHONE && !!S.flow; room = PHONE ? W : W - 2 * (flow ? 26 : W > 900 ? 60 : 18);
    two = !PHONE && R < 1 && (flow ? !!S.wide : S.two == null ? room / 2 >= 500 && H * R >= 430 : S.two); sizes.clear();
    col = PHONE ? W : flow ? Math.round((two ? Math.min(room / 2, Math.max((H - 28) * R, 700)) : Math.min(room, Math.max((H - 28) * R, 900))) * S.zoom) : two ? Math.round(Math.min(room / 2, (H - 28) * R) * S.zoom) : one(R); pw = col; ph = Math.round(pw / R);
  }
  function pile() {         /* scrolling: one row under the other */
    rows = []; let y = GAP; span = 0; for (const [a, b] of L) { const A = a != null ? size(a) : [0, 0], B = b != null && b !== a ? size(b) : [0, 0], h = Math.max(A[1], B[1]); rows.push({ y, h }); y += h + GAP; span = Math.max(span, A[0] && B[0] ? 2 * Math.max(A[0], B[0]) : A[0] + B[0]) } total = y;
  }
  const pair = i => { const [a, b] = L[i]; return two && a != null && b != null && a !== b };
  function area(n, side) {         /* where page n is: [left, top, width, height] in the book */
    const [w, h] = n === null ? [pw, ph] : size(n); if (flow) { const i = of[n], q = rows[i]; return [Math.round(pair(i) ? n === L[i][0] ? span / 2 - w : span / 2 : (span - w) / 2), q.y + Math.round((q.h - h) / 2), w, h] }
    if (!two) return [0, 0, w, h]; return [n !== null && wide(n) ? Math.round(pw - w / 2) : side === "L" ? pw - w : pw, Math.round((ph - h) / 2), w, h];
  }

  /* ---- pages ---- */
  const wish = () => src.look(night_(), col * (devicePixelRatio || 1) * (PHONE ? Phone.book?.s || 1 : 1)), ok = i => i.tagName === "IMG" ? i.complete && i.naturalWidth > 0 : !!i.done;         /* wish: the pictures that are the right ones now: day or night, big or small */
  function pic(n) {
    let i = pics.get(n);
    if (i && sound(i)) { pics.delete(n); pics.set(n, i); return i }
    const [w, h] = size(n), r = devicePixelRatio || 1; i = src.pic(n, look, Math.round(w * r), Math.round(h * r)); i.classList.add("pic"); i.gen = gen; pics.set(n, i); i.drawn?.then(() => { if (pics.get(n) === i) i.gone ? lost(n, i) : came(n, i) });
    const max = many(); if (pics.size > max) for (const [m] of pics) { if (pics.size <= max * .75) break; if (!faces.get(m)?.isConnected) { pics.delete(m); faces.delete(m); snaps.delete(m) } }
    if (faces.size > max + 2) for (const [m, f] of faces) if (m !== null && !pics.has(m) && !f.isConnected) { faces.delete(m); snaps.delete(m) }         /* after a switch between day and night, old pages have no picture here any more */
    return i;
  }
  /* The graphics of the computer have started again: a driver that crashed, or the computer was asleep (main.js says so). A drawn picture can be black everywhere after that, and it does not say so. gen: so often it happened. Every picture we kept from before is looked at once after it, also those of the other books. A new one never: some pages really are black */
  let gen = 0; const black = c => { try { const x = c.getContext("2d"); return [.2, .4, .6, .8].every(y => x.getImageData(0, c.height * y | 0, c.width, 1).data.every((v, i) => i % 4 === 3 || !v)) } catch (_) { return true } }, sound = i => { if (i.gone) return false; if (!i.done || i.gen === gen) return true; i.gen = gen; return !(i.gone = black(i)) };
  function fresh() { gen++; snaps.clear(); blur = null; if (k < 0) return; Turn.finish(); again(); warm() }
  /* A picture that will never come (gone, see pdf.js): as long as its page lies open it is asked for again, a little later every time (tries: t so often, on the clock that runs; what other parts ask for meanwhile does not count). After six seconds the page says so, instead of lying there empty. came: it is there. Another part of the reader may have asked for it (a page is drawn ahead, or it is about to turn), then the open page takes it from here */
  const tries = new Map(), came = (n, i) => { tries.delete(n); const f = faces.get(n); if (!f) return; f.oops?.remove(); f.oops = null; if (f.isConnected && k >= 0 && f.querySelector(":scope>.pic")?.gone && pics.get(n) === i) again() };
  function lost(n, i) {
    if (!faces.get(n)?.isConnected) return; const q = tries.get(n) || { t: 0, on: 0 }; if (q.on) return; if (q.t > 3 || i.why === "slow") return sorry(n); tries.set(n, q);
    q.on = setTimeout(() => { q.on = 0; if (tries.get(n) === q && k >= 0 && faces.get(n)?.isConnected && pics.get(n)?.gone) again() }, 150 * 3 ** q.t++);
  }
  function sorry(n) { const f = faces.get(n); if (f.oops) return; const d = f.oops = el("div", "oops"); d.append(el("p", "", "This page can’t be drawn right now."), btn("btn", "Try again", null, () => { d.remove(); f.oops = null; tries.delete(n); again() })); d.onpointerdown = e => e.stopPropagation(); f.append(d) }
  const loaded = i => (i.drawn || i.decode()).catch(() => { }), ready = n => n == null ? Promise.resolve() : loaded(pic(n));
  function face(n, side) {
    let f = faces.get(n);
    if (!f) {
      f = el("div", "page"); f.n = n; f.look = look; if (n !== null) f.dataset.n = src.num(n);         /* its number can be seen as long as there is no picture */
      if (n === null) f.classList.add("in");
      else { f.append(pic(n)); for (const c of ["marks", "lights", "hot", "found", "now", "nowd", "sel", "seld", "lnk", "pins"]) f.append(f[c] = el("div", "lay " + c)); const v = btn("rib", "", null, () => act.rib(n)), z = "http://www.w3.org/2000/svg", y = document.createElementNS(z, "svg"), h = document.createElementNS(z, "path"); y.setAttribute("viewBox", "0 0 36 72"); y.setAttribute("preserveAspectRatio", "none"); h.setAttribute("d", RIB); y.append(h); v.append(y); v.dataset.key = "B"; v.onpointerdown = e => e.stopPropagation(); f.append(f.rib = v); const q = src.sheet?.(n); if (q != null) { const b = btn("fill", src.sheets ? src.sheets(n) : "Fill in this sheet", "id", () => act.sheet(q)); b.onpointerdown = e => e.stopPropagation(); f.append(b) } }
      faces.set(n, f);
    } else if (n !== null && (f.look !== look || !sound(f.querySelector(":scope>.pic") || {}))) {         /* the dark mode was switched, or it needs a sharper picture, or the last one never came: the other picture of this page, and the old one fades away as soon as it is there */
      f.look = look; const old = [...f.querySelectorAll(":scope>.pic")], i = pic(n); if (!old.includes(i)) { f.prepend(i); loaded(i).then(() => { if (ok(i)) for (const o of old) if (still.matches || !f.isConnected || !ok(o)) o.remove(); else o.animate({ opacity: [1, 0] }, { duration: 260 }).onfinish = () => o.remove() }) } paint(n);
    }
    const s = n !== null && two && wide(n) ? "W" : flow && !pair(of[n]) ? "" : side, [x, y, w, h] = area(n, side); for (const c of "LRW") f.classList.toggle(c, c === s); f.classList.toggle("dim", dark() && src.night === false); Object.assign(f.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });
    return f;
  }
  function put(side, n) {
    const f = slot[side], other = slot[side === "L" ? "R" : "L"]; if (f && f.n === n && f.isConnected && n !== undefined) { face(n, side); return half() }
    if (f && f !== other) f.remove(); slot[side] = null;
    if (n !== undefined) { const g = face(n, side); slot[side] = g; if (g !== other || !g.isConnected) book.append(g); if (n !== null) paint(n) } half();
  }
  function half() { for (const f of new Set([slot.L, slot.R])) if (f) f.style.clipPath = !f.classList.contains("W") || slot.L === slot.R ? "" : f === slot.L ? "inset(0 50% 0 0)" : "inset(0 0 0 50%)" }         /* a page that goes over both sides, while only one side of it can be seen */
  function edges() {         /* the pile of pages on both sides. A thin book has a thin one */
    let l = book.querySelector(".edge.l"), r = book.querySelector(".edge.r"); if (!l) { l = el("div", "edge l"); r = el("div", "edge r"); book.prepend(l, r) }
    const part = k / Math.max(1, last()), much = Math.min(9, N / 14), [p, q] = pages(k), a = two && p != null ? 2 + much * part : two && p === null ? 2 : 0, b = q === undefined ? 0 : 2 + much * (1 - part);
    l.style.width = a + "px"; l.style.left = -a + "px"; r.style.width = b + "px"; r.style.right = -b + "px";
  }
  const shift = cut => { book.classList.toggle("cut", !!cut); if (PHONE) return Phone.book?.fit(); const [a, b] = pages(k); book.style.transform = flow || !two || a !== undefined && b !== undefined ? "none" : `translateX(${a === undefined ? -pw / 2 : pw / 2}px)` };         /* a page that lies alone lies in the middle */
  function dress() {         /* the book gets the size of what lies open */
    if (!flow && !two) { const n = pages(k)[1]; [pw, ph] = size(n) } const w = flow ? span : pw * (two ? 2 : 1), h = flow ? total : ph; book.style.width = w + "px"; book.style.height = h + "px"; book.style.margin = `${flow ? 0 : h > tall - 20 ? "14px" : "auto"} ${w > stage.clientWidth - 20 ? "14px" : "auto"}`;
  }
  function clear() { for (const f of [slot.L, slot.R]) f?.remove(); slot = { L: null, R: null }; for (const q of up.values()) for (const f of q.F) f.remove(); up.clear(); book.querySelectorAll(".edge").forEach(e => e.remove()) }
  function again() { if (!flow) { const [a, b] = pages(k); put("L", a); put("R", b); return } for (const [i, q] of up) if (!q.quick) for (const f of q.F) face(f.n, f.n === L[i][0] ? "L" : "R") }         /* what lies open, new: another size, other pictures */
  let later = 0;
  function layout(at) {         /* at: {x, y} this place of the window stays where it is (the mouse, when it zooms) */
    if (!src || !stage.clientWidth) return; halt(); Turn.finish(); const v = stage.getBoundingClientRect(), X = at ? at.x - v.left : stage.clientWidth / 2, Y = at ? at.y - v.top : .2 * tall, was = `${flow}/${two}`, first = k < 0, n = first ? clamp(src.at || 0, 0, N - 1) : page(), top = stage.scrollTop / Math.max(1, stage.scrollHeight), a = !first && flow ? hold(X, Y) : null, box = !first && !flow && at ? book.getBoundingClientRect() : null;
    measure(); view.classList.toggle("flow", flow); if (first || was !== `${flow}/${two}`) { clear(); bind() } if (flow) pile(); const l = wish(); clearTimeout(later); if (l !== look) { if (src.slow && !first && look && src.kin(look, l)) later = setTimeout(() => { if (k < 0) return; look = wish(); pics.clear(); snaps.clear(); again(); warm() }, 180); else { look = l; pics.clear() } }         /* a PDF is drawn new in the right size, but only when the window is calm */
    snaps.clear(); k = clamp(index(n), 0, last()); dress(); Pop.close();
    if (flow) { shift(true); again(); if (a) back(a, X, Y); else { const q = area(n); set(first && src.share ? q[1] + src.share * q[3] - Y : q[1] - GAP); stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2; aim = { i: k, y: stage.scrollTop } } see(true) }
    else { const [p, q] = pages(k); put("L", p); put("R", q); edges(); shift(true); if (box) { const b = book.getBoundingClientRect(); stage.scrollTop += b.top + (at.y - box.top) / box.height * b.height - at.y; stage.scrollLeft += b.left + (at.x - box.left) / box.width * b.width - at.x } else stage.scrollTop = top * stage.scrollHeight }
    changed(); warm();
  }
  const page = () => { if (k < 0) return src?.at || 0; const [a, b] = pages(k); return a ?? b ?? 0 };
  const shown = n => { if (!flow) { const [a, b] = pages(k); return a === n || b === n } if (k < 0 || of[n] == null) return false; const [, y, , h] = area(n), t = aimed(); return y + h > t + 40 && y < t + tall - 40 };
  const changed = () => { src.at = page(); src.save?.(src.at); act.changed() };

  /* ---- scrolling ---- */
  const up = new Map(); let seen = 0, mine = 0, calm_ = 0, gl = null, aim = null, tick = 0, told = 0;         /* up: the rows that are there. gl: the window glides to a place. aim: the row it was sent to, and where that is */
  const rowAt = y => { let a = 0, b = rows.length - 1; while (a < b) { const m = (a + b + 1) >> 1; rows[m].y - GAP / 2 <= y ? a = m : b = m - 1 } return a }, aimed = () => gl ? gl.y : stage.scrollTop, far = y => clamp(y, 0, Math.max(0, stage.scrollHeight - stage.clientHeight));
  function mount(i, quick) {
    const old = up.get(i); if (old && (quick || !old.quick)) return; const F = [];
    for (const n of new Set(L[i])) if (n != null) { let f; if (quick) { f = el("div", "page wait", src.num(n)); f.n = null; const [x, y, w, h] = area(n); f.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px` } else f = face(n, n === L[i][0] ? "L" : "R"); book.append(f); F.push(f); if (quick) continue; paint(n); if (now && now[1] === n) mark(now, true); if (sel && sel.n === n) select(sel) }
    old?.F.forEach(f => f.remove()); up.set(i, { F, quick });
  }
  function see(full) {         /* after every movement: the rows around the window are there, all others are not. When it goes too fast to read, there are only empty pages with their number */
    if (!flow || k < 0) return; clearTimeout(calm_); const t = stage.scrollTop, race = !full && Math.abs(t - seen) > tall * .8, m = rowAt(t + .38 * tall), a = rowAt(t - 1.2 * tall), b = rowAt(t + 2.2 * tall); seen = t;
    for (const [i, q] of up) if (i < a || i > b) { for (const f of q.F) f.remove(); up.delete(i) } for (let i = m; i <= b; i++) mount(i, race); for (let i = m - 1; i >= a; i--) mount(i, race);
    if (race) { calm_ = setTimeout(() => see(true), 90); bubble(m) } if (aim && Math.abs(t - aim.y) > 2 && !gl) aim = null; const i = aim ? aim.i : gl ? k : t < 2 ? 0 : t + tall > total - 2 ? last() : m; if (i !== k) { k = i; changed() } src.share = null;
  }
  const no = el("div", "flowno"); let noT = 0; function bubble(i) { no.textContent = src.name(L[i][0] ?? L[i][1]); no.style.top = clamp((stage.scrollTop + tall / 2) / total * tall, 30, tall - 30) + "px"; if (!no.isConnected) view.append(no); no.classList.add("on"); clearTimeout(noT); noT = setTimeout(() => no.classList.remove("on"), 700) }
  const set = y => { stage.scrollTop = y; mine = stage.scrollTop }, halt = () => { if (!gl) return; cancelAnimationFrame(gl.raf); const g = gl; gl = null; g.done() };
  function glide(y, x) {         /* softly to this place. From far away it jumps close to it first */
    halt(); y = far(y); const max = stage.scrollWidth - stage.clientWidth, x0 = stage.scrollLeft; if (x != null) x = clamp(x, 0, max); const d = y - stage.scrollTop; if (still.matches || document.hidden || !on() || Math.abs(d) < 2 && (x == null || Math.abs(x - x0) < 2)) { set(y); if (x != null) stage.scrollLeft = x; see(true); return Promise.resolve() }
    if (Math.abs(d) > 2.2 * tall) { set(y - Math.sign(d) * 1.1 * tall); see(true) } const from = stage.scrollTop, ms = clamp(230 + Math.abs(y - from) * .3, 240, 620), t0 = performance.now();
    return new Promise(done => { gl = { y, done, raf: 0 }; const f = t => { const p = clamp((t - t0) / ms, 0, 1), e = 1 - (1 - p) ** 3; set(from + (y - from) * e); if (x != null) stage.scrollLeft = x0 + (x - x0) * e; if (p < 1) { see(); gl.raf = requestAnimationFrame(f) } else { gl = null; see(true); done() } }; gl.raf = requestAnimationFrame(f) });
  }
  function hold(X, Y) { const t = stage.scrollTop + Y, x = stage.scrollLeft + X - book.offsetLeft, i = rowAt(t), n = pair(i) ? L[i][x < span / 2 ? 0 : 1] : L[i][0] ?? L[i][1], [a, b, w, h] = area(n); return { n, x: (x - a) / w, y: (t - b) / h } }         /* what is at this place of the window, and back() brings it there again */
  function back(a, X, Y) { const [x, y, w, h] = area(a.n); set(y + a.y * h - Y); stage.scrollLeft = book.offsetLeft + x + a.x * w - X; aim = null; k = rowAt(stage.scrollTop + .38 * tall) }
  function reach(i, n, y) {         /* to page n, or to a place on it (y) if that can't be seen well yet */
    const [, top, , h] = area(n ?? L[i][0] ?? L[i][1]), at = y == null ? null : top + y / 1000 * h, t = aimed(), to = far(at == null ? rows[i].y - GAP : at > t + .06 * tall && at < t + .8 * tall ? t : at - .28 * tall); k = i; aim = { i, y: to }; scrolled = -1e9; Pop.close(); changed(); return glide(to);
  }
  stage.addEventListener("scroll", () => {
    if (!tick) tick = requestAnimationFrame(() => { tick = 0; if (Pop.open) Pop.move(); if (!flow || k < 0) return; const own = gl || Math.abs(stage.scrollTop - mine) < 2; see(); if (own) return; mine = -9; scrolled = performance.now(); if (!told) told = setTimeout(() => { told = 0; act.moved() }, 60) });
  });

  /* ---- turning ---- */
  const mid = $("mid"), geo = () => { const r = book.getBoundingClientRect(), v = mid.getBoundingClientRect(); return { spine: r.left - v.left + (two ? pw : 0), top: r.top - v.top, w: pw, h: ph, single: !two } };
  Turn.setup(geo);
  function snap(n, side) {         /* a page as a picture, with its highlights. Of a page that goes over both sides: the half on this side */
    if (n === undefined || n === null && side === undefined) return null;
    const key = n + side; if (snaps.has(key)) return snaps.get(key);
    const r = dots(), c = document.createElement("canvas"), x = c.getContext("2d"), both = n !== null && two && wide(n), [w, h] = n === null ? [pw, ph] : size(n), W = both ? w / 2 : w; c.width = Math.round(W * r); c.height = Math.round(h * r); c.part = [W / pw, h / ph]; const full = both ? 2 * c.width : c.width, off = both && side === "R" ? -c.width : 0;
    if (n === null) { const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, "#102c4d"); g.addColorStop(.6, "#1a477d"); g.addColorStop(1, "#11345d"); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height) }
    else {
      const i = pic(n); if (!ok(i)) return null;
      x.imageSmoothingQuality = "high"; if (dark() && src.night === false) x.filter = "brightness(.64)"; x.drawImage(i, off, 0, full, c.height); x.filter = "none";
      for (const m of Notes.on(n)) if (m.a != null) for (const b of boxes(n, m.a, m.b)) { x.globalCompositeOperation = b[4] ? "source-over" : "multiply"; x.globalAlpha = b[4] ? dark() ? .34 : .42 : 1; x.fillStyle = INKS[m.c]; x.fillRect(off + b[0] / 1000 * full, b[1] / 1000 * c.height, (b[2] - b[0]) / 1000 * full, (b[3] - b[1]) / 1000 * c.height) }
      x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; if (Ribs.on(n) && !(both && side === "L")) { x.save(); x.translate((side === "L" && two ? .046 : .918) * c.width, 0); x.scale(.033 * c.width / 36, .042 * c.height / 72); const q = new Path2D(RIB); x.fillStyle = "#ffe23f"; x.strokeStyle = "#1b1400"; x.lineWidth = 2.6; x.fill(q); x.stroke(q); x.restore() }
    }
    if (two) { const L = side === "L", g = x.createLinearGradient(L ? c.width : 0, 0, L ? 0 : c.width, 0); for (const [at, a, b] of [[0, .30, .55], [.022, .10, .22], [.07, .03, .07], [.12, 0, 0]]) g.addColorStop(at, dark() ? `rgba(0,0,0,${b})` : `rgba(8,17,30,${a})`); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height) }
    c.addEventListener("contextlost", () => snaps.delete(key)); snaps.set(key, c); if (snaps.size > (light() ? 4 : 10)) snaps.delete(snaps.keys().next().value); return c;
  }
  let blur = null;
  function blank() {         /* a page that flies by too fast to read */
    if (blur && blur.w === pw) return blur; const c = document.createElement("canvas"), x = c.getContext("2d"); c.width = pw; c.height = ph; c.w = pw; c.addEventListener("contextlost", () => blur = null); const K = dark(); x.fillStyle = K ? "#141719" : "#fbf7f3"; x.fillRect(0, 0, pw, ph); if (!src.id) { x.strokeStyle = "hsl(6,74%,53%)"; x.lineWidth = Math.max(2, pw / 160); x.strokeRect(pw * .06, ph * .045, pw * .88, ph * .92) } x.fillStyle = K ? "rgba(223,227,236,.24)" : "rgba(40,48,60,.30)";
    for (let y = .12, i = 0; y < .92; y += .0205, i++) if (i % 9 !== 7) x.fillRect(pw * .13, ph * y, pw * (i % 9 === 6 ? .4 : .74), ph * .007); return blur = c;
  }
  const idle = window.requestIdleCallback || (f => setTimeout(f, 60));
  let woken = false; function warm() { if (flow) return; const at = k, of_ = src, real = S.turn === "page" && !still.matches, left = () => at !== k || src !== of_ || Turn.busy || flow; for (const d of light() ? [1] : [1, -1, 2]) for (const n of pages(clamp(k + d, 0, last()))) if (n != null) pic(n); idle(async () => { for (const d of light() ? [1] : [0, 1, -1]) { if (left()) return; const i = clamp(k + d, 0, last()), [a, b] = pages(i); for (const [n, s] of [[a, "L"], [b, "R"]]) if (n != null) { await ready(n); if (left()) return; if (!real) continue; await new Promise(r => idle(r)); if (left()) return; snap(n, s) } } if (PHONE && real && !woken && !left() && !Phone.book.busy && !document.hidden) { woken = true; Turn.wake(snap(pages(k)[1], "R")) } }) }

  function sharpen() { if (k < 0) return; const l = wish(); if (look === l) return; look = l; pics.clear(); snaps.clear(); again() }         /* the phone: zoomed in a weak one gets the big pictures too */
  let nights = 0;
  async function night() {         /* the pages that lie open in the other colors, as soon as they are loaded */
    if (k < 0) return; const my = ++nights; Turn.finish(); look = wish(); pics.clear(); snaps.clear(); blur = null; const of_ = src, open = flow ? [...of.keys()].filter(shown) : pages(k); await Promise.race([Promise.all(open.map(ready)), new Promise(r => setTimeout(r, 900))]); if (my !== nights || src !== of_) return;
    again(); mark(now, true); if (sel) select(sel); warm();
  }
  let ticket = 0, goal = null, wanted = 0;
  function land(n, f) {         /* f as soon as page n lies open and no page is in the air: what is put on a page before that is gone again. Only for the newest wish */
    const my = ++wanted, of_ = src, end = performance.now() + 5000, look = () => { if (my !== wanted || src !== of_) return; if (flow ? !gl && faces.get(n)?.isConnected : goal == null && !Turn.busy && shown(n)) f(); else if (performance.now() < end) setTimeout(look, 40) }; look();
  }
  async function go(i, how = S.turn, n, y) {         /* n, y: this page and this place on it, for scrolling */
    if (!on()) how = "none"; if (k < 0) { if (src && n != null) src.at = n; return } i = clamp(i, 0, last()); if (flow) return reach(i, n, y); if (i === k) { goal = null; ticket++; return } goal = i; Pop.close();
    hurry?.(); const my = ++ticket, was = L, [a, b] = pages(i); if (how === "page" && (still.matches || PHONE && Phone.book.big || !two && size(b).join() !== size(pages(k)[1]).join())) how = "slide";
    await Promise.race([Promise.all([ready(a), ready(b)]), new Promise(r => setTimeout(r, 900))]); if (my !== ticket) return; if (L !== was) return go(index(a ?? b ?? 0), how); goal = null;         /* was: the window got wider or smaller meanwhile, then the same page has another number here */
    const from = k, fwd = i > from, old = pages(from), far = Math.abs(i - from); stage.scrollTop = 0; mark(null, true);
    if (how === "page" && !document.hidden && from >= 0) {
      if (Turn.busy && Turn.leaves[0].to !== (fwd ? 1 : 0)) Turn.finish();
      const n = far === 1 ? 1 : far < 4 ? 2 : far < 12 ? 3 : 4, ms = n === 1 ? 720 : 560, gap = 110, fronts = [], backs = [];
      for (let j = 0; j < n; j++) {         /* page j goes from place p to place q */
        const lo = fwd ? j === 0 ? old : null : j === n - 1 ? [a, b] : null, hi = fwd ? j === n - 1 ? [a, b] : null : j === 0 ? old : null;
        fronts.push(two ? (lo ? snap(lo[1], "R") : blank()) : fwd ? (j === 0 ? snap(old[1], "R") : blank()) : (j === n - 1 ? snap(b, "R") : blank())); backs.push(two ? (hi ? snap(hi[0], "L") : blank()) : null);
      }
      k = i; shift(); if (two) { fwd ? put("R", b) : put("L", a) } else if (fwd) put("R", b); edges(); changed();
      for (let j = 0; j < n; j++) Turn.start({ front: fronts[j], back: backs[j], forward: fwd, ms, wait: j * gap, done: j < n - 1 ? null : () => { const [c, d] = pages(k); put("L", c); put("R", d); mark(now, true); if (!Turn.busy) warm() } });
    } else {
      k = i; if (!two) { dress(); blur = null } put("L", a); put("R", b); edges(); shift(how === "none"); changed(); mark(now, true); warm();
      if (how === "slide" && from >= 0 && !still.matches) for (const f of new Set([slot.L, slot.R])) f?.animate([{ transform: `translateX(${fwd ? 60 : -60}px)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 240, easing: "ease-out" });
    }
  }
  function step(d) {         /* one on or back. Scrolling: most of a window, so that the last lines are still there */
    if (!flow) return go((goal ?? k) + d); aim = null; Pop.close(); return glide(aimed() + d * .85 * tall);
  }
  const kept = []; function open(q, p) {         /* another book. The pages that lie open in this one are kept for the way back */
    if (src === q) { if (p != null && p !== page()) go(index(p), "none", p); return } halt(); Turn.finish(); Pop.close(); hover(); tries.clear(); clearTimeout(later); clearTimeout(calm_); ticket++; wanted++; nights++; goal = null; hurry?.();
    if (src && k >= 0) { if (flow) { const h = hold(stage.clientWidth / 2, .2 * tall); src.at = h.n; src.share = clamp(h.y, 0, 1) } clear(); const open = new Set(pages(k)); for (const n of [...pics.keys()]) if (!open.has(n)) { pics.delete(n); faces.delete(n) } for (const [n, f] of faces) if (!open.has(n)) faces.delete(n); else if (f.now) for (const l of [f.now, f.nowd, f.sel, f.seld, f.found, f.lnk, f.hot]) l.replaceChildren(); src.mem = { pics, faces, look }; const j = kept.indexOf(src); if (j >= 0) kept.splice(j, 1); kept.push(src); if (kept.length > 4) kept.shift().mem = null }
    src = q; N = Math.max(1, q.n); ({ pics, faces, look } = q.mem || { pics: new Map(), faces: new Map(), look: "" }); snaps.clear(); blur = null; now = sel = null; k = -1; if (p != null && p !== q.at) { q.at = p; q.share = null }
    const C = new Map(); base = q.size(0); let most = 0; for (let n = 0; n < N; n++) { const s = q.size(n), key = Math.round(s[0]) + "x" + Math.round(s[1]), c = (C.get(key) || 0) + 1; C.set(key, c); if (c > most) { most = c; base = s } } R = base[0] / base[1]; layout();
  }

  /* ---- marks on the page ---- */
  const rect = (b, col) => { const i = el("i"); i.style.cssText = `left:${b[0] / 10}%;top:${b[1] / 10}%;width:${(b[2] - b[0]) / 10}%;height:${(b[3] - b[1]) / 10}%` + (col ? `;background:${col}` : ""); return i };
  function paint(n) {         /* the highlights of a page */
    const f = faces.get(n); if (!f || n == null) return; f.marks.replaceChildren(); f.lights.replaceChildren(); f.pins.replaceChildren(); let loose = 0; const r = Ribs.on(n); f.rib.setAttribute("aria-pressed", !!r); f.rib.dataset.tip = r ? r.n ? `Bookmark “${r.n}”. Click to remove it` : "Remove the bookmark" : "Bookmark for this page"; f.rib.setAttribute("aria-label", (r ? "Remove the bookmark on " : "Bookmark for ") + src.name(n));
    for (const m of Notes.on(n)) {
      const B = m.a != null ? boxes(n, m.a, m.b) : []; for (const b of B) (b[4] ? f.lights : f.marks).append(rect(b, INKS[m.c]));
      if (m.n) { const p = el("div", "pin"), b = B[B.length - 1]; p.append(icon("note")); p.style.background = INKS[m.c]; p.style.left = (b ? Math.min(b[2] / 10, 97) : 93) + "%"; p.style.top = b ? (b[1] + b[3]) / 20 + "%" : 7 + 3.4 * loose++ + "%"; p.dataset.tip = m.n.length > 160 ? m.n.slice(0, 160) + "…" : m.n; p.onpointerdown = e => e.stopPropagation(); p.onclick = e => { e.stopPropagation(); Pop.edit(m) }; f.pins.append(p) }
    }
  }
  function repaint(n) { for (const s of ["L", "R", "undefined"]) snaps.delete(n + s); paint(n) }
  const darkAt = (n, b) => { if (night_()) return true; let d = 0, c = 0; for (const l of lines(n)) if ((l.y0 + l.y1) / 2 > b[1] && (l.y0 + l.y1) / 2 < b[3] && l.x1 > b[0] && l.x0 < b[2]) { c++; d += l.dark } return c > 0 && d > c / 2 };
  /* line = [second, page, x0, y0, x1, y1, ...]. quiet: the window does not scroll there */
  function mark(line, quiet) {
    if (line) now = line; for (const f of faces.values()) if (f.now && f.now.firstChild) { f.now.replaceChildren(); f.nowd.replaceChildren() } else if (f.nowd) f.nowd.replaceChildren();
    if (!line) return; const f = faces.get(line[1]), B = []; for (let i = 2; i < line.length; i += 4) B.push(line.slice(i, i + 4)); if (flow && !quiet && of[line[1]] != null && (B[0] || !shown(line[1]))) keepInView(line[1], B[0] || [0, 0, 1000, 60]);
    if (!S.marker || !B.length || !f || !(flow ? f.isConnected : shown(line[1]))) return;
    const cols = []; for (const b of B) { (darkAt(line[1], b) ? f.nowd : f.now).append(rect([b[0] - 2, b[1], b[2] + 2, b[3]])); const c = cols.find(c => b[0] < c[2] && b[2] > c[0]); if (c) { c[0] = Math.min(c[0], b[0]); c[1] = Math.min(c[1], b[1]); c[2] = Math.max(c[2], b[2]); c[3] = Math.max(c[3], b[3]) } else cols.push([...b]) }
    for (const c of cols) { const i = rect([Math.max(0, c[0] - 11), c[1], c[0] - 7, c[3]]); i.className = "b"; f.now.append(i) }
    if (!flow) keepInView(line[1], cols[0]);
  }
  function keepInView(n, b, must) {         /* must: somebody asked for it. Else the window stays where it is for a while after somebody has scrolled */
    if (PHONE) return Phone.book?.show(faces.get(n), b); if (!must && performance.now() - scrolled < 6000) return;
    if (flow) { const [x, y, w, h] = area(n), t = aimed(), y0 = y + b[1] / 1000 * h - t, y1 = y + b[3] / 1000 * h - t, x0 = book.offsetLeft + x + b[0] / 1000 * w - stage.scrollLeft, x1 = x0 + (b[2] - b[0]) / 1000 * w, V = stage.clientWidth, side = stage.scrollWidth > V + 4 && (x0 < 10 || x1 > V - 10); if (y0 < 30 || y1 > tall * .86 && y0 > tall * .3 || side) { aim = null; glide(y0 < 30 || y1 > tall * .86 ? t + y0 - tall * .24 : t, side ? stage.scrollLeft + (x0 + x1) / 2 - V / 2 : null) } return }
    if (stage.scrollHeight <= stage.clientHeight + 4 && stage.scrollWidth <= stage.clientWidth + 4) return; const f = faces.get(n), r = f.getBoundingClientRect(), v = stage.getBoundingClientRect(), y0 = r.top + b[1] / 1000 * r.height - v.top, y1 = r.top + b[3] / 1000 * r.height - v.top, x0 = r.left + b[0] / 1000 * r.width - v.left, x1 = r.left + b[2] / 1000 * r.width - v.left;
    const o = {}; if (y0 < 30 || y1 > v.height * .86) o.top = stage.scrollTop + y0 - v.height * .24; if (x0 < 10 || x1 > v.width - 10) o.left = stage.scrollLeft + (x0 + x1) / 2 - v.width / 2; if ("top" in o || "left" in o) stage.scrollTo({ ...o, behavior: still.matches ? "auto" : "smooth" });
  }
  const top = () => { const a = hold(stage.clientWidth / 2, .06 * tall); return [a.n, a.y * 1000] };         /* scrolling: [page, place on it] at the top of the window */
  const sees = line => { if (!flow || line.length < 6) return shown(line[1]); if (k < 0 || of[line[1]] == null) return false; const [, y, , h] = area(line[1]), t = aimed(), a = y + line[3] / 1000 * h - t, b = y + line[5] / 1000 * h - t; return b > 8 && a < tall - 8 };         /* can this line be seen? */
  function find(n, a, b) { const f = faces.get(n); for (const g of faces.values()) g.found?.replaceChildren(); if (!f) return; for (const q of boxes(n, a, b)) f.found.append(rect(q)); const q = f.found.firstChild && boxes(n, a, b)[0]; if (q) keepInView(n, q, true); fade(6500) }
  let fading = 0; const fade = ms => { clearTimeout(fading); fading = setTimeout(() => { for (const g of faces.values()) g.found?.replaceChildren() }, ms) };
  function flash(n, line) { const f = faces.get(n); if (!f || !f.found || line.length < 6) return; for (const g of faces.values()) g.found?.replaceChildren(); for (let i = 2; i < line.length; i += 4) f.found.append(rect([line[i] - 4, line[i + 1] - 2, line[i + 2] + 4, line[i + 3] + 2])); keepInView(n, line.slice(2, 6), true); fade(6000) }

  /* ---- mouse on the page ---- */
  const spot = (f, e) => { const r = f.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 1000, (e.clientY - r.top) / r.height * 1000] };
  function wordAt(n, x, y) {
    let best = null; const w = words(n); if (!w) return null;
    for (const l of lines(n)) { const dy = y < l.y0 ? l.y0 - y : y > l.y1 ? y - l.y1 : 0, dx = x < l.x0 ? l.x0 - x : x > l.x1 ? x - l.x1 : 0, d = dy * 2.6 + dx; if (!best || d < best.d) best = { d, l } }
    if (!best) return null; let i = best.l.a; for (let j = best.l.a; j <= best.l.b; j++) if (x >= (j > best.l.a ? (w.x[2 * j - 1] + w.x[2 * j]) / 2 : -1e9)) i = j; return { i, d: best.d };
  }
  const linkAt = (n, x, y) => words(n)?.k.find(q => x >= q[0] - 2 && x <= q[2] + 2 && y >= q[1] - 2 && y <= q[3] + 2) || null;
  let over = null;
  function hover(f, l) {         /* the reference under the mouse: an entry of the index or the contents, or "page 187" in the text */
    if (over ? over.l === l : !l) return; if (over) { over.f.lnk.replaceChildren(); Tip.hide() } over = l ? { f, l } : null; if (!l) return;
    f.lnk.append(rect([l[0] - 3, l[1], l[2] + 3, l[3]])); Tip.soon(l, () => { if (!over || over.l !== l) return; const K = words(f.n).k, r = f.lnk.firstChild.getBoundingClientRect(), g = f.getBoundingClientRect(), wide = K.some(q => q[2] - q[0] > 250 && Math.abs(q[1] - l[1]) < 3 && q[0] <= l[0] && q[0] > l[2] - 460), end = Math.max(...K.filter(q => Math.abs(q[1] - l[1]) < 3 && q[0] >= l[0] && q[2] < l[0] + 460).map(q => q[2])); Tip.show(wide ? { top: r.top, height: r.height, right: g.left + end / 1000 * g.width } : r, [l[5] ? `Go to page ${l[4]} of the rulebook` : "Go to " + src.name(l[4])], wide) });
  }
  function linkText(n, l) {         /* what it refers to: the entry, or the words before the number */
    const w = words(n), inside = [], before = [], clean = a => a.join(" ").replace(/\.{2,}/g, " ").replace(/[\d,\s]+$/, "").replace(/(\b(see|on|pages?|pgs?|p)\b[.\s]*)+$/i, "").trim(); for (const q of lines(n)) { const y = (q.y0 + q.y1) / 2; if (y < l[1] - 1 || y > l[3] + 1 || q.x1 < l[0] || q.x0 > l[2]) continue; for (let i = q.a; i <= q.b; i++) { const x = (w.x[2 * i] + w.x[2 * i + 1]) / 2; if (x > l[0] - 2 && x < l[2] + 2) inside.push(w.T[i]); else if (x < l[0]) before.push(w.T[i]) } }
    return clean(inside) || clean(before.slice(-9));
  }
  const noteAt = (n, x, y) => Notes.on(n).filter(m => m.a != null).reverse().find(m => boxes(n, m.a, m.b).some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]));
  function select(s) { for (const f of faces.values()) if (f.sel) { f.sel.replaceChildren(); f.seld.replaceChildren() } const f = s && faces.get(s.n); sel = f ? s : null; if (!f) return; for (const b of boxes(s.n, s.a, s.b)) (b[4] ? f.seld : f.sel).append(rect(b, S.pen ? INKS[S.ink] + (b[4] ? "66" : "") : "")) }
  let act = { changed() { }, zoom() { }, moved() { }, play() { }, link() { }, sheet() { }, rib() { } };
  const leftward = (f, x) => two && (f.classList.contains("L") || f.classList.contains("W") && x < 500), rim = (f, x) => !flow && (leftward(f, x) ? x < (f.classList.contains("W") ? 23 : 45) : x > (f.classList.contains("W") ? 977 : 955));         /* the outer edge: take the page and turn it */

  if (!PHONE) book.addEventListener("pointermove", e => {
    const f = e.target.closest(".page"); if (!f || f.n === null || e.buttons || e.target.closest(".pin,.fill,.rib")) return hover(); const [x, y] = spot(f, e), w = wordAt(f.n, x, y), m = noteAt(f.n, x, y), l = m ? null : linkAt(f.n, x, y); hover(f, l);
    f.style.cursor = l ? "pointer" : rim(f, x) ? "grab" : m ? "pointer" : w && w.d < 14 ? "text" : "default";
  });
  book.addEventListener("pointerleave", () => hover());
  if (!PHONE) book.addEventListener("pointerdown", e => {
    halt(); const f = e.target.closest(".page"); if (!f || e.button !== 0) return; const open = Pop.open, [x, y] = spot(f, e), n = f.n, at = { x: e.clientX, y: e.clientY }; Pop.close(); hover(); let mode = "";
    const first = n != null ? wordAt(n, x, y) : null, edge = rim(f, x) && !(n != null && linkAt(n, x, y)), id = e.pointerId; try { book.setPointerCapture(id) } catch (_) { }
    const move = ev => {
      if (!mode && Math.hypot(ev.clientX - at.x, ev.clientY - at.y) < 6) return;
      if (!mode) mode = edge ? lift(leftward(f, x)) : first && first.d < 60 ? "text" : "none";
      if (mode === "text") { const [px, py] = spot(f, ev), w = wordAt(n, px, py); if (w) select({ n, a: Math.min(first.i, w.i), b: Math.max(first.i, w.i) }) }
      if (mode === "turn" && held) { const g = geo(), v = mid.getBoundingClientRect(), dx = ev.clientX - v.left - g.spine; Turn.move(held.leaf, .5 - Math.asin(clamp(dx / g.w, -1, 1)) / Math.PI) }
    };
    const up = ev => {
      book.removeEventListener("pointermove", move); book.removeEventListener("pointerup", up); book.removeEventListener("pointercancel", up); f.style.cursor = "";
      if (mode === "turn" && held) return drop(ev);
      if (mode === "text" && sel) { if (S.pen) { const s = sel; select(null); Notes.add({ p: s.n, a: s.a, b: s.b, c: S.ink, t: text(s.n, s.a, s.b) }) } else Pop.fresh(sel); return }
      if (mode || ev.type === "pointercancel" || open || n == null) return;
      const m = noteAt(n, x, y), l = linkAt(n, x, y); if (edge) { go(k + (leftward(f, x) ? -1 : 1)); return act.moved() } if (m) return Pop.edit(m); if (l) return act.link(l[4], linkText(n, l), !!l[5]); act.play(n, x, y);
    };
    book.addEventListener("pointermove", move); book.addEventListener("pointerup", up); book.addEventListener("pointercancel", up);
  });
  function lift(left) {         /* the page now hangs on the mouse */
    const fwd = !left, i = k + (fwd ? 1 : -1); if (i < 0 || i > last() || Turn.busy || !two || S.turn !== "page" || still.matches) return "none";
    const [a, b] = pages(i), old = pages(k), leaf = Turn.hold({ front: snap(fwd ? old[1] : b, "R"), back: snap(fwd ? a : old[0], "L"), t: fwd ? .02 : .98 }); held = { leaf, fwd, i }; if (fwd) put("R", b); else put("L", a); return "turn";
  }
  function drop() {
    const h = held, far = h.fwd ? h.leaf.t : 1 - h.leaf.t, over = far > .32; held = null; if (over) { k = h.i; ticket++; goal = null; shift(); edges(); changed(); act.moved() }
    Turn.release(h.leaf, over === h.fwd ? 1 : 0, () => { const [a, b] = pages(k); put("L", a); put("R", b); mark(now, true); warm() });
  }

  /* ---- fingers on the page (phone.js finds out what they do) ---- */
  let hurry = null;         /* ends a slide at once, when the next one starts */
  function grab(d) {         /* the page follows the finger. d: 1 on, -1 back. move(0 to 1), end(over or not) */
    if (Turn.busy) Turn.finish(); hurry?.(); const i = k + d; if (i < 0 || i > last()) return null; const a = pages(k)[1], b = pages(i)[1], P = S.turn === "page" && !still.matches && !Phone.book.big && snap(d > 0 ? a : b, "R"); Pop.close(); mark(null, true);
    const done = over => { if (over) { k = i; ticket++; goal = null; dress() } put("R", pages(k)[1]); mark(now, true); warm(); if (over) { changed(); act.moved() } };
    if (P) { const l = Turn.hold({ front: P, back: null, t: d > 0 ? .01 : .99 }); if (d > 0) put("R", b); return { move: p => Turn.move(l, d > 0 ? p * .8 : 1 - p * .8), end: over => Turn.release(l, over === d > 0 ? 1 : 0, () => done(over)) } }
    const A = slot.R, B = face(b, "R"); book.append(B); paint(b); const at = p => { A.style.transform = `translateX(${-d * p * 100}%)`; B.style.transform = `translateX(${d * (1 - p) * 100}%)` }; let last_ = 0; at(0);
    return { move: p => at(last_ = p), end: over => { const t = over ? 1 : 0, f = () => { A.style.transform = B.style.transform = ""; if (!over) B.remove(); done(over) }; if (still.matches) return f(); const o = { duration: 90 + 200 * Math.abs(t - last_), easing: "ease-out", fill: "forwards" }, X = [A.animate([{ transform: `translateX(${-d * last_ * 100}%)` }, { transform: `translateX(${-d * t * 100}%)` }], o), B.animate([{ transform: `translateX(${d * (1 - last_) * 100}%)` }, { transform: `translateX(${d * (1 - t) * 100}%)` }], o)]; hurry = () => { hurry = null; X[1].onfinish = null; X.forEach(q => q.cancel()); f() }; X[1].onfinish = hurry } };
  }
  const under = (x, y) => { const f = faces.get(page()), r = f && f.isConnected && f.getBoundingClientRect(); if (!r || x < r.left || x > r.right || y < r.top || y > r.bottom) return null; const [px, py] = spot(f, { clientX: x, clientY: y }); return { n: f.n, x: px, y: py, mm: 1000 / r.width } };         /* mm: one point of the screen in thousandths of the page */
  function tap(x, y) {
    if (Pop.open) return Pop.close(); const q = under(x, y); if (!q) return; const m = noteAt(q.n, q.x, q.y); if (m) return Pop.edit(m);
    let l = linkAt(q.n, q.x, q.y); if (!l && words(q.n)) { let best = 9 * q.mm; for (const c of words(q.n).k) { const d = Math.max(c[0] - q.x, q.x - c[2], 0) + Math.max(c[1] - q.y, q.y - c[3], 0); if (d < best) { best = d; l = c } } } if (l) return act.link(l[4], linkText(q.n, l), !!l[5]);
    const w = wordAt(q.n, q.x, q.y); if (w && w.d < 24 * q.mm) Pop.here(q.n, q.x, q.y, w.i, Player.spoken(q.n, q.x, q.y));
  }
  let from = null; function press(x, y) { const q = under(x, y), w = q && wordAt(q.n, q.x, q.y); if (!w || w.d > 60) return false; Pop.close(); from = { n: q.n, i: w.i }; select({ n: q.n, a: w.i, b: w.i }); return true }         /* a finger that stays: marks words, and more of them when it moves */
  function pull(x, y) { const f = from && faces.get(from.n); if (!f) return; const w = wordAt(from.n, ...spot(f, { clientX: x, clientY: y })); if (w) select({ n: from.n, a: Math.min(from.i, w.i), b: Math.max(from.i, w.i) }) }
  function drop2() { if (!from) return; from = null; if (sel) Pop.fresh(sel) }
  function column(x, y) {         /* the column under the finger: [left, right, top] */
    const q = under(x, y); if (!q) return null; const L = lines(q.n), w = wordAt(q.n, q.x, q.y); if (!w) return [q.x - 250, q.x + 250, q.y]; const l = L.find(l => w.i >= l.a && w.i <= l.b); let [x0, x1] = [l.x0, l.x1];
    for (let more = true, n = 0; more && n < 6; n++) { more = false; for (const c of L) { if (Math.abs((c.y0 + c.y1) / 2 - q.y) > 260) continue; const over = Math.min(x1, c.x1) - Math.max(x0, c.x0), W = Math.max(x1, c.x1) - Math.min(x0, c.x0); if (over > .6 * Math.min(x1 - x0, c.x1 - c.x0) && W < 520 && W > x1 - x0 + 1) { x0 = Math.min(x0, c.x0); x1 = Math.max(x1, c.x1); more = true } } } return [x0, x1, q.y];
  }
  if (!PHONE) stage.addEventListener("wheel", e => { scrolled = performance.now(); if (e.ctrlKey) { e.preventDefault(); act.zoom(e.deltaY < 0 ? 1 : -1, { x: e.clientX, y: e.clientY }); return } if (flow) return halt(); if (stage.scrollHeight > stage.clientHeight + 4) return; if (Math.abs(e.deltaY) < 20 || performance.now() - (stage.wheel || 0) < 320) return; stage.wheel = performance.now(); go((goal ?? k) + (e.deltaY > 0 ? 1 : -1)); act.moved() }, { passive: false });
  stage.addEventListener("pointerdown", e => { halt(); if (e.target === stage || e.target === book) Pop.close() });
  new ResizeObserver(() => { if (k >= 0 || src) layout() }).observe(view);

  return {
    start(q, handlers) { Object.assign(act, handlers); open(q) }, open, fresh, go: (p, how, y) => { p = clamp(p, 0, N - 1); return go(index(p), how || S.turn, p, y) }, step, layout, night, mark, paint: repaint, find, flash, land, top, boxes, text, select, lines, face: n => faces.get(n), shown, sees, page, pages: () => pages(k).filter((n, i, A) => n != null && A.indexOf(n) === i), halt,
    get id() { return src ? src.id : "" }, get src() { return src }, get flow() { return flow }, get on() { return on() }, get landscape() { return R >= 1 }, name: n => src.name(n), num: n => src.num(n), words, get gliding() { return !!gl }, area,
    get two() { return two }, get sel() { return sel }, get count() { return N }, get first() { return k <= 0 }, get end() { return k >= last() }, leaf: d => go((flow ? k : goal ?? k) + d), index, get k() { return k }, near: p => index(p), grab, tap, press, pull, drop: drop2, column, sharpen, hot(n, a, b) { const f = faces.get(n); if (f && f.hot) { f.hot.replaceChildren(...(a == null ? [] : boxes(n, a, b).map(q => rect(q)))) } }
  };
})();

/* ---- the small window at a highlight ---- */
const Pop = (() => {
  const P = $("pop"); let m = null, spot = null;
  function place(n, b) { spot = [n, b]; const f = Book.face(n); if (!f?.isConnected) return; const r = f.getBoundingClientRect(), v = $("view").getBoundingClientRect(), w = P.offsetWidth, h = P.offsetHeight, x = r.left - v.left + (b[0] + b[2]) / 2000 * r.width - w / 2, below = r.top - v.top + b[3] / 1000 * r.height + 10, above = r.top - v.top + b[1] / 1000 * r.height - h - 10; P.style.left = clamp(x, 8, v.width - w - 8) + "px"; P.style.top = clamp(below + h < v.height - 6 ? below : above, 8, v.height - h - 8) + "px" }
  const span = B => [Math.min(...B.map(b => b[0])), Math.min(...B.map(b => b[1])), Math.max(...B.map(b => b[2])), Math.max(...B.map(b => b[3]))];
  const inks = pick => INKS.map((c, i) => { const b = el("button", "ink"); b.style.background = c; b.dataset.tip = Notes.name(i); b.dataset.key = i + 1; b.setAttribute("aria-label", "Highlight: " + Notes.name(i)); b.onclick = () => pick(i); return b });
  const close = () => { if (P.hidden) return; P.hidden = true; Book.select(null); if (m) Notes.settle(m); m = null };
  return {
    get open() { return !P.hidden }, close, move() { if (!P.hidden && spot) { if (Book.shown(spot[0]) && Book.face(spot[0])?.isConnected) place(...spot); else close() } },         /* the page was scrolled: the window goes along */
    here(n, x, y, i, spoken) {         /* the phone: a finger on the text */
      m = null; const row = el("div", "row"), L = Book.lines(n).find(l => i >= l.a && i <= l.b); if (spoken) row.append(btn("tb go", "Read from here", "play", () => { close(); Player.fromSpot(n, x, y) })); row.append(btn("tb", "Mark", "pen", () => { close(); const s = { n, a: L.a, b: L.b }; Book.select(s); Pop.fresh(s) })); P.replaceChildren(row); P.pick = null; P.hidden = false; place(n, [x - 1, L.y0, x + 1, L.y1]);
    },
    fresh(s) {         /* text was just selected */
      m = null; const quote = () => ({ p: s.n, k: Book.id, t: Book.text(s.n, s.a, s.b), a: s.a, b: s.b }), voice = Player.has(Book.id), row = el("div", "row"), keepIt = c => { const q = Notes.add({ ...quote(), c }); close(); return q };
      const tip = (b, t, key) => { b.dataset.tip = t; if (key) b.dataset.key = key; b.setAttribute("aria-label", t); return b };
      row.append(...inks(keepIt), el("span", "sep"), tip(btn("tb", "Note", "note", () => { const q = keepIt(S.ink); Pop.edit(q, true) }), "Highlight it and write a note", "N"), tip(btn("ib", "", "todo", () => { Notes.quote(quote()); close() }), "Put it in the notepad", "P"), tip(btn("ib", "", "copy", () => { copyText(quote().t); close() }), "Copy the text", "Ctrl C"), tip(btn("ib", "", "play", () => { const b = Book.boxes(s.n, s.a, s.b)[0]; close(); Player.fromSpot(s.n, b[0] + 3, (b[1] + b[3]) / 2) }), "Read from here")); if (!voice) row.lastChild.remove();
      P.replaceChildren(row); P.pick = i => keepIt(i); P.hidden = false; place(s.n, span(Book.boxes(s.n, s.a, s.b)));
    },
    edit(q, write) {         /* a highlight that exists */
      close(); m = q; const row = el("div", "row"), show = () => row.querySelectorAll(".ink").forEach((b, i) => b.setAttribute("aria-pressed", i === q.c)), T = el("textarea"), B = q.a != null ? Book.boxes(q.p, q.a, q.b) : [[850, 60, 950, 90]];
      row.append(...inks(i => { Notes.set(q, { c: i }); S.ink = i; keep(); show(); name.textContent = Notes.name(i) })); const tip = (b, t) => { b.dataset.tip = t; b.setAttribute("aria-label", t); return b };
      row.append(el("span", "sep")); if (Player.has(q.k || "")) row.append(tip(btn("ib", "", "play", () => { close(); Player.fromSpot(q.p, B[0][0] + 3, (B[0][1] + B[0][3]) / 2) }), "Read from here")); row.append(tip(btn("ib", "", "todo", () => { Notes.quote(q); close() }), "Put it in the notepad"), tip(btn("ib", "", "copy", () => { copyText(q.t || q.n || "") }), "Copy the text"), tip(btn("ib", "", "bin", () => { m = null; close(); Notes.del(q) }), "Delete"));
      const name = el("div", "name", Notes.name(q.c)); T.placeholder = "Write a note about this…"; T.value = q.n || ""; T.setAttribute("aria-label", "Note"); T.oninput = () => Notes.set(q, { n: T.value }, true); T.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape" || e.key === "Enter" && (e.ctrlKey || e.metaKey)) close() };
      P.replaceChildren(row, name, T); P.pick = null; P.hidden = false; show(); place(q.p, span(B)); if (write) T.focus();
    },
    key(e) { if (P.hidden) return false; if (e.key === "Escape") { close(); return true } if (P.pick && /^[1-5]$/.test(e.key)) { P.pick(e.key - 1); return true } if (P.pick && /^[np]$/i.test(e.key) && !e.ctrlKey) { P.querySelectorAll(".tb,.ib")[/n/i.test(e.key) ? 0 : 1].click(); return true } if (P.pick && (e.ctrlKey || e.metaKey) && e.key === "c") { P.querySelectorAll(".ib")[1].click(); return true } return false }
  };
})();
