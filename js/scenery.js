/*
MODULE: scenery.js
ROLE: Library (used by board.js on index.html)
PURPOSE: Draws the blurred, unplayable landscape round a flat map (sea, shores, fields, mountains) in place of plain black. Historical scenarios continue the real coastline; other maps get invented land that joins up with the edge hexes the viewer has seen (never with unexplored ones, so it gives nothing away).
INPUT: Scenery.update(svg, game, {view(tile) -> Fog view}, {SIZE, TILT, box: [x, y, w, h] of the map}); Scenery.clear(svg).
OUTPUT: window.Scenery = {update, clear}: an <img id="scenery"> in a layer behind the <svg>; repainted only when a new edge hex is seen.
DEPENDENCIES: camera.js (window.Camera.onMove, used once the page runs), hexgrid.js (window.Hex), geo-world.js (window.GEO_WORLD) and scenario-*.js (window.SCENARIOS) for real coastlines; loaded before board.js.
*/
(function () {
  "use strict";
  const H = window.Hex, W = 460, D = 300;                 // size of the painted picture (small: it is meant to be soft)
  let done = "", timer = 0, url = "", place = null;

  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const ease = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = ease(0, 1, x - i), v = ease(0, 1, y - j);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
  }
  const wavy = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + noise(x * 4.3 + 1, y * 4.3 + 9) * 0.15;

  // Height (below 0 = water) -> colour, darker than the board so the playable hexes stand out.
  const RAMP = [[-1, [9, 38, 50]], [-0.4, [13, 54, 66]], [-0.05, [30, 88, 100]], [0, [150, 134, 96]], [0.08, [84, 118, 66]], [0.35, [66, 104, 56]],
    [0.6, [56, 84, 52]], [0.8, [88, 92, 78]], [1.05, [108, 112, 114]], [1.3, [140, 147, 155]]];
  function colour(v) {
    let i = 1;
    while (i < RAMP.length - 1 && RAMP[i][0] < v) i++;
    const [a, c] = RAMP[i - 1], [b, d] = RAMP[i], k = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return [0, 1, 2].map((n) => c[n] + (d[n] - c[n]) * k);
  }

  // A scenario's real coastline on the picture's own grid: land = 255, sea = 0, with soft shores.
  function coast(g, area) {
    const sc = window.SCENARIOS && window.SCENARIOS[g.scenario], world = window.GEO_WORLD;
    if (!sc || !sc.grid || !world) return null;
    const G = sc.grid, o = H.toPixel(g.map.list[0], 1), [x0, z0, w, d] = area;
    const X = (lon) => ((lon - G.lon0) / G.dlon * Math.sqrt(3) + o.x - x0) / w * W, Y = (lat) => ((G.lat0 - lat) / G.dlat * 1.5 + o.y - z0) / d * D;
    const big = document.createElement("canvas"), low = document.createElement("canvas");
    big.width = W; big.height = D; low.width = W / 4; low.height = D / 4;
    const c = big.getContext("2d", { willReadFrequently: true });
    c.fillStyle = "#000"; c.fillRect(0, 0, W, D);
    for (const [list, fill] of [[world.land, "#fff"], [world.lakes, "#000"]]) {
      c.fillStyle = fill;
      for (const poly of list) { c.beginPath(); poly.forEach(([a, b], i) => (i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b)))); c.fill(); }
    }
    low.getContext("2d").drawImage(big, 0, 0, low.width, low.height);
    c.drawImage(low, 0, 0, W, D);
    return c.getImageData(0, 0, W, D).data;
  }

  function paint(g, seen, o) {
    // The painted ground, in hex sizes: the map plus a wide margin.
    const S = o.SIZE, [bx, by, bw, bh] = o.box;
    const mx = Math.max(bw * 0.75, 700) / S, mz = Math.max(bh * 0.7, bw * 0.6, 420) / S / o.TILT;
    const area = [bx / S - mx, by / S / o.TILT - mz, bw / S + 2 * mx, bh / S / o.TILT + 2 * mz], [x0, z0, w, d] = area;
    const real = coast(g, area), up = new Float32Array(W * D), cells = new Map();
    for (const t of g.map.list) {
      const p = H.toPixel(t, 1), k = Math.round(p.x / 3) + "," + Math.round(p.y / 3);
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push([p.x, p.y, seen.has(t.key) ? (t.land ? 1 : -1) : 0]);
    }
    const near = (x, z) => {                                 // distance to the nearest hex; land (1) or water (-1) along the seen edge
      let best = 99, sum = 0, wt = 0;
      const a = Math.round(x / 3), b = Math.round(z / 3);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (const [px, pz, v] of cells.get((a + i) + "," + (b + j)) || []) {
        const q = Math.hypot(px - x, pz - z);
        if (q < best) best = q;
        if (v && q < 5) { const k = 1 / (q * q * q + 0.2); sum += v * k; wt += k; }
      }
      return [best, wt ? sum / wt : 0, wt > 0];
    };
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const n = j * W + i, x = x0 + (i + 0.5) / W * w, z = z0 + (j + 0.5) / D * d, [q, edge, known] = near(x, z), s = (g.seed || 0) % 97;
      let v = real ? real[n * 4] / 127.5 - 1 : (wavy(x * 0.085 + 20 + s, z * 0.085 + 40) - 0.47) * 5;
      if (known) v += (edge - v) * (1 - ease(1.2, 4.8, q));
      const hill = ease(0.46, 0.72, wavy(x * 0.13 + 60, z * 0.13 + 10 + s));
      up[n] = v < 0 ? Math.max(-1, v) * (0.5 + 0.5 * ease(0, 10, q)) : 0.05 + Math.min(1, v) * (0.18 + hill * 0.9 * ease(2, 9, q));
    }
    // Back rows first: each spot is a short upright strip, so hills stand up and hide what is behind them.
    const cv = document.createElement("canvas"); cv.width = W; cv.height = D;
    const ctx = cv.getContext("2d"), img = ctx.createImageData(W, D), px = img.data, rise = 1.9 * S / (d * S * o.TILT) * D;
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const n = j * W + i, e = up[n], lit = i && j ? Math.max(-0.35, Math.min(0.35, (e - up[n - 1] + (e - up[n - W]) * 0.6) * (e > 0 ? 3.2 : 0))) : 0, c = colour(e);
      // Fade out toward the picture's own edge.
      const fx = Math.abs(i / W * 2 - 1), fy = Math.abs(j / D * 2 - 1), a = 255 * (1 - ease(0.68, 1, Math.pow(fx ** 4 + fy ** 4, 0.25)));
      const topY = Math.max(0, Math.round(j - Math.max(0, e) * rise));
      for (let y = topY; y <= j; y++) { const k = (y * W + i) * 4; px[k] = c[0] * (1 + lit); px[k + 1] = c[1] * (1 + lit); px[k + 2] = c[2] * (1 + lit); px[k + 3] = a; }
    }
    ctx.putImageData(img, 0, 0);
    // The blur: shrink and stretch back (works in every browser, unlike canvas filters).
    const low = document.createElement("canvas"); low.width = W / 3.2; low.height = D / 3.2;
    const lc = low.getContext("2d"); lc.imageSmoothingQuality = "high"; lc.drawImage(cv, 0, 0, low.width, low.height);
    // Stretched back in two steps, so no square dots show when the browser enlarges it.
    let from = low;
    for (const k of [1, 2.2]) {
      const c2 = document.createElement("canvas"); c2.width = W * k; c2.height = D * k;
      const x2 = c2.getContext("2d"); x2.imageSmoothingQuality = "high";
      for (const [ox, oy, a] of [[-1.6, 0, 1], [1.6, 0, 0.5], [0, -1.6, 0.34], [0, 1.6, 0.25]]) { x2.globalAlpha = a; x2.drawImage(from, ox * k, oy * k, c2.width, c2.height); }
      from = c2;
    }
    url = from.toDataURL("image/png");
    place = [x0 * S, z0 * S * o.TILT, w * S, d * S * o.TILT];
  }

  // The picture sits in a layer of its own behind the map and is only slid and stretched as the view moves (Camera.onMove).
  let box = null, im = null, at = null;
  function follow(v) {
    at = v || at;
    if (im && place && at) im.style.transform = `translate(${(at.x + place[0] * at.s).toFixed(2)}px, ${(at.y + place[1] * at.s).toFixed(2)}px) scale(${(place[2] * at.s / 1000).toFixed(5)}, ${(place[3] * at.s / 1000).toFixed(5)})`;
  }
  function show(svg) {
    if (!box) {
      box = document.createElement("div"); box.id = "scenerybox"; im = document.createElement("img"); im.id = "scenery"; im.alt = ""; im.draggable = false;
      box.appendChild(im); svg.parentNode.insertBefore(box, svg); window.Camera.onMove(follow);
    }
    box.hidden = false;
    if (im.dataset.sig !== done) { im.dataset.sig = done; im.src = url; }
    follow();
  }

  function update(svg, g, view, o) {
    const seen = new Set();
    for (const t of g.map.list) if (H.neighbours(g.map, t).length < 6 && view(t).state !== "hidden") seen.add(t.key);
    const game = `${g.seed}/${g.scenario || ""}/${g.map.list.length}/${g.startedAt}`, sig = game + "/" + [...seen].join(" ");
    clearTimeout(timer);
    if (sig === done) { show(svg); return; }
    const run = () => { paint(g, seen, o); done = sig; show(svg); };
    if (!done.startsWith(game + "/")) run();                 // a new game: paint at once
    else { show(svg); timer = setTimeout(run, 400); }        // more of the edge seen: repaint when play pauses
  }
  function clear(svg) { clearTimeout(timer); if (box) box.hidden = true; }

  window.Scenery = { update, clear };
})();
