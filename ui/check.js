/* The first window. It looks at what this computer can do, picks the settings that fit it, then asks for the rulebook and looks for expansion books.
   Comes by itself at the first start, and the check again from the settings (“This computer”). */
"use strict";
const Check = (() => {
  const BOX = $("suCheck"), BOOKS = $("suBook"), EXTRA = $("suMore"), nap = ms => new Promise(r => setTimeout(r, ms)), GB = 1024 ** 3;
  const NAMES = ["Light", "Normal", "Full"], WHAT = [[`For weak ${HERE}s`, "Nothing moves and nothing glows. The app needs little memory."], [`For most ${HERE}s`, "Pages turn like paper. Fewer effects."], [`For strong ${HERE}s`, "Everything on: pages that turn like paper, glow and motion."]];
  const SAY = [["Not the fastest, and that’s fine", `Light fits this ${HERE} best. Everything works the same, only without the show.`], [`A good ${HERE}`, `Normal fits this ${HERE} best. It can do nearly everything.`], [`A strong ${HERE}`, `Full fits this ${HERE} best. Everything can be on.`]];

  /* ---- what is measured ---- */
  const FAST = 23;         /* what work() gives on the desktop computer this app was made on (Ryzen 7 5700G). It counts as 100. A Celeron N3050 gets about 17 */
  function work(ms) {         /* a bit of everything: numbers, sorting, text */
    let n = 0, x = 7; const a = new Float64Array(512), t = performance.now(), end = t + ms;
    do { for (let i = 0; i < 512; i++) { x = (Math.imul(x, 1103515245) + 12345) & 0x7fffffff; a[i] = Math.sqrt(x) * .5 + a[i * 7 & 511] * .5 } a.sort(); let s = ""; for (let i = 0; i < 64; i++) s += String.fromCharCode(97 + (x >> i % 20) % 26); n += JSON.parse(JSON.stringify({ s, a: [...a.subarray(0, 64)] })).a.length / 64 } while (performance.now() < end);
    return n / (performance.now() - t);
  }
  async function speed() { work(60); let best = 0; for (let i = 0; i < 6; i++) { best = Math.max(best, work(35)); await nap(0) } return best / FAST * 100 }
  async function opening(book) {         /* how long a picture takes, in ms, worked out for a page */
    const T = [], time = async (u, k = 1) => { const i = new Image(), t = performance.now(); i.src = u + "?" + Date.now() + Math.random(); try { await i.decode() } catch (_) { return false } T.push((performance.now() - t) * k); await nap(0); return true };
    if (book) for (const x of ["avif", "webp"]) if (await time(`${book.url}pages/230.${x}`)) { for (const n of [129, 22]) await time(`${book.url}pages/${n}.${x}`); break } if (!T.length) for (const _ of "123") await time("icon.png", 2.1); return T.length ? Math.min(...T) : null;
  }
  function turning(cv) {         /* a sheet of paper turns for a second: how many pictures a second can the computer draw? */
    const x = cv.getContext("2d"), W = cv.width = 1000, H = cv.height = 660, p = document.createElement("canvas"), y = p.getContext("2d"), n = 50; p.width = 470; p.height = 620; y.fillStyle = "#fbf5f0"; y.fillRect(0, 0, 470, 620); y.fillStyle = "#1c6bc5"; y.fillRect(40, 44, 250, 26); y.fillStyle = "#454e5b"; for (let i = 0; i < 24; i++) if (i % 7 !== 6) y.fillRect(40, 96 + i * 20, i % 7 === 5 ? 210 : 390, 7);
    return new Promise(ok => {
      const gaps = []; let from = 0, last = 0, over = false; const end = () => { if (over) return; over = true; gaps.splice(0, 3); ok(gaps.length > 4 ? 1000 * gaps.length / gaps.reduce((a, b) => a + b) : null) };
      const go = now => {
        if (over) return; if (!from) from = now; else gaps.push(now - last); last = now; const t = (now - from) / 1100, a = Math.PI * Math.min(1, t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)); x.clearRect(0, 0, W, H); x.drawImage(p, 500, 20); x.drawImage(p, 30, 20); let X = 500, Z = 0;
        for (let i = 0; i < n; i++) { const b = a * (.72 + .56 * i / n), w = 470 / n, c = Math.cos(Math.min(Math.PI, b)), s = Math.sin(Math.min(Math.PI, b)), k = 1 + Z / 2600; x.drawImage(p, c < 0 ? 470 - (i + 1) * w : i * w, 0, w, 620, Math.min(X, X + c * w * k) - .4, 330 - 310 * k, Math.abs(c * w * k) + .8, 620 * k); X += c * w * k; Z += s * w }
        const g = x.createLinearGradient(500, 0, X, 0); g.addColorStop(0, "rgba(4,10,20,.35)"); g.addColorStop(1, "rgba(4,10,20,0)"); x.fillStyle = g; x.fillRect(Math.min(500, X), 20, Math.abs(X - 500), 620); if (t < 1) requestAnimationFrame(go); else end();
      }; requestAnimationFrame(go); setTimeout(end, 2600);
    });
  }
  function graphics() {         /* the name of the graphics chip, "" if there is no help from one */
    try { const g = document.createElement("canvas").getContext("webgl"), e = g && g.getExtension("WEBGL_debug_renderer_info"); if (!g) return ""; let s = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : ""; g.getExtension("WEBGL_lose_context")?.loseContext(); if (/swiftshader|llvmpipe|softpipe|basic render/i.test(s)) return ""; const m = /^ANGLE \((.*)\)$/.exec(s); if (m) { const P = m[1].split(/, /); s = P[1] || P[0] } return s.replace(/\((?:R|TM|C)\)/gi, "").replace(/^Vulkan [\d.]+ \((.*)\)$/i, "$1").replace(/ ?\((?:0x|radeonsi|RADV|ACO|LLVM|raphael|BSW|CHT)[^)]*\)?/gi, "").replace(/\/PCIe.*|\/SSE2.*| Direct3D.*| \(0x.*|OpenGL.*|Mesa |DRI |ANGLE Metal Renderer: /g, "").replace(/\s+/g, " ").replace(/\b(\w+) \1\b/i, "$1").trim() || "yes" } catch (_) { return "" }
  }
  const chip = s => (s || "").replace(/\((?:R|TM|C)\)/gi, "").replace(/\bCPU\b|\bProcessor\b|\d+-Core\b|with .*|@.*/gi, "").replace(/\s+/g, " ").trim(), size = b => b >= 100 * GB ? Math.round(b / 1e9) + " GB" : (b / 1e9).toFixed(1).replace(".0", "") + " GB";

  /* ---- what it means: 0 weak, 1 okay, 2 strong ---- */
  const step = (v, a, b) => v >= b ? 2 : v >= a ? 1 : 0;
  function judge(f) {         /* f: speed 0 to 100, threads, memory in GB, page in ms, pictures a second, a graphics chip or not. null: could not be measured */
    const s = { cpu: Math.min(step(f.speed, 27, 50), f.threads > 2 ? 2 : f.speed > 45 ? 1 : 0), mem: f.memory == null ? 1 : PHONE ? step(f.memory, 2.5, 5) : step(f.memory, 5, 7), page: f.page == null ? 2 : step(-f.page, -170, -75), draw: f.fps == null ? 2 : step(f.fps, 26, 48), gpu: f.gpu ? 2 : 1 };
    let lv = Math.min(s.cpu, s.page, s.draw, s.gpu); if (s.mem === 0) lv = s.cpu === 2 && lv ? 1 : 0; else if (s.mem === 1) lv = Math.min(lv, 1); return { s, lv };
  }

  /* ---- the window ---- */
  const WORDS3 = { cpu: ["slow", "okay", "fast"], mem: ["little", "okay", "plenty"], gpu: ["none", "slower", "works"], draw: ["slow", "okay", "smooth"], page: ["slow", "okay", "fast"], room: ["too little", "enough", "plenty"] };
  function row(list, pic, name) {
    const r = el("div", "ckr wait"), v = el("span", "v", "…"), m = el("span", "m"), w = el("em", "", ""); for (let i = 0; i < 3; i++) m.append(el("i")); m.setAttribute("aria-hidden", "true"); r.append(icon(pic), el("b", "", name), v, m, w); list.append(r);
    return (text, mark, kind) => { r.classList.remove("wait"); v.textContent = text; if (mark == null) { m.remove(); w.remove(); r.classList.add("plain"); return } r.classList.add("s" + mark); w.textContent = WORDS3[kind][mark] };
  }
  const steps = i => { $("suSteps").replaceChildren(...["This " + HERE, "Your rulebook", ...shell.moreBooks ? ["Expansion books"] : []].map((t, k) => { const l = el("li", k === i ? "on" : k < i ? "done" : "", t); if (k === i) l.setAttribute("aria-current", "step"); return l })) };
  function show(part) { $("setup").hidden = false; BOX.hidden = part !== BOX; BOOKS.hidden = part !== BOOKS; EXTRA.hidden = part !== EXTRA; document.body.classList.remove("starting"); $("app").style.visibility = "hidden" }
  const hide = () => { $("setup").hidden = true; $("app").style.visibility = "" };

  function set(n) {         /* the level, and what goes with it. Own wishes for turning pages stay, except when Light comes or goes */
    const was = S.lv; if (n === 0 && (was !== 0 || !S.ck)) { S.turn = "none" } else if (n > 0 && was === 0) { S.turn = "page" } level(n); shell.level?.(n); keep(true);
  }
  let running = 0;
  async function look(book, again) {         /* the check, and then the choice. Ends when a button is pressed */
    const my = ++running, f = shell.facts ? await shell.facts().catch(() => ({})) : {}, list = $("ckRows"), cv = $("ckTest"), L = $("ckLevels"), foot = $("ckFoot"), was = S.lv; steps(0); $("suSteps").hidden = !!book; show(BOX); document.body.classList.add("checking"); list.replaceChildren(); foot.replaceChildren(); L.className = "wait"; L.inert = true; L.replaceChildren(...NAMES.map((t, i) => { const b = el("button", "ckl"); b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", "false"); b.append(el("b", "", t), el("small", "", WHAT[i][0]), el("p", "", WHAT[i][1]), el("span", "fits", "Fits this " + HERE)); return b })); cv.style.visibility = ""; $("ckT").textContent = "Checking this " + HERE; $("ckX").textContent = "This takes a few seconds. After that the app knows which settings fit.";
    level(1);         /* measured with the usual look, not with the one that was on */
    const R = {}, mem = f.memory ? f.memory / GB : navigator.deviceMemory || null, threads = f.threads || navigator.hardwareConcurrency || 2; for (const [k, p, t] of [["cpu", "chip", "Processor"], ["mem", "grid", "Memory"], ["gpu", "target", "Graphics"], ["draw", "book", "Turning a page"], ["page", "clock", "Opening a picture"], ["room", "folder", "Free space"]]) if (k !== "room" || f.free) R[k] = row(list, p, t); await nap(still.matches ? 0 : 350);
    const sp = await speed(); if (my !== running) return; const v = { speed: sp, threads, memory: mem }; const name = chip(f.cpu); R.cpu((name ? name + ", " : "") + threads + (threads === 1 ? " thread" : " threads"), judge({ ...v, gpu: true }).s.cpu, "cpu"); await nap(90);
    R.mem(mem ? (f.memory ? mem < 10 ? mem.toFixed(1) : Math.round(mem) : (mem >= 8 ? "8 or more" : "about " + mem)) + " GB" : "not known", mem ? judge({ ...v, gpu: true }).s.mem : null, "mem"); await nap(90);
    const g = graphics(); v.gpu = !!g; R.gpu(g ? g === "yes" ? "Graphics chip" : g : "The processor does the drawing", g ? 2 : 1, "gpu"); v.fps = await turning(cv); if (my !== running) return; R.draw(v.fps ? Math.round(v.fps) + " pictures a second" : "not measured", v.fps ? judge(v).s.draw : null, "draw");
    v.page = await opening(book); if (my !== running) return; const j = judge(v); R.page(v.page ? (v.page / 1000).toFixed(v.page < 95 ? 2 : 1) + " seconds" : "not measured", v.page ? j.s.page : null, "page"); if (R.room) { const need = f.away ? 1.07e9 : 0; /* the data folder has 1 GB (packed.cjs compares), and nothing to copy when it is here already */ R.room(`${size(f.free)} free` + (f.away ? `, the book needs ${size(need)}` : ""), f.free < need + 3e8 ? 0 : f.free < 5e9 ? 1 : 2, "room") } await nap(still.matches ? 0 : 250); if (my !== running) return;
    Object.assign(Check, { last: { ...v, ...j } }); cv.style.visibility = "hidden"; $("ckT").textContent = SAY[j.lv][0]; $("ckX").textContent = SAY[j.lv][1]; L.className = ""; L.inert = false; let pick = j.lv;
    const draw = () => { [...L.children].forEach((b, i) => { b.setAttribute("aria-checked", i === pick); b.tabIndex = i === pick ? 0 : -1 }); level(pick) };
    [...L.children].forEach((b, i) => { b.classList.toggle("best", i === j.lv); b.onclick = () => { pick = i; draw() } }); L.onkeydown = e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); pick = (pick + d + 3) % 3; draw(); L.children[pick].focus() }; draw();
    const inst = f.install, sw = el("input", "sw"); if (inst) { sw.type = "checkbox"; sw.checked = true; sw.setAttribute("role", "switch"); const o = el("label", "opt"), t = el("div", "", inst.old ? "Update the installed app" : "Install it on this computer"); t.append(el("small", "", "The program moves into your home folder and gets an icon on the desktop and in the menu. Your notes and characters are not touched.")); o.append(t, sw); foot.append(o) }
    const msg = el("p", "ckm", again ? "" : `You can change this at any time: Settings, This ${HERE}.`), ok = btn("big", again ? "Use it" : book ? "Start" : "Next", null), line = el("div", "row"); msg.setAttribute("role", "status"); line.append(msg); if (again) line.append(btn("btn", "Keep what it was", null, () => end(false))); line.append(ok); foot.append(line);
    return new Promise(done => { end = async yes => { if (yes && inst) { ok.disabled = true; if (sw.checked) msg.textContent = "Installing…"; const r = await shell.install(sw.checked).catch(e => ({ error: String(e.message || e) })); if (r?.error) { msg.textContent = "Installing did not work: " + r.error + " The app starts anyway."; await nap(2600) } } document.body.classList.remove("checking"); L.onkeydown = null; S.lv = was; if (yes) set(pick); else level(was); if (yes && !v.gpu && pick === 0) shell.soft?.(); if (yes || again) { S.ck = 1; keep(true) } done(yes) }; ok.onclick = () => end(true); ok.focus({ preventScroll: true }) });
  }
  let end = () => { };

  /* ---- the rulebook: a PDF of the user. It can wait, because everything else works without it ---- */
  function books(lost) {
    steps(1); $("suSteps").hidden = false; show(BOOKS); const F = $("suFound"), M = $("suMsg"); $("suText").textContent = lost ? `Your rulebook is not where it was (${lost}). Was it moved, or is a drive not plugged in?` : "This app does not contain the rulebook. If you own it as a PDF, show it here. You can then read, mark and search it in the app, and page buttons open the right page. The file stays where it is and is never changed.";
    return new Promise(done => {
      const use = async f => { const r = await shell.useBook(f); if (r.error) M.textContent = r.error; else { hide(); done(r.pdf) } };
      $("suSkip").onclick = () => { hide(); done(null) }; $("suPick").onclick = async () => { const f = await shell.pickBook(); if (f) use(f) }; F.replaceChildren(); M.textContent = "Looking for it on this computer…";
      shell.findBook().then(all => { M.textContent = all.length ? "" : "It was not found by itself."; for (const f of all) { const d = el("div", "found"), t = el("div"); t.append(el("b", "", f.split(/[\\/]/).pop()), el("small", "", f)); d.append(icon("book"), t, btn("btn", "Use this one", null, () => use(f))); F.append(d) } }, () => M.textContent = "");
    });
  }
  /* ---- the expansion books: looks for them once and shows what gets a tab. Later they are found by themselves, at every start ---- */
  async function more() {
    steps(2); $("suSteps").hidden = false; show(EXTRA); const T = $("smText"), L = $("smList"), ok = btn("big", "Start", null, null), add = btn("btn", "Add a book", "plus", async () => { await More.add(); draw() }); add.classList.add("tb"); $("smFoot").replaceChildren(add, ok); T.textContent = "Looking for expansion books on this computer…";
    const draw = () => { const A = More.books; T.textContent = A.length ? `${A.length} ${A.length === 1 ? "book" : "books"} found. They get a place of their own, “DLC”, apart from the rulebook, but they open in the same reader.` : "None found. Put PDFs of books you own into a folder called “Expansion books” on your desktop, or add them here."; const G = More.groups(), tile = (t, n, tip) => { const d = el("div"); d.append(el("span", "", t)); if (n) { d.append(el("output", "", n)); d.dataset.tip = t; d.dataset.more = tip } return d }; L.replaceChildren(...(G.length > 1 ? G.map(([g, K]) => tile(g, K.length, K.map(b => b.title).join(", "))) : A.map(b => tile(b.title)))) };
    await Promise.race([More.look(true), nap(7000)]); draw(); ok.focus({ preventScroll: true }); await new Promise(r => ok.onclick = r); S.xk = 1; keep(true); hide();
  }
  return { NAMES, WHAT, judge, set, books, more, last: null, first: async book => { await look(book, false); hide() }, again: async book => { await look(book, true); hide() }, get on() { return !$("setup").hidden } };
})();
