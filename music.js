/* The music: every song in a folder of the user, with the title, artist, album, length and cover from inside the files. It only reads there, it never changes anything.
   MP3 (ID3 2.2 to 2.4), FLAC and M4A are read; for everything else the names of the file and its folder have to do. */
"use strict";
const fs = require("fs"), path = require("path"), crypto = require("crypto"), { pathToFileURL } = require("url");
const SONG = /\.(mp3|m4a|m4b|aac|flac|ogg|oga|opus|wav|weba)$/i, DISC = /^(disc|disk|cd|side)[\s_-]*\w{1,3}$/i, clean = s => String(s).replace(/\0+$/, "").replace(/\0/g, ", ").replace(/\s+/g, " ").trim();
const NAMES = { TIT2: "t", TT2: "t", TPE1: "a", TP1: "a", TALB: "b", TAL: "b", TRCK: "n", TRK: "n", TPOS: "d", TPA: "d", TYER: "y", TYE: "y", TDRC: "y", TITLE: "t", ARTIST: "a", ALBUM: "b", TRACKNUMBER: "n", DISCNUMBER: "d", DATE: "y", "©nam": "t", "©ART": "a", "©alb": "b", "©day": "y" };

/* the start of the file is read once; only what lies further back (big covers come first sometimes) needs another look */
async function reader(f) {
  const h = await fs.promises.open(f, "r"), size = (await h.stat()).size, head = Buffer.alloc(Math.min(size, 65536)); await h.read(head, 0, head.length, 0);
  return { size, close: () => h.close(), async at(p, n) { n = Math.max(0, Math.min(n, size - p)); if (p + n <= head.length) return head.subarray(p, p + n); const b = Buffer.alloc(n); await h.read(b, 0, n, p); return b } };
}
const seven = (b, i) => (b[i] & 127) << 21 | (b[i + 1] & 127) << 14 | (b[i + 2] & 127) << 7 | b[i + 3] & 127, sync = b => { const o = Buffer.alloc(b.length); let n = 0; for (let i = 0; i < b.length; i++) { o[n++] = b[i]; if (b[i] === 255 && b[i + 1] === 0) i++ } return o.subarray(0, n) };
function text(b) { const e = b[0]; b = b.subarray(1); if (e === 1 || e === 2) { let big = e === 2; if (b[0] === 254 && b[1] === 255) { big = true; b = b.subarray(2) } else if (b[0] === 255 && b[1] === 254) b = b.subarray(2); b = Buffer.from(b.subarray(0, b.length & ~1)); if (big) b.swap16(); return clean(b.toString("utf16le").replace(/\ufeff/g, "")) } return clean(b.toString(e === 3 ? "utf8" : "latin1")) }

