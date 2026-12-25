/* PDF books, read beside the page (in a worker: pdf.js, or by node: tests/check.cjs): how many pages, their sizes, names and contents, every word with its place, the links,
   and the pages as pictures, light or dark. The work itself is done by PDFium (folder pdfium), the PDF engine of Chrome.

   Dark pages are not a negative. Every object of a page gets another color by what it is: paper gets dark, black writing gets light,
   white writing on red or black boxes stays white, red stays red, photos and drawings stay as they are, with everything that is printed on them.
   Pictures that are only paper or only print (torn strips, black signs, the strip of numbers at the bottom) get dark too, and dark figures that were cut out get a soft light behind them. */
"use strict";
function Pages(M) {
  const PAPER = [.078, .09, .098], INK = [.925, .894, .873], RAISED = [.157, .173, .188], GLOW = [.369, .424, .471], ONE = [1, 0, 0, 1, 0, 0], q = M._malloc(8192), I = q >> 2, docs = new Map(); let count = 0;
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2], byte = v => Math.round(Math.max(0, Math.min(1, v)) * 255);
  const mul = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
  const round = (b, m) => { const X = [], Y = []; for (const [x, y] of [[b[0], b[1]], [b[2], b[1]], [b[0], b[3]], [b[2], b[3]]]) { X.push(x * m[0] + y * m[2] + m[4]); Y.push(x * m[1] + y * m[3] + m[5]) } return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] };
  const text = f => { const n = f(q, 8000); return n > 2 ? new TextDecoder("utf-16le").decode(M.HEAPU8.slice(q, q + n - 2)).replace(/[\0-\x1f\u200b-\u200f\ufeff]+/g, " ").trim() : "" };

  /* ---- a book ---- */
  function open(bytes, key) {         /* key: the password, if it has one */
    const at = M._malloc(bytes.length); M.HEAPU8.set(bytes, at); const k = new TextEncoder().encode((key || "") + "\0"), word = M._malloc(k.length); M.HEAPU8.set(k, word); const d = M._FPDF_LoadMemDocument(at, bytes.length, key ? word : 0); M.HEAPU8.fill(0, word, word + k.length); M._free(word); if (!d) { const e = M._FPDF_GetLastError(); M._free(at); return { error: e === 4 ? "password" : e === 5 ? "guarded" : "damaged" } }
    const n = M._FPDF_GetPageCount(d), D = { d, at, n, pages: new Map(), kinds: new Map() }, sizes = [], labels = [], toc = []; if (!n) { M._FPDF_CloseDocument(d); M._free(at); return { error: "damaged" } } docs.set(++count, D);
    for (let i = 0; i < n; i++) { sizes.push(M._FPDF_GetPageSizeByIndexF(d, i, q) ? [+M.HEAPF32[I].toFixed(1), +M.HEAPF32[I + 1].toFixed(1)] : [612, 792]); labels.push(text((b, l) => M._FPDF_GetPageLabel(d, i, b, l))) }
    const pre = printed(count, n) ?? often(labels.map((l, i) => /^\d{1,4}$/.test(l) ? [i + 1 - l] : []).filter(S => S.length)), seen = new Set(), go = (from, lv) => { for (let b = M._FPDFBookmark_GetFirstChild(d, from); b && !seen.has(b) && toc.length < 4000; b = M._FPDFBookmark_GetNextSibling(d, b)) { seen.add(b); const t = text((x, l) => M._FPDFBookmark_GetTitle(b, x, l)); let to = M._FPDFBookmark_GetDest(d, b); if (!to) { const a = M._FPDFBookmark_GetAction(b); if (a && M._FPDFAction_GetType(a) === 1) to = M._FPDFAction_GetDest(d, a) } const p = to ? M._FPDFDest_GetDestPageIndex(d, to) : -1; if (t && p >= 0) toc.push([t, p, lv]); if (lv < 6) go(b, lv + 1) } }; go(0, 1);
    return { doc: count, n, sizes, pre, toc };
  }
  /* how many pages come before page 1: from the numbers that are printed at the top or the bottom of a few pages, or else from the names the file has for its pages. null: nobody knows */
  const often = (L, least = 3) => { const C = new Map(); let best = null; for (const S of L) for (const v of S) { C.set(v, (C.get(v) || 0) + 1); if (best == null || C.get(v) > C.get(best)) best = v } return best != null && C.get(best) >= Math.max(least, .6 * L.length) ? best : null };         /* L: what every page says, one page can say several things */
  function printed(id, n) {
    const L = [], some = Math.min(n, 12), t = Date.now(); for (let i = 0; i < some && !(i > 5 && Date.now() - t > 900); i++) { const p = n > 12 ? Math.round(n * (.1 + .8 * i / 11)) : i, w = words(id, p), T = w.t.split(" "), S = new Set(); w.l.forEach(([a, y0, y1], j) => { if (y0 < 120 || y1 > 880) for (const q of [a, (w.l[j + 1] ? w.l[j + 1][0] : T.length) - 1]) if (/^\d{1,3}$/.test(T[q])) S.add(p + 1 - T[q]) }); if (S.size) L.push([...S]) } return often(L, some > 3 ? 4 : 3);
  }
  function close(id) { const D = docs.get(id); if (!D) return; docs.delete(id); for (const p of D.pages.values()) M._FPDF_ClosePage(p.h); M._FPDF_CloseDocument(D.d); M._free(D.at) }
  function page(D, n) {         /* a page that was opened stays open for a while: drawing it again in another size is much faster then */
    let p = D.pages.get(n); if (p) { D.pages.delete(n); D.pages.set(n, p); return p } const h = M._FPDF_LoadPage(D.d, n); if (!h) return null;
    if (D.pages.size >= 8) { const [k, old] = D.pages.entries().next().value; D.pages.delete(k); M._FPDF_ClosePage(old.h) } p = { n, h, w: M._FPDF_GetPageWidthF(h) || 612, t: M._FPDF_GetPageHeightF(h) || 792, dark: false, list: null }; D.pages.set(n, p); return p;
  }

  /* ---- drawing ---- */
  const canvas = (W, H, color) => { const b = M._FPDFBitmap_Create(W, H, 1); if (!b) throw new Error("no memory"); M._FPDFBitmap_FillRect(b, 0, 0, W, H, color >>> 0); return b }, bytes = (b, H) => M.HEAPU8.subarray(M._FPDFBitmap_GetBuffer(b), M._FPDFBitmap_GetBuffer(b) + M._FPDFBitmap_GetStride(b) * H);         /* red, green, blue, alpha */
  const paint = (b, h, W, H, x = 0, y = 0) => M._FPDF_RenderPageBitmap(b, h, -x, -y, W, H, 0, 0x11), hex = c => 0xff000000 + (byte(c[2]) << 16) + (byte(c[1]) << 8) + byte(c[0]);         /* 0x11: with what others wrote on the page, and red before blue. That turns the color of the paper too */
  function draw(id, n, W, H, dark) {
    const D = docs.get(id); if (!D) return null; W = Math.max(8, Math.min(6000, Math.round(W))); H = Math.max(8, Math.min(6000, Math.round(H))); const p = page(D, n); let c;
    if (p && dark) c = night(D, p, W, H); else { c = canvas(W, H, 0xffffffff); if (p) { if (p.dark) dress(p, p.list, false); paint(c, p.h, W, H) } } const data = bytes(c, H).slice(); M._FPDFBitmap_Destroy(c); return { W, H, data };
  }

  /* ---- dark pages ---- */
  function shade(v, kind, keep, under) {         /* kind: text or box. keep: a dark box with white writing on it. under: a light box in a color with dark writing on it */
    const c = v.slice(0, 3), hi = Math.max(...c), lo = Math.min(...c), s = hi - lo, L = lum(c);
    if (s < .13) { if (kind === "text") return L > .62 ? c : mix(INK, [.62, .59, .58], Math.min(1, L / .62)); if (L > .55) return mix(PAPER, [.322, .341, .361], Math.min(1, (1 - L) / .45)); return keep ? mix(RAISED, [.322, .341, .361], L / .55) : mix(INK, [.62, .59, .58], L / .55) }         /* white, gray, black */
    if (hi - c[0] < .02 && c[0] > c[1] + .1 && Math.abs(c[1] - c[2]) < .16 && L > .72) return mix(PAPER, [.62, .13, .11], Math.min(1, s * 1.5));         /* pink rows of tables */
    if (kind === "text") return L > .5 ? c : c[0] === hi ? mix(c, [1, 1, 1], .16) : mix(c, [1, 1, 1], .45); return under || L > .8 && s < .45 ? mix(PAPER, c.map(x => x * .6), .55) : c.map(x => x * .9);         /* a color without writing on it stays bright */
  }
  const color = (o, get) => get(o, q, q + 4, q + 8, q + 12) ? [M.HEAPU32[I] / 255, M.HEAPU32[I + 1] / 255, M.HEAPU32[I + 2] / 255, M.HEAPU32[I + 3]] : null, bounds = o => M._FPDFPageObj_GetBounds(o, q, q + 4, q + 8, q + 12) ? [M.HEAPF32[I], M.HEAPF32[I + 1], M.HEAPF32[I + 2], M.HEAPF32[I + 3]] : null;
  function place(p, b) {         /* a box of the file in shares of the page, from its upper left corner (the page may be turned or cut) */
    const at = (x, y) => { M._FPDF_PageToDevice(p.h, 0, 0, 100000, 100000, 0, x, y, q, q + 4); return [M.HEAP32[I] / 1e5, M.HEAP32[I + 1] / 1e5] }, [a, c] = at(b[0], b[1]), [d, e] = at(b[2], b[3]); return [Math.min(a, d), Math.min(c, e), Math.max(a, d), Math.max(c, e)];
  }
  function objects(p) {         /* everything on a page, in the order it is drawn: 1 text, 2 a shape, 3 a picture, 4 a shading */
    const L = [], go = (n, get, m, deep) => { for (let i = 0; i < n && L.length < 60000; i++) { const o = get(i), t = M._FPDFPageObj_GetType(o); if (t === 5 && deep < 12) { const f = M._FPDFPageObj_GetMatrix(o, q) ? [...M.HEAPF32.subarray(I, I + 6)] : ONE; go(M._FPDFFormObj_CountObjects(o), j => M._FPDFFormObj_GetObject(o, j), mul(f, m), deep + 1) } else L.push({ o, t, m }) } }; go(M._FPDFPage_CountObjects(p.h), i => M._FPDFPage_GetObject(p.h, i), ONE, 0);
    for (const x of L) { const b = bounds(x.o); x.b = b ? place(p, x.m === ONE ? b : round(b, x.m)) : null } return L;
  }
  function letters(p) {         /* the middle of every light letter (white, or a bright color like green) and of every dark one: a black box behind light letters has to stay dark, and a yellow one behind dark letters gets dark */
    const T = M._FPDFText_LoadPage(p.h), W = [], K = []; if (!T) return [W, K]; const n = Math.min(40000, M._FPDFText_CountChars(T)); for (let i = 0; i < n; i++) { if (M._FPDFText_GetUnicode(T, i) <= 32 || !M._FPDFText_GetFillColor(T, i, q, q + 4, q + 8, q + 12)) continue; const v = [M.HEAPU32[I] / 255, M.HEAPU32[I + 1] / 255, M.HEAPU32[I + 2] / 255], l = lum(v), T_ = l > .62 || l > .45 && Math.max(...v) - Math.min(...v) > .3 ? W : K; if (M._FPDFText_GetCharBox(T, i, q, q + 8, q + 16, q + 24)) { const F = M.HEAPF64, k = q >> 3, b = place(p, [F[k], F[k + 2], F[k + 1], F[k + 3]]); T_.push([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]) } } M._FPDFText_ClosePage(T); return [W, K];
  }
  const activate = (L, on) => { for (const x of L) M._FPDFPageObj_SetIsActive(x.o, on ? 1 : 0) };
  function dress(p, L, dark) {         /* the colors of these objects */
    for (const x of L) if (x.c) { const c = dark ? x.v : x.c; if (c[0]) M._FPDFPageObj_SetFillColor(x.o, ...c[0]); if (c[1]) M._FPDFPageObj_SetStrokeColor(x.o, ...c[1]) } if (L === p.list) p.dark = dark;
  }
  function alone(p, x, W, H) {         /* one picture without anything else, and only its part of the page. Everything has to be switched off */
    const x0 = Math.max(0, Math.floor(x.b[0] * W) - 1), y0 = Math.max(0, Math.floor(x.b[1] * H) - 1), w = Math.min(W, Math.ceil(x.b[2] * W) + 1) - x0, h = Math.min(H, Math.ceil(x.b[3] * H) + 1) - y0; if (w < 1 || h < 1) return null;
    const b = canvas(w, h, 0); M._FPDFPageObj_SetIsActive(x.o, 1); paint(b, p.h, W, H, x0, y0); M._FPDFPageObj_SetIsActive(x.o, 0); return { b, x0, y0, w, h, W, H };
  }
  function kind(p, x, a) {         /* what a picture is: "print" (paper, or black and red print: gets other colors), "figure" (dark, cut out), or a photo. a: the picture alone */
    const { w, h } = a, A = bytes(a.b, h), k = Math.max(1, Math.floor(Math.sqrt(w * h / 5000))), clear = [], size = (x.b[2] - x.b[0]) * (x.b[3] - x.b[1]); let all = 0, light = 0, black = 0, gray = 0, red = 0, other = 0;
    for (let y = Math.min(1, h - 1); y < h; y += k) for (let c = Math.min(1, w - 1); c < w; c += k) { const i = (y * w + c) * 4; all++; if (A[i + 3] < 70) { clear.push([(a.x0 + c) / a.W, (a.y0 + y) / a.H]); continue } const R = A[i] / 255, G = A[i + 1] / 255, B = A[i + 2] / 255, hi = Math.max(R, G, B), s = hi - Math.min(R, G, B), L = .3 * R + .59 * G + .11 * B; if (s < .14) L > .76 ? light++ : L < .26 ? black++ : gray++; else if (R === hi && Math.abs(G - B) < .13) red++; else other++ }
    const o = all - clear.length, out = clear.length / all; if (o < 12) return "photo"; light /= o; black /= o; gray /= o; red /= o; other /= o;
    let r = light > .93 || light > .25 && light + red > .97 || out > .2 && red < .02 && light < .03 && (black > .93 || size < .002 && black > .6 && other < .02) || size > .7 && light > .6 && other < .1 ? "print" : out > .25 && black > .45 && light < .15 ? "figure" : "photo";
    if (r === "print" && out > .3) {         /* print that was cut out: only on white paper. A white sign on a blue box stays white */
      const under = p.list.slice(0, x.i).filter(y => !y.big), over = p.list.filter(y => y.big && y.i < x.i), H = 400, W = Math.max(8, Math.round(H * p.w / p.t)), S = canvas(W, H, 0xffffffff), was = p.dark; if (was) dress(p, under, false); activate(under, 1); paint(S, p.h, W, H); activate(under, 0); if (was) dress(p, under, true); const E = bytes(S, H); let white = 0;
      for (const [u, v] of clear) { const i = (Math.min(H - 1, Math.floor(v * H)) * W + Math.min(W - 1, Math.floor(u * W))) * 4; if (Math.min(E[i], E[i + 1], E[i + 2]) > 200 && !over.some(y => u > y.b[0] && u < y.b[2] && v > y.b[1] && v < y.b[3])) white++ } M._FPDFBitmap_Destroy(S); if (white < .7 * clear.length) r = "photo";
    } return r;
  }
  function study(D, p) {         /* what is on a page, and its colors for the dark. Once for every page */
    const L = p.list = objects(p), [W, K] = L.some(x => x.t === 1) ? letters(p) : [[], []], on = (T, b) => T.some(([a, c]) => a > b[0] - .001 && a < b[2] + .001 && c > b[1] - .001 && c < b[3] + .001), P = L.filter(x => (x.t === 3 || x.t === 4) && x.b); L.forEach((x, i) => x.i = i);
    for (const x of L) {
      if (x.t !== 1 && x.t !== 2) continue; const b = x.b; let keep = false, line = x.t === 1, thick = false; if (x.t === 2) { keep = !!b && ((b[2] - b[0]) * (b[3] - b[1]) > .03 || on(W, b)); line = !!M._FPDFPath_GetDrawMode(x.o, q, q + 4) && !!M.HEAP32[I + 1]; thick = line && !!M._FPDFPageObj_GetStrokeWidth(x.o, q) && M.HEAPF32[I] * Math.hypot(x.m[0], x.m[1]) > 4.5 }
      const c = color(x.o, M._FPDFPageObj_GetFillColor), s = line ? color(x.o, M._FPDFPageObj_GetStrokeColor) : null, day = v => v && [byte(v[0]), byte(v[1]), byte(v[2]), v[3]], new_ = (v, k, keep, under) => v && [...shade(v, k, keep, under).map(byte), v[3]], under = x.t === 2 && !!c && !!b && Math.max(...c.slice(0, 3)) - Math.min(...c.slice(0, 3)) >= .13 && lum(c) > .5 && M._FPDFPath_CountSegments(x.o) < 40 && on(K, b);         /* a box or a circle. A long line around the letters is not under them */
      x.c = [day(c), day(s)]; x.v = [new_(c, x.t === 1 ? "text" : "box", keep, under), new_(s, "box", thick && keep)]; x.other = x.c.some((v, i) => v && v.some((a, j) => Math.abs(a - x.v[i][j]) > 8));
    }
    const many = P.length > 90; for (const x of P) { x.pic = true; const w = x.b[2] - x.b[0], h = x.b[3] - x.b[1], px = x.t === 3 && M._FPDFImageObj_GetImagePixelSize(x.o, q, q + 4) ? M.HEAPU32[I] * M.HEAPU32[I + 1] : 0; x.big = px > 3e6; if (px && !many) { x.key = [M.HEAPU32[I], M.HEAPU32[I + 1], M._FPDFImageObj_GetImageDataRaw(x.o, 0, 0), w.toFixed(2), h.toFixed(2)].join(); x.kind = D.kinds.get(x.key) } else if (many) x.kind = "photo"; x.over = w * h > .0006 && L.some(y => y.i > x.i && y.other && y.b && y.b[0] < x.b[2] - .002 && y.b[2] > x.b[0] + .002 && y.b[1] < x.b[3] - .002 && y.b[3] > x.b[1] + .002) }
  }
  /* The page is drawn in its own order. Writing and shapes in their new colors, and pictures that need something special one by one: every big picture has to be unpacked only once */
  function night(D, p, W, H) {
    if (!p.list) study(D, p); const L = p.list, C = canvas(W, H, hex(PAPER)); let E = 0, K = null, run = []; if (!p.dark) dress(p, L, true); activate(L, 0);
    const know = (x, a) => { x.kind = kind(p, x, a); if (x.key) D.kinds.set(x.key, x.kind) }; for (const x of L) if (x.pic && !x.big && !x.kind) { const h = Math.round(Math.min(1400, Math.max(300, 90 / Math.max(.02, Math.min(x.b[3] - x.b[1], (x.b[2] - x.b[0]) * p.w / p.t))))), a = alone(p, x, Math.max(8, Math.round(h * p.w / p.t)), h); if (a) { know(x, a); M._FPDFBitmap_Destroy(a.b) } else x.kind = "photo" }
    const flush = () => { if (!run.length) return; activate(run, 1); paint(C, p.h, W, H); if (E) { dress(p, run, false); paint(E, p.h, W, H); dress(p, run, true) } activate(run, 0); run = [] };
    for (const x of L) {
      if (!x.pic || !(x.big || x.kind === "print" || x.kind === "figure" || x.over)) { run.push(x); continue } flush(); const a = alone(p, x, W, H); if (!a) continue; if (!x.kind) know(x, a);
      if (x.kind === "figure") glow(C, a, W, H); lay(C, a, W, H, x.kind === "print"); if (x.over && x.kind !== "print") { E ||= canvas(W, H, 0xffffffff); K ||= new Uint8Array(W * H); const A = bytes(a.b, a.h); for (let y = 0; y < a.h; y++) for (let c = 0, i = y * a.w * 4 + 3, j = (a.y0 + y) * W + a.x0; c < a.w; c++, i += 4, j++) if (A[i] > K[j]) K[j] = A[i] } if (E) lay(E, a, W, H); M._FPDFBitmap_Destroy(a.b);
    } flush(); activate(L, 1);
    if (E) { const A = bytes(E, H), Z = bytes(C, H); for (let i = 0, j = 0; j < K.length; i += 4, j++) { const k = K[j]; if (k < 230) continue; const t = Math.min(1, (k - 229) / 25); Z[i] += (A[i] - Z[i]) * t; Z[i + 1] += (A[i + 1] - Z[i + 1]) * t; Z[i + 2] += (A[i + 2] - Z[i + 2]) * t } M._FPDFBitmap_Destroy(E) } return C;         /* what is printed on a photo keeps its colors */
  }
  function lay(C, a, W, H, print) {         /* a picture onto the page. print: paper gets dark and black gets light, colors stay */
    const A = bytes(a.b, a.h), Z = bytes(C, H), at = (v, c) => (PAPER[c] + (INK[c] - PAPER[c]) * Math.max(0, Math.min(1, v))) * 255;
    for (let y = 0; y < a.h; y++) for (let c = 0, i = y * a.w * 4, j = ((a.y0 + y) * W + a.x0) * 4; c < a.w; c++, i += 4, j += 4) {
      const k = A[i + 3]; if (!k) continue; let R = A[i], G = A[i + 1], B = A[i + 2]; if (print) { const hi = Math.max(R, G, B) / 255, lo = Math.min(R, G, B) / 255, t = 1 - hi - lo + .25 * (hi - lo); R = at(R / 255 + t, 0); G = at(G / 255 + t, 1); B = at(B / 255 + t, 2) } if (k > 253) { Z[j] = R; Z[j + 1] = G; Z[j + 2] = B; continue } const t = k / 255; Z[j] += (R - Z[j]) * t; Z[j + 1] += (G - Z[j + 1]) * t; Z[j + 2] += (B - Z[j + 2]) * t;
    }
  }
  function glow(C, a, W, H) {         /* a soft light behind a dark figure. Worked out small, that is quick and just as soft */
    const s = Math.max(1, H / 260), w = Math.ceil(a.w / s) + 24, h = Math.ceil(a.h / s) + 24, A = bytes(a.b, a.h), v = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = Math.floor((x - 12 + .5) * s), Y = Math.floor((y - 12 + .5) * s); if (X >= 0 && Y >= 0 && X < a.w && Y < a.h) v[y * w + x] = A[(Y * a.w + X) * 4 + 3] / 255 }
    const soft = (v, r) => { let x = v; for (let n = 0; n < 3; n++) for (const [len, lines, step, next] of [[w, h, 1, w], [h, w, w, 1]]) { const o = new Float32Array(w * h); for (let l = 0; l < lines; l++) { let sum = 0; for (let i = 0; i <= r && i < len; i++) sum += x[l * next + i * step]; for (let i = 0; i < len; i++) { o[l * next + i * step] = sum / (2 * r + 1); if (i + r + 1 < len) sum += x[l * next + (i + r + 1) * step]; if (i - r >= 0) sum -= x[l * next + (i - r) * step] } } x = o } return x };
    const wide = soft(v, 3), near = soft(v, 1), Z = bytes(C, H), x0 = Math.max(0, Math.floor(a.x0 - 11 * s)), x1 = Math.min(W, Math.ceil(a.x0 + a.w + 11 * s)), y0 = Math.max(0, Math.floor(a.y0 - 11 * s)), y1 = Math.min(H, Math.ceil(a.y0 + a.h + 11 * s));
    for (let y = y0; y < y1; y++) { const f = Math.min(h - 1.001, Math.max(0, (y - a.y0 + .5) / s + 11.5)), l = Math.floor(f), fy = f - l; for (let x = x0, i = (y * W + x0) * 4; x < x1; x++, i += 4) { const g = Math.min(w - 1.001, Math.max(0, (x - a.x0 + .5) / s + 11.5)), c = Math.floor(g), fx = g - c, k = l * w + c, z = v => (v[k] * (1 - fx) + v[k + 1] * fx) * (1 - fy) + (v[k + w] * (1 - fx) + v[k + w + 1] * fx) * fy, t = Math.min(1, .62 * z(wide) + .5 * z(near)); if (t < .01) continue; Z[i] += (GLOW[0] * 255 - Z[i]) * t; Z[i + 1] += (GLOW[1] * 255 - Z[i + 1]) * t; Z[i + 2] += (GLOW[2] * 255 - Z[i + 2]) * t } }
  }

  /* ---- every word with its place, in thousandths of the page: the same form as Book/words.js
     {t: "all words", x: [left, right of each word ...], l: [[first word, top, bottom, light writing?] of each line], k: [[x0, y0, x1, y1, page it points to, 1: of the rulebook] ...]} ---- */
  function words(id, n) {
    const D = docs.get(id), none = { t: "", x: [], l: [], k: [] }; if (!D) return none; const p = page(D, n); if (!p) return none; if (p.dark) dress(p, p.list, false); const T = M._FPDFText_LoadPage(p.h), L = []; if (!T) return none; const N = Math.min(60000, M._FPDFText_CountChars(T)); let word = null, line = null, cut = true;
    const end = () => {
      const w = word; word = null; if (!w) return; const s = w.s.normalize("NFKC").replace(/\u00ad/g, "-").replace(/\s/g, "").replace(/^[▶◀►◄■●]+|[▶◀►◄■●]+$/g, ""); if (!/[\w!-/:-@…—–‘’“”+=×•À-ɏ]/.test(s)) return; const [x0, y0, x1, y1] = place(p, w.b).map(v => v * 1000), h = y1 - y0; if (x1 < 0 || y1 < 0 || x0 > 1000 || y0 > 1000 || !(h > 0)) return;
      const e = line && line.w[line.w.length - 1], same = !cut && e && !w.turned && !line.turned && Math.abs((y0 + y1) / 2 - (line.y0 + line.y1) / 2) < .6 * Math.max(h, line.y1 - line.y0) && x0 > e[2] - 4 && (x0 - e[2]) * p.w < 1.9 * h * p.t; if (!same) { line = { w: [], y0, y1, light: 0, turned: w.turned }; L.push(line) } line.w.push([s, x0, x1]); line.y0 = Math.min(line.y0, y0); line.y1 = Math.max(line.y1, y1); line.light += w.light ? 1 : -1; cut = false;
    };
    for (let i = 0; i < N; i++) {
      const u = M._FPDFText_GetUnicode(T, i); if (u === 10 || u === 13) { end(); cut = true; continue } if (u <= 32 && u !== 2 || u === 160 || M._FPDFText_IsGenerated(T, i) === 1) { end(); continue } if (!M._FPDFText_GetLooseCharBox(T, i, q)) continue; const F = M.HEAPF32, b = [F[I], F[I + 3], F[I + 2], F[I + 1]], c = u === 2 || u === 0xfffe ? "-" : u >= 0xe000 && u < 0xf900 ? "" : String.fromCodePoint(u); if (!c) continue;
      if (!word) { const a = M._FPDFText_GetCharAngle(T, i), g = M._FPDFText_GetFillColor(T, i, q, q + 4, q + 8, q + 12); word = { s: "", b, turned: a > .1 && a < 6.18, light: !!g && lum([M.HEAPU32[I] / 255, M.HEAPU32[I + 1] / 255, M.HEAPU32[I + 2] / 255]) > .62 } } else word.b = [Math.min(word.b[0], b[0]), Math.min(word.b[1], b[1]), Math.max(word.b[2], b[2]), Math.max(word.b[3], b[3])]; word.s += c;
    } end(); M._FPDFText_ClosePage(T);
    const all = [], x = [], l = []; for (const q of L) { l.push([all.length, Math.round(q.y0), Math.round(q.y1), q.light > 0 ? 1 : 0]); for (const [s, a, b] of q.w) { all.push(s); x.push(Math.round(a), Math.round(b)) } } return { t: all.join(" "), x, l, k: links(D, p) };
  }
  function links(D, p) {
    const K = []; M.HEAP32[I] = 0; for (let i = 0; i < 2000 && M._FPDFLink_Enumerate(p.h, q, q + 4); i++) { const k = M.HEAPU32[I + 1]; let to = M._FPDFLink_GetDest(D.d, k), inside = !!to; if (!to) { const a = M._FPDFLink_GetAction(k); if (a && M._FPDFAction_GetType(a) === 1) { inside = true; to = M._FPDFAction_GetDest(D.d, a) } } const at = to ? M._FPDFDest_GetDestPageIndex(D.d, to) : -1;         /* -1: it leads to a place in here that can't be found. Text.tidy() looks at the number that is printed there */ if (!inside || !M._FPDFLink_GetAnnotRect(k, q + 8)) continue; const F = M.HEAPF32, b = place2([F[I + 2], F[I + 5], F[I + 4], F[I + 3]]); if (b[2] > b[0] && b[3] > b[1]) K.push([...b, at]) } return K;
    function place2(b) { const save = M.HEAP32[I], r = place(p, b).map(v => Math.round(v * 1000)); M.HEAP32[I] = save; return r }
  }
  return { open, close, draw, words, has: id => docs.has(id) };
}

