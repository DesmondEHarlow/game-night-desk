/* The user's own music: lists on the left, songs in the middle, a player that can be made small, and a pop-up when the song changes.
   It has its own sound and its own volume, apart from the voice. Favorites and "Don't play" are kept in a file of their own; the songs themselves are never touched. */
"use strict";
const Music = (() => {
  const A = $("m"), V = $("musicView"), D = $("deck"), P = $("song"), STEP = 150, START = { vol: 35, mix: false, duck: true, pop: true, list: "all", from: "all", song: null, at: 0, open: true, x: 18, y: 18 };
  let M = START, all = [], albums = new Map(), by = new Map(), root = "", state = "wait", was = "", cur = null, on = false, used = false, bag = [], trail = [], k = -1, bad = 0, level = 0, fade = 0, aim = 0, want = 0, saving = 0, q = "", shown = [], drawn = 0, popped = 0, held = false, act = { place() { }, now() { }, reading: () => false };         /* on: the music is meant to play. used: it was used since the start */
  const fav = new Map(), off = new Map(), alb = s => albums.get(s.k) || { t: "", c: null, songs: [] }, low = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), many = n => n + (n === 1 ? " song" : " songs"), quote = s => `“${s.t}”`;

  /* ---- favorites and "Don't play" ---- */
  const load = kept => { for (const [m, L] of [[fav, kept?.fav], [off, kept?.off]]) for (const e of Array.isArray(L) ? L : []) if (e?.id) m.set(String(e.id), { t: String(e.t || ""), a: String(e.a || "") }) }, save = () => { clearTimeout(saving); saving = setTimeout(flush, 400) };
  async function flush() { if (!saving) return; clearTimeout(saving); saving = 0; const L = m => [...m].map(([id, v]) => ({ id, ...v })); try { await shell.saveMusic(JSON.stringify({ v: 1, fav: L(fav), off: L(off) })) } catch (_) { say("Your favorites could not be saved. Is the disk full?") } }
  function like(s, yes = !fav.has(s.id)) {
    if (!s || yes === fav.has(s.id)) return; const back = yes && off.delete(s.id); yes ? fav.set(s.id, { t: s.t, a: s.a }) : fav.delete(s.id); save(); draw(); ui(); if (back) say(`${quote(s)} is a favorite now, and it is played again.`, null, null, 3500);
  }
  function ban(s) {         /* never play it again. The file stays where it is */
    if (!s || off.has(s.id)) return; const liked = fav.get(s.id), mine = cur === s; fav.delete(s.id); off.set(s.id, { t: s.t, a: s.a }); save(); if (mine) pool(M.from).length || pool("all").length ? next() : halt(); draw(); ui();
    say(`${quote(s)} won’t be played any more.`, "Undo", () => { off.delete(s.id); if (liked) fav.set(s.id, liked); save(); draw(); ui() });
  }
  function again(s) { if (!off.delete(s.id)) return; save(); draw(); ui(); say(`${quote(s)} is played again.`, null, null, 3000) }

  /* ---- what is in the folder ---- */
  async function look() { let r = null; try { r = await shell.music() } catch (_) { } if (r) take(r); else if (state === "wait") take({ dir: "", songs: [], albums: [] }) }
  function take(r) {
    const sign = JSON.stringify(r); if (sign === was) return; was = sign; root = r.dir || ""; state = r.songs.length ? "ready" : r.missing ? "missing" : "none"; all = r.songs; albums = new Map(r.albums.map(a => [a.k, { ...a, songs: [] }])); by = new Map();
    for (const s of all) { by.set(s.id, s); alb(s).songs.push(s); s.low = low([s.t, s.a, alb(s).t].join(" ")) }
    for (const m of [fav, off]) for (const [id, v] of [...m]) if (!by.has(id) && v.t) { const s = all.find(s => s.t === v.t && s.a === v.a); if (s && !m.has(s.id)) { m.delete(id); m.set(s.id, v) } }         /* the same song from another file */
    cur = cur ? by.get(cur.id) || cur : by.get(M.song) || null; for (const w of ["list", "from"]) if (M[w].startsWith("album:") && !albums.has(M[w].slice(6))) M[w] = "all"; bag = []; document.body.classList.toggle("tunes", state === "ready"); draw(); ui();
  }
  async function choose() { const r = await shell.pickMusic(); if (!r) return; if (r.error) return say(r.error); was = ""; take(r); show("all"); if (r.songs.length) say(`${many(r.songs.length)} found.`, null, null, 3000) }
  const listOf = L => L === "fav" || L === "off" ? [...(L === "fav" ? fav : off).keys()].map(id => by.get(id)).filter(Boolean) : L.startsWith("album:") ? albums.get(L.slice(6))?.songs || [] : all, pool = L => listOf(L === "off" ? "all" : L).filter(s => !off.has(s.id)), nameOf = L => ({ all: "All songs", fav: "Favorites", off: "Don’t play" })[L] || albums.get(L.slice(6))?.t || "";

  /* ---- playing ---- */
  const here = () => cur && A.dataset.id === cur.id, time = () => here() && !want ? A.currentTime : M.at || 0, goal = () => !on ? 0 : M.duck && act.reading() ? .35 : 1, loud = () => { A.volume = clamp((M.vol / 100) ** 2 * level, 0, 1) };
  function ramp(ms) { clearInterval(fade); let was = performance.now(); aim = goal(); fade = setInterval(() => { const g = goal(), at = performance.now(), d = (at - was) / ms; was = at; level = level < g ? Math.min(g, level + d) : Math.max(g, level - d); loud(); if (level === g) { clearInterval(fade); fade = 0; if (!on) A.pause() } }, 25) }
  const store = () => { if (here() && !want && A.readyState) M.at = +A.currentTime.toFixed(1) }, duck = () => { if (on && aim !== goal()) ramp(goal() < level ? 500 : 900) };
  function go() { on = used = true; if (!here()) { A.dataset.id = cur.id; want = M.at || 0; A.src = cur.u } A.play().catch(() => { }); ramp(260) }
  function halt(ms = 200) { if (!on) return; store(); on = false; ramp(ms); ui(); keep(); act.now() }
  function start(s, play, old) {         /* old: a song from the way back */
    cur = s; M.song = s.id; M.at = 0; want = 0; A.dataset.id = ""; if (!old && trail[k] !== s.id) { trail.length = k + 1; trail.push(s.id); if (trail.length > 400) trail.shift(); k = trail.length - 1 } bag = bag.filter(id => id !== s.id); if (play) { go(); pop(s) } else { on = false; A.pause() } ui(); keep(); act.now();
  }
  function beside(d) { const L = listOf(M.from === "off" ? "all" : M.from), n = L.length; let i = L.findIndex(s => s.id === cur?.id); if (i < 0 && d < 0) i = 0; for (let j = 1; j <= n; j++) { const s = L[((i + d * j) % n + n) % n]; if (!off.has(s.id)) return s } return null }
  function random() {         /* every song once, then again in another order */
    const L = pool(M.from), ok = new Set(L.map(s => s.id)); for (; ;) { while (bag.length) { const id = bag.pop(); if (ok.has(id)) return by.get(id) } bag = [...ok].filter(id => id !== cur?.id); if (!bag.length) return L[0] || null; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[bag[i], bag[j]] = [bag[j], bag[i]] } }
  }
  function next() {
    if (!pool(M.from).length) M.from = "all"; let s = null, old = false; if (M.mix) while (!s && k < trail.length - 1) { const t = by.get(trail[++k]); if (t && !off.has(t.id)) { s = t; old = true } } s = s || (M.mix ? random() : beside(1)); if (s) start(s, on, old); else { halt(); say("Every song is in “Don’t play”.", "Show them", () => { act.place("music"); show("off") }) }
  }
  function prev() { if (!cur) return; if (time() > 4) return seek(0); while (k > 0) { const s = by.get(trail[--k]); if (s && !off.has(s.id)) return start(s, on, true) } const s = M.mix ? cur : beside(-1); if (s) start(s, on) }
  function seek(t) { if (!cur) return; if (here() && A.readyState) A.currentTime = clamp(t, 0, (A.duration || t + 1) - .3); else want = 0; M.at = t; if (here() && !A.readyState) want = t; tick() }
  function toggle() {
    if (on) return halt(); if (state !== "ready") return act.place("music"); if (cur) { go(); ui(); return act.now() } const L = M.list === "off" || !pool(M.list).length ? "all" : M.list; list(L);
  }
  function list(L, mix) { const S0 = pool(L); if (!S0.length) return say(L === "fav" ? "There are no favorites yet." : "Every song here is in “Don’t play”."); if (mix) M.mix = true; M.from = L; bag = []; start(M.mix ? S0[Math.floor(Math.random() * S0.length)] : S0[0], true); draw() }
  function pick(s) { if (cur === s) return toggle(); M.from = q || M.list === "off" ? M.from : M.list; if (!listOf(M.from).includes(s)) M.from = "all"; bag = []; start(s, true); lists() }
  A.onloadedmetadata = () => { if (want && want < A.duration - 3) A.currentTime = want; want = 0; if (cur && !cur.s && isFinite(A.duration)) { cur.s = Math.round(A.duration); for (const r of rows(cur)) r.querySelector(".t").textContent = clock(cur.s) } tick() };
  A.onplaying = () => { bad = 0 }; A.onended = () => { if (on) next() }; A.onpause = () => { if (on && !A.ended && !A.error && here()) { on = false; level = 0; store(); ui(); act.now() } };
  A.onerror = () => { if (!here()) return; const s = cur; A.dataset.id = ""; if (!on) return; if (++bad >= Math.min(5, pool(M.from).length)) { on = false; level = 0; bad = 0; ui(); act.now(); return say("The songs can’t be played. Is the music folder still there?") } say(`${quote(s)} can’t be played. The file may be damaged.`); next() };
  let beat = 0; A.ontimeupdate = () => { tick(); if (++beat % 40 === 0 && on) { store(); keep() } };

  /* ---- the screen: lists on the left ---- */
  const art = c => { if (!c) { const d = el("span", "art none"); d.append(icon("music")); return d } const i = el("img", "art"); i.alt = ""; i.loading = "lazy"; i.draggable = false; i.src = c; i.onerror = () => i.replaceWith(art(null)); return i }, bars = () => { const b = el("span", "bars"); b.append(el("i"), el("i"), el("i")); return b }, box = n => { const d = el("span", "art none"); d.append(icon(n)); return d };
  const draw = () => { if (S.mode === "music") { lists(); view() } }, rows = s => [...V.querySelectorAll(".song")].filter(r => r.dataset.id === s?.id);
  function lists() {
    const T = $("lists"), top = T.scrollTop; $("tFolder").hidden = PHONE || !shell.pickMusic || state !== "ready"; if (state !== "ready") return T.replaceChildren();
    const row = (L, pic, small) => { const b = el("button", "ml" + (L === "fav" || L === "off" ? " into" : "")), t = el("span", "tx"); b.type = "button"; b.dataset.l = L; b.setAttribute("aria-current", !q && M.list === L); t.append(el("b", "", nameOf(L)), el("small", "", small)); b.append(pic, t); if (cur && M.from === L) b.append(bars()); b.onclick = () => show(L); return b }, n = L => listOf(L).length;
    T.replaceChildren(row("all", box("music"), many(pool("all").length)), row("fav", box("heart"), n("fav") ? many(n("fav")) : tapped("Click the heart on a song")), row("off", box("ban"), n("off") ? many(n("off")) + ", always skipped" : "Songs you don’t like"), el("h3", "", "Albums"), ...[...albums.values()].map(a => row("album:" + a.k, art(a.c), [a.y, pool("album:" + a.k).length ? many(pool("album:" + a.k).length) : "in Don’t play"].filter(Boolean).join(" · ")))); T.scrollTop = top;
  }
  function show(L) { const other = L !== M.list || q; M.list = L; if (q) { q = ""; $("mq").value = "" } if (other) { V.scrollTop = 0; drawn = 0 } draw(); ui(); keep() }

  /* ---- the screen: songs in the middle ---- */
  function view() {
    const top = V.scrollTop, F = document.activeElement?.closest?.(".song"), had = F && V.contains(F) && [[...V.querySelectorAll(".song")].indexOf(F), document.activeElement.className]; $("mfind").hidden = state !== "ready";
    if (state !== "ready") {
      const d = el("div", "gone"); if (state === "wait") d.append(el("p", "", "Looking for your music…")); else { d.append(icon("music"), el("h2", "", state === "missing" ? "The music folder is not there" : "No music yet"), el("p", "", state === "missing" ? `It was here: ${root}. Was it moved, or is a drive not plugged in?` : PHONE && shell.pickMusic ? root ? "There are no songs on this phone yet. Copy some over, then look again." : "The app can play the songs that are on this phone. They stay where they are. Android asks you first." : shell.pickMusic ? "Choose the folder with your songs. They stay where they are, the app only plays them." : "Music only works in the installed app.")); const r = el("p", "row"); if (state === "missing") r.append(btn("btn", "Look again", null, look)); if (shell.pickMusic) r.append(btn("big", PHONE ? root ? "Look again" : "Use the songs on this phone" : "Choose the music folder", null, choose)); d.append(r) } drawn = 0; shown = []; return V.replaceChildren(d);
    }
    const L = M.list, words = low(q).split(/\s+/).filter(Boolean), one = !q && L.startsWith("album:"), A0 = one && albums.get(L.slice(6)), full = listOf(L), gone = q || L === "off" || L === "fav" ? 0 : full.length - pool(L).length; shown = q ? all.filter(s => words.every(w => s.low.includes(w))) : L === "off" ? full : pool(L);
    const H = el("div", "mh"), t = el("div"), len = shown.reduce((n, s) => n + (s.s || 0), 0); t.append(el("h1", "", q ? `Songs with “${q}”` : nameOf(L)), el("p", "", !shown.length ? q ? "Nothing found. A part of the title, the artist or the album is enough." : "" : [A0 && A0.y, many(shown.length), len && long(len), L === "off" && !q && "never played, the files stay where they are"].filter(Boolean).join(" · ")));
    if (shown.length && !q && L !== "off") { const r = el("div", "row"), p = btn("big", "Play", "play", () => cur && M.from === L && used ? toggle() : list(L)); p.id = "mhPlay"; r.append(p, btn("btn", "Shuffle", "mix", () => list(L, true))); t.append(r) } H.append(q ? box("find") : one ? art(A0.c) : box({ all: "music", fav: "heart", off: "ban" }[L]), t);
    const B = el("div", "songs" + (one ? "" : " mixed")), end = el("div", "mend"); if (!shown.length && !q) end.append(el("p", "", L === "fav" ? PHONE ? "Tap the heart on a song to put it here." : "Click the heart on a song to put it here. You can also pull a song onto Favorites." : L === "off" ? "Songs you don’t like go here, and then they are never played. " + (PHONE ? "Tap the crossed circle on a song." : "Click the crossed circle on a song, or pull the song onto Don’t play.") : "Every song here is in Don’t play."));
    if (gone) { const p = el("p", "", `${many(gone)}${gone === 1 ? " is" : " are"} in Don’t play. `), b = el("button", "lnk", "Show"); b.type = "button"; b.onclick = () => show("off"); p.append(b); end.append(p) } const upto = Math.max(drawn, STEP); drawn = 0; V.replaceChildren(H, B, end); more(upto); V.scrollTop = top; if (had) { const R = V.querySelectorAll(".song"), r = R[Math.min(had[0], R.length - 1)]; (r?.querySelector("." + had[1].split(" ").pop()) || r?.firstChild)?.focus() }
  }
  function more(to = drawn + STEP) {
    const B = V.querySelector(".songs"); if (!B) return; const one = !B.classList.contains("mixed"), discs = one && new Set(shown.map(s => s.d)).size > 1, F = document.createDocumentFragment(); to = Math.min(shown.length, to);
    for (; drawn < to; drawn++) { const s = shown[drawn]; if (discs && s.d !== shown[drawn - 1]?.d) F.append(el("h3", "", s.d ? "Disc " + s.d : "More")); F.append(row(s, one ? s.n || drawn + 1 : drawn + 1, one)) } B.append(F); lit();
  }
  function row(s, n, one) {
    const r = el("div", "song"), g = el("button", "go"), i = el("span", "n"), t = el("span", "tx"), f = fav.has(s.id), o = off.has(s.id), h = btn("ib like", "", "heart"); r.dataset.id = s.id; g.type = "button"; i.append(el("em", "", n), bars(), icon("play"), icon("pause")); t.append(el("b", "", s.t), el("small", "", s.a || alb(s).t)); g.append(i); if (!one) g.append(art(alb(s).c)); g.append(t); if (!one) g.append(el("span", "al", alb(s).t)); g.append(el("span", "t", s.s ? clock(s.s) : ""));
    h.setAttribute("aria-pressed", f); h.dataset.tip = f ? "Take it out of your favorites" : "Add to favorites"; h.setAttribute("aria-label", h.dataset.tip + ": " + s.t); const x = o ? btn("tb again", "Play it again") : btn("ib ban", "", "ban"); if (!o) { x.dataset.tip = "Don’t play this song"; x.setAttribute("aria-label", "Don’t play " + s.t) } if (o) r.classList.add("off"); r.append(g, h, x); return r;
  }
  const lit = () => { for (const r of V.querySelectorAll(".song")) r.classList.toggle("on", r.dataset.id === cur?.id) };
  V.addEventListener("scroll", () => { if (drawn < shown.length && V.scrollTop + V.clientHeight > V.scrollHeight - 1200) more() }, { passive: true });
  V.addEventListener("click", e => { const r = e.target.closest(".song"), s = r && by.get(r.dataset.id); if (!s) return; if (e.target.closest(".like")) like(s); else if (e.target.closest(".ban")) ban(s); else if (e.target.closest(".again")) again(s); else if (e.target.closest(".go")) pick(s) });
  function find(s) {         /* show where a song is */
    if (!s) return; const L = off.has(s.id) ? "off" : listOf(M.from).includes(s) ? M.from : "all"; act.place("music"); show(L); const i = shown.indexOf(s); if (i >= drawn) more(i + 20); const r = rows(s)[0]; if (r) { r.scrollIntoView({ block: "center" }); r.classList.add("flash"); setTimeout(() => r.classList.remove("flash"), 1500) }
  }

  /* a song can be pulled onto Favorites or Don't play */
  V.addEventListener("pointerdown", e => {
    const r = e.target.closest(".song"), s = r && by.get(r.dataset.id); if (!s || e.button || e.pointerType === "touch" || e.target.closest(".ib,.tb")) return; let g = null; const over = m => document.elementFromPoint(m.clientX, m.clientY)?.closest(".ml.into"), aim = o => document.querySelectorAll(".ml.into").forEach(b => b.classList.toggle("drop", b === o));
    const move = m => { if (!g) { if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 8) return; g = el("div", "", s.t); g.id = "carry"; g.prepend(icon("music")); document.body.append(g); document.body.classList.add("carrying"); Tip.hide() } g.style.transform = `translate(${Math.min(m.clientX + 14, innerWidth - g.offsetWidth - 6)}px,${m.clientY + 12}px)`; aim(over(m)) };
    const stop = m => { removeEventListener("pointermove", move); removeEventListener("pointerup", stop); removeEventListener("pointercancel", stop); removeEventListener("keydown", esc, true); if (!g) return; const o = m.type === "pointerup" && over(m); g.remove(); aim(null); document.body.classList.remove("carrying"); const eat = c => { c.stopPropagation(); c.preventDefault() }; addEventListener("click", eat, { capture: true, once: true }); setTimeout(() => removeEventListener("click", eat, true), 60); if (o) o.dataset.l === "fav" ? like(s, true) : ban(s) }, esc = c => { if (c.key === "Escape" && g) { c.stopPropagation(); stop(c) } };
    addEventListener("pointermove", move); addEventListener("pointerup", stop); addEventListener("pointercancel", stop); addEventListener("keydown", esc, true);
  });

  /* ---- the player: a card over the book, a strip in the Music place, and one line in the bar when it is small ---- */
  const face = (at, s) => { if (at.dataset.k !== s.id) { at.dataset.k = s.id; at.firstElementChild.replaceWith(art(alb(s).c)) } }, part = $("dSeek"), fill = r => r.style.setProperty("--v", 100 * (r.value - r.min) / (r.max - r.min) + "%");
  function tick() { if (!cur || D.hidden || held) return; const n = cur.s || here() && A.duration || 0, t = time(), [a, b] = D.querySelectorAll(".line span"); part.value = n ? 1000 * t / n : 0; fill(part); a.textContent = clock(t); b.textContent = n ? clock(n) : ""; part.setAttribute("aria-valuetext", clock(t)) }
  function ui() {
    const s = state === "ready" ? cur : null, dock = S.mode === "music", card = !!s && (dock || !PHONE && M.open && used), pic = on ? "pause" : "play"; document.body.classList.toggle("singing", on); document.body.classList.toggle("docked", dock && card); D.hidden = !card; D.classList.toggle("dock", dock); $("mini").hidden = !s || card; $("bar").querySelector(".mus").hidden = state !== "ready";
    for (const b of [$("dPlay"), $("mPlay")]) { b.replaceChildren(icon(pic)); b.setAttribute("aria-label", on ? "Pause the music" : "Play the music") } $("kMus").setAttribute("aria-pressed", on); const h = $("mhPlay"), mine = on && M.from === M.list; if (h) { h.firstChild.replaceWith(icon(mine ? "pause" : "play")); h.lastChild.textContent = mine ? "Pause" : "Play" } lit(); if (!s) return;
    face($("dArt"), s); face($("mOpen"), s); const t = D.querySelector(".tx"); t.firstElementChild.textContent = s.t; t.lastElementChild.textContent = s.a || alb(s).t; $("mOpen").lastElementChild.textContent = s.t + (s.a ? " · " + s.a : ""); const f = fav.has(s.id), l = $("dLike"); l.setAttribute("aria-pressed", f); l.dataset.tip = f ? "Take it out of your favorites" : "Add to favorites"; l.setAttribute("aria-label", l.dataset.tip); $("dMix").setAttribute("aria-pressed", M.mix); sit(); tick();
  }
  function sit() { if (D.hidden || D.classList.contains("dock")) return; const v = $("view"), x = clamp(M.x, 8, Math.max(8, v.clientWidth - D.offsetWidth - 8)), y = clamp(M.y, 8, Math.max(8, v.clientHeight - D.offsetHeight - 8)); D.style.setProperty("--dx", x + "px"); D.style.setProperty("--dy", y + "px"); return [x, y] }         /* where the card lies: from the right and from below */
  D.addEventListener("pointerdown", e => {
    if (e.button || e.target.closest("button,input,label") || D.classList.contains("dock")) return; e.preventDefault(); const [x, y] = sit(); D.setPointerCapture(e.pointerId); D.classList.add("held"); const move = m => { M.x = x - (m.clientX - e.clientX); M.y = y - (m.clientY - e.clientY); sit() }, up = () => { D.removeEventListener("pointermove", move); D.removeEventListener("pointerup", up); D.removeEventListener("pointercancel", up); D.classList.remove("held"); [M.x, M.y] = sit() || [M.x, M.y]; keep() }; D.addEventListener("pointermove", move); D.addEventListener("pointerup", up); D.addEventListener("pointercancel", up);
  });
  new ResizeObserver(sit).observe($("view")); const small = v => { M.open = !v; if (!v) used = true; ui(); keep(); (v ? $("mUp") : $("dMin")).focus({ preventScroll: true }) };
  $("dMin").onclick = () => small(true); $("mUp").onclick = $("mOpen").onclick = () => PHONE ? act.place("music") : small(false); $("dArt").onclick = () => find(cur); $("dPlay").onclick = $("mPlay").onclick = $("kMus").onclick = toggle; $("dNext").onclick = $("mNext").onclick = next; $("dPrev").onclick = prev; $("dLike").onclick = () => like(cur); $("dBan").onclick = () => ban(cur); $("tFolder").onclick = choose; $("dMix").onclick = () => { M.mix = !M.mix; bag = []; ui(); keep() };
  part.oninput = () => { held = true; fill(part); D.querySelector(".line span").textContent = clock(part.value / 1000 * (cur.s || A.duration || 0)) }; part.onchange = () => { held = false; seek(part.value / 1000 * (cur.s || A.duration || 0)); part.blur() };
  function volume(v) { if (v != null) { M.vol = clamp(Math.round(v), 0, 100); keep() } for (const [r, o] of [[$("mvol"), $("oMus")], [$("dVol"), D.querySelector("output")]]) { r.value = M.vol; fill(r); o.textContent = M.vol + "%"; r.setAttribute("aria-valuetext", M.vol + "%") } loud() }
  for (const r of [$("mvol"), $("dVol")]) { r.oninput = () => volume(+r.value); r.addEventListener("wheel", e => { e.preventDefault(); volume(M.vol + (e.deltaY < 0 ? 4 : -4)) }, { passive: false }); r.onpointerup = () => r.blur() } for (const r of [$("mvol"), $("dVol"), part]) r.addEventListener("keydown", e => { if (/^(Arrow|Home|End)/.test(e.key) && !e.ctrlKey) e.stopPropagation() });
  const F = $("mq"); F.oninput = () => { q = F.value.trim(); V.scrollTop = 0; drawn = 0; draw(); ui() }; F.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") { F.value = ""; F.oninput(); F.blur() } if (e.key === "Enter" && q && shown.length) { pick(shown[0]); F.blur() } };

  /* ---- the pop-up ---- */
  const unpop = () => { clearTimeout(popped); P.classList.add("out"); popped = setTimeout(() => P.hidden = true, still.matches ? 0 : 260) };
  function pop(s, test) { if (!test && (!M.pop || PHONE && S.mode === "music")) return; P.dataset.id = s.id; face(P, s); P.querySelector("b").textContent = s.t; P.querySelector("small").textContent = s.a || alb(s).t; clearTimeout(popped); P.classList.remove("out", "in"); P.hidden = false; void P.offsetWidth; P.classList.add("in"); popped = setTimeout(unpop, 5200) }
  P.onpointerenter = () => { clearTimeout(popped); P.classList.add("wait") }; P.onpointerleave = () => { P.classList.remove("wait"); if (!P.hidden) popped = setTimeout(unpop, 1600) }; P.onclick = e => { if (!e.target.closest("button")) find(by.get(P.dataset.id)); unpop() };

  return {
    load, flush, look, choose, toggle, next, prev, volume, duck, store, find, show, like, ban, seek, by: d => seek(Math.max(0, time() + d)), halt, get playing() { return on }, get vol() { return M.vol }, get cur() { return cur }, get dir() { return root }, get state() { return state }, get songs() { return all }, get lists() { return { fav: [...fav.keys()], off: [...off.keys()] } },
    setup(h) { Object.assign(act, h); const q = fits(S.music, "o") ? S.music : {}; M = S.music = { ...START }; for (const k in q) if (k === "song" ? fits(q[k], "s") : START[k] == null || typeof q[k] === typeof START[k] && (typeof q[k] !== "number" || Number.isFinite(q[k]))) M[k] = q[k]; M.vol = clamp(M.vol, 0, 100); volume() }, open() { draw(); ui(); if (state !== "wait") look() }, shut() { ui() }, card: () => cur && { title: cur.t, artist: cur.a, album: alb(cur).t, artwork: /^(data|blob|http)/.test(alb(cur).c || "") ? [{ src: alb(cur).c }] : [] },
    preview() { const s = cur || all[0]; if (s) pop(s, true) }, unpop, nap() { halt(4000) }
  };
})();