async function mp3(r, T) {
  let b = await r.at(0, 10), end = 0;
  if (b.toString("latin1", 0, 3) === "ID3") {
    const v = b[3], old = b[5] & 128 && v < 4, two = v === 2, H = two ? 6 : 10; end = 10 + seven(b, 6); let p = 10; if (b[5] & 64 && v > 2) { const x = await r.at(p, 4); p += v === 4 ? seven(x, 0) : x.readUInt32BE(0) + 4 }
    for (let n = 0; n < 200 && p + H < end; n++) {
      b = await r.at(p, H); const id = b.toString("latin1", 0, two ? 3 : 4); if (!/^[A-Z][A-Z0-9]{2,3}$/.test(id)) break; let len = two ? b.readUIntBE(3, 3) : v === 4 ? seven(b, 4) : b.readUInt32BE(4);
      if (v === 4 && len > 127) { const next = await r.at(p + H + len, 4), plain = b.readUInt32BE(4); if (!/^([A-Z][A-Z0-9]{3}|\0{4})$/.test(next.toString("latin1")) && /^([A-Z][A-Z0-9]{3}|\0{4})$/.test((await r.at(p + H + plain, 4)).toString("latin1"))) len = plain }         /* some programs write 2.4 with the lengths of 2.3 */
      const k = NAMES[id], raw = old || v === 4 && b[9] & 2 ? sync : x => x, skip = v === 4 && b[9] & 1 ? 4 : 0, at = p + H + skip; if (k && len < 5000 && !T[k]) T[k] = text(raw(await r.at(at, len - skip))); else if (/^(APIC|PIC)$/.test(id) && !T.pic) T.pic = async () => { const d = raw(await r.at(at, len - skip)); let i = two ? 4 : d.indexOf(0, 1) + 1; i++; if (d[0] === 1 || d[0] === 2) { while (i < d.length && (d[i] || d[i + 1])) i += 2; i += 2 } else i = d.indexOf(0, i) + 1; return d.subarray(i) };
      p += H + len;
    }
  }
  b = await r.at(end, 65536); const RATE = [[11025, 12000, 8000], 0, [22050, 24000, 16000], [44100, 48000, 32000]], K1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], K2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];         /* the length: from the first frame of sound */
  for (let i = 0; i < b.length - 200; i++) if (b[i] === 255 && (b[i + 1] & 230) === 226) {
    const v = b[i + 1] >> 3 & 3, q = b[i + 2] >> 4, s = b[i + 2] >> 2 & 3; if (v === 1 || !q || q === 15 || s === 3) continue; const hz = RATE[v][s], one = v === 3, kb = (one ? K1 : K2)[q], per = one ? 1152 : 576, long = Math.floor(per / 8 * kb * 1000 / hz) + (b[i + 2] >> 1 & 1), j = i + long; if (j < b.length - 1 && !(b[j] === 255 && (b[j + 1] & 230) === 226)) continue;
    const x = i + 4 + (one ? b[i + 3] >> 6 === 3 ? 17 : 32 : b[i + 3] >> 6 === 3 ? 9 : 17), tag = b.toString("latin1", x, x + 4); T.s = (tag === "Xing" || tag === "Info") && b[x + 7] & 1 ? b.readUInt32BE(x + 8) * per / hz : (r.size - end - i) * 8 / (kb * 1000); break;
  }
}
async function flac(r, T) {
  for (let p = 4, n = 0; n < 60; n++) {
    const h = await r.at(p, 4), k = h[0] & 127, len = h.readUIntBE(1, 3); p += 4;
    if (k === 0) { const b = await r.at(p, 34), hz = b.readUIntBE(10, 3) >> 4; T.s = ((b[13] & 15) * 2 ** 32 + b.readUInt32BE(14)) / hz } else if (k === 4) { const b = await r.at(p, len); let i = 4 + b.readUInt32LE(0), c = b.readUInt32LE(i); i += 4; while (c-- > 0 && i < b.length) { const m = b.readUInt32LE(i), [a, ...v] = b.toString("utf8", i + 4, i + 4 + m).split("="), q = NAMES[a.toUpperCase()]; if (q && !T[q]) T[q] = clean(v.join("=")); i += 4 + m } }
    else if (k === 6 && !T.pic) { const at = p; T.pic = async () => { const b = await r.at(at, len); let i = 4; i += 4 + b.readUInt32BE(i); i += 4 + b.readUInt32BE(i) + 16; return b.subarray(i + 4, i + 4 + b.readUInt32BE(i)) } } p += len; if (h[0] & 128) break;
  }
}
async function m4a(r, T) {
  const walk = async (p, end, deep) => {
    for (let n = 0; n < 500 && p + 8 <= end; n++) {
      const h = await r.at(p, 16), id = h.toString("latin1", 4, 8); let len = h.readUInt32BE(0), H = 8; if (len === 1) { len = Number(h.readBigUInt64BE(8)); H = 16 } if (len === 0) len = end - p; if (len < H) return;
      if (["moov", "udta", "ilst"].includes(id)) await walk(p + H, p + len, deep + 1); else if (id === "meta") await walk(p + H + 4, p + len, deep + 1);
      else if (id === "mvhd") { const b = await r.at(p + H, 32), v = b[0]; T.s = v ? Number(b.readBigUInt64BE(24)) / b.readUInt32BE(20) : b.readUInt32BE(16) / b.readUInt32BE(12) }
      else if (deep > 1 && len > 24) { const at = p + 24, m = len - 24, k = NAMES[id]; if (k && m < 5000) T[k] = clean((await r.at(at, m)).toString("utf8")); else if (id === "trkn" || id === "disk") T[id === "disk" ? "d" : "n"] = String((await r.at(at, m)).readUInt16BE(2)); else if (id === "covr" && !T.pic) T.pic = () => r.at(at, m) }
      p += len;
    }
  }; await walk(0, r.size, 0);
}

