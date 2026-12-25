/* Makes the programs smaller (electron-builder calls this after it has put a program together): takes out what is part of Chrome but never used by this app.
   - in resources.pak: the developer tools, and sounds that belong to Chrome. The entries stay, only empty, so every number in the list stays right
   - on Linux SwiftShader, which is only for 3D in web pages: tested with a graphics card, with a broken driver and without any. The same files stay in for Windows and Mac, because that cannot be tested here */
"use strict";
const fs = require("fs"), path = require("path"), zlib = require("zlib");
const open = d => { try { return d[0] === 0x1e && d[1] === 0x9b ? zlib.brotliDecompressSync(d.subarray(8)) : d } catch (_) { return d } };
function pak(file) {
  const b = fs.readFileSync(file); if (b.readUInt32LE(0) !== 5) throw new Error("another kind of file: " + file); const n = b.readUInt16LE(8), more = b.readUInt16LE(10), L = []; for (let i = 0; i < n; i++) L.push({ id: b.readUInt16LE(12 + i * 6), d: b.subarray(b.readUInt32LE(14 + i * 6), b.readUInt32LE(20 + i * 6)) });
  const end = b.readUInt16LE(12 + n * 6), other = b.subarray(18 + n * 6, 18 + n * 6 + more * 4), zipped = d => d[0] === 0x1e && d[1] === 0x9b, runs = []; for (const e of L) { const r = runs[runs.length - 1]; if (zipped(e.d)) r && r.next === e.id ? (r.L.push(e), r.next++) : runs.push({ next: e.id + 1, L: [e] }) }
  const tools = runs.find(r => r.L.length > 300 && r.L.some(e => /devtools_app/.test(open(e.d).toString("latin1")))); if (!tools) throw new Error("the developer tools were not found in " + file);         /* the one long row of files, with the page of the tools in it */
  const gone = new Set(tools.L); for (const e of L) if (e.d.length > 50000 && e.d.toString("latin1", 0, 4) === "fLaC") gone.add(e); let saved = 0; for (const e of gone) { saved += e.d.length; e.d = Buffer.alloc(0) }
  const head = Buffer.alloc(12 + (n + 1) * 6); b.copy(head, 0, 0, 12); let at = head.length + other.length; L.forEach((e, i) => { head.writeUInt16LE(e.id, 12 + i * 6); head.writeUInt32LE(at, 14 + i * 6); at += e.d.length }); head.writeUInt16LE(end, 12 + n * 6); head.writeUInt32LE(at, 14 + n * 6);
  fs.writeFileSync(file, Buffer.concat([head, other, ...L.map(e => e.d)])); return [gone.size, saved];
}
exports.default = async c => {
  const mac = c.electronPlatformName === "darwin", dir = mac ? path.join(c.appOutDir, c.packager.appInfo.productFilename + ".app", "Contents/Frameworks/Electron Framework.framework/Versions/A") : c.appOutDir, [n, s] = pak(path.join(dir, mac ? "Resources" : ".", "resources.pak")); let more = 0;
  if (c.electronPlatformName === "linux") for (const f of ["libvk_swiftshader.so", "vk_swiftshader_icd.json"].map(f => path.join(dir, f))) if (fs.existsSync(f)) { more += fs.statSync(f).size; fs.rmSync(f) }
  console.log(`  • slimmer: ${n} parts of Chrome emptied (${(s / 1e6).toFixed(1)} MB)${more ? `, and files of ${(more / 1e6).toFixed(1)} MB left out` : ""}`);
};
exports.pak = pak;
