/* Characters, notes and the game in one file, to take along to another computer or to the phone.
   Opening such a file never deletes anything: what is here stays, what is new comes in, and of two versions of the same thing the later one wins. */
"use strict";
const Carry = (() => {
  const APP = "Game Night Desk", copy = o => JSON.parse(JSON.stringify(o));
  async function save() {
    await Notes.flush(); await Sheets.flush(); await Game.flush(); const N = Notes.data, G = Game.data, d = new Date(), two = n => String(n).padStart(2, "0"), name = `Game Night Desk characters and notes ${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
    const t = JSON.stringify({ app: APP, v: 1, made: Date.now(), notes: N, people: { v: 1, list: Sheets.people() }, game: { fight: G.fight, own: G.own, kinds: G.kinds, solo: G.solo } }); if (shell.saveFile) return shell.saveFile(name, t);
    const a = el("a"); a.href = URL.createObjectURL(new Blob([t], { type: "application/json" })); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  /* both lists in one. key: what makes two things the same thing; how many are new, how many are later versions */
  function join(here, file, key, count) {
    const out = [...here], at = new Map(out.map((o, i) => [key(o), i])); for (const o of file) { const i = at.get(key(o)); if (i == null) { at.set(key(o), out.length); out.push(o); count[0]++ } else if ((o.at || 0) > (out[i].at || 0) && JSON.stringify(o) !== JSON.stringify(out[i])) { out[i] = o; count[1]++ } } return out;
  }
  function merge(q, have) {         /* have: {notes, people, game} as they are here -> the same with the file in it, and what came */
    const H = copy(have), list = v => Array.isArray(v) ? v : [], came = { people: [0, 0], notes: [0, 0], fight: false }; if (q?.app !== APP || !q.people && !q.notes) return null;
    H.people.list = join(H.people.list, list(q.people?.list).filter(c => c && c.id && c.f && typeof c.f === "object"), c => c.id, came.people);
    if (q.notes) {
      H.notes.marks = join(H.notes.marks, list(q.notes.marks).filter(m => m && Number.isInteger(m.p)), m => m.a != null ? [m.p, m.a, m.b].join() : m.id, came.notes); H.notes.ribs = join(H.notes.ribs, list(q.notes.ribs).filter(b => b && Number.isInteger(b.p)), b => b.p, came.notes);
      const X = H.notes.more = { marks: [], ribs: [], ...H.notes.more }, Y = q.notes.more || {}; X.marks = join(X.marks, list(Y.marks).filter(m => m && m.k && Number.isInteger(m.p)), m => m.a != null ? [m.k, m.p, m.a, m.b].join() : m.id, came.notes); X.ribs = join(X.ribs, list(Y.ribs).filter(b => b && b.k && Number.isInteger(b.p)), b => [b.k, b.p].join(), came.notes);         /* the expansion books */
      for (const t of list(q.notes.tabs)) { if (!t?.id) continue; const o = H.notes.tabs.find(x => x.id === t.id); if (!o) { H.notes.tabs.push(t); came.notes[0]++ } else if (JSON.stringify({ ...o, at: 0 }) !== JSON.stringify({ ...t, at: 0 })) { if (t.at && o.at) { if (t.at > o.at) { Object.assign(o, t); came.notes[1]++ } } else { H.notes.tabs.push({ ...t, id: uid(), name: t.name + " (from the file)" }); came.notes[0]++ } } }
    }
    const g = q.game || {}; H.game.own = join(list(H.game.own), list(g.own), e => e.n || JSON.stringify(e), [0, 0]); if (!H.game.fight && g.fight && list(g.fight.list).length) { H.game.fight = g.fight; H.game.kinds = { ...g.kinds, ...H.game.kinds }; came.fight = true } H.game.solo = { ...g.solo, ...H.game.solo }; return { ...H, came };
  }
  const pick = () => shell.openFile ? shell.openFile() : new Promise(ok => { const i = el("input"); i.type = "file"; i.accept = ".json,application/json"; i.onchange = async () => ok(i.files[0] ? await i.files[0].text() : null); i.oncancel = () => ok(null); i.click() });
  const many = (n, one, more) => n + " " + (n === 1 ? one : more);
  async function open() {
    const t = await pick(); if (t == null) return; let r = null; try { await Notes.flush(); await Sheets.flush(); await Game.flush(); r = merge(JSON.parse(t), { notes: Notes.data, people: Sheets.data, game: Game.data }) } catch (_) { } if (!r) return say("That is not a file from this app.");
    const { people: P, notes: N, fight } = r.came, L = []; if (P[0]) L.push(many(P[0], "new character", "new characters")); if (P[1]) L.push(many(P[1], "character", "characters") + " with later changes"); if (N[0] + N[1]) L.push(many(N[0] + N[1], "note or highlight", "notes and highlights")); if (fight) L.push("a fight"); if (!L.length) return say("Everything in that file is already here.");
    Notes.load(r.notes); Notes.touch(); await Notes.flush(); await shell.savePeople(JSON.stringify(r.people)); await shell.saveGame(JSON.stringify(r.game)); S.told = "It came in: " + (L.length > 1 ? L.slice(0, -1).join(", ") + " and " + L.at(-1) : L[0]) + "."; keep(true); setTimeout(() => location.reload(), 250);
  }
  return { save, open, merge };
})();