/* in the app: a worker, made of pdfium.js (as the function engine), text.js and this file (pdf.js puts them together). It gets the machine code of PDFium first, then one wish after the other */
if (typeof importScripts === "function") {
  let P = null; const wait = [], read = new Map();         /* read: the words of the pages that were read so far, by book */
  onmessage = e => { const m = e.data; if (m.wasm) return begin(m.wasm); P ? answer(m) : wait.push(m) };
  const begin = wasm => {
    const M = { wasmBinary: wasm, print() { }, printErr() { }, onAbort(w) { postMessage({ gone: String(w) }) }, onRuntimeInitialized() {
      M._FPDF_InitLibrary(); P = Pages(M); postMessage({ ready: true }); wait.splice(0).forEach(answer);
      P.read = (id, n) => { if (!read.has(id)) read.set(id, []); read.get(id)[n] = P.words(id, n); return true };
      P.text = (id, pre, n) => { const W = read.get(id); read.delete(id); return W && W.filter(Boolean).length >= n ? Text.tidy(W, v => v - 1 + pre) : null };         /* all of them, without what stands on every page */
    } }; engine(M);
  };
  const answer = m => {
    try {
      const [f, ...a] = m.ask; if (/^(draw|read)$/.test(f) && !P.has(a[0])) throw new Error("closed"); if (f !== "draw") return postMessage({ k: m.k, r: P[f](...a) }); const d = P.draw(...a); if (!d) return postMessage({ k: m.k, r: null });
      createImageBitmap(new ImageData(new Uint8ClampedArray(d.data.buffer), d.W, d.H)).then(b => postMessage({ k: m.k, r: b }, [b]), () => postMessage({ k: m.k, r: null }));
    } catch (x) { postMessage({ k: m.k, error: String(x && x.message || x) }) }
  };
} else if (typeof module === "object") module.exports = Pages;
