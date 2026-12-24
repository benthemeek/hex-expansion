/*
MODULE: globe-view.js
ROLE: Library (globe demo)
PURPOSE: Draws a hex globe (from globe-geo.js) on a <canvas> as a lit 3D ball you can turn: tiles nearer the viewer drawn over farther ones, the far side hidden, land raised above the sea with darker side walls, hills higher with grey snow-capped peaks, small trees on forests, castles in the owner's colour on cities, a glow of atmosphere and stars behind. Drag to turn it (it keeps rolling a little when let go), mouse wheel or pinch to zoom, optional slow spin; finds which tile is under the pointer.
INPUT: GlobeView.create(canvas, world, {onPick(tile|null), onHover(tile|null)}) -> view; view.set({spin: bool, pents: bool (outline the 12 pentagons), world}); view.select(tile|null).
OUTPUT: window.GlobeView = {create}: draws continuously on the canvas (requestAnimationFrame).
DEPENDENCIES: none (plain browser JavaScript, 2D canvas).
*/
"use strict";
(function () {
  const SEAT = ["#cfd4dc", "#3f7fe0", "#dd4b3e", "#f08a24", "#a066e8", "#e8e1cf"];   // 0 none, 1-4 seats, 5 wild
  const COL = { water: [27, 79, 114], shallow: [43, 111, 151], plain: [90, 148, 71], forest: [63, 117, 55], hill: [127, 139, 79], ice: [222, 232, 238] };
  const LIGHT = (() => { const v = [-0.45, 0.55, 0.7], l = Math.hypot(...v); return v.map((x) => x / l); })();

  function create(canvas, world, cb) {
    const ctx = canvas.getContext("2d");
    let M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];                 // the ball's turn (rows = screen x, y, z)
    let zoom = 1, spin = true, pents = false, sel = null, hover = null, vx = 0, vy = 0, drag = null, W = 0, H = 0, dpr = 1;
    let shallow = new Set(), stars = [];
    const prep = () => { shallow = new Set(world.tiles.filter((t) => !t.land && t.nb.some((k) => world.tiles[k].land)).map((t) => t.id)); };
    prep();
    const rot = (v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
    const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    const turn = (ax, ay) => {                                   // turn about the screen's vertical (ax) and horizontal (ay) axes
      const cy = Math.cos(ax), sy = Math.sin(ax), cx = Math.cos(ay), sx = Math.sin(ay);
      M = mul([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], mul([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], M));
      // keep it tidy: re-straighten the rows now and then so rounding doesn't skew the ball
      const a = M[0], b = M[1], la = Math.hypot(...a); const A = a.map((x) => x / la);
      const d = A[0] * b[0] + A[1] * b[1] + A[2] * b[2], B0 = b.map((x, i) => x - d * A[i]), lb = Math.hypot(...B0), B = B0.map((x) => x / lb);
      M = [A, B, [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]];
    };
    turn(0, 0.35);                                                // start tilted a little, like a desk globe

    const radius = () => Math.min(W, H) * 0.42 * zoom;
    const resize = () => { dpr = window.devicePixelRatio || 1; W = canvas.clientWidth; H = canvas.clientHeight; canvas.width = W * dpr; canvas.height = H * dpr;
      stars = Array.from({ length: 220 }, (_, i) => [((i * 7919) % 1000) / 1000 * W, ((i * 104729) % 997) / 997 * H, ((i * 31) % 10) / 10]); };
    window.addEventListener("resize", resize); resize();

    const shade = (rgb, k) => `rgb(${rgb.map((x) => Math.min(255, Math.round(x * k))).join(",")})`;
    const poly = (ps) => { ctx.beginPath(); ctx.moveTo(ps[0][0], ps[0][1]); for (let i = 1; i < ps.length; i++) ctx.lineTo(ps[i][0], ps[i][1]); ctx.closePath(); };
    const area = (ps) => { let s = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };

    function frame() {
      if (spin && !drag) turn(0.0025, 0);
      if (!drag && (Math.abs(vx) > 1e-4 || Math.abs(vy) > 1e-4)) { turn(vx, vy); vx *= 0.94; vy *= 0.94; }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#07090f"; ctx.fillRect(0, 0, W, H);
      for (const [x, y, b] of stars) { ctx.fillStyle = `rgba(255,255,255,${0.25 + b * 0.5})`; ctx.fillRect(x, y, 1.2, 1.2); }
      const R = radius(), cx = W / 2, cy = H / 2;
      const glow = ctx.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.18);
      glow.addColorStop(0, "rgba(90,160,255,0.35)"); glow.addColorStop(1, "rgba(90,160,255,0)");
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, R * 1.18, 0, Math.PI * 2); ctx.fill();
      const P = (v, h) => [cx + v[0] * h * R, cy - v[1] * h * R];

      // Visible tiles, farthest first.
      const vis = [];
      for (const t of world.tiles) { const c = rot(t.c); if (c[2] > -0.12) vis.push([c[2], t, c]); }
      vis.sort((a, b) => a[0] - b[0]);
      const tileR = R * 1.1 / world.n;                               // rough on-screen size of a tile
      for (const [z, t, c] of vis) {
        const rc = t.corners.map(rot), top = rc.map((v) => P(v, t.h));
        const light = 0.38 + 0.62 * Math.max(0, c[0] * LIGHT[0] + c[1] * LIGHT[1] + c[2] * LIGHT[2]);
        const base = t.land ? COL[t.terrain] : shallow.has(t.id) ? COL.shallow : COL.water;
        if (t.h > 1) {                                               // side walls of raised land, only those facing us
          const low = rc.map((v) => P(v, 0.995));
          for (let i = 0; i < rc.length; i++) {
            const j = (i + 1) % rc.length, q = [top[i], top[j], low[j], low[i]];
            if (area(q) < 0) continue;
            poly(q); ctx.fillStyle = t.owner ? shade(hex(SEAT[t.owner]), 0.55 * light) : shade(base, 0.5 * light); ctx.fill();
          }
        }
        if (area(top) > 0) continue;                                 // facing away (corners run clockwise on screen when facing us)
        poly(top); ctx.fillStyle = shade(base, light); ctx.fill();
        ctx.strokeStyle = t.land ? "rgba(0,0,0,0.28)" : "rgba(0,0,0,0.12)"; ctx.lineWidth = 0.6; ctx.stroke();
        if (t.owner && z > 0.05) {                                   // owned land: a rim in the seat's colour
          const ins = rc.map((v, i) => { const m = [0, 1, 2].map((k) => v[k] * 0.82 + c[k] * 0.18); return P(m, t.h); });
          poly(ins); ctx.strokeStyle = SEAT[t.owner]; ctx.lineWidth = Math.max(1, tileR * 0.12 * zoomK(z)); ctx.stroke();
        }
        if (pents && t.pent) { poly(top); ctx.strokeStyle = "#ff4fd8"; ctx.lineWidth = 2.5; ctx.stroke(); }
        if (z > 0.12) icon(t, P(c, t.h), tileR * zoomK(z));
      }
      for (const [t, colour, w] of [[hover, "rgba(255,255,255,0.55)", 1.5], ...(sel ? sel.nb.map((k) => [world.tiles[k], "#ffd166", 2]) : []), [sel, "#ffffff", 3]]) {
        if (!t) continue; const c = rot(t.c); if (c[2] < 0.02) continue;
        poly(t.corners.map((v) => P(rot(v), t.h))); ctx.strokeStyle = colour; ctx.lineWidth = w; ctx.stroke();
      }
      requestAnimationFrame(frame);
    }
    const zoomK = (z) => 0.35 + 0.65 * z;                           // things near the edge look squashed and smaller
    const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

    function icon(t, [x, y], s) {
      if (s < 3) return;
      if (t.city) {                                                  // a little castle with a flag in the owner's colour
        const w = s * 0.9, h = s * 0.55;
        ctx.fillStyle = "#e9e4d6"; ctx.strokeStyle = "#2a2620"; ctx.lineWidth = Math.max(0.6, s * 0.05);
        ctx.fillRect(x - w / 2, y - h, w, h); ctx.strokeRect(x - w / 2, y - h, w, h);
        for (const dx of [-w / 2, w / 2 - w * 0.28]) { ctx.fillRect(x + dx, y - h * 1.45, w * 0.28, h * 1.45); ctx.strokeRect(x + dx, y - h * 1.45, w * 0.28, h * 1.45); }
        ctx.fillStyle = "#2a2620"; ctx.fillRect(x - w * 0.1, y - h * 0.5, w * 0.2, h * 0.5);
        ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x, y - h * 2.1); ctx.stroke();
        ctx.fillStyle = SEAT[t.city]; ctx.beginPath(); ctx.moveTo(x, y - h * 2.1); ctx.lineTo(x + w * 0.4, y - h * 1.85); ctx.lineTo(x, y - h * 1.6); ctx.fill();
      } else if (t.terrain === "hill") {                             // grey peak with snow
        const w = s * 0.8, h = s * 0.75;
        ctx.fillStyle = "#8a8f96"; ctx.beginPath(); ctx.moveTo(x - w / 2, y + h * 0.2); ctx.lineTo(x, y - h * 0.8); ctx.lineTo(x + w / 2, y + h * 0.2); ctx.fill();
        ctx.fillStyle = "#f4f6f8"; ctx.beginPath(); ctx.moveTo(x - w * 0.16, y - h * 0.48); ctx.lineTo(x, y - h * 0.8); ctx.lineTo(x + w * 0.16, y - h * 0.48); ctx.fill();
      } else if (t.terrain === "forest") {                           // two pine trees
        for (const dx of [-0.2, 0.2]) { const tx = x + dx * s, h = s * 0.6;
          ctx.fillStyle = "#1f4d22"; ctx.beginPath(); ctx.moveTo(tx - s * 0.15, y + h * 0.2); ctx.lineTo(tx, y - h * 0.7); ctx.lineTo(tx + s * 0.15, y + h * 0.2); ctx.fill(); }
      }
    }

    // Which tile is under a point on the canvas (or null off the ball).
    function pick(mx, my) {
      const R = radius(), x = (mx - W / 2) / R, y = -(my - H / 2) / R, d = x * x + y * y;
      if (d > 1.05) return null;
      const z = Math.sqrt(Math.max(0, 1 - d)), v = [x, y, z];
      const wv = [0, 1, 2].map((j) => M[0][j] * v[0] + M[1][j] * v[1] + M[2][j] * v[2]);      // back to the ball's own directions
      let best = null, bd = -2; for (const t of world.tiles) { const k = t.c[0] * wv[0] + t.c[1] * wv[1] + t.c[2] * wv[2]; if (k > bd) { bd = k; best = t; } }
      return best;
    }
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); drag = { p: pos(e), moved: 0 }; vx = vy = 0; });
    canvas.addEventListener("pointermove", (e) => {
      const p = pos(e);
      if (drag) { const dx = p[0] - drag.p[0], dy = p[1] - drag.p[1], k = 1 / radius();
        turn(dx * k, dy * k); vx = dx * k; vy = dy * k; drag.moved += Math.abs(dx) + Math.abs(dy); drag.p = p; }
      else { const t = pick(...p); if (t !== hover) { hover = t; cb.onHover && cb.onHover(t); } }
    });
    canvas.addEventListener("pointerup", (e) => { if (drag && drag.moved < 5) { sel = pick(...pos(e)); cb.onPick && cb.onPick(sel); } drag = null; });
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); zoom = Math.max(0.6, Math.min(4, zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); }, { passive: false });
    requestAnimationFrame(frame);
    return {
      set(o) { if ("spin" in o) spin = o.spin; if ("pents" in o) pents = o.pents; if (o.world) { world = o.world; sel = hover = null; prep(); } },
      select(t) { sel = t; },
      zoomBy(k) { zoom = Math.max(0.6, Math.min(4, zoom * k)); },
    };
  }

  window.GlobeView = { create };
})();