/* what the name says, when nothing stands inside */
function guess(f, T) {
  const n = path.basename(f).replace(/\.[^.]+$/, "").replace(/_/g, " ").trim(), m = /^(?:(\d)[.-])?(\d{1,3})[\s.)-]+(?=\S)(.+)$/.exec(n), rest = m ? m[3] : n, two = / - /.test(rest) ? rest.split(/ - (.*)/s) : null; let d = path.dirname(f); if (DISC.test(path.basename(d))) { T.d ||= /\d+/.exec(path.basename(d))?.[0]; d = path.dirname(d) }
  if (!T.t) { T.t = clean(two ? two[1] : rest); if (!T.a && two) T.a = clean(two[0]) } if (m) { T.n ||= m[2]; T.d ||= m[1] } T.b ||= clean(path.basename(d).replace(/[\[(](mp3|flac|m4a|aac|320|v0)[^\])]*[\])]/gi, "").replace(/_/g, " ")) || "Music"; return d;
}
const known = f => /\.mp3$/i.test(f) ? mp3 : /\.flac$/i.test(f) ? flac : /\.m4[ab]$/i.test(f) ? m4a : null;
async function files(root) {         /* every song below a folder. Links are followed, but no folder is visited twice */
  const out = [], been = new Set(), walk = async (d, deep) => {
    let L; try { const r = await fs.promises.realpath(d); if (been.has(r)) return; been.add(r); L = await fs.promises.readdir(d, { withFileTypes: true }) } catch (_) { return } L.sort((a, b) => a.isSymbolicLink() - b.isSymbolicLink() || a.name.localeCompare(b.name, "en", { numeric: true }));
    for (const e of L) { if (e.name[0] === "." || out.length >= 20000) continue; const f = path.join(d, e.name); let dir = e.isDirectory(), file = e.isFile(); if (e.isSymbolicLink()) try { const s = await fs.promises.stat(f); dir = s.isDirectory(); file = s.isFile() } catch (_) { continue } if (dir && deep) await walk(f, deep - 1); else if (file && SONG.test(e.name)) out.push(f) }
  }; await walk(root, 7); return out;
}

/* everything in the folder: { songs: [{ id, u, t, a, k, n, d, s }], albums: [{ k, t, y, c }] }. old: what was read last time. cover(data, name) makes a small picture and gives its address */
async function look(root, old, cover) {
  const L = await files(root), have = old && old.v === 1 ? old.f : {}, now = {}, songs = [], albums = new Map(), seen = new Set(), num = s => parseInt(s, 10) || 0;
  const one = async f => {
    let s; try { s = await fs.promises.stat(f) } catch (_) { return } if (s.size < 4096) return; const id = path.basename(f) + "|" + s.size, sign = s.size + " " + Math.round(s.mtimeMs); let T = have[f]?.sign === sign ? have[f] : null, r = null;
    if (!T) { T = { sign }; if (known(f)) try { r = await reader(f); await known(f)(r, T) } catch (_) { } T.dir = guess(f, T) }
    const k = crypto.createHash("sha1").update(T.b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ") + "|" + path.relative(root, T.dir)).digest("hex").slice(0, 16); let A = albums.get(k); if (!A) albums.set(k, A = { k, t: T.b, y: (/\d{4}/.exec(T.y || "") || [""])[0], c: null, tries: 0 });
    if (!A.c && T.c && fs.existsSync(T.c)) A.c = T.c; else if (!A.c && !A.busy && A.tries < 4) { A.busy = true; A.tries++; try { let q = null, b = null; if (T.pic || known(f) && !r) { if (!r) { r = await reader(f); q = {}; await known(f)(r, q) } if ((q || T).pic) b = await (q || T).pic() } if (!b || !b.length) { const n = (await fs.promises.readdir(path.dirname(f))).find(x => /^(cover|folder|front|album ?art\w*)\.(jpe?g|png)$/i.test(x)); if (n) b = await fs.promises.readFile(path.join(path.dirname(f), n)) } if (b && b.length) A.c = await cover(b, k) } catch (_) { } A.busy = false }
    if (r) await r.close().catch(() => { }); const { pic, ...rest } = T; now[f] = rest; if (seen.has(id)) return; seen.add(id); songs.push({ id, f, u: pathToFileURL(f).href, t: T.t, a: T.a || "", k, n: num(T.n), d: num(T.d), s: Math.round(T.s || 0) });
  };
  for (let i = 0; i < L.length; i += 8) await Promise.all(L.slice(i, i + 8).map(one));
  const order = new Map(L.map((f, i) => [f, i])), name = a => a.t.replace(/[^\p{L}\p{N}]+/gu, " ").trim(), at = [...albums.values()].sort((a, b) => name(a).localeCompare(name(b), "en", { numeric: true })), pos = new Map(at.map((a, i) => [a.k, i])); for (const f in now) { const s = songs.find(s => s.f === f); if (s && albums.get(s.k).c) now[f].c = albums.get(s.k).c }
  songs.sort((a, b) => pos.get(a.k) - pos.get(b.k) || a.d - b.d || a.n - b.n || order.get(a.f) - order.get(b.f));
  return { songs: songs.map(({ f, ...s }) => s), albums: at.map(a => ({ k: a.k, t: a.t, y: a.y, c: a.c && pathToFileURL(a.c).href })), keep: { v: 1, f: now } };
}
const any = async root => { const L = await files(root); return L.length };
module.exports = { look, any, SONG };
