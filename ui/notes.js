/* Highlights and the notepad with its tabs. Everything lives in N and is saved as one file half a second after the last change;
   a copy that can be read and printed without the app ("My Notes.html") is written at the same time. */
"use strict";
const Notes = (() => {
  const TC = ["#3e98ff", "#ffbd73", "#ffe45c", "#a9ec7b", "#94d2ff", "#c9a7ff", "#ffa6d3"], NAMES = ["Important", "Rule to remember", "Idea for my game", "Look up again", "People and places"];
  let N = { v: 1, names: [...NAMES], tabs: [], marks: [], ribs: [] }, by = new Map(), pick = null, words = "", timer = 0, dirty = false, pad = null, caret = null, editing = null, hooks = { go() { }, play() { }, title: () => "" };
  const none = [];

  /* ---- keeping ---- */
  function load(raw) {
    const made = apart.made; try { const q = typeof raw === "string" ? JSON.parse(raw) : raw; if (q && Array.isArray(q.marks) && Array.isArray(q.tabs)) N = { ...N, ...q, names: NAMES.map((n, i) => q.names?.[i] || n) } } catch (_) { }
    const page = q => q && q.p >= 0 && q.p < 9999, ink = c => c >= 0 && c < TC.length ? c : 0; N.names = N.names.map((n, i) => fits(n, "s") ? n : NAMES[i]);
    N.marks = apart(N.marks.map(m => tidy(m, { p: "i", "id?": "s", "a?": "i", "b?": "i", "t?": "s", "c?": "i", "n?": "s", "at?": "n" })).filter(page).map(m => { m.c = clamp(m.c || 0, 0, NAMES.length - 1); m.n ||= ""; if (m.a != null && !(m.b >= m.a && m.t)) { delete m.a; delete m.b; delete m.t } return m }).filter(m => m.a != null || m.n));         /* words that can't be found any more: the note stays on its page */
    N.ribs = (Array.isArray(N.ribs) ? N.ribs : []).map(b => tidy(b, { p: "i", "id?": "s", "n?": "s", "s?": "s", "at?": "n", "l?": ["n"] })).filter(page).filter((b, i, L) => L.findIndex(q => q.p === b.p) === i).sort((a, b) => a.p - b.p); N.tabs = apart(N.tabs.map(t => tidy(t, { "id?": "s", "name?": "s", "c?": "i", "html?": "s", "at?": "n" })).filter(Boolean).map(t => ({ ...t, name: t.name || "Notes", c: ink(t.c), html: t.html || "" }))); index(); if (apart.made !== made) touch();
  }
  const index = () => { by = new Map(); for (const m of N.marks) by.has(m.p) ? by.get(m.p).push(m) : by.set(m.p, [m]) };
  function touch() { dirty = true; const s = $("saved"); if (s) s.textContent = "Saving…"; clearTimeout(timer); timer = setTimeout(save, 500) }
  async function save() { clearTimeout(timer); timer = 0; if (!dirty) return; dirty = false; const ok = await shell.saveNotes(JSON.stringify(N), report()).catch(() => false), s = $("saved"); if (ok === false) { dirty = true; say("Your notes could not be saved. Is the disk full?", "Try again", save) } if (s) s.textContent = ok === false ? "Not saved" : "Saved" }
  const flush = async () => { if (pad && pad.tab) pull(); if (dirty) await save() };

  /* ---- highlights ---- */
  const on = p => by.get(p) || none, name = i => N.names[i];
  function add(m) {
    const same = m.a != null && on(m.p).find(q => q.a === m.a && q.b === m.b); if (same) { set(same, { c: m.c }); return same }
    if (m.a != null) N.marks = N.marks.filter(q => q.p !== m.p || q.a == null || q.n || q.a < m.a || q.b > m.b);       /* a bigger one swallows the smaller ones without a note */
    const q = { id: uid(), p: m.p, ...(m.a != null ? { a: m.a, b: m.b, t: m.t } : {}), c: m.c ?? S.ink, n: m.n || "", at: Date.now() }; N.marks.push(q); index(); S.ink = q.c; keep(); Book.paint(q.p); touch(); if (S.tab === "marks") list(); tabs(); return q;
  }
  function set(m, patch, typing) { const had = !!m.n; Object.assign(m, patch); touch(); if ("c" in patch || had !== !!m.n) Book.paint(m.p); if (!typing || S.tab === "marks" && editing !== m) list() }
  function settle(m) { if (m.a == null && !m.n.trim()) { N.marks = N.marks.filter(q => q !== m); index(); touch(); tabs() } Book.paint(m.p); if (S.tab === "marks") list() }
  function del(m) { const i = N.marks.indexOf(m); if (i < 0) return; N.marks.splice(i, 1); index(); Book.paint(m.p); touch(); list(); tabs(); say(m.a != null ? "Highlight deleted" : "Note deleted", "Undo", () => { N.marks.splice(i, 0, m); index(); Book.paint(m.p); touch(); list(); tabs() }) }

  /* ---- tabs ---- */
  const tab = () => N.tabs.find(t => t.id === S.tab);
  function tabs() {
    const T = $("tabs"), b = el("div", "tab"); T.replaceChildren(); b.setAttribute("role", "tab"); b.tabIndex = 0; b.setAttribute("aria-selected", S.tab === "marks"); b.append(icon("pen"), el("span", "x", "Highlights"), el("span", "c", N.marks.length || "")); b.querySelector("svg").style.cssText = "width:17px;height:17px"; b.onclick = () => show("marks"); b.onkeydown = e => { if (e.key === "Enter") show("marks") };
    for (const t of N.tabs) {
      const e = el("div", "tab"); e.style.setProperty("--tc", TC[t.c % TC.length]); e.setAttribute("role", "tab"); e.tabIndex = 0; e.setAttribute("aria-selected", S.tab === t.id); e.append(el("i", "d"), el("span", "x", t.name)); const more = btn("more", "", "more", ev => { ev.stopPropagation(); menu(t, more) }); more.setAttribute("aria-label", "Tab menu"); e.append(more);
      e.onclick = () => { if (!e.moved) show(t.id) }; e.ondblclick = () => rename(t); e.oncontextmenu = ev => { ev.preventDefault(); show(t.id); menu(t, $("tabs").querySelector('[aria-selected=true]')) }; e.onkeydown = ev => { if (ev.target !== e) return; if (ev.key === "Enter") show(t.id); if (ev.key === "F2") rename(t) }; e.tab = t; drag(e); T.append(e);
    }
    const n = btn("tab", "", "plus", () => create()); n.id = "newTab"; n.dataset.tip = "New tab"; n.setAttribute("aria-label", "New tab"); T.append(n);
  }
  function drag(e) {         /* pull a tab to another place */
    e.addEventListener("pointerdown", d => {
      if (d.button || d.target.closest(".more,input")) return; let on = false; e.moved = false; const move = m => { if (!on && Math.hypot(m.clientX - d.clientX, m.clientY - d.clientY) < 7) return; if (!on) { on = true; e.moved = true; e.classList.add("drag") } const o = document.elementFromPoint(m.clientX, m.clientY)?.closest(".tab"); if (!o || o === e || !o.tab) return; const r = o.getBoundingClientRect(); m.clientX < r.left + r.width / 2 ? o.before(e) : o.after(e) };
      const up = () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); if (!on) return; N.tabs = [...$("tabs").children].map(x => x.tab).filter(Boolean); touch(); setTimeout(tabs) }; addEventListener("pointermove", move); addEventListener("pointerup", up);
    });
  }
  function create(nm) { const used = N.tabs.map(t => t.c), c = TC.findIndex((_, i) => !used.includes(i)), t = { id: uid(), name: nm || "New tab", c: c < 0 ? N.tabs.length % TC.length : c, html: "", at: Date.now() }; N.tabs.push(t); touch(); show(t.id); if (!nm) rename(t, true); return t }
  function rename(t, fresh) {
    if (S.tab !== t.id) show(t.id); const e = [...$("tabs").children].find(x => x.tab === t), x = e?.querySelector(".x"); if (!x) return e?.querySelector("input")?.focus(); const i = el("input"); i.value = fresh ? "" : t.name; i.placeholder = "Name of the tab"; i.maxLength = 40; i.setAttribute("aria-label", "Name of the tab"); x.replaceWith(i); i.focus(); i.select(); let done = false;
    const end = ok => { if (done) return; done = true; const v = i.value.trim(); if (ok && v) t.name = v; else if (fresh && !v) t.name = free("Notes"); touch(); tabs(); if (ok) pad?.focus() }; i.onkeydown = k => { k.stopPropagation(); if (k.key === "Enter") { k.preventDefault(); end(true) } if (k.key === "Escape") end(false) }; i.onblur = () => end(true); i.onclick = i.ondblclick = k => k.stopPropagation();
  }
  const free = n => { let k = 1, q = n; while (N.tabs.some(t => t.name === q)) q = n + " " + ++k; return q };
  function remove(t) { const i = N.tabs.indexOf(t); if (i < 0) return; pull(); N.tabs.splice(i, 1); touch(); show(N.tabs[Math.min(i, N.tabs.length - 1)]?.id || "marks"); say(`Tab “${t.name}” deleted`, "Undo", () => { N.tabs.splice(i, 0, t); touch(); show(t.id) }, 12000) }
  function menu(t, at) {
    const i = N.tabs.indexOf(t), row = el("div", "row"); TC.forEach((c, k) => { const b = el("button", "ink"); b.style.cssText = `background:${c};width:24px;height:24px;padding:0;border-radius:50%`; b.setAttribute("aria-label", "Color " + (k + 1)); b.setAttribute("aria-pressed", k === t.c); b.onclick = () => { t.c = k; touch(); closeMenu(); tabs() }; row.append(b) });
    const mv = d => () => { const j = N.tabs.indexOf(t); if (j >= 0) { N.tabs.splice(j, 1); N.tabs.splice(Math.max(0, j + d), 0, t); touch() } closeMenu(); tabs() };
    popMenu(at, row, btn("", "Rename", "pen", () => { closeMenu(); rename(t) }), i > 0 && btn("", "Move left", "left", mv(-1)), i < N.tabs.length - 1 && btn("", "Move right", "right", mv(1)), btn("", "Delete tab", "bin", () => { closeMenu(); remove(t) }));
  }
  function show(id) { if (pad) pull(); if (!N.tabs.length) N.tabs.push({ id: uid(), name: "Notes", c: 0, html: "", at: Date.now() }); S.tab = N.tabs.some(t => t.id === id) ? id : N.tabs[0].id; keep(); pad = null; caret = null; editing = null; tabs(); const t = tab(); t ? editor(t) : marks() }

  /* ---- the notepad ---- */
  const OK = { P: 1, DIV: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, H3: 1, UL: 1, LI: 1, BLOCKQUOTE: 1, A: 1, SPAN: 1 };
  function clean(html) {         /* only what the notepad itself can make */
    const d = new DOMParser().parseFromString(html || "", "text/html").body, f = document.createDocumentFragment(); const walk = (from, to) => { for (const n of from.childNodes) { if (n.nodeType === 3) { to.append(n.data); continue } if (n.nodeType !== 1) continue; const t = n.tagName; if (/^(SCRIPT|STYLE)$/.test(t)) continue; if (!OK[t] || t === "SPAN") { walk(n, to); continue } if (t === "A") { const p = +n.dataset.p; if (p >= 0) to.append(chip(p)); continue } const e = el(t.toLowerCase()); if (t === "UL" && n.classList.contains("todo")) e.className = "todo"; if (t === "LI" && n.hasAttribute("data-done")) e.dataset.done = 1; if (t === "BLOCKQUOTE" && /^[0-4]$/.test(n.dataset.c)) { e.dataset.c = n.dataset.c; e.style.setProperty("--qc", INKS[n.dataset.c]) } walk(n, e); if (t === "P" && !e.childNodes.length) continue; to.append(e) } }; walk(d, f); return f;
  }
  const chip = p => { const a = el("a", "pl", p > 0 ? "page " + p : "cover"); a.dataset.p = p; a.contentEditable = "false"; return a };
  const pull = () => { if (pad && pad.tab && pad.changed) { pad.tab.html = pad.innerHTML; pad.changed = false } };
  function editor(t) {
    const F = el("div"), P = el("div", "pad"); F.id = "fmt"; P.contentEditable = "true"; P.spellcheck = false; P.tab = t; P.setAttribute("role", "textbox"); P.setAttribute("aria-multiline", "true"); P.setAttribute("aria-label", t.name); P.dataset.ph = "Write anything here.\n\nTip: select text in the book and choose the notepad button to put it here, with its page.";
    P.append(clean(t.html)); if (!P.firstChild) { const p = el("p"); p.append(el("br")); P.append(p) } const blank = () => P.classList.toggle("empty", !P.textContent.trim() && !P.querySelector("li,h3,.pl")); blank();
    const run = (c, v) => { P.focus(); back(); document.execCommand(c, false, v); P.oninput() }, near = q => { const s = getSelection(); let n = s.anchorNode; while (n && n !== P) { if (n.nodeType === 1 && n.matches(q)) return n; n = n.parentNode } return null };
    const lst = todo => () => { P.focus(); back(); const u = near("ul"); if (u && u.classList.contains("todo") !== todo) { u.classList.toggle("todo", todo) } else { document.execCommand("insertUnorderedList"); const v = near("ul"); if (v) { if (todo) v.classList.add("todo"); if (v.parentNode.tagName === "P") { const s = getSelection(), n = s.anchorNode, o = s.anchorOffset; v.parentNode.replaceWith(v); s.collapse(n, o) } } } P.oninput() };
    const B = (inner, tip, key, act) => { const b = el("button", "tb"); b.type = "button"; b.append(inner); b.dataset.tip = tip; if (key) b.dataset.key = key; b.setAttribute("aria-label", tip); b.onpointerdown = e => e.preventDefault(); b.onclick = act; return b }, sv = el("span", "", dirty ? "Saving…" : "Saved"); sv.id = "saved";
    const here = el("span", ""), lk = B(icon("link"), "Add a link to the page that is open", "Ctrl L", () => { const p = Book.page(), q = Book.pages().includes(Player.page()) ? Player.page() : p; insert(chip(q)) }); lk.id = "linkBtn"; lk.append(here); here.id = "linkPage";
    F.append(B(el("span", "", "Heading"), "Heading on or off", "Ctrl H", () => run("formatBlock", near("h3") ? "p" : "h3")), B(el("b", "", "B"), "Bold", "Ctrl B", () => run("bold")), B(el("i", "", "I"), "Italic", "Ctrl I", () => run("italic")), B(icon("list"), "List", "", lst(false)), B(icon("todo"), "Checklist", "", lst(true)), lk, sv);
    P.oninput = () => { P.changed = true; t.at = Date.now(); for (const l of P.querySelectorAll("ul.todo li[data-done]")) if (!l.textContent.trim()) l.removeAttribute("data-done"); blank(); touch(); clearTimeout(P.w); P.w = setTimeout(pull, 200) };
    P.onpaste = e => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")) }; P.ondrop = e => e.preventDefault();
    P.onclick = e => { const a = e.target.closest(".pl"); if (a) { hooks.go(+a.dataset.p); return } const l = e.target.closest("ul.todo li"); if (l && e.clientX - l.getBoundingClientRect().left < 23) { l.hasAttribute("data-done") ? l.removeAttribute("data-done") : l.dataset.done = 1; P.oninput() } };
    P.onkeydown = e => { e.stopPropagation(); const c = e.ctrlKey || e.metaKey; if (c && e.key.toLowerCase() === "l") { e.preventDefault(); lk.click() } if (c && e.key.toLowerCase() === "h") { e.preventDefault(); F.firstChild.click() } if (e.key === "Escape") P.blur(); if (c && e.key === " ") { e.preventDefault(); Player.toggle() } if (e.key === "Tab") { e.preventDefault(); document.execCommand(near("li") ? (e.shiftKey ? "outdent" : "indent") : "insertText", false, near("li") ? null : "    ") } if (e.key === "Enter" && !e.shiftKey && near("h3")) setTimeout(() => { if (near("h3")) document.execCommand("formatBlock", false, "p") }); if (e.key === "Enter" && !e.shiftKey) { const q = near("blockquote"); if (q) { e.preventDefault(); const p = el("p"); p.append(el("br")); q.after(p); getSelection().collapse(p, 0) } } };
    const remember = () => { const s = getSelection(); if (s.rangeCount && P.contains(s.anchorNode)) caret = s.getRangeAt(0).cloneRange() }; P.onkeyup = P.onmouseup = P.onblur = remember; document.execCommand("defaultParagraphSeparator", false, "p");
    $("pane").replaceChildren(F, P); pad = P; where();
  }
  const back = () => { if (caret && pad && pad.contains(caret.startContainer)) { const s = getSelection(); if (!s.rangeCount || !pad.contains(s.anchorNode)) { s.removeAllRanges(); s.addRange(caret) } } };
  function insert(node, block) {         /* at the cursor, or at the end if the notepad was not used yet */
    if (!pad) return; const s = getSelection(), known = pad.contains(s.anchorNode) || caret && pad.contains(caret.startContainer); pad.focus(); back(); if (!known) { s.selectAllChildren(pad); s.collapseToEnd() }
    if (block || !s.rangeCount || !pad.contains(s.anchorNode)) {
      let host = pad; if (block && s.rangeCount && pad.contains(s.anchorNode)) { let n = s.anchorNode; while (n !== pad && n.parentNode !== pad) n = n.parentNode; if (n !== pad) { const free = n.nodeType === 1 && !n.textContent.trim() && !n.querySelector(".pl,li"); n.after(node); if (free) n.remove(); host = null } } if (host) { const e = pad.lastElementChild; if (e && !e.textContent.trim() && !e.querySelector("li,.pl")) e.remove(); pad.append(node) } const p = el("p"); p.append(el("br")); node.after(p); s.collapse(p, 0); p.scrollIntoView({ block: "nearest" });
    } else { const r = s.getRangeAt(0); r.deleteContents(); r.insertNode(node); const sp = document.createTextNode("\u00a0"); node.after(sp); s.collapse(sp, 1) }
    pad.oninput(); caret = s.getRangeAt(0).cloneRange();
  }
  function quote(q) {         /* text from the book, with its page, into the notepad */
    if (!tab()) show(N.tabs.length ? (N.tabs.find(t => t.id === last) || N.tabs[0]).id : create(free("My notes")).id); open(true); const b = el("blockquote"); if (q.c != null) { b.dataset.c = q.c; b.style.setProperty("--qc", INKS[q.c]) } b.append((q.t || q.n) + " ", chip(q.p)); insert(b, true); if (q.t && q.n) { const p = el("p", "", q.n); b.after(p); pad.oninput() } say(`Added to “${tab().name}”`, null, null, 2500);
  }
  let last = null;
  const where = () => { const l = $("linkPage"); if (l) { const p = Book.pages().includes(Player.page()) ? Player.page() : Book.page(); l.textContent = p > 0 ? "page " + p : "cover" } if (tab()) last = S.tab };

  /* ---- the list of highlights ---- */
  function marks() {
    const M = el("div"), T = el("div"), F = el("input"), C = el("div"), L = el("div"); M.id = "mk"; T.id = "mkTop"; F.id = "mkFind"; F.type = "search"; F.placeholder = "Search in your highlights and notes"; F.setAttribute("aria-label", F.placeholder); F.value = words; F.oninput = () => { words = F.value; list() }; F.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape") { F.value = words = ""; list(); F.blur() } }; C.id = "chips"; L.id = "mkList"; T.append(F, C); M.append(T, L); $("pane").replaceChildren(M); list();
  }
  function list() {
    const L = $("mkList"), C = $("chips"); if (!L || editing && L.contains(document.activeElement)) return; C.replaceChildren();
    N.names.forEach((n, i) => { const k = N.marks.filter(m => m.c === i).length, b = btn("chip", "", null, () => { pick = pick === i ? null : i; list() }), d = el("i", "d"); d.style.background = INKS[i]; b.setAttribute("aria-pressed", pick === i); b.append(d, el("span", "x", n), el("span", "c", k || "")); b.dataset.tip = `Show only these. Double-${PHONE ? "tap" : "click"} to rename`; b.ondblclick = () => { const x = b.querySelector(".x"), q = el("input"); q.value = n; q.maxLength = 30; x.replaceWith(q); q.focus(); q.select(); let done = false; const end = ok => { if (done) return; done = true; if (ok && q.value.trim()) { N.names[i] = q.value.trim(); touch(); inks() } pick = null; list() }; q.onclick = q.ondblclick = e => e.stopPropagation(); q.onkeydown = e => { e.stopPropagation(); if (e.key === "Enter") end(true); if (e.key === "Escape") end(false); if (e.key === " ") { e.preventDefault(); q.setRangeText(" ", q.selectionStart, q.selectionEnd, "end") } }; q.onblur = () => end(true) }; C.append(b) });
    const w = words.trim().toLowerCase(), top = L.scrollTop, R = N.marks.filter(m => (pick == null || m.c === pick) && (!w || (m.t || "").toLowerCase().includes(w) || (m.n || "").toLowerCase().includes(w) || w === String(m.p) || w === "page " + m.p)).sort((a, b) => a.p - b.p || (a.a ?? -1) - (b.a ?? -1)); L.replaceChildren();
    const nb = btn("btn", "", "plus", () => fresh()); nb.append("Note for " + pageName(Book.page())); nb.style.cssText = "display:inline-flex;align-items:center;gap:8px;margin:12px 0 0"; nb.id = "pageNote"; L.append(nb);
    if (w) { pull(); const H = N.tabs.filter(t => (t.name + " " + plain(t.html)).toLowerCase().includes(w)); if (H.length) { L.append(el("h3", "", "In your tabs")); for (const t of H) { const b = el("div", "item"), p = plain(t.html), i = p.toLowerCase().indexOf(w); b.style.setProperty("--qc", TC[t.c % TC.length]); b.append(el("b", "", t.name), el("div", "nt", i < 0 ? p.slice(0, 90) : (i > 40 ? "…" : "") + p.slice(Math.max(0, i - 40), i + 90))); b.onclick = () => show(t.id); L.append(b) } } }
    let p = -1; for (const m of R) { if (m.p !== p) { p = m.p; const h = el("h3"), b = el("button", "", p > 0 ? "Page " + p : "Cover"); b.onclick = () => hooks.go(m.p); h.append(b, el("span", "", hooks.title(p))); L.append(h) } L.append(item(m)) }
    if (!R.length) { const e = el("div", "none"); if (N.marks.length || w) e.textContent = "Nothing found."; else { e.append("Nothing highlighted yet.", el("br"), el("br")); const a = el("div"); a.append(el("b", "", "To highlight: "), PHONE ? "keep your finger on a word until it is marked. Move the finger to mark more, then choose a color." : "pull the mouse over text in the book and choose a color. With the highlighter switched on (key H), just pull."); const b = el("div"); b.append(el("b", "", "To write a note: "), PHONE ? "choose Note after marking a word, or use the button above." : "choose Note after pulling over text, or use the button above."); b.style.marginTop = "10px"; e.append(a, b) } L.append(e) } L.scrollTop = top;
  }
  const plain = h => { const d = new DOMParser().parseFromString((h || "").replace(/<\/(p|div|li|h3|blockquote)>|<br>/g, "$& "), "text/html"); return d.body.textContent.replace(/\s+/g, " ").trim() };
  function item(m) {
    const e = el("div", "item"); e.m = m; e.style.setProperty("--qc", INKS[m.c]); if (m.t) e.append(el("q", "", m.t)); if (m.n) e.append(el("div", "nt", m.n)); const a = el("div", "act"), act = (t, i, f) => { const b = btn("", t, i, ev => { ev.stopPropagation(); f() }); a.append(b) };
    act(m.n ? "Edit note" : "Add note", "note", () => edit(e, m)); act("Notepad", "todo", () => quote(m)); act("Listen", "play", () => hooks.play(m)); act("", "bin", () => del(m)); a.lastChild.setAttribute("aria-label", "Delete"); e.append(a); e.onclick = ev => { if (ev.target.closest("textarea") || getSelection().toString()) return; hooks.go(m.p, m) }; return e;
  }
  function edit(e, m) { editing = m; const T = el("textarea"); T.value = m.n || ""; T.placeholder = "Write a note…"; T.setAttribute("aria-label", "Note"); e.querySelector(".nt")?.remove(); e.querySelector(".act").replaceWith(T); T.focus(); T.setSelectionRange(T.value.length, T.value.length); T.oninput = () => set(m, { n: T.value }, true); T.onkeydown = k => { k.stopPropagation(); if (k.key === "Escape" || k.key === "Enter" && (k.ctrlKey || k.metaKey)) T.blur() }; T.onblur = () => { if (editing !== m) return; editing = null; settle(m) } }
  function fresh() { if (editing) document.activeElement?.blur();         /* a screen reader presses without moving the cursor: the open note is finished first, otherwise the list is not drawn again */
    const m = { id: uid(), p: Book.page(), c: S.ink, n: "", at: Date.now() }; N.marks.push(m); index(); words = ""; pick = null; const f = $("mkFind"); if (f) f.value = ""; list(); const e = [...$("mkList").querySelectorAll(".item")].find(x => x.m === m); e.scrollIntoView({ block: "nearest" }); edit(e, m) }

  /* ---- a copy that opens anywhere ---- */
  const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  function report() {
    pull(); const html = t => { const d = el("div"); d.append(clean(t.html)); d.querySelectorAll(".pl").forEach(a => a.replaceWith("(" + a.textContent + ")")); d.querySelectorAll("ul.todo li").forEach(l => l.prepend(l.hasAttribute("data-done") ? "☑ " : "☐ ")); return d.innerHTML }; let h = `<!DOCTYPE html><html lang="en"><meta charset="utf-8"><title>My notes: Cyberpunk RED</title><style>body{font:16px/1.55 system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 20px;color:#222222}h1{font-size:30px}h2{margin:44px 0 8px;padding-bottom:4px;border-bottom:3px solid #2a75c8;font-size:24px}h3{margin:24px 0 4px}blockquote{margin:8px 0;padding:6px 12px;border-left:5px solid #cccccc;background:#f6f4f2}ul.todo{list-style:none;padding-left:4px}.m{margin:10px 0;padding:7px 12px;border-left:7px solid;background:#f8f6f4;break-inside:avoid}.m b{display:block;font-weight:600;margin-top:4px;white-space:pre-wrap}small{color:#777777}</style><h1>My notes: Cyberpunk RED</h1><small>The reader app writes this copy by itself, every time a note changes. To change a note, use the app: changes made here are lost.</small>`;
    if (N.ribs.length) h += `<h2>Bookmarks</h2><ul>${N.ribs.map(b => `<li>${b.p > 0 ? "Page " + b.p : "Cover"}: ${esc(Ribs.title(b))}${b.n && b.s ? ` <small>${esc(b.s)}</small>` : ""}</li>`).join("")}</ul>`; for (const t of N.tabs) h += `<h2>${esc(t.name)}</h2>${html(t)}`; const M = [...N.marks].sort((a, b) => a.p - b.p || (a.a ?? -1) - (b.a ?? -1)); if (M.length) h += "<h2>Highlights</h2>"; let p = -1; for (const m of M) { if (m.p !== p) { p = m.p; h += `<h3>${p > 0 ? "Page " + p : "Cover"} <small>${esc(hooks.title(p))}</small></h3>` } h += `<div class="m" style="border-color:${INKS[m.c]}">${esc(m.t)}${m.n ? `<b>${esc(m.n)}</b>` : ""}<small>${esc(N.names[m.c])}</small></div>` } return h + "</html>";
  }

  /* ---- the panel ---- */
  function open(yes) { S.notes = yes; document.body.classList.toggle("nonotes", !yes); $("bNotes").setAttribute("aria-pressed", yes); if (yes && narrow.matches && S.side) $("bSide").click(); keep(); if (yes && !$("pane").firstChild) show(S.tab) }
  { const G = $("grip"); G.onpointerdown = e => { e.preventDefault(); G.classList.add("on"); const mv = m => { S.nw = Math.round(clamp(innerWidth - m.clientX, 320, Math.min(900, narrow.matches ? innerWidth * .6 : innerWidth - $("side").offsetWidth - 520))); $("notes").style.setProperty("--nw", S.nw + "px") }, up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); G.classList.remove("on"); keep() }; addEventListener("pointermove", mv); addEventListener("pointerup", up) } }
  function inks() { const I = $("inks"); I.replaceChildren(...INKS.map((c, i) => { const b = el("button", "ink"); b.style.background = c; b.dataset.tip = N.names[i]; b.setAttribute("aria-label", N.names[i]); b.setAttribute("aria-pressed", S.ink === i); b.onclick = () => { S.ink = i; keep(); inks() }; return b })) }
  return { load, touch, on, add, set, del, name, settle, quote, open, show, tabs, inks, flush, create, setup(h) { hooks = h; $("notes").style.setProperty("--nw", S.nw + "px"); inks(); tabs(); open(S.notes) }, page() { where(); const b = $("pageNote"); if (b) b.lastChild.data = "Note for " + pageName(Book.page()) }, get data() { return N }, get typing() { return !!editing || pad && pad === document.activeElement } };
})();
