// npm test: can every file be read, does everything the page asks for exist, does the data have the right shape, and does the PDF engine work? Needs only Node.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), ROOT = path.join(__dirname, ".."), read = f => fs.readFileSync(path.join(ROOT, f), "utf8"); let bad = 0;
const ok = (yes, what) => { if (!yes) bad++; console.log((yes ? "ok   " : "BAD  ") + what) };
for (const d of [".", "ui", "data"]) for (const f of fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith(".js"))) { let good = true; try { new vm.Script(read(path.join(d, f)), { filename: f }) } catch (e) { good = false; console.log(e.message) } ok(good, path.join(d, f)) }
const page = read("ui/index.html"); for (const [, f] of page.matchAll(/(?:src|href)="([\w.-]+\.(?:js|css|png|webp))"/g)) ok(fs.existsSync(path.join(ROOT, "ui", f)), "ui/index.html finds " + f);
const box = vm.createContext({}); for (const f of ["rules", "make", "sheet", "books"]) vm.runInContext(read(`data/${f}.js`), box); const { RULES: R, MAKE: M, SHEET: S, BOOKS: B } = box; ok(Object.values(B).every(b => b.length === 2 && b.every(Boolean)), "every free book has a title and a group");
ok(R.skills.length > 60 && R.skills.every(s => s.i && s.n && s.s), "every skill has a name and a STAT"); ok(R.guns.every(g => g.d > 0 && R.rg[g.rg]), "every gun has damage and ranges"); ok(R.foes.every(f => f.hp > 0 && f.arms.length && f.g in R.foegroups), "every enemy can fight"); ok(Object.values(M.life).every(t => t.r.length === 10), "ten answers in every table for the past");
ok(Object.keys(M.roles).length === 10 && Object.keys(M.roles).every(r => S.roles[r]), "ten Roles"); const ids = S.f.map(f => f.i); ok(new Set(ids).size === ids.length, "every box of the sheet has a name of its own"); ok(S.f.every(f => f.r[0] >= 0 && f.r[1] >= 0 && f.r[2] > 0 && f.r[3] > 0 && f.r[0] + f.r[2] <= S.w && f.r[1] + f.r[3] <= S.h), "every box lies on the paper"); for (const n of ["1", "1n", "2", "2n", "3", "3n"]) ok(fs.existsSync(path.join(ROOT, `data/sheet/${n}.svg`)), `sheet ${n}.svg`);
/* the PDF engine reads and draws a book of two pages that is made right here */
function book() {
  const text = t => `BT /F 24 Tf 40 340 Td (${t}) Tj ET`, O = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R 5 0 R]/Count 2>>"]; for (const [k, t] of [[4, "Street rules"], [6, "See page 1"]]) O.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 400]/Contents ${k} 0 R/Resources<</Font<</F<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>>>>>>>`, `<</Length ${text(t).length}>>\nstream\n${text(t)}\nendstream`);
  let s = "%PDF-1.4\n"; const at = O.map((o, i) => { const n = s.length; s += `${i + 1} 0 obj\n${o}\nendobj\n`; return n }), x = s.length; return Buffer.from(`${s}xref\n0 ${O.length + 1}\n0000000000 65535 f \n${at.map(n => String(n).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size ${O.length + 1}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
}
const engine = require("../ui/pdfium/pdfium.js"), late = setTimeout(() => { console.log("BAD  the PDF engine does not start"); process.exit(1) }, 20000);
engine.onRuntimeInitialized = () => {
  clearTimeout(late); engine._FPDF_InitLibrary(); const P = require("../ui/pdfwork.js")(engine), b = P.open(book()), light = dark => { const p = P.draw(b.doc, 0, 150, 200, dark); return p.data[(p.W * p.H - 1) * 4] };
  ok(b.n === 2 && P.words(b.doc, 0).t.includes("Street rules"), "the PDF engine opens a book and finds its words"); ok(light(false) > 240 && light(true) < 60, "and draws its pages, light and dark"); ok(!!P.open(Buffer.from("%PDF-1.7 nothing")).error, "a damaged file does no harm");
  console.log(bad ? `${bad} BAD` : "ALL FINE"); process.exit(bad ? 1 : 0);
};
