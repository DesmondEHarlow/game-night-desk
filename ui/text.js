/* The words on the pages of a book. For every page there is an entry, made by the PDF engine (pdfwork.js):
     { t: "all words with one space between them", x: [left, right of each word ...], l: [[first word, top, bottom, light writing on dark paper?] for every line], k: [[x0, y0, x1, y1, the page it points to, 1: a page of the rulebook] for every link] }
   Places are in thousandths of the width and height of the page. Nothing in here touches the window: the PDF engine works beside the page and uses this file too. */
"use strict";
const Text = (() => {
  /* the lines of a page: { a, b: first and last word, x0, y0, x1, y1, dark: light writing } */
  function lines(w) { if (!w) return []; if (!w.L) { w.T = w.t ? w.t.split(" ") : []; const end = i => (w.l[i + 1] ? w.l[i + 1][0] : w.T.length) - 1; w.L = w.l.map((l, i) => ({ a: l[0], b: end(i), y0: l[1], y1: l[2], dark: l[3], x0: w.x[2 * l[0]], x1: w.x[2 * end(i) + 1] })) } return w.L }
  /* the words a to b as boxes, one for every line of text. The last number of a box: light writing on dark paper. night: the page is dark, then all of it is */
  function boxes(w, a, b, night) {
    const out = []; for (const l of lines(w)) { if (l.b < a || l.a > b) continue; const x0 = w.x[2 * Math.max(a, l.a)], x1 = w.x[2 * Math.min(b, l.b) + 1], q = out[out.length - 1]; if (q && Math.abs(q[1] - l.y0) < 4 && x0 - q[2] > -4 && x0 - q[2] < 26 && (night || q[4] === l.dark)) { q[2] = Math.max(q[2], x1); q[3] = Math.max(q[3], l.y1) } else out.push([x0 - 2, l.y0, x1 + 2, l.y1, night ? 1 : l.dark]) } return out;
  }
  /* is word i cut in two at the end of its line? "con-" and "tainer" */
  const cut = (T, i) => /[a-z]-$/.test(T[i]) && /^[a-z]/.test(T[i + 1] || "");
  function text(w, a, b) { const ends = new Set(lines(w).map(l => l.b)), T = w.T; let s = ""; for (let i = a; i <= b; i++) s += ends.has(i) && i < b && cut(T, i) ? T[i].slice(0, -1) : T[i] + (i < b ? " " : ""); return s }
  /* a page as one long text to search in: { s, low: small letters, at: where every word begins } */
  const low = s => s.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
  function flat(w) { const ends = new Set(lines(w).map(l => l.b)), T = w?.T || [], at = []; let s = ""; for (let i = 0; i < T.length; i++) { at.push(s.length); s += ends.has(i) && cut(T, i) ? T[i].slice(0, -1) : T[i] + " " } return { s, low: low(s), at } }

  /* where these words stand on a page: [first word, last word], or null */
  function find(w, t) { if (!w || !t) return null; const f = flat(w), i = f.low.indexOf(low(t)); if (i < 0) return null; const at = c => { let k = 0; while (k + 1 < f.at.length && f.at[k + 1] <= c) k++; return k }; return [at(i), at(i + t.length - 1)] }

  /* searching. word: where a word of s begins with x, or -1. "ice" is not in "dice" */
  const word = (s, x) => { const w = /^\w/.test(x); let i = -1; while ((i = s.indexOf(x, i + 1)) >= 0) if (!(w && i && /\w/.test(s[i - 1]))) return i; return -1 };
  /* one or many: "injury" finds "injuries" too, and "weapons" finds "weapon" */
  const both = x => x.length < 4 ? [x] : /[^aeiou]y$/.test(x) ? [x, x.slice(0, -1) + "ies"] : /ies$/.test(x) ? [x, x.slice(0, -3) + "y"] : /[^s]s$/.test(x) ? [x, x.slice(0, -1)] : [x], seek = (s, x) => { for (const w of both(x)) { const i = word(s, w); if (i >= 0) return [i, w.length] } return null };
  /* the pages of a book that fit: all the words are on them. First come those with the words in a heading, then those where they stand together. T: every page from flat(), M: the headings, [title, page] */
  function hits(T, M, q) {
    const l = low(q).trim(), W = l.split(/\s+/).filter(Boolean), big = [...W].sort((a, b) => b.length - a.length)[0], L = both(l), H = new Map(), P = []; if (!W.length) return P;
    for (const [t, n] of M) { const s = low(t), v = !W.every(x => seek(s, x)) ? 0 : both(s).some(x => L.includes(x)) ? 3 : L.some(x => s.startsWith(x)) ? 2 : 1; if (v > (H.get(n)?.v || 0)) H.set(n, { t, v }) }
    T.forEach((t, n) => { const all = seek(t.low, l), i = all || (W.length > 1 && W.every(x => seek(t.low, x)) ? seek(t.low, big) : null), h = H.get(n); if (i || h) P.push({ n, i: i ? i[0] : -1, w: i ? t.s.slice(i[0], i[0] + i[1]) : "", exact: !!all, t: t.s, head: h?.t, v: h?.v || 0 }) }); return P.sort((x, y) => y.v - x.v || y.exact - x.exact || x.n - y.n);
  }

  /* fresh from the PDF: without the title that runs over every page and the page numbers, and without their links. In an index the whole entry becomes the link, not only its small number */
  function tidy(W, at = v => v) {         /* at(5): the page with the number 5 */
    for (const [n, w] of W.entries()) { for (const k of w.k) if (k[4] < 0) { const y = (k[1] + k[3]) / 2, l = lines(w).find(l => l.y0 < y && l.y1 > y && l.x0 < k[2] && l.x1 > k[0]), v = l && /(\d{1,3})$/.exec(w.T.slice(l.a, l.b + 1).join(" ")); k[4] = v ? at(+v[1]) : -1 } w.k = w.k.filter(k => k[4] >= 0 && k[4] < W.length && k[4] !== n) }
    const say = (w, l) => w.T.slice(l.a, l.b + 1).join(" "), top = new Map(), rim = new Map(), edge = k => k[3] < 70 || k[1] > 930; for (const w of W) { for (const l of lines(w)) if (l.y1 < 70) { const s = say(w, l); top.set(s, (top.get(s) || 0) + 1) } for (const k of w.k) if (edge(k)) rim.set(k[4], (rim.get(k[4]) || 0) + 1) }
    return W.map((w, n) => {
      const T = [], x = [], l = [], K = w.k.filter(k => !(edge(k) && rim.get(k[4]) > 2)).map(k => [...k]), L = lines(w); for (const q of L) { const s = say(w, q); if (q.y1 < 70 && top.get(s) > 2 || q.y0 > 930 && /^\d{1,3}$/.test(s)) continue; l.push([T.length, q.y0, q.y1, q.dark]); for (let i = q.a; i <= q.b; i++) { T.push(w.T[i]); x.push(w.x[2 * i], w.x[2 * i + 1]) } }
      if (L.filter(q => say(w, q).includes("..")).length > 20) for (const q of L) { const y = (q.y0 + q.y1) / 2, R = K.filter(k => k[1] - 2 < y && y < k[3] + 2 && k[0] < q.x1 + 3 && k[2] > q.x0).sort((a, b) => a[0] - b[0]); if (!R.length || !say(w, q).includes("..")) continue; R[0][0] = Math.min(R[0][0], q.x0); for (const k of R) { k[1] = q.y0; k[3] = q.y1 } }
      return { t: T.join(" "), x, l, k: K };
    });
  }

  /* "see page 5" and "CP:R page 377" are links in the rulebook, but only words in the expansion books. This finds them in entry w and adds the links.
     o: { pages: how many pages this book has, at(5) -> the page with this number, or -1, core: how many pages the rulebook has, 0: there is none, plus: this is an extra to a big book, and numbers that are too high belong to that one } */
  const PAGE = /\b(?:pages?|pgs?|pp)\b\.?\s*(\d{1,3})(?!\d)/gi, CORE = /(?:\bCP: ?R(?:ED)?|\bCPR(?:ED)?|\bcore (?:rule)?book|\brulebook|\bCyberpunk RED)\b[^.;]{0,18}$/i, AFTER = /^(?: *(?:to|and|-|–) *\d{1,3})? *(?:of|in) (?:the |your )?[^.;]{0,24}(?:\bcore\b|\brulebook|\bCyberpunk RED\b|\bCP:? ?R)/i, OTHER = /(?:black chrome|\bTotR\b[:\w ]{0,5}|tales of the red|street stories|hope reborn|\bELO|\bHL|\bHM|danger gal dossier|\bDGD|interface red(?: vol(?:ume|\.)? ?\d)?|mission kit|data pack)[\s,(–-]*$/i;
  function refs(w, o) {
    if (!w || w.refs) return w; w.refs = true; const F = flat(w), have = w.k.slice(), word = c => { let a = 0, b = F.at.length - 1; while (a < b) { const m = (a + b + 1) >> 1; F.at[m] <= c ? a = m : b = m - 1 } return a };
    for (const m of F.s.matchAll(PAGE)) {
      const before = F.s.slice(Math.max(0, m.index - 50), m.index), after = F.s.slice(m.index + m[0].length, m.index + m[0].length + 64), v = +m[1]; if (OTHER.test(before)) continue; const core = CORE.exec(before), mine = core || AFTER.test(after) ? -1 : o.at(v), big = mine < 0 && (core || AFTER.test(after) || !o.plus) && o.core && v < o.core; if (mine < 0 && !big) continue;
      const from = core && /^(?:CP: ?R(?:ED)?|CPR(?:ED)?) *$/i.test(core[0]) ? m.index - core[0].length : m.index; for (const b of boxes(w, word(from), word(m.index + m[0].length - 1), true)) if (!have.some(k => k[0] < b[2] && k[2] > b[0] && k[1] < b[3] && k[3] > b[1])) w.k.push(big ? [b[0] + 2, b[1], b[2] - 2, b[3], v, 1] : [b[0] + 2, b[1], b[2] - 2, b[3], mine]);
    } return w;
  }
  return { lines, boxes, text, low, flat, find, word, hits, tidy, refs };
})();
if (typeof module === "object" && module.exports) module.exports = Text;
