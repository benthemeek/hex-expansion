/*
MODULE: globeboard.js
ROLE: Library (used by board.js on index.html)
PURPOSE: Draws a Globe-shaped game map as a turning 3D ball in the board's <svg>: every tile is projected from the ball (the far side hidden, nearer tiles drawn over farther ones), land and cities raised from the sea with side walls in their owner's colour, the same fills, rims, sea lanes and starving marks as the flat board, and the same pictures and markers (board.js content) on each tile: pictures stand straight out from the ball like pins (turned away from its middle, seen from above in the middle and side-on at the edge), markers stay upright. Country borders (tiles with a country, World Conquest) as white lines along the edges where two countries meet. Map labels (globe scenarios such as World Conquest: g.map.labels) ride on the front of the ball and fade toward its edge. A shading circle lights the ball from the upper left; a blue glow surrounds it. Turning the ball only moves what the last full draw made, so dragging stays smooth.
INPUT: GlobeBoard.draw(svg, game, drawOptions, helpers from board.js {el, content, corners, heightOf, topFill, sideFill, SIZE}) -> spots; GlobeBoard.spin(svg, dx, dy) (drag distance in map units) -> spots; GlobeBoard.box(game, SIZE) -> [x, y, w, h]; GlobeBoard.face(game, seat) (turn the ball to show that seat's capital); GlobeBoard.faceDir([x, y, z]); GlobeBoard.onTurn(f) (called after every turn of the ball); GlobeBoard.mini(game, tile) -> {x, y, w, h} on the mini map's flat world map, and GlobeBoard.miniBox; GlobeBoard.fromMini(x, y) -> direction.
OUTPUT: window.GlobeBoard (also .active: the board shows a globe now, .spots: the latest spots). spots = Map key -> {x, y, e: 0, s (tile size on screen), poly: [[x, y]] its top corners}, used by board.js for rings, dice and animations.
DEPENDENCIES: globe-geo.js (window.Globe), frontier.js (window.Frontier), board.js helpers; styles in style.css (.globe-glow, .globe-shade).
*/
"use strict";
(function () {
  const SVG = "http://www.w3.org/2000/svg";
  const GB = { active: false, whole: false, spots: new Map() };                 // active: the board shows a globe; spots: where tiles are now
  let miniRecs = [], miniR = 0, miniY = 0;                            // the small whole globe under the half view
  let sigs = new Map(), drawnId = "", drawnWhole = null;            // partial redraws: each hex's last picture signature
  let M = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], recs = [], tilesG = null, Rp = 300, G = null, lastKey = "", SIZE = 30;
  const watchers = [];
  let labelRecs = [];                                                // [tile index, <text>]: map labels (globe scenarios)
  const rp = (g, size) => size * Math.sqrt(3) * g.map.globe / 1.12;         // ball radius: tiles about as big as flat hexes
  const rot = (v) => [M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2], M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2], M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2]];
  const P = (v, h) => [v[0] * h * Rp, -v[1] * h * Rp];
  const pts = (list) => list.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const area = (ps) => { let s = 0; for (let i = 0; i < ps.length; i++) { const p = ps[i], q = ps[(i + 1) % ps.length]; s += p[0] * q[1] - q[0] * p[1]; } return s / 2; };
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // The view shows the ball from its equator up (the bottom half is below the screen), so the top half is drawn bigger;
  // dragging still turns the whole ball. GB.whole = true shows all of it, as before.
  function box(g, size) {       // g.map.radius is the globe's scoreboard size
    const r = rp(g, size);
    if (GB.whole) return [-r * 1.95, -r * 1.2, r * 3.9, r * 2.4];
    // Fit the top half to the board's shape: at least 2.5 ball radii wide and 1.35 tall, bottom edge just below the equator.
    const el = document.getElementById("board"), rc = el && el.getBoundingClientRect();
    const a = rc && rc.width > 50 && rc.height > 50 ? rc.width / rc.height : 1.4;
    // Under the cut line: a strip for the bottom-corner scoreboards (same size sums as board.js corners()).
    const fs = Math.max(26, g.map.radius * size * Math.sqrt(3) * 0.06), strip = fs * 4.7;
    let w = r * 2.6, ht = w / a;
    const need = r * (1.3 + CUT) + strip;
    if (ht < need) { ht = need; w = ht * a; }
    return [-w / 2, CUT * r + strip - ht, w, ht];
  }
  const CUT = 0.12;                                                     // the half view ends this far below the middle of the ball

  // Turn the ball so direction c faces the viewer, with north up.
  function faceDir(c) {
    c = norm(c);
    const x = norm(Math.abs(c[1]) > 0.98 ? cross([1, 0, 0], c) : cross([0, 1, 0], c));
    M = [x, cross(c, x), c];
  }
  function face(g, seat) {
    const L = g.map.list, mine = L.find((t) => t.home && t.owner === seat) || L.find((t) => t.city && t.owner === seat) || L.find((t) => t.home);
    if (mine) faceDir(window.Globe.geometry(g.map.globe).c[mine.gi]);
  }
  function turn(ax, ay) {
    const mul = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    const cy = Math.cos(ax), sy = Math.sin(ax), cx = Math.cos(ay), sx = Math.sin(ay);
    M = mul([[1, 0, 0], [0, cx, -sx], [0, sx, cx]], mul([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]], M));
    const A = norm(M[0]), d = A[0] * M[1][0] + A[1] * M[1][1] + A[2] * M[1][2], B = norm(M[1].map((v, i) => v - d * A[i]));
    M = [A, B, cross(A, B)];                                            // keep the turn exact despite rounding
  }

  function draw(svg, g, o, h) {
    GB.active = true; SIZE = h.SIZE; Rp = rp(g, SIZE); G = window.Globe.geometry(g.map.globe);
    const key = `${g.seed}/${g.size}/${g.map.list.length}`;
    if (key !== lastKey) { lastKey = key; face(g, o.viewer || g.current); }
    const id = `${key}/${g.startedAt}/${window.SIMPLE_GFX ? "s" : "f"}`, starving0 = o.starving || new Map();
    if (drawnId === id && drawnWhole === GB.whole && tilesG && tilesG.isConnected && svg.contains(tilesG)) {
      // Only the hexes whose picture changed: rebuild each in place, place it on the ball, recolour it on the small globe.
      for (const ch of [...svg.children]) if (ch.tagName !== "defs" && ch.id !== "base" && ch.id !== "over") ch.remove();
      recs.forEach((r, n) => {
        const t = r.t, v = o.view(t), sig = h.sigOf(g, o, t, v, starving0);
        if (sigs.get(t.key) === sig) return;
        const nr = makeRec(g, o, h, t, starving0, null);
        if (r.grp.parentNode) r.grp.parentNode.replaceChild(nr.grp, r.grp);
        recs[n] = nr; sigs.set(t.key, sig);
        const sp = placeRec(nr);
        if (sp) GB.spots.set(t.key, sp[0]); else GB.spots.delete(t.key);
        const mr = miniRecs.find(([gi]) => gi === t.gi);
        if (mr) mr[1].setAttribute("class", miniClass(v));
      });
      return GB.spots;
    }
    svg.textContent = "";
    const defs = h.el("defs", {}, svg);
    const glow = h.el("radialGradient", { id: "gglow" }, defs);
    h.el("stop", { offset: "78%", "stop-color": "#5aa0ff", "stop-opacity": "0.35" }, glow); h.el("stop", { offset: "100%", "stop-color": "#5aa0ff", "stop-opacity": "0" }, glow);
    const shade = h.el("radialGradient", { id: "gshade", cx: "35%", cy: "30%", r: "75%" }, defs);
    h.el("stop", { offset: "0%", "stop-color": "#fff", "stop-opacity": "0.10" }, shade); h.el("stop", { offset: "55%", "stop-color": "#000", "stop-opacity": "0" }, shade);
    h.el("stop", { offset: "100%", "stop-color": "#000", "stop-opacity": "0.55" }, shade);
    if (!GB.whole) {                                                   // half view: nothing below the cut line shows, even zoomed out
      const cp = h.el("clipPath", { id: "ghalf" }, defs);
      h.el("rect", { x: -Rp * 50, y: -Rp * 50, width: Rp * 100, height: Rp * (50 + CUT) }, cp);
    }
    const clip = GB.whole ? {} : { "clip-path": "url(#ghalf)" };
    const base = h.el("g", { id: "base" }, svg);
    h.el("g", Object.assign({ id: "over" }, clip), svg);
    // (scoreboards: floating boxes now, seaticons.js)                                                 // scoreboards: top corners, and the strip under the cut line
    const ball = h.el("g", clip, base);
    h.el("circle", { cx: 0, cy: 0, r: Rp * 1.16, class: "globe-glow", fill: "url(#gglow)" }, ball);
    h.el("circle", { cx: 0, cy: 0, r: Rp * 0.995, class: "globe-sea" }, ball);
    tilesG = h.el("g", {}, ball);
    // Map labels (World Conquest: regions and continents), above the hexes; project() moves them with the ball.
    const labelsG = h.el("g", { class: "globe-labels" }, ball);
    labelRecs = (g.map.labels || []).map((L) => { const t = g.map.tiles.get(L.key); if (!t) return null;
      const tx = h.el("text", { class: `maplabel ${L.big ? "big" : ""} ${L.seat ? "ml-p" + L.seat : ""}` }, labelsG); tx.textContent = L.name; return [t.gi, tx]; }).filter(Boolean);
    h.el("circle", { cx: 0, cy: 0, r: Rp * 1.04, class: "globe-shade", fill: "url(#gshade)" }, ball);
    if (!GB.whole) h.el("line", { x1: -Rp * 1.3, y1: CUT * Rp, x2: Rp * 1.3, y2: CUT * Rp, class: "globe-cut" }, base);
    // Half view: a small whole globe in the bottom middle, turned the same way, just the side colours on its hexes.
    miniRecs = []; miniR = 0;
    if (!GB.whole) {
      const strip = Math.max(26, g.map.radius * SIZE * Math.sqrt(3) * 0.06) * 4.7;
      miniR = Math.min(strip * 0.43, Rp * 0.42); miniY = CUT * Rp + strip * 0.5;
      const mg = h.el("g", { class: "gsmall" }, base);
      h.el("circle", { cx: 0, cy: miniY, r: miniR, class: "gsmall-ball" }, mg);
      const mt = h.el("g", {}, mg);
      const R = window.Rules;
      for (const t of g.map.list) {
        const v = o.view(t);
        miniRecs.push([t.gi, h.el("polygon", { class: miniClass(v) }, mt)]);
      }
      h.el("circle", { cx: 0, cy: miniY, r: miniR, class: "gsmall-rim" }, mg);
    }
    const starving = o.starving || new Map(), R = window.Rules;
    recs = g.map.list.map((t) => makeRec(g, o, h, t, starving, tilesG));
    sigs = new Map(recs.map((r) => [r.t.key, r.sig]));
    drawnId = id; drawnWhole = GB.whole;
    return project();
  }

  // One hex of the ball: its group (added to parent) and the shapes project() moves when the ball turns.
  function makeRec(g, o, h, t, starving, parent) {
    const R = window.Rules, tilesG = parent;
      const v = o.view(t), e = h.heightOf(v), grp = h.el("g", { class: "hex " + v.state + (v.land ? " land" : " water"), "data-key": t.key }, tilesG);
      const side = h.sideFill(v), n = G.corners[t.gi].length;
      const walls = e > 0 ? Array.from({ length: n }, () => h.el("polygon", { class: "side-r", style: "fill:" + side }, grp)) : [];
      const top = h.el("polygon", { class: "top" + (v.land && v.owner === R.WILD ? " empty" : ""), style: "fill:" + h.topFill(v) }, grp);
      const extra = [];                                                // [polygon, how far in towards the middle]
      if (v.state !== "hidden" && !v.land && R.isSeat(v.owner)) extra.push([h.el("polygon", { class: `lane lane-p${v.owner}` }, grp), 0]);
      if (v.state !== "hidden" && R.isSeat(v.owner) && !(window.SIMPLE_GFX && v.land)) extra.push([h.el("polygon", { class: `rim rim-p${v.owner}` + (v.supplied ? "" : " rim-cut") }, grp), 0.12]);
      if (v.state === "visible" && v.owner === R.WILD && starving.has(t.key)) { const to = starving.get(t.key); extra.push([h.el("polygon", { class: "dying-dim" }, grp), 0]); extra.push([h.el("polygon", { class: "rim rim-dying " + (to ? `rim-p${to}` : "rim-open") }, grp), 0.12]); }
      // Sand along each edge that touches known water: the neighbour across edge j is the one whose middle is nearest
      // the middle of that edge.
      const beaches = [];
      if (v.state !== "hidden" && !window.SIMPLE_GFX) {                // sand on land toward water; surf on water toward land
        const cs = G.corners[t.gi], ns = window.Hex.neighbours(g.map, t);
        for (let j = 0; j < cs.length; j++) {
          const a = cs[j], b = cs[(j + 1) % cs.length], m = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
          let best = null, bd = -Infinity;
          for (const nb of ns) { const c = G.c[nb.gi], d = c[0] * m[0] + c[1] * m[1] + c[2] * m[2]; if (d > bd) { bd = d; best = nb; } }
          if (best && !!best.land !== !!t.land && o.view(best).state !== "hidden") beaches.push([h.el("polygon", { class: t.land ? "beach" : "surf" }, grp), j]);
        }
      }
      // The outside of a side's territory: a darker, wider band (frontier.js).
      const outer = window.Frontier.edges(g, o.view, t), bands = outer ? outer.filter(Boolean).map(() => h.el("polygon", { class: `frontier frontier-p${v.owner}` }, grp)) : [];
      // Country borders (World Conquest): a white line along each edge where this land hex meets another country's.
      const borders = [];
      if (t.land && t.country != null && v.state !== "hidden") {
        const cs = G.corners[t.gi], ns = window.Hex.neighbours(g.map, t);
        for (let j = 0; j < cs.length; j++) {
          const a = cs[j], b = cs[(j + 1) % cs.length], m = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
          let best = null, bd = -Infinity;
          for (const nb of ns) { const c = G.c[nb.gi], d = c[0] * m[0] + c[1] * m[1] + c[2] * m[2]; if (d > bd) { bd = d; best = nb; } }
          if (best && best.land && best.country != null && best.country !== t.country && o.view(best).state !== "hidden") borders.push([h.el("line", { class: "border" }, grp), j]);
        }
      }
      const cg = h.el("g", {}, grp), mg = h.el("g", {}, grp);       // cg: pictures (lean with the ball), mg: markers (upright)
      h.content(cg, g, o, t, v, 0, 0, SIZE - 1, mg);
      return { t, grp, hgt: 1 + e / Rp, walls, top, extra, beaches, outer, bands, borders, cg, mg, sig: h.sigOf(g, o, t, v, starving) };
  }

  function miniClass(v) {
    const R = window.Rules;
    const cls = v.state === "hidden" ? "mm-fog" : !v.land ? (R.isSeat(v.owner) ? `mm-water mm-lane mm-p${v.owner}` : "mm-water")
      : R.isSeat(v.owner) ? `mm-p${v.owner}` : v.owner === R.WILD ? "mm-wild" : "mm-open";
    return cls + (v.state === "memory" ? " mm-old" : "");
  }

  // Place everything for the current turn of the ball; returns the spots for board.js.
  // Put one hex where the current turn of the ball shows it: [its spot for board.js, its depth], or null when out of sight.
  function placeRec(r) {
      const i = r.t.gi, c = rot(G.c[i]);
      if (c[2] < -0.05) { r.grp.setAttribute("display", "none"); return null; }
      const rc = G.corners[i].map(rot), topP = rc.map((v) => P(v, r.hgt));
      if (area(topP) > 0 && c[2] < 0.2) { r.grp.setAttribute("display", "none"); return null; }   // turned away, at the very edge
      r.grp.removeAttribute("display");
      r.top.setAttribute("points", pts(topP));
      for (const [poly, k] of r.extra) poly.setAttribute("points", pts(rc.map((v) => P([0, 1, 2].map((j) => v[j] * (1 - k) + c[j] * k), r.hgt))));
      if (r.beaches.length) {
        const mid = P(c, r.hgt), kk = r.t.land ? 0.24 : 0.3;
        for (const [poly, j] of r.beaches) {
          const a = topP[j], b = topP[(j + 1) % topP.length];
          poly.setAttribute("points", pts([a, b, [b[0] + (mid[0] - b[0]) * kk, b[1] + (mid[1] - b[1]) * kk], [a[0] + (mid[0] - a[0]) * kk, a[1] + (mid[1] - a[1]) * kk]]));
        }
      }
      if (r.outer) window.Frontier.bands(topP, P(c, r.hgt), r.outer, 0.24).forEach((q, n) => r.bands[n].setAttribute("points", pts(q)));
      for (const [ln, j] of r.borders) {                               // country borders along the top edges
        const a = topP[j], b = topP[(j + 1) % topP.length];
        ln.setAttribute("x1", a[0].toFixed(1)); ln.setAttribute("y1", a[1].toFixed(1)); ln.setAttribute("x2", b[0].toFixed(1)); ln.setAttribute("y2", b[1].toFixed(1));
      }
      if (r.walls.length && c[2] < 0.08) r.walls.forEach((w) => w.setAttribute("display", "none"));   // right at the edge: no long slabs
      else if (r.walls.length) {
        const low = rc.map((v) => P(v, 1));
        r.walls.forEach((w, a) => { const b = (a + 1) % rc.length, q = [topP[a], topP[b], low[b], low[a]];
          if (area(q) < 0) w.setAttribute("display", "none"); else { w.removeAttribute("display"); w.setAttribute("points", pts(q)); } });
      }
      // Pictures lean like pins, turned to point away from a spot a couple of hexes above the bottom of the ball
      // (its south pole on screen) rather than its middle: a gentler, steadier lean while dragging. They are also
      // shorter the more they point at the viewer (seen from above in the middle, from the side at the edge).
      const [x, y] = P(c, r.hgt), out = Math.hypot(c[0], c[1]), k = 0.4 + 0.6 * Math.max(0, c[2]);
      if (c[2] < 0.02) r.cg.setAttribute("display", "none");
      else {
        const fy = Rp - SIZE * Math.sqrt(3) * 2;                          // lean focus: two hexes above the bottom of the ball
        const ang = Math.atan2(x, fy - y) * 180 / Math.PI, tall = 0.45 + 0.55 * out;
        r.cg.removeAttribute("display");
        r.cg.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(0.95,${(0.95 * tall).toFixed(3)})`);
      }
      if (c[2] < 0.15) r.mg.setAttribute("display", "none");
      else { r.mg.removeAttribute("display"); r.mg.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${k.toFixed(3)})`); }
      return [{ x, y, e: 0, s: (SIZE - 1) * k, poly: topP }, c[2]];
  }

  function project() {
    const spots = new Map(), vis = [];
    for (const r of recs) {
      const sp = placeRec(r);
      if (!sp) continue;
      spots.set(r.t.key, sp[0]);
      vis.push([sp[1], r.grp]);
    }
    for (const [i, poly] of miniRecs) {                              // the small globe: front side only
      if (rot(G.c[i])[2] < 0.02) { poly.setAttribute("display", "none"); continue; }
      poly.removeAttribute("display");
      poly.setAttribute("points", pts(G.corners[i].map((v) => { const q = rot(v); return [q[0] * miniR, miniY - q[1] * miniR]; })));
    }
    for (const [i, tx] of labelRecs) {                               // labels: on the front of the ball only, fading toward its edge
      const c = rot(G.c[i]);
      if (c[2] < 0.3) { tx.setAttribute("display", "none"); continue; }
      const [x, y] = P(c, 1.03);
      tx.removeAttribute("display");
      tx.setAttribute("transform", `translate(${x.toFixed(1)},${y.toFixed(1)}) scale(${(0.55 + 0.45 * c[2]).toFixed(3)})`);
      tx.setAttribute("opacity", Math.min(1, (c[2] - 0.3) * 2.5).toFixed(2));
    }
    vis.sort((a, b) => a[0] - b[0]);
    for (const [, grp] of vis) tilesG.appendChild(grp);               // farther tiles first, nearer ones on top
    GB.spots = spots;
    return spots;
  }

  function spin(svg, dx, dy) {
    if (!recs.length || !tilesG || !tilesG.isConnected) return null;
    turn(dx / Rp, dy / Rp);
    const spots = project();
    for (const f of watchers) f();
    return spots;
  }
  function onTurn(f) { watchers.push(f); }

  // The mini map: a flat world map (longitude across, latitude up), click to turn the ball there.
  const miniBox = [-200, -100, 400, 200];
  function mini(g, t) {
    const c = window.Globe.geometry(g.map.globe).c[t.gi], lon = Math.atan2(c[0], c[2]), lat = Math.asin(Math.max(-1, Math.min(1, c[1])));
    const s = 71 / g.map.globe;
    return { x: lon / Math.PI * 200, y: -lat / (Math.PI / 2) * 100, w: Math.min(80, s / Math.max(0.2, Math.cos(lat))), h: s };
  }
  function fromMini(x, y) { const lon = x / 200 * Math.PI, lat = -y / 100 * Math.PI / 2; return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)]; }

  window.GlobeBoard = Object.assign(GB, { draw, spin, box, face, onTurn, mini, miniBox, fromMini,
    faceDir: (c) => { faceDir(c); if (recs.length && tilesG && tilesG.isConnected) { project(); for (const f of watchers) f(); } } });
})();
