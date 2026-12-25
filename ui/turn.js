/* Turning pages like paper. While a page is in the air it is drawn on one canvas that lies over the book:
   the page is cut into thin upright strips, bent along a curve around the spine and seen from above.
   A leaf has a front (the page on the right) and a back (the page on the left). t = 0: it lies on the right, t = 1: it lies on the left.
   A picture of a page that is smaller than the others has .part: [how much of the width, how much of the height] it takes. It lies at the spine, in the middle of the height. */
"use strict";
const Turn = (() => {
  const cv = document.getElementById("leaf"), cx = cv.getContext("2d");
  const clamp = v => Math.max(0, Math.min(1, v)), ease = v => v < .5 ? 2 * v * v : 1 - 2 * (1 - v) * (1 - v);
  let leaves = [], raf = 0, geo = null, frames = 0, spent = 0, begun = 0;

  /* geo() -> {spine, top, w, h, single}: where the spine is on the canvas and how big a page is */
  function setup(g) { geo = g }

  function curve(t, L, step) {
    /* The outer edge is lifted first and pulls the rest of the page behind it. */
    const edge = Math.PI * ease(clamp(t * 1.2)), root = Math.PI * ease(clamp((t - .17) / .83)), n = Math.ceil(L / step), P = new Float32Array(3 * (n + 1));
    let x = 0, z = 0;
    for (let i = 0; i < n; i++) {
      const s = Math.min(step, L - i * step), a = root + (edge - root) * Math.pow((i + .5) / n, 1.35);
      P[3 * i + 2] = a; x += Math.cos(a) * s; z += Math.sin(a) * s; P[3 * i + 3] = x; P[3 * i + 4] = z;
    }
    return P;
  }

  function shadow(g, t, P) {
    const n = P.length / 3 - 1, D = 4.2 * g.w; let far = 0, near = 0, high = 0;
    for (let i = 0; i <= n; i++) { const X = P[3 * i] * D / (D - P[3 * i + 1]); far = Math.max(far, X); near = Math.min(near, X); high = Math.max(high, P[3 * i + 1]) }
    const k = Math.min(1, high / (g.w * .5));
    const side = (x, to) => {         /* soft, and wider the higher the page is */
      const w = 26 + 90 * k, G = cx.createLinearGradient(g.spine, 0, to + Math.sign(x) * w, 0), len = Math.abs(to - g.spine) + w, at = clamp(Math.abs(to - g.spine) / len);
      G.addColorStop(0, `rgba(4,10,20,${.10 + .16 * k})`); G.addColorStop(at * .85, `rgba(4,10,20,${.12 + .20 * k})`); G.addColorStop(1, "rgba(4,10,20,0)");
      cx.fillStyle = G; cx.fillRect(x > 0 ? g.spine : g.spine - g.w, g.top, g.w, g.h);
    };
    if (far > 2) side(1, g.spine + far);
    if (near < -2 && !g.single) side(-1, g.spine + near);
  }

  function leaf(g, l) {
    const K = document.body.classList.contains("night"), L = g.w, H = g.h, D = 4.2 * L, step = 4, P = curve(l.t, L, step), n = P.length / 3 - 1, mid = g.top + H / 2, F = l.front, B = l.back, [fw, fh] = F?.part || [1, 1], [bw, bh] = B?.part || [1, 1], fx = F ? F.width / (L * fw) : 1, bx = B ? B.width / (L * bw) : 1;
    cx.globalAlpha = g.single ? clamp((1 - l.t) / .45) : 1;
    shadow(g, l.t, P);
    for (let i = 0; i < n; i++) {         /* every strip fills whole screen columns: no gaps and no overlaps */
      const x0 = P[3 * i], z0 = P[3 * i + 1], a = P[3 * i + 2], x1 = P[3 * i + 3], z1 = P[3 * i + 4], X0 = g.spine + x0 * D / (D - z0), X1 = g.spine + x1 * D / (D - z1), front = X1 >= X0, l0 = Math.round(Math.min(X0, X1)), dw = Math.round(Math.max(X0, X1)) - l0;
      if (dw < 1) continue;
      const s = i * step, w = Math.min(step, L - s), len = L * (front ? fw : bw); if (s + w / 2 > len) continue;         /* the paper is not that wide */
      const k = D / (D - (z0 + z1) / 2), h = H * k * (front ? fh : bh), y = mid - h / 2, per = w / Math.max(.001, Math.abs(X1 - X0)), pic = front ? F : B, q = front ? fx : bx;
      const from = front ? s + (l0 - X0) * per : len - s - w + (l0 - X1) * per, sx = Math.max(0, Math.min(len - .5, from)) * q, sw = Math.max(.25, Math.min(dw * per * q, len * q - sx));
      if (pic) cx.drawImage(pic, sx, 0, sw, pic.height, l0, y, dw, h); else { cx.fillStyle = K ? "#171a1d" : "#f4efe8"; cx.fillRect(l0, y, dw, h) }
      const steep = 1 - Math.abs(Math.cos(a)), dark = front ? .42 * steep : .10 * steep + .26 * Math.pow(steep, 3);
      if (dark > .008) { cx.fillStyle = `rgba(6,13,24,${dark.toFixed(3)})`; cx.fillRect(l0, y, dw, h) }
    }
    const e = 3 * Math.round(n * (l.t < .5 ? fw : bw)), k = D / (D - P[e + 1]), X = g.spine + P[e] * k, y = H * k * (l.t < .5 ? fh : bh);        /* the edge of the paper */
    cx.fillStyle = K ? "rgba(198,209,225,.30)" : "rgba(60,71,90,.35)"; cx.fillRect(X - .5, mid - y / 2, 1, y); cx.globalAlpha = 1;
  }

  function draw() {
    const g = geo(), r = dots(), W = Math.round(cv.clientWidth * r), H = Math.round(cv.clientHeight * r);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H } else { cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, H) }
    cx.setTransform(r, 0, 0, r, 0, 0); cx.imageSmoothingQuality = "low";
    /* on the right the page that left first lies on top, on the left the page that came last */
    for (const l of leaves.filter(l => l.t < .5).sort((a, b) => a.t - b.t)) leaf(g, l);
    for (const l of leaves.filter(l => l.t >= .5).sort((a, b) => b.t - a.t)) leaf(g, l);
  }

  function tick(now) {
    raf = 0; const t0 = performance.now(); let moving = false;
    for (const l of leaves) {
      if (l.held) continue;
      l.p = Math.min(1, Math.max(0, (now - l.start) / l.ms)); l.t = l.from + (l.to - l.from) * (l.from === 0 || l.from === 1 ? l.p : ease(l.p));
      if (l.p < 1) moving = true;
    }
    for (const l of leaves.filter(l => !l.held && l.p >= 1)) { leaves.splice(leaves.indexOf(l), 1); l.done && l.done(l.to) }
    if (leaves.length) draw(); else { cv.style.display = "none" }
    frames++; spent += performance.now() - t0;
    if (moving && leaves.length) raf = requestAnimationFrame(tick);
  }
  function run() { cv.style.display = "block"; if (!raf) raf = requestAnimationFrame(tick) }

  return {
    setup, get busy() { return leaves.length > 0 },
     get leaves() { return leaves },
    /* one page turns by itself; forward: from right to left */
    start({ front, back, forward, ms = 720, wait = 0, done }) {
      const l = { front, back, from: forward ? 0 : 1, to: forward ? 1 : 0, t: forward ? 0 : 1, start: performance.now() + wait, ms, done };
      leaves.push(l); cv.style.display = "block"; draw(); run(); return l;
    },
    /* a page that hangs on the mouse */
    hold({ front, back, t }) { const l = { front, back, t, from: t, to: t, held: true }; leaves.push(l); cv.style.display = "block"; draw(); return l },
    move(l, t) { l.t = clamp(t); if (!l.queued) { l.queued = true; requestAnimationFrame(() => { l.queued = false; if (leaves.includes(l)) draw() }) } },
    release(l, to, done) { l.held = false; l.from = l.t; l.to = to; l.start = performance.now(); l.ms = Math.max(120, 620 * Math.abs(to - l.t)); l.done = done; run() },
    /* one drawing nobody sees. The graphics of a phone take their time for the very first one, and that would be the first swipe */
    wake(front) { if (leaves.length || !front) return; const l = this.hold({ front, back: null, t: .25 }); cv.style.opacity = ".01"; let n = 0; const f = () => { if (++n < 3 && leaves[0] === l) { l.t += .1; draw(); return requestAnimationFrame(f) } if (leaves[0] === l) { leaves = []; cv.style.display = "none" } cv.style.opacity = "" }; requestAnimationFrame(f) },
    /* everything lands at once */
    finish() { const all = leaves; leaves = []; if (raf) cancelAnimationFrame(raf); raf = 0; cv.style.display = "none"; all.forEach(l => l.done && l.done(l.held ? Math.round(l.t) : l.to)) },
    still(list) { leaves = list; cv.style.display = "block"; draw() },         /* for tests */
    stats() { const r = { frames, ms: frames ? +(spent / frames).toFixed(1) : 0 }; frames = 0; spent = 0; return r }
  };
})();
