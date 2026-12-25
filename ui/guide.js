/* The guide: eleven short steps that point at the real buttons. It comes by itself once, after the first start. X, Esc and "No thanks" close it at any step; the ? button, F1 and the settings bring it back.
   Everything that is lit can be used while the guide is open. A step: t title, x text ([Key] is drawn as a key), ring: what to point at, lit: what else can be used, go: where the card goes first,
   mode, side, ribs, notes: how the window has to look (left out: as the user had it). In ring and lit, "a|b" takes the first one that can be seen, "a,b" both together. */
"use strict";
const Guide = (() => {
  const G = $("guide"), shade = G.querySelector(".shade"), C = G.querySelector("section"), rings = [0, 1, 2].map(() => { const b = el("b", "ring"); G.insertBefore(b, C); return b }); let i = -1, was = null, app = {}, beat = 0, last = "", used = false, from = null;
  const STEPS = [
    { t: "Welcome", x: "This is your desk for game night: your books, characters, dice, fights and tables in one place. This guide shows you the basics in eleven short steps. What is lit up really works, so try things out along the way." },
    { t: "Your rulebook", ring: ["#book|.gempty", "#bFlow", "#bNight"], lit: ["#view", "#bBack"], go: "left", mode: "book", x: "Your own PDF of the rulebook opens here. Use the arrows beside it, or grab a page at its outer edge and pull it over. Rather scroll than turn? That is the button with the arrow above the book, or [S]. Too bright? The moon, or [D], makes the pages dark. No PDF? Everything else works without it.", open() { if (Desk.reading && Book.page() < 5) app.goPage(22, null, true) } },
    { t: "Find a page", ring: ["#side|#bSide"], lit: ["#view", "#bBack"], go: "right", mode: "book", side: true, ribs: false, x: "“Gameplay” has the chapters with the rules, “Lore” the world and its stories. The “Handy pages” at the end of Gameplay are the places you need most often. The box at the top searches every page for a word. Page numbers in the text, like “see page 129”, are links: click one and you are there. Then a Back button brings you back." },
    { t: "Bookmarks and highlights", ring: ["#bRib,#pen", "#wRibs|#bSide"], lit: ["#side", "#view", "#notes"], go: "below", mode: "book", side: true, x: "Click the ribbon at the top corner of a page, or press [B]. Your bookmarks wait in the list, and you can give each one a name. To highlight something, pull the mouse over the words and pick a color. You can add a note to it, too." },
    { t: "Your characters", ring: ["#newOne|#bSide", "#bChar"], lit: ["#side", "#view"], go: "right", mode: "sheet", side: true, x: "“New” makes a character. “Guide me” takes you through it step by step, or the dice fill in the whole sheet at once. Click into any box to change it. You can keep as many characters as you like." },
    { t: "Roll and fight", ring: ["#gtabs", "#bGame|#place"], lit: ["#side", "#view"], go: "below", mode: "game", side: true, x: "Skills: type what somebody wants to do, and you see the number and the chance. Combat: pick players and enemies, and the app keeps the order, the health and the bullets. Every roll is explained beside it. [G] brings you here.", more: () => tryIt("climb a wall", q => Game.find(q)) },
    { t: "Look it up", ring: ["#refs|#bSide", "#rfind", "#bRef|#place"], lit: ["#side", "#view"], go: "right", mode: "ref", side: true, x: "Short tables for the things you need most often in a fight or for a roll. Click a category, or type a word at the top. The page button opens your rulebook at the right page. [R] brings you here.", more: () => tryIt("shotgun", q => Ref.find(q)) },
    { t: "Expansion books", ring: ["#shelf|#bSide", "#bDlc|#place"], lit: ["#side", "#view"], go: "right", mode: "more", side: true, ribs: false, x: "Your other PDFs have a place of their own, so they never mix with the rulebook. They work just like it: turn or scroll, highlight, use bookmarks and dark pages. The box at the top searches all of them at once. The app finds them in a folder called “Expansion books” on your desktop, or you add them here. [L] brings you here." },
    { t: "Notes", ring: ["#bNotes"], lit: ["#view", "#notes"], go: "below", x: "All your highlights, and a notepad for the game night. Make as many tabs in it as you like. Everything is saved by itself. [N] opens and closes it." },
    { t: "Your music", ring: ["#bMusic|#place"], lit: ["#side", "#view"], go: "below", mode: "music", x: "Choose a folder with your own songs. Click one to play it, and [P] stops and starts it. The heart makes a song a favorite. The crossed circle means: never play this one." },
    { t: "That’s it", ring: ["#bHelp"], go: "below", x: "This button brings the guide back whenever you want. Now make a character, or start a fight." }
  ];
  const many = STEPS.length, open = () => i >= 0;

  /* ---- where things are ---- */
  function box(q) {
    const lies = (n, side) => narrow.matches && S[n] ? $(n).getBoundingClientRect()[side] : null, L = lies("side", "right") ?? 0, N = lies("notes", "left") ?? innerWidth;         /* in a small window these two lie over the rest */
    for (const s of q.split("|")) { let r = null; for (const e of document.querySelectorAll(s)) { if (!e.getClientRects().length || getComputedStyle(e).visibility === "hidden") continue; const b = e.getBoundingClientRect(), v = e.closest("#view")?.getBoundingClientRect() || { left: 0, top: 0, right: innerWidth, bottom: innerHeight }, up = e.closest("#side,#notes,#bar"), x = Math.max(v.left, b.left, up ? 0 : L), y = Math.max(v.top, b.top), X = Math.min(v.right, b.right, up ? innerWidth : N), Y = Math.min(v.bottom, b.bottom); if (X - x < 6 || Y - y < 6) continue; r = r ? [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], X), Math.max(r[3], Y)] : [x, y, X, Y] } if (r) return r } return null;
  }
  const grow = (r, d) => [Math.max(2, r[0] - d), Math.max(2, r[1] - d), Math.min(innerWidth - 2, r[2] + d), Math.min(innerHeight - 2, r[3] + d)].map(Math.round);
  function lay() {         /* the dark sheet with holes, the rings, and the card beside them */
    beat = requestAnimationFrame(lay); const s = STEPS[i], W = innerWidth, H = innerHeight, R = (s.ring || []).map(box).filter(Boolean).map(r => grow(r, 5)), L = [...(s.lit || []), "#toast:not([hidden])"].map(box).filter(Boolean).map(r => r.map(Math.round)), w = C.offsetWidth, h = C.offsetHeight, k = [i, W, H, w, h, R, L].join(); if (k === last) return; last = k;
    shade.style.clipPath = `path(evenodd,"M0 0H${W}V${H}H0Z${union([...R, ...L])}")`; rings.forEach((b, n) => { const r = R[n]; b.hidden = !r; if (r) Object.assign(b.style, { left: r[0] + "px", top: r[1] + "px", width: r[2] - r[0] + "px", height: r[3] - r[1] + "px" }) });
    const [x, y] = spot(R, s.go, w, h, W, H); C.style.left = Math.round(x) + "px"; C.style.top = Math.round(y) + "px";
  }
  /* holes may overlap, and an overlap would be dark again: so the sheet is cut into strips, and every strip gets its open parts */
  function union(A) {
    const Y = [...new Set(A.flatMap(r => [r[1], r[3]]))].sort((a, b) => a - b); let p = ""; for (let n = 0; n + 1 < Y.length; n++) { const a = Y[n], b = Y[n + 1], S = A.filter(r => r[1] <= a && r[3] >= b).map(r => [r[0], r[2]]).sort((q, r) => q[0] - r[0]); let c = null; for (const s of S) { if (c && s[0] <= c[1]) c[1] = Math.max(c[1], s[1]); else { if (c) p += `M${c[0]} ${a}H${c[1]}V${b}H${c[0]}Z`; c = [...s] } } if (c) p += `M${c[0]} ${a}H${c[1]}V${b}H${c[0]}Z` } return p;
  }
  function spot(R, go, w, h, W, H) {
    const m = 14, fit = (x, y) => [clamp(x, 12, Math.max(12, W - w - 12)), clamp(y, 12, Math.max(12, H - h - 12))]; if (!R.length) return fit((W - w) / 2, (H - h) / 2.2); const r = R[0], cx = (r[0] + r[2] - w) / 2, cy = (r[1] + r[3] - h) / 2, at = { below: [cx, r[3] + m], above: [cx, r[1] - h - m], right: [r[2] + m, Math.min(cy, r[1] + 60)], left: [r[0] - w - m, cy] };
    const hit = ([x, y]) => R.reduce((n, q) => n + Math.max(0, Math.min(x + w, q[2]) - Math.max(x, q[0])) * Math.max(0, Math.min(y + h, q[3]) - Math.max(y, q[1])), 0); let best = null; const low = Math.max(...R.map(q => q[1] < H / 2 ? q[3] : 0)) + m; for (const q of [at[go], go === "right" && [r[2] + m, low], at.below, at.above, at.right, at.left, [W, H], [0, H], [W, 0]]) { if (!q) continue; const c = fit(...q), n = hit(c); if (!best || n < best.n) best = { c, n }; if (!n) break } return best.c;
  }

  /* ---- the card ---- */
  function tryIt(q, f) { const d = el("div", "starts"), b = btn("", q, "find", () => { used = true; f(q) }); b.append(el("small", "", "try it")); d.append(b); return d }
  function draw() {
    const s = STEPS[i], top = el("header"), x = btn("ib", "", "x", stop), t = el("h2", "", s.t), p = el("p"), foot = el("footer"), dots = el("div", "dots"), end = i === many - 1, on = btn("big", i ? end ? "Done" : "Next" : "Show me", null, end ? stop : () => to(i + 1)); x.setAttribute("aria-label", "Close the guide"); x.dataset.tip = "Close the guide"; x.dataset.key = "Esc"; t.id = "guideT"; p.id = "guideX"; top.append(el("span", "", "Guide"), el("small", "", `${i + 1} of ${many}`), x);
    for (const q of s.x.split(/(\[[^\]]+\])/)) p.append(q[0] === "[" ? el("kbd", "", q.slice(1, -1)) : q); STEPS.forEach((_, k) => dots.append(el("i", k <= i ? "on" : ""))); foot.append(dots, i ? btn("btn", "Back", null, () => to(i - 1)) : btn("btn", "No thanks", null, stop), on); C.replaceChildren(top, t, p, ...(s.more ? [s.more()] : []), foot); C.focus({ preventScroll: true });
  }
  function dress(s) {         /* the window the way this step needs it */
    const mode = s.mode || was.mode, small = narrow.matches, side = s.side ?? (!small && was.side), notes = s.notes ?? (!small && was.notes), ribs = s.ribs ?? was.ribs; if (S.mode !== mode) app.place(mode); if (!!S.notes !== !!notes && !(small && side)) Notes.open(!!notes); if (S.side !== side) app.side(side); if (!!S.ribs !== !!ribs) Ribs.show(!!ribs); if (!Search.where && Search.question !== was.q) Search.ask(was.q);
  }
  function to(n) { i = clamp(n, 0, many - 1); used = false; Tip.hide(); closeMenu(); Pop.close(); dress(STEPS[i]); document.body.classList.toggle("ribshow", !!STEPS[i].ribs); STEPS[i].open?.(); last = ""; draw(); cancelAnimationFrame(beat); lay() }
  function start() { if (open() || !$("setup").hidden || !BOOK) return; const a = document.activeElement; from = a && a !== document.body ? a : null; a?.blur?.(); was = { mode: S.mode, side: S.side, notes: S.notes, ribs: S.ribs, q: Search.question }; G.hidden = false; $("bHelp").setAttribute("aria-pressed", true); to(0) }
  function stop() {         /* it stays where the user did something, else the window looks like before */
    if (!open()) return; const early = i < many - 1, stay = used; i = -1; cancelAnimationFrame(beat); G.hidden = true; document.body.classList.remove("ribshow"); const b = $("bHelp"); b.setAttribute("aria-pressed", false); if (!stay) dress({}); if (!S.guide) { S.guide = true; if (early) { b.classList.add("hey"); setTimeout(() => b.classList.remove("hey"), 5200); say(PHONE ? "The guide is under the three dots, whenever you want it." : "The ? button brings the guide back whenever you want.", null, null, 5200) } } keep(); from?.isConnected && from.focus({ preventScroll: true }); from = null;
  }
  function setup(a) {
    app = a; $("bHelp").onclick = () => open() ? stop() : start(); shade.onclick = () => { C.classList.remove("nudge"); void C.offsetWidth; C.classList.add("nudge") }; addEventListener("pointerdown", e => { if (open() && !G.contains(e.target)) used = true }, true);
    addEventListener("blur", () => setTimeout(() => { if (open() && document.activeElement?.tagName === "IFRAME") { document.activeElement.blur(); C.focus({ preventScroll: true }) } }, 250));         /* a click into a PDF: it keeps the click, but Esc has to go on closing the guide */
    addEventListener("keydown", e => {         /* before the keys of the app */
      if (!open() || e.ctrlKey || e.altKey || e.metaKey || document.querySelector("dialog[open],.menu") || !$("pop").hidden && e.key === "Escape") return; const t = e.target; if (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || t.tagName === "INPUT" && !/^(range|checkbox)$/.test(t.type)) return;
      const f = { Escape: stop, ArrowRight: () => i < many - 1 && to(i + 1), ArrowLeft: () => i && to(i - 1), Enter: t.tagName === "BUTTON" ? null : () => i < many - 1 ? to(i + 1) : stop() }[e.key]; if (f) { e.preventDefault(); e.stopImmediatePropagation(); f() }
    }, true);
  }
  return { setup, start, stop, to, get open() { return open() }, get step() { return i }, get steps() { return many } };
})();
