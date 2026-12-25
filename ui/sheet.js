/* The characters: the official sheet with a box to type in at every spot, for as many characters as wanted.
   C = { v: 1, list: [{ id, at, f: { box: text }, pic: { u: data-URL, x, y } }] }. A box that is not in f is empty, or its number is worked out from the others (auto).
   The pages and places come from the data folder (sheet.js, sheet/1-3.svg, made by src/sheet.py). Measures are points: --u is the size of one point on the screen. */
"use strict";
let SHEET = null;
const Sheets = (() => {
  const V = $("sheetView"), Y = $("why"), LIST = $("people"); let C = { v: 1, list: [] }, cur = null, base = "", boxes = new Map(), at = null, timer = 0, dirty = false, hooks = { page() { } }, note = null;

  /* ---- keeping ---- */
  function load(raw) { const made = apart.made; try { const q = typeof raw === "string" ? JSON.parse(raw) : raw; if (q && Array.isArray(q.list)) C = { ...C, ...q, list: apart(q.list.map(c => tidy(c, { f: "o", "id?": "s", "at?": "n", "pic?": { u: "s", "x?": "n", "y?": "n" } })).filter(Boolean)) } } catch (_) { } for (const c of C.list) for (const k in c.f) if (!fits(c.f[k], "s")) { if (fits(c.f[k], "n")) c.f[k] = String(c.f[k]); else delete c.f[k] } if (apart.made !== made) touch(null) }
  const blank = c => !Object.keys(c.f).length && !c.pic, saved = t => { const s = $("saved2"); if (s) s.textContent = t };
  function touch(c = cur) { if (c) c.at = Date.now(); dirty = true; saved("Saving…"); clearTimeout(timer); timer = setTimeout(flush, 500) }
  async function flush() { clearTimeout(timer); if (!dirty) return; dirty = false; const ok = await shell.savePeople(JSON.stringify({ ...C, list: C.list.filter(c => !blank(c)) })).catch(() => false); if (ok === false) { dirty = true; say("The characters could not be saved. Is the disk full?", "Try again", flush) } saved(ok === false ? "Not saved" : "Saved") }

  /* ---- numbers that follow from others, by the rules on pages 79, 80 and 130 ---- */
  const num = v => { const m = /^\s*\+?([-−]?\d+)/.exec(v ?? ""); return m ? +m[1].replace("−", "-") : null }, role = c => { const r = (c.f.role || "").trim().toLowerCase(); return Object.keys(SHEET.roles).find(k => k.toLowerCase() === r || k.toLowerCase() + "s" === r) };
  function auto(c) {
    const A = {}, F = c.f, g = i => num(F[i] ?? A[i]), put = (i, v) => { if (v != null) A[i] = String(v) }, k = role(c); if (!S.auto) return A; names ??= new Set(SHEET.f.map(b => b.i).filter(i => i.endsWith(".name"))); if (k) A.ability = SHEET.roles[k].a;
    const body = g("BODY"), will = g("WILL"), emp = g("EMPmax"); put("LUCK", g("LUCKmax")); put("humMax", emp && emp * 10); put("hum", g("humMax")); const hum = g("hum"); put("EMP", hum != null ? Math.max(0, Math.floor(hum / 10)) : emp);
    if (body != null && will != null) put("hpMax", 10 + 5 * Math.ceil((body + will) / 2)); const hp = g("hpMax"); put("hp", hp); put("serious", hp && Math.ceil(hp / 2)); put("death", body);
    for (const b of SHEET.f) if (b.s && b.i.endsWith(".stat")) { const i = b.i.slice(0, -5); if (names.has(i + ".name") && !F[i + ".name"] && !F[i + ".lvl"]) continue; put(b.i, g(b.s)); const s = g(b.i); if (s != null) put(i + ".base", s + (g(i + ".lvl") ?? 0)) } return A;
  }
  let A = {}, names = null; const val = i => cur.f[i] ?? A[i] ?? "";

  /* ---- one page of the sheet ---- */
  const pen = document.createElement("canvas").getContext("2d"), wide = (t, pt) => { pen.font = '600 100px "Noto Sans"'; return pen.measureText(t).width / 100 * pt };
  const size = b => { const [, , w, h] = b.r; return b.k === "n" ? 9 : b.k === "N" ? Math.min(h * .66, w * .56, 17) : b.k === "T" ? 13 : 8.6 };
  function fit(e) {         /* long text gets smaller instead of being cut off */
    const b = e.b; let k = 1; if (b.k === "c" || b.k === "p") return; if (b.k !== "m") { const w = wide(e.value, size(b)) * 1.015; k = Math.min(1, (b.r[2] - 3.2) / Math.max(w, 1)); e.style.setProperty("--k", Math.max(.45, k).toFixed(3)); return }
    const long = Math.max(1, ...e.value.split(/[\s-]+/).filter(w => w.length > 5).map(w => wide(w, size(b)))); k = Math.max(.6, Math.min(1, (b.r[2] - 5.6) / (long * 1.02)));         /* no word is broken in the middle */
    e.style.setProperty("--k", k.toFixed(2)); while (k > .56 && e.scrollHeight > e.clientHeight + 1) { k -= .06; e.style.setProperty("--k", k.toFixed(2)) } e.over = e.scrollHeight > e.clientHeight + 2;
  }
  function show(e) { const i = e.b.i, own = i in cur.f, v = val(i); if (e.b.k === "c") e.checked = !!cur.f[i]; else { if (e.value !== v) { e.value = v; fit(e) } e.classList.toggle("au", !own && v !== ""); e.tabIndex = own || A[i] == null ? 0 : -1 } }
  function calc(but) { A = auto(cur); for (const e of boxes.values()) if (e !== but && e.b.k !== "p" && !(e.b.i in cur.f)) show(e) }
  function box(b) {
    if (b.k === "p") return picture(b); const me = cur, e = el(b.k === "m" ? "textarea" : "input", "bx " + b.k); e.b = b; if (b.k === "c") e.type = "checkbox"; else { e.autocomplete = "off"; e.spellcheck = false; if (PHONE) { if (/[nN]/.test(b.k) && !/\.(dmg|penalty|ammo)$/.test(b.i)) e.inputMode = "numeric"; e.enterKeyHint = b.k === "m" ? "enter" : "next" } } place(e, b); e.setAttribute("aria-label", b.l);
    e.oninput = () => { if (me !== cur) return; if (b.i !== "handle") delete cur.r; undo = null; if (b.k === "c") e.checked ? cur.f[b.i] = "1" : delete cur.f[b.i]; else { e.value === "" ? delete cur.f[b.i] : cur.f[b.i] = e.value; e.classList.remove("au"); fit(e) } calc(e); touch(); why(b); card(); Coach.soon(); if (b.i === "role") roles(e) };
    e.onfocus = () => { at = e; if (/[nN]/.test(b.k) || e.classList.contains("au")) e.select(); why(b); if (b.i === "role") roles(e, true) }; e.onblur = () => { closeRoles(); if (me !== cur || b.k === "c") return; if (cur.f[b.i] === A[b.i]) delete cur.f[b.i]; show(e) };
    e.onkeydown = k => { const c = k.ctrlKey || k.metaKey; if (b.i === "role" && rolesKey(k)) return; k.stopPropagation(); if (k.key === "Escape") e.blur(); else if (k.key === "F11") { k.preventDefault(); shell.full() } else if (c && k.key === " ") { k.preventDefault(); Player.toggle() } else if (k.key === "PageDown" || k.key === "PageUp") { k.preventDefault(); e.blur(); turn(k.key === "PageDown" ? 1 : -1) } else if (b.k !== "m" && (k.key === "Enter" || k.key === "ArrowDown" || k.key === "ArrowUp")) { k.preventDefault(); next(b, k.key === "ArrowUp" || k.shiftKey ? -1 : 1) } }; return e;
  }
  const place = (e, b) => { const [x, y, w, h] = b.r; e.style.cssText = `--x:${x};--y:${y};--w:${w};--h:${h};--fs:${size(b).toFixed(2)}` };
  const family = i => /\.(lvl|stat|base)$/.test(i) ? i.slice(i.lastIndexOf(".")) : /^(INT|REF|DEX|TECH|COOL|WILL|LUCKmax|MOVE|BODY|EMPmax)$/.test(i) ? "stat" : /^(head|body|shield)\./.test(i) ? "armor" + i.slice(i.indexOf(".")) : i.replace(/\d+/, "#");
  function next(b, d) {         /* Enter and the arrows: the next box of the same kind, like going down a list */
    const all = SHEET.f.filter(q => q.p === b.p && q.k !== "p"), F = all.filter(q => family(q.i) === family(b.i)), i = F.indexOf(b) + d, n = F[i] || (d > 0 ? all.slice(all.indexOf(F[F.length - 1]) + 1).find(q => boxes.get(q.i).tabIndex === 0) : null); if (n) boxes.get(n.i).focus();
  }
  const sheet = (p, white) => base + `sheet/${p + 1}${dark() && !white ? "n" : ""}.svg`;         /* white: for printing, in the dark mode too */
  function paper(p, all, white) { const P = el("div", "paper"), I = el("img"); I.src = sheet(p, white); I.alt = ""; I.draggable = false; P.append(I); for (const b of SHEET.f) if (b.p === p) { const e = box(b); all.set(b.i, e); P.append(e) } return P }
  function draw() { closeRoles(); at = null; A = auto(cur); boxes = new Map(); const P = paper(S.sp, boxes); V.replaceChildren(P); for (const e of boxes.values()) if (e.b.k !== "p") show(e); note = null; why(null); document.querySelectorAll("#pages3 button").forEach((b, i) => b.setAttribute("aria-pressed", i === S.sp)); Coach.mark(); if (PHONE) Phone.lay(true) }
  const turn = d => { const p = clamp(S.sp + d, 0, 2); if (p !== S.sp) { S.sp = p; keep(); draw(); V.scrollTop = 0 } };
  function layout() { const W = V.clientWidth, H = V.clientHeight; if (!W || !SHEET) return; if (PHONE) { V.style.setProperty("--u", (W / SHEET.w).toFixed(4) + "px"); return Phone.lay() } const w = (W - 36) / SHEET.w, all = Math.min(w, (H - 24) / SHEET.h), u = (Coach.on ? all : Math.max(all, Math.min(w, 1.62))) * S.sz; V.style.setProperty("--u", u.toFixed(4) + "px") }

  /* ---- the picture ---- */
  function picture(b) {
    const e = el("div", "bx p"), F = el("input"); e.b = b; place(e, b); e.tabIndex = 0; e.setAttribute("role", "button"); e.setAttribute("aria-label", "Picture of the character"); F.type = "file"; F.accept = "image/*"; F.hidden = true; F.onchange = () => { if (F.files[0]) take(F.files[0]); F.value = "" };
    const look = () => { e.replaceChildren(F); const q = cur.pic; if (q) { const i = el("img"); i.src = q.u; i.alt = ""; i.draggable = false; i.style.objectPosition = `${q.x}% ${q.y}%`; e.append(i); const a = btn("ib", "", "folder", v => { v.stopPropagation(); F.click() }), d = btn("ib", "", "bin", v => { v.stopPropagation(); const old = cur.pic, c = cur; delete cur.pic; touch(); look(); card(); say("Picture removed", "Undo", () => { c.pic = old; cur = C.list.includes(c) ? c : cur; touch(); draw(); card() }) }), t = el("span", "two"); a.dataset.tip = "Another picture"; d.dataset.tip = "Remove the picture"; for (const x of [a, d]) { x.setAttribute("aria-label", x.dataset.tip); x.onpointerdown = v => v.stopPropagation() } t.append(a, d); e.append(t) } else e.append(el("span", "ph", PHONE ? "Tap to choose\na picture" : "Click to choose a picture,\nor drop one here")) }; e.look = look; look();
    e.onfocus = () => { at = e; why(b) }; e.onkeydown = k => { if (k.key === "Enter" || k.key === " ") { if (k.target !== e) return; k.preventDefault(); k.stopPropagation(); F.click() } };
    if (PHONE) { e.onclick = v => { if (v.target === F) return; e.focus(); if (!cur.pic) return F.click(); const [a, d] = e.querySelectorAll(".two .ib"); popMenu(e, btn("", "Another picture", "folder", () => { closeMenu(); a.click() }), btn("", "Remove the picture", "bin", () => { closeMenu(); d.click() })) }; return e }
    e.onpointerdown = d => { if (d.button || d.target.closest(".ib")) return; const q = cur.pic, i = e.querySelector("img"); let moved = false; if (q) d.preventDefault(); e.focus(); const r = e.getBoundingClientRect(), x0 = q?.x, y0 = q?.y, fx = i ? r.width - i.naturalWidth * Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight) : 0, fy = i ? r.height - i.naturalHeight * Math.max(r.width / i.naturalWidth, r.height / i.naturalHeight) : 0;
      const mv = m => { if (!q || !moved && Math.hypot(m.clientX - d.clientX, m.clientY - d.clientY) < 5) return; moved = true; q.x = clamp(x0 + (fx ? 100 * (m.clientX - d.clientX) / fx : 0), 0, 100); q.y = clamp(y0 + (fy ? 100 * (m.clientY - d.clientY) / fy : 0), 0, 100); i.style.objectPosition = `${q.x}% ${q.y}%` }, up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (moved) { touch(); card() } else F.click() }; addEventListener("pointermove", mv); addEventListener("pointerup", up) }; return e;
  }
  async function take(file) {         /* any picture, made small enough: sharp in print, and the file of the characters stays small */
    const c = cur; try { const i = await createImageBitmap(file), k = Math.min(1, 680 / Math.min(i.width, i.height), 1500 / Math.max(i.width, i.height)), q = document.createElement("canvas"); q.width = Math.round(i.width * k); q.height = Math.round(i.height * k); const x = q.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(i, 0, 0, q.width, q.height); c.pic = { u: q.toDataURL("image/webp", .84), x: 50, y: 15 }; touch(); boxes.get("pic")?.look(); card() } catch (_) { say("That file can’t be opened as a picture. Try a JPG or a PNG.") }
  }
  const drop = e => { const f = [...(e.dataTransfer?.files || [])]; if (!e.dataTransfer?.types.includes("Files")) return; e.preventDefault(); if (e.type === "drop" && f[0] && S.mode === "sheet" && cur) { if (S.sp) { S.sp = 0; draw() } take(f[0]) } }; addEventListener("dragover", drop); addEventListener("drop", drop);
  addEventListener("paste", e => { const f = [...(e.clipboardData?.files || [])].find(f => f.type.startsWith("image/")); if (f && S.mode === "sheet" && cur && !$("notes").contains(e.target) && !(/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.clipboardData.types.includes("text/plain"))) { e.preventDefault(); take(f) } });

  /* ---- the ten Roles, offered under the box ---- */
  let R = null; const closeRoles = () => { R?.remove(); R = null };
  function roles(e, all) {
    closeRoles(); if (PHONE) return;         /* there they are a list of their own: phone.js */ const q = e.value.trim().toLowerCase(), L = Object.entries(SHEET.roles).filter(([k]) => all && role(cur) || k.toLowerCase().startsWith(q) && k.toLowerCase() !== q); if (!L.length) return; R = el("div", "menu roles"); R.on = -1;
    for (const [k, r] of L) { const b = el("button"); b.type = "button"; b.append(el("b", "", k), el("small", "", r.h)); b.onpointerdown = v => v.preventDefault(); b.onclick = () => { e.value = k; e.oninput(); closeRoles() }; R.append(b) } document.body.append(R); const r = e.getBoundingClientRect(); R.style.left = clamp(r.left, 8, innerWidth - R.offsetWidth - 8) + "px"; R.style.top = Math.min(r.bottom + 4, innerHeight - R.offsetHeight - 8) + "px";
  }
  function rolesKey(k) { if (!R) return false; const B = [...R.children]; if (k.key === "ArrowDown" || k.key === "ArrowUp") { k.preventDefault(); k.stopPropagation(); R.on = clamp(R.on + (k.key === "ArrowDown" ? 1 : -1), 0, B.length - 1); B.forEach((b, i) => b.classList.toggle("on", i === R.on)); B[R.on].scrollIntoView({ block: "nearest" }); return true } if (k.key === "Enter" && R.on >= 0) { k.preventDefault(); k.stopPropagation(); B[R.on].click(); return true } if (k.key === "Escape") { k.preventDefault(); k.stopPropagation(); closeRoles(); return true } return false }

  /* ---- the dice: for one box, or for the whole character again ---- */
  let undo = null; const lay = (c, N) => { const old = {}; for (const i in N) { old[i] = c.f[i]; N[i] == null ? delete c.f[i] : c.f[i] = N[i] } if (c === cur) { calc(); for (const i in N) { const e = boxes.get(i); if (e) show(e) } } return old };
  function change(N) { const old = lay(cur, N); if (Object.keys(N).length) { delete cur.r; undo = null } touch(); card(); for (const i in N) { const e = boxes.get(i); if (!e || N[i] == null || N[i] === old[i]) continue; e.classList.remove("new"); void e.offsetWidth; e.classList.add("new"); e.onanimationend = () => e.classList.remove("new") } why(); return old }         /* from the guide: the boxes that change light up for a moment */
  function mark(p, hot) { if (p != null && S.sp !== p) { S.sp = p; keep(); return draw() } let first = null; for (const [i, e] of boxes) { const on = !!hot && hot.test(i); e.classList.toggle("hot", on); if (on && !first) first = e } return first }
  function toss(b) { const c = cur, old = lay(c, Maker.one(b.i, role(c))); undo = { c, i: b.i, old }; delete c.r; touch(); why(b); card() }
  function again() { const c = cur, k = role(c), f = c.f, own = {}; if (!k) return; for (const i of ["aliases", "notes"]) if (f[i]) own[i] = f[i]; c.f = { ...Maker.roll(k, f.handle), ...own }; touch(); draw(); card(); Coach.draw(); say("Rolled again", "Undo", () => { c.f = f; c.r = 1; cur = C.list.includes(c) ? c : cur; touch(); draw(); list(); Coach.draw() }) }         /* a new sheet: an open guide has to look at it too */

  /* ---- the line under the sheet: what the box is for, and where the book explains it ---- */
  function why(b) {
    if (b) note = b; b = note; Y.replaceChildren(); const T = el("div", "t"); Y.append(T);
    if (!b && cur?.r && Maker.ready && role(cur)) { T.append(el("b", "", "Rolled with the book’s quick method."), tapped(" Click any box and type to change it.")); const q = btn("btn", "Roll it again", "dice", again); q.dataset.tip = "The same Role with new numbers and a new past"; Y.append(q) }
    else if (!b && cur?.g != null && !Coach.on && Maker.ready) { T.append(el("b", "", "This character is not finished yet."), tapped(" Go on step by step, or click any box and type.")); const q = btn("btn", "Go on with the guide", "help", () => Coach.open()); Y.append(q) }
    else if (!b) { T.append(el("b", "", tapped("Click a box and type.")), " " + (S.auto ? "Pale numbers are worked out for you. To use your own number, type over it." : "Everything is saved by itself.")); if (cur && blank(cur) && Maker.ready) Y.append(btn("btn", "Make a character", "dice", Maker.open)) }
    else {
      const r = cur && role(cur) && SHEET.roles[role(cur)], w = r && b.i === "role" ? r.w : r && (b.i === "ability" || b.i === "rank") ? r.wa : r && b.i === "rolepath" ? r.wp : b.w, own = b.i in cur.f, a = A[b.i];
      T.append(el("b", "", b.l), " ", el("span", "", r && b.i === "role" ? r.h : b.h)); if (!own && a != null && S.auto) T.append(" ", el("em", "", "Worked out for you."));
      if (own && a != null && a !== cur.f[b.i]) Y.append(btn("btn", "Use " + a, null, () => { delete cur.f[b.i]; calc(); touch(); why(b); card() }));
      if (undo?.c === cur && undo.i === b.i) Y.append(btn("btn", "Undo", null, () => { lay(undo.c, undo.old); undo = null; touch(); why(b); card() })); if (Maker.can(b.i, role(cur))) { const q = btn("btn", "Roll", "dice", () => toss(b)); q.dataset.tip = "Let the dice fill in this box"; Y.append(q) }
      Y.append(...refs(w));
    }
    const s = el("span", "", dirty ? "Saving…" : "Saved"); s.id = "saved2"; Y.append(s); Y.classList.toggle("quiet", !b && !Y.querySelector(".btn"));         /* the phone leaves the line away when it says nothing new */
  }
  let hear = null; const both = () => { why(); Coach.refs(); Sheets.heard?.() };
  function refs(w) {         /* the way into the book: open the page */
    const pg = btn("btn", "Page " + w[0], null, () => hooks.page(w[0], w[1])), L = [pg]; pg.dataset.tip = `“${w[1]}” in the book`; if (!Player.find(w[0], w[1])) return L;
    const on = Player.guest && hear === w[1], h = btn("btn", on ? "Stop" : "Listen", on ? "pause" : "play", () => { if (on) return Player.home(); if (Player.only(w[0], w[1], () => { hear = null; both() })) hear = w[1]; both() }); h.dataset.tip = on ? "Stop, and go back to where the book was" : `Listen to “${w[1]}”`; h.setAttribute("aria-label", on ? "Stop" : `Listen to “${w[1]}”`); return [...L, h];
  }

  /* ---- the list of characters ---- */
  const title = c => (c.f.handle || "").trim() || "No name yet", state = (c, X) => { const h = num(c.f.hp ?? X.hp), m = num(c.f.hpMax ?? X.hpMax); return h == null || m == null ? null : { h, m, t: h < 1 ? "Mortally wounded" : h < Math.ceil(m / 2) ? "Seriously wounded" : "" } };
  function face(c, d) {
    const h = state(c, auto(c)), r = [c.f.role, c.f.rank && "Rank " + c.f.rank].filter(Boolean).join(" · "), k = [title(c), r, h?.h, h?.m, c.pic?.u.length, c.pic?.x, c.pic?.y].join("|"); if (d.k === k) return; d.k = k; d.replaceChildren(); const P = el("span", "pf"), t = el("span", "tx"); if (c.pic) { const i = el("img"); i.src = c.pic.u; i.alt = ""; i.style.objectPosition = `${c.pic.x}% ${c.pic.y}%`; P.append(i) } else P.append(icon("id"));
    t.append(el("b", "", title(c))); if (r) t.append(el("small", "", r)); if (h) { const g = el("span", "hp"), i = el("i"); i.style.width = clamp(100 * h.h / Math.max(1, h.m), 0, 100) + "%"; g.append(i); t.append(el("small", h.t ? "hurt" : "", `${h.h} of ${h.m} HP${h.t ? " · " + h.t : ""}`), g) } d.append(P, t); const m = btn("ib", "", "more", e => { e.stopPropagation(); menu(c, m) }); m.setAttribute("aria-label", "More for " + title(c)); d.append(m);
  }
  function card() { const d = LIST.querySelector(`[data-id="${cur.id}"]`); d ? face(cur, d) : list() }
  function list() { LIST.replaceChildren(); for (const c of C.list) { const d = el("div", "who"); d.dataset.id = c.id; d.tabIndex = 0; d.setAttribute("role", "button"); d.setAttribute("aria-current", c === cur); d.onclick = e => { if (!e.target.closest(".ib")) pick(c) }; d.onkeydown = e => { if (e.target === d && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); e.stopPropagation(); pick(c) } }; d.oncontextmenu = e => { e.preventDefault(); menu(c, d.querySelector(".ib")) }; face(c, d); LIST.append(d) } const n = howMany(), q = btn("newrow", "New character", "plus", Maker.open); $("howMany").textContent = n || ""; LIST.append(q) }
  function pick(c, name) { if (cur !== c) Coach.leave(); if (cur && cur !== c && blank(cur) && C.list.length > 1) C.list = C.list.filter(q => q !== cur); cur = c; S.who = c.id; keep(); list(); draw(); LIST.querySelector('[aria-current="true"]')?.scrollIntoView({ block: "nearest" }); if (name) { if (S.sp) { S.sp = 0; draw() } boxes.get("handle").focus() } }
  const make = f => ({ id: uid(), at: Date.now(), f: f || {} });
  function create() { const c = C.list.find(blank) || make(); if (!C.list.includes(c)) C.list.push(c); pick(c, true) }
  const howMany = () => C.list.filter(c => !blank(c)).length;
  function add(f, rolled) { const c = C.list.find(blank) || make(); c.f = f; if (rolled) c.r = 1; if (!C.list.includes(c)) C.list.push(c); S.sp = 0; if (c === cur) Coach.leave(); pick(c, !f.handle); if (!blank(c)) touch(); V.scrollTop = 0; return c }         /* from the window for new characters. An empty sheet that lies open is used for it: the guide has to go then too, as with every other character. It would go on with what stood there before */
  function remove(c) { const i = C.list.indexOf(c); if (i < 0) return; C.list.splice(i, 1); if (!C.list.length) C.list.push(make()); if (cur === c) { cur = null; pick(C.list[Math.min(i, C.list.length - 1)]) } else list(); touch(); if (!blank(c)) say(`“${title(c)}” deleted`, "Undo", () => { if (C.list.includes(c)) return pick(c); C.list = C.list.filter(q => !blank(q)); C.list.splice(Math.min(i, C.list.length), 0, c); pick(c); touch() }, 12000) }
  function copy(c) { let n = 2, b = title(c).replace(/ \d+$/, ""); while (C.list.some(q => title(q) === `${b} ${n}`)) n++; const q = { ...structuredClone(c), id: uid() }; q.f.handle = `${b} ${n}`; C.list.splice(C.list.indexOf(c) + 1, 0, q); pick(q); touch() }
  function menu(c, m) { const i = C.list.indexOf(c), mv = d => () => { closeMenu(); C.list.splice(i, 1); C.list.splice(i + d, 0, c); touch(); list() }, r = (t, p, f) => btn("", t, p, () => { closeMenu(); f() }); popMenu(m, Maker.ready && r("Guide, step by step", "help", () => { pick(c); Coach.open() }), r("Save as PDF, to print", "print", () => { pick(c); pdf() }), r("Make a copy", "copy", () => copy(c)), i > 0 && btn("", "Move up", "up", mv(-1)), i < C.list.length - 1 && btn("", "Move down", "down", mv(1)), r("Delete", "bin", () => remove(c))) }

  /* ---- all three pages as a PDF ---- */
  async function pdf() {
    at?.blur?.(); const P = $("print"), all = new Map(), long = []; P.replaceChildren(); for (const p of [0, 1, 2]) P.append(paper(p, all, true)); await Promise.all([...P.querySelectorAll("img")].map(i => i.decode().catch(() => { })));
    for (const e of all.values()) if (e.b.k !== "p") { show(e); if (e.over) long.push(e.b) } if (long.length) { const X = el("div", "paper more"); X.append(el("h2", "", title(cur))); for (const b of long) X.append(el("h3", "", b.l), el("p", "", val(b.i))); P.append(X) }
    const r = await shell.savePdf(title(cur)).catch(e => ({ error: String(e.message || e) })); P.replaceChildren(); if (r?.error) say("The PDF could not be saved. Is it open in another program?"); else if (r) say(`Saved: ${r.file}`, "Open it", () => shell.openPdf());
  }

  /* ---- the place ---- */
  function open() {
    if (!SHEET) { V.replaceChildren(el("p", "gone", `The character sheet is missing in the ${PHONE ? "book file" : "Book folder"}. Copy it to this ${HERE} again.`)); return } if (!C.list.length) C.list.push(make());
    if (!cur) cur = C.list.find(c => c.id === S.who) || C.list[0]; layout(); list(); draw(); Coach.draw();
  }
  const shut = () => { at?.blur?.(); V.replaceChildren(); boxes = new Map() }; new ResizeObserver(layout).observe(V); $("newOne").onclick = () => Maker.open();
  V.addEventListener("wheel", e => { if (e.ctrlKey) { e.preventDefault(); hooks.zoom(e.deltaY < 0 ? 1 : -1) } }, { passive: false });
  return {
    /* for the game: everybody with something on the sheet, and new texts in the boxes of anybody. set() gives back what was there before */
    people: () => C.list.filter(c => !blank(c)), title, set(c, N) { const old = lay(c, N); touch(c); if (V.firstChild) { list(); if (c === cur) why() } return old }, join(L) { C.list = C.list.filter(c => !blank(c)); const N = L.map(q => ({ id: uid(), at: Date.now(), f: { ...q.f }, ...(q.pic ? { pic: { ...q.pic } } : {}) })); C.list.push(...N); if (!C.list.includes(cur)) cur = null; touch(null); return N }, leave(L) { C.list = C.list.filter(c => !L.includes(c)); if (!C.list.includes(cur)) cur = null; touch(null) },
    load, flush, open, shut, layout, turn, create, add, pdf, change, mark, refs, role, put(c, f) { c.f = f; touch(); if (cur === c) { draw(); card() } else list() }, refresh: () => { list(); why() }, auto2: c => { const a = S.auto; S.auto = true; try { return auto(c) } finally { S.auto = a } }, get count() { return howMany() }, setup(b, h) { base = b; hooks = h }, warm() { Sheets.pics = [0, 1, 2].map(p => { const i = new Image(); i.src = sheet(p); i.decode().catch(() => { }); return i }) }, night() { const i = V.querySelector(".paper>img"); if (i) i.src = sheet(S.sp); Sheets.warm() },
    page(p) { S.sp = p; keep(); if (cur && V.firstChild) draw() }, auto(v) { S.auto = v; keep(); if (cur) { A = auto(cur); for (const e of boxes.values()) if (e.b.k !== "p") show(e); note = null; why(null); list() } }, get data() { return C }, get cur() { return cur }, get worked() { return A }, box: i => boxes.get(i)
  };
})();
