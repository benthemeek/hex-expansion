/*
MODULE: board.js
ROLE: Library (used by game.js on index.html)
PURPOSE: Draws the hex map in a tilted, raised (2.5D) view, with each seat's big Cities / Army supply / Resources numbers in its corner of the empty space around the map: each hex is a little block whose height follows its terrain; land is green (paler for the wild, yellow-green for no-man's land) with a seat's land shown by a rim and side walls in its colour (Blue, Red, Orange, Purple), starving wild land by a dotted rim in the colour of the seat that will get it, hexes and cities the viewer has under a 50% dice chance against by a small white shield with "1 in N", and the viewer's own hexes and cities that the best enemy has under a 50% chance against by a shield in the viewer's colour, sea lanes (water a seat holds) tinted in its colour, a red skull and −1 on starving (cut-off) armies and ships, pictures for cities, armies, ships, landmarks and buildings, and (on a separate top layer, redrawn as the pointer moves) the hover/attack/defence rings, before an attack or siege, tiny dice in each side's colour for how many dice each rolls (yours on top, the defender's smaller below), what a click on the hovered hex would cost and your resources and army supply after it ("−1", "−2" for a ship, "−1 −⚔" when taking a hex also uses up one of your armies), and the last dice roll.
INPUT: Board.draw(svg, game, {view(tile) -> Fog view, viewer (seat whose odds to show, or 0), starving (Map key -> seat)}); Board.overlay(svg, game, {hover, option, bank, supply (your totals, to show what's left after the click)}); Board.worldBox(game) -> [x, y, w, h] of the whole map.
OUTPUT: window.Board = {setSimple(on) / isSimple() (simple graphics, saved on this device), draw (a Globe map is handed to globeboard.js), overlay, worldBox, spin(svg, dx, dy) (turn the globe by a drag of dx, dy map units), at(tile) -> {x, y, s} (flat map position), TILT, fx(svg, [{key, p}]) (animation of armies lost in a dice fight), spent(svg, key, seat, change in resources, change in army supply, resources left, supply left) (floating amounts after a click)}: fills the <svg> with <g id="base"> (one <g class="hex ..." data-key> per hex) and <g id="over">.
DEPENDENCIES: frontier.js (window.Frontier: the outside edges of each territory), scenery.js (window.Scenery, optional: the landscape round a flat map), motion.js (window.Motion, optional: armies and ships moving), depth.css (light and shadow), animations.js (window.Anim.delay, optional: cloud drift timing), hexgrid.js (window.Hex), rules.js (window.Rules) and icons.js (window.Icons, the pictures), loaded first; colours from style.css.

*/
(function () {
  "use strict";
  const H = window.Hex, R = window.Rules, Icons = window.Icons;
  const SIZE = 30;          // hex size (centre to corner) before tilting
  const TILT = 0.62;        // how flat the map looks (1 = straight from above)
  const HEIGHT = { water: 0, fog: 10, plain: 0, ruins: 2, city: 5, forest: 6, hill: 16 };   // fog = unexplored: a raised bank of cloud
  const SVG = "http://www.w3.org/2000/svg";
  let spots = new Map();    // key -> {x, y, e, s} from the last full draw, for the overlay
  const sp = () => (window.GlobeBoard && window.GlobeBoard.active ? window.GlobeBoard.spots : spots);   // a globe keeps its own, as it turns

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVG, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // Corner i (0..5, pointy-top, starting at upper right) of a hex at (cx, cy) on the tilted map, raised by e.
  function corner(cx, cy, s, i, e) {
    const a = Math.PI / 180 * (60 * i - 30);
    return [cx + s * Math.cos(a), cy + s * Math.sin(a) * TILT - e];
  }
  const pts = (list) => list.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");
  const top = (cx, cy, s, e) => pts([0, 1, 2, 3, 4, 5].map((i) => corner(cx, cy, s, i, e)));

  // Simple graphics (a setting on this device): flat hexes with no walls, plain grey for unexplored land, no beaches,
  // clouds or waves, and lighter pictures (icons.js). Far fewer shapes, for slow devices.
  let simple = false;
  try { simple = localStorage.getItem("simpleGfx") === "on"; } catch (_) { /* no storage: off */ }
  window.SIMPLE_GFX = simple;
  function setSimple(on) {
    simple = !!on; window.SIMPLE_GFX = simple; cache = null;
    try { localStorage.setItem("simpleGfx", simple ? "on" : "off"); } catch (_) { /* this visit only */ }
  }

  function heightOf(v) {
    if (simple) return 0;
    if (v.state === "hidden") return HEIGHT.fog;
    if (!v.land) return HEIGHT.water;
    if (v.city) return HEIGHT.city;
    return HEIGHT[v.terrain] || HEIGHT.plain;
  }

  // Land is always green-ish by terrain (never blue, so it can't be mistaken for water); a seat's land is shown
  // by a coloured rim and coloured side walls. Wild land is paler; no-man's land is yellow-green.
  function topFill(v) {
    if (v.state === "hidden") return "var(--cloud)";
    if (!v.land) return "var(--water)";
    if (!v.owner) return "var(--realm)";
    // Simple graphics: a side's land is filled with its colour mixed into the green (no separate rim shape);
    // land that is cut off gets the side's faded "cut" colour.
    if (simple && R.isSeat(v.owner)) return `color-mix(in srgb, var(--p${v.owner}${v.supplied ? "" : "-cut"}) 62%, var(--grass))`;
    return `var(--${v.terrain === "plain" ? "grass" : v.terrain})`;
  }

  function sideFill(v) {
    if (v.state === "hidden") return "var(--cloud-side)";
    if (!v.land) return "var(--water)";
    if (!R.isSeat(v.owner)) return "var(--dirt)";
    return v.supplied ? `var(--p${v.owner})` : `var(--p${v.owner}-cut)`;
  }

  // Sand along each edge of a land hex that touches water you know about: a thin strip on the hex top.
  // Edge i runs from corner i to corner i+1; its middle faces the neighbour in the direction 60 * i degrees.
  const x0p = (t) => H.toPixel(t, SIZE);
  // The same on a water hex, toward known land: a lighter "surf" strip (waves along the shore).
  function beach(grp, g, o, t, x, y, pix, s, e) {
    const c = [0, 1, 2, 3, 4, 5].map((i) => corner(x, y, s, i, e)), mid = [x, y - e];
    const surf = !t.land, k = surf ? 0.3 : 0.24;
    for (const n of H.neighbours(g.map, t)) {
      if (!!n.land === !!t.land || o.view(n).state === "hidden") continue;
      const q = H.toPixel(n, SIZE), i = ((Math.round(Math.atan2(q.y - pix.y, q.x - pix.x) * 180 / Math.PI / 60) % 6) + 6) % 6;
      const a = c[i], b = c[(i + 1) % 6];
      const ai = [a[0] + (mid[0] - a[0]) * k, a[1] + (mid[1] - a[1]) * k], bi = [b[0] + (mid[0] - b[0]) * k, b[1] + (mid[1] - b[1]) * k];
      el("polygon", { points: pts([a, b, bi, ai]), class: surf ? "surf" : "beach" }, grp);
    }
  }

  function worldBox(g) {
    const b = mapBox(g);
    if (g.map.globe || simple) return b;
    const m = b[2] * 0.045;
    return [b[0] - m, b[1] - m, b[2] + 2 * m, b[3] + 2 * m];
  }
  function mapBox(g) {
    if (g.map.globe) return window.GlobeBoard.box(g, SIZE);
    if (g.map.rect) {                     // a scenario map (a honeycomb rectangle): a box round its hexes, centred on 0,0
      let mx = 0, my = 0;
      for (const t of g.map.list) { const p = H.toPixel(t, SIZE); mx = Math.max(mx, Math.abs(p.x)); my = Math.max(my, Math.abs(p.y)); }
      const w = 2 * mx + SIZE * 2 + 10, h = (2 * my + SIZE * 2) * TILT + HEIGHT.hill + 16;
      return [-w / 2, -h / 2 - HEIGHT.hill / 2, w, h];
    }
    const rad = g.map.radius;
    const w = SIZE * Math.sqrt(3) * (2 * rad + 1) + 10;
    const h = (SIZE * (3 * rad + 2)) * TILT + HEIGHT.hill + 16;
    return [-w / 2, -h / 2 - HEIGHT.hill / 2, w, h];
  }

  // Big scoreboards in the empty corners around the map, one per seat, in its home corner:
  // Blue top-left, Red bottom-right, Orange top-right, Purple bottom-left. The seat whose turn it is gets a frame.
  const CORNER = { 1: [-1, -1], 2: [1, 1], 3: [1, -1], 4: [-1, 1] };
  function corners(parent, g) {
    const [bx, by, bw, bh] = worldBox(g);
    const fs = Math.max(26, g.map.radius * SIZE * Math.sqrt(3) * 0.06);     // big number size, grows with the map
    const small = fs * 0.42, pad = fs * 0.3, lineH = fs * 1.05;
    const box = el("g", { class: "corners" }, parent);
    for (const p of g.order) {
      const [sx, sy] = CORNER[p];
      const s = g.stats ? g.stats[p] : R.stats(g, p), out = g.out[p];      // an online copy brings the real numbers
      const x = sx < 0 ? bx + pad : bx + bw - pad, anchor = sx < 0 ? "start" : "end";
      const rows = [[String(s.cities), "cities"], [String(g.players[p].supply), "army supply", `+${s.armyIncome} a turn · ${s.armies}/${s.cap} on the map`], [String(g.players[p].bank), `resources (+${s.income})`]];
      const subH = small * 1.15;                                   // a row's second line (wrapped detail) under its label
      const height = small * 1.3 + rows.length * lineH + rows.filter((r) => r[2]).length * subH;
      const y0 = sy < 0 ? by + pad + small : by + bh - pad - height + small;
      const grp = el("g", { class: `corner corner-p${p}` + (out ? " out" : "") + (g.current === p && !g.winner ? " now" : "") }, box);
      el("text", { x, y: y0, class: "corner-name", "text-anchor": anchor, style: `font-size:${small}px` }, grp)
        .textContent = R.NAMES[p] + (out ? " (out)" : g.current === p && !g.winner ? " ◀ playing" : "");
      let yy = y0 + small * 0.3;
      rows.forEach(([big, label, sub]) => {
        yy += lineH;
        const t = el("text", { x, y: yy, "text-anchor": anchor, class: "corner-row" }, grp);
        const n = el("tspan", { class: "corner-big", style: `font-size:${fs}px` }, t); n.textContent = big;
        const l = el("tspan", { class: "corner-label", dx: small * 0.4, style: `font-size:${small}px` }, t); l.textContent = label;
        if (sub) { yy += subH; el("text", { x, y: yy - small * 0.2, "text-anchor": anchor, class: "corner-label corner-sub", style: `font-size:${small * 0.85}px` }, grp).textContent = sub; }
      });
    }
  }

  // A small shield with a digit: about a 1 in N chance to win this hex.
  // own = the viewer's seat: a shield in its colour on its own hex, showing the best enemy's odds against it.
  function shield(parent, x, y, n, own) {
    el("path", { d: `M${x - 6},${y - 7} H${x + 6} V${y - 1} Q${x + 6},${y + 5} ${x},${y + 8} Q${x - 6},${y + 5} ${x - 6},${y - 1} Z`, class: "shield" + (own ? ` shield-own shield-p${own}` : "") }, parent);
    el("text", { x, y: y + 3.5, class: "shield-n" + (own ? " shield-n-own" : "") }, parent).textContent = n;
  }

  // Redrawing: the first draw of a game (or after the board was cleared) builds every hex. After that only the hexes
  // whose picture changed are rebuilt (their "signature" below differs), each put back in the same place so the
  // drawing order (back rows first) stays right. This keeps clicks quick on big maps: one action changes a few hexes.
  let cache = null;                        // {svg, id, sigs: Map key -> signature, groups: Map key -> <g>}

  // Everything a hex's picture depends on, as one string: what the viewer sees of it, starving, its odds shield,
  // and which neighbours are known water (beaches).
  function sigOf(g, o, t, v, starving) {
    const beachMask = v.state !== "hidden" ? H.neighbours(g.map, t).map((n) => (!!n.land !== !!t.land && o.view(n).state !== "hidden" ? 1 : 0)).join("") : "";   // beaches on land, surf on water
    const sh = shieldOf(g, o, t, v);
    const front = v.state === "hidden" && !g.map.globe ? frontHidden(g, o, t).map((b) => (b ? 1 : 0)).join("") : "";
    return [front, v.state, v.land ? 1 : 0, v.owner, v.city ? 1 : 0, v.army || 0, v.ship || 0, v.supplied ? 1 : 0, v.terrain, v.building || "", v.ready ? 1 : 0,
      t.owner, t.supplied ? 1 : 0, starving.has(t.key) ? "s" + starving.get(t.key) : "", sh ? sh.join(":") : "", beachMask, (window.Frontier.edges(g, o.view, t) || []).map((b) => (b ? 1 : 0)).join(""), o.viewer || 0,
      simple || g.map.globe || v.state === "hidden" ? "" : fallers(g, o, t, heightOf(v)).join() + isDeep(g, o, t)].join("|");
  }

  // For a cloud hex: are its lower-right and lower-left neighbours cloud too (same height, so they hide its walls)?
  function frontHidden(g, o, t) {
    const pix = H.toPixel(t, SIZE), res = [false, false];
    for (const n of H.neighbours(g.map, t)) {
      const q = H.toPixel(n, SIZE), i = ((Math.round(Math.atan2(q.y - pix.y, q.x - pix.x) * 180 / Math.PI / 60) % 6) + 6) % 6;
      if ((i === 1 || i === 2) && o.view(n).state === "hidden") res[i - 1] = true;
    }
    return res;
  }

  // Light from the upper left (full graphics): a soft sheen, a bright far edge on land, darker open water away from
  // shores, and the shadow that a higher hex on the left throws across this one.
  function neighbourAt(g, t, d) {          // the neighbour in direction 60 * d degrees (0 = right, 3 = left, 4 = upper left, 5 = upper right)
    const pix = H.toPixel(t, SIZE);
    return H.neighbours(g.map, t).find((n) => { const q = H.toPixel(n, SIZE); return ((Math.round(Math.atan2(q.y - pix.y, q.x - pix.x) * 180 / Math.PI / 60) % 6) + 6) % 6 === d; });
  }
  const isDeep = (g, o, t) => !t.land && H.neighbours(g.map, t).every((n) => o.view(n).state === "hidden" || !n.land);
  const fallers = (g, o, t, e) => [3, 4].map((d) => { const n = neighbourAt(g, t, d), nv = n && o.view(n); return nv && nv.state !== "hidden" ? Math.max(0, heightOf(nv) - e) : 0; });
  function shade(grp, g, o, t, v, x, y, s, e) {
    if (!v.land && isDeep(g, o, t)) el("polygon", { points: top(x, y, s, e), class: "deep" }, grp);
    el("polygon", { points: top(x, y, s, e), class: v.land ? "sheen" : "sheen-w" }, grp);
    const c = [0, 1, 2, 3, 4, 5].map((i) => corner(x, y, s, i, e));
    if (v.land) el("polyline", { points: pts([c[3], c[4], c[5], c[0]]), class: "edgelight" }, grp);
    fallers(g, o, t, e).forEach((up, i) => {
      if (up < 4) return;
      const a = c[3 + i], b = c[4 + i], k = Math.min(0.62, up * 0.035), m = [x, y - e];
      el("polygon", { points: pts([a, b, [b[0] + (m[0] - b[0]) * k + up * 0.3, b[1] + (m[1] - b[1]) * k], [a[0] + (m[0] - a[0]) * k + up * 0.3, a[1] + (m[1] - a[1]) * k]]), class: "fallshade" }, grp);
    });
  }

  function hexGroup(g, o, t, v, starving) {
    const { x, y: y0 } = H.toPixel(t, SIZE);
    const y = y0 * TILT, e = heightOf(v), s = SIZE - 1;
    spots.set(t.key, { x, y, e, s });
    const grp = el("g", { class: "hex " + v.state + (v.land ? " land" : " water"), "data-key": t.key });
    const band = el("g", {}), fill = topFill(v), side = sideFill(v);
    const dim = (c, k) => (v.state === "hidden" ? c : `color-mix(in srgb, ${c} ${k}%, #000)`);   // a wall in shade: a plain darker colour, no filter
    const hidWalls = v.state === "hidden" ? frontHidden(g, o, t) : [false, false];   // cloud in front covers these walls
    if (e > 0 && !(hidWalls[0] && hidWalls[1])) {
      // Two visible side walls (lower right and lower left), shaded darker than the top.
      const c = [0, 1, 2, 3].map((i) => corner(x, y, s, i, e)), b = [0, 1, 2, 3].map((i) => corner(x, y, s, i, 0));
      if (!hidWalls[0]) el("polygon", { points: pts([c[1], c[2], b[2], b[1]]), class: "side-r", style: "fill:" + dim(side, 74) }, grp);
      if (!simple && v.state !== "hidden") el("polygon", { points: pts([c[1], c[2], b[2], b[1]]), class: "wallshade" }, grp);
      if (!hidWalls[1]) el("polygon", { points: pts([c[2], c[3], b[3], b[2]]), class: "side-l", style: "fill:" + dim(side, 55) }, grp);
      if (!simple && v.state !== "hidden") el("polygon", { points: pts([c[2], c[3], b[3], b[2]]), class: "wallshade" }, grp);
    }
    el("polygon", { points: top(x, y, s, e), class: "top" + (v.land && v.owner === R.WILD ? " empty" : ""), style: "fill:" + (v.land && v.owner === R.WILD ? fill.replace("var(--", "var(--wild-") : fill) }, grp);
    if (!simple && v.state !== "hidden") shade(grp, g, o, t, v, x, y, s, e);
    if (v.state !== "hidden" && !v.land && R.isSeat(v.owner)) {           // a sea lane: water tinted in its seat's colour
      el("polygon", { points: top(x, y, s, e), class: `lane lane-p${v.owner}` }, grp);
    }
    if (v.state !== "hidden" && R.isSeat(v.owner) && !(simple && v.land)) {
      el("polygon", { points: top(x, y, s - 3, e), class: `rim rim-p${v.owner}` + (v.supplied ? "" : " rim-cut") }, grp);
    }
    const outer = window.Frontier.edges(g, o.view, t);                   // the outside of a side's territory: a darker, wider band
    if (outer) for (const q of window.Frontier.bands([0, 1, 2, 3, 4, 5].map((i) => corner(x, y, s + 0.6, i, e)), [x, y - e], outer, 0.24)) el("polygon", { points: pts(q), class: `frontier frontier-p${v.owner}` }, band);
    if (v.state === "visible" && v.owner === R.WILD && starving.has(t.key)) {    // starving wild land
      const to = starving.get(t.key);
      el("polygon", { points: top(x, y, s, e), class: "dying-dim" }, grp);           // the hex darkens, as if dying
      el("polygon", { points: top(x, y, s - 3, e), class: "rim rim-dying " + (to ? `rim-p${to}` : "rim-open") }, grp);
    }
    if (v.state !== "hidden" && !simple) beach(grp, g, o, t, x, y, x0p(t), s, e);   // sand along land edges that touch known water, surf along water edges that touch known land
    if (v.state === "memory" && !simple) el("polygon", { points: top(x, y, s, e), class: "mist" }, grp);   // explored, not in view: grey mist
    if (band.firstChild) grp.appendChild(band);                          // over sand and mist, under the pictures
    content(grp, g, o, t, v, x, y - e, s);
    return grp;
  }

  function draw(svg, g, o) {
    if (g.map.globe || simple) { if (window.Scenery) window.Scenery.clear(svg); }
    if (g.map.globe) { cache = null; svg.classList.add("on-globe"); svg.classList.toggle("simple", simple); window.GlobeBoard.draw(svg, g, o, { el, content, corners, heightOf, topFill, sideFill, sigOf, SIZE }); return; }
    if (window.GlobeBoard) window.GlobeBoard.active = false;
    svg.classList.remove("on-globe");
    const starving = o.starving || new Map();
    const id = `${g.seed}/${g.size}/${g.map.list.length}/${g.startedAt}/${simple ? "s" : "f"}`;
    svg.classList.toggle("simple", simple);
    const base0 = svg.querySelector(":scope > #base");
    if (cache && cache.svg === svg && cache.id === id && base0 && base0.isConnected) {
      // Only the hexes that changed. Leftover effect layers (lost-army animations) are cleared like a full redraw would.
      for (const ch of [...svg.children]) if (ch.id !== "base" && ch.id !== "over") ch.remove();
      for (const t of g.map.list) {
        const v = o.view(t), sig = sigOf(g, o, t, v, starving);
        if (cache.sigs.get(t.key) === sig) continue;
        const grp = hexGroup(g, o, t, v, starving), old = cache.groups.get(t.key);
        if (old && old.parentNode) old.parentNode.replaceChild(grp, old); else base0.appendChild(grp);
        cache.sigs.set(t.key, sig); cache.groups.set(t.key, grp);
        if (window.Motion && !simple) { const now = window.Motion.snap(v); window.Motion.note(svg, g, t, cache.snaps.get(t.key), now, { spot: (k) => spots.get(k), top }); cache.snaps.set(t.key, now); }
      }
      if (window.Motion && !simple) window.Motion.flush();
      if (window.Scenery && !simple) window.Scenery.update(svg, g, o.view, { SIZE, TILT, box: mapBox(g) });
      return;
    }
    svg.textContent = "";
    const base = el("g", { id: "base" }, svg);
    el("g", { id: "over" }, svg);
    spots = new Map();
    cache = { svg, id, sigs: new Map(), groups: new Map(), snaps: new Map() };
    // (the corner scoreboards are floating boxes now: seaticons.js)
    // Back rows first, so nearer (lower) hexes overlap the ones behind them.
    const order = g.map.list.slice().sort((a, b) => a.r - b.r || a.q - b.q);
    for (const t of order) {
      const v = o.view(t), grp = hexGroup(g, o, t, v, starving);
      base.appendChild(grp);
      cache.sigs.set(t.key, sigOf(g, o, t, v, starving)); cache.groups.set(t.key, grp);
      if (window.Motion) cache.snaps.set(t.key, window.Motion.snap(v));
    }
    if (window.Scenery && !simple) window.Scenery.update(svg, g, o.view, { SIZE, TILT, box: mapBox(g) });
    // Scenario maps: country names written large and faint across the land, above the hexes (they stay put as the war moves).
    if (g.map.labels && g.map.labels.length) {
      const lg = el("g", { class: "maplabels" }, base);
      for (const L of g.map.labels) {
        const t = g.map.tiles.get(L.key);
        if (!t) continue;
        const p = H.toPixel(t, SIZE);
        el("text", { x: p.x, y: p.y * TILT - HEIGHT.hill * 0.4, class: `maplabel ${L.big ? "big" : ""} ${L.seat ? "ml-p" + L.seat : ""}` }, lg).textContent = L.name;
      }
    }
  }

  // The pictures and markers standing on hex t (terrain, building, moat, city, army or ship, starving skull, odds shields),
  // drawn around (x, cy), the middle of its top; s = hex size. The globe board draws them at (0, 0) and moves them.
  function content(grp, g, o, t, v, x, cy, s, mark) {
    mark = mark || grp;                  // markers (moat, skull, !, shields) go here: the globe keeps them upright while pictures lean
    // Pictures: terrain, building, city, army. With an army present the others shift left to make room.
    const shift = v.army ? -6 : 0;
    if (v.state === "hidden" && simple) return;   // simple graphics: unexplored is just a grey hex
    if (v.state === "hidden") {             // unexplored: big soft puffs that run into the neighbours' to make one rolling cloud bank
      const k = (t.q * 13 + t.r * 7) % 5, j = (t.q * 5 + t.r * 11) % 3;
      const delay = window.Anim ? window.Anim.delay(k * 2.3 + j * 1.7 + t.q * 0.9, 14.6) : "";   // animations.js: each puff drifts out of step, carrying on across redraws
      // One puff per hex (lighter to draw); every other hex's puff is the brighter kind, so the bank still looks layered.
      el("ellipse", { class: "cloudpuff" + ((t.q + t.r) % 2 ? " hi" : ""), style: delay, cx: (x + (k - 2) * s * 0.12).toFixed(1), cy: (cy - s * 0.12).toFixed(1), rx: (s * (0.8 + j * 0.08)).toFixed(1), ry: (s * 0.44).toFixed(1) }, grp);
      return;
    }
    if (v.state !== "hidden" && !v.land && !simple && (((t.q * 7 + t.r * 3) % 4) + 4) % 4 < 2) Icons.draw("waves", grp, x, cy);
    if (v.state !== "hidden" && v.land && !v.city) {
      if (v.terrain !== "plain") Icons.draw(v.terrain, grp, x + shift - (v.building ? 5 : 0), cy);
      if (v.building) Icons.draw(v.building, grp, x + (v.terrain === "plain" ? shift : 8), cy + (v.terrain === "plain" ? 0 : 3), { faded: !v.ready });
    }
    if (v.city && t.shore.length && R.isSeat(v.owner)) {    // moat: a player's city touching water rolls +1 die when attacked from land
      el("ellipse", { cx: x, cy, rx: s * 0.74, ry: s * 0.74 * TILT, class: "moat" }, mark);
      el("text", { x: x - s * 0.62, y: cy + s * 0.5, class: "moat-n" }, mark).textContent = "+1";
    }
    if (v.city) Icons.draw("city", grp, x + shift, cy, { dock: t.shore.length > 0, home: !!t.home, side: "p" + (v.owner || 0) });
    if (v.city && t.name) el("text", { x: x + shift, y: cy + 15, class: "citylabel" }, mark).textContent = t.name;   // scenario cities are named
    if (v.army && !v.land && v.ship) Icons.draw("ship", grp, x, cy, { side: "p" + v.ship });
    else if (v.army) Icons.draw("army", grp, x + (v.city || v.terrain !== "plain" || v.building ? 8 : 0), cy + 2, { side: "p" + t.owner });
    if (v.state === "visible" && R.isSeat(t.owner) && !t.supplied) {
      if (v.army) {                       // a starving army or ship: a red skull and -1, it goes if still cut off next turn
        el("text", { x: x - 12, y: cy - 8, class: "skull" }, mark).textContent = "☠";
        el("text", { x: x + 13, y: cy - 8, class: "skull-n" }, mark).textContent = "−1";
      } else el("text", { x: x + 13, y: cy - 6, class: "cutmark" }, mark).textContent = "!";
    }
    // Odds shield: a hex the viewer could attack at under 50%, or the viewer's own hex that another side could.
    const sh = shieldOf(g, o, t, v);
    if (sh) shield(mark, x - 13, cy - 5, sh[0], sh[1] || undefined);
  }

  // The odds shield for hex t: [1-in-N, owner seat for your own hexes (0 for others)], or null for none.
  function shieldOf(g, o, t, v) {
    const oneIn = (c) => Math.min(9, Math.round(1 / Math.max(c, 0.01)));
    if (o.viewer && v.state === "visible" && v.land && t.owner !== o.viewer) {
      const c = R.odds(g, o.viewer, t);
      return c !== null && c < 0.5 ? [oneIn(c), 0] : null;
    }
    if (o.viewer && t.owner === o.viewer && v.land) {
      let best = null;
      for (const e of g.order) {
        if (e === o.viewer || g.out[e]) continue;
        const c = R.odds(g, e, t);
        if (c !== null && (best === null || c > best)) best = c;
      }
      return best !== null && best < 0.5 ? [oneIn(best), o.viewer] : null;
    }
    return null;
  }

  // Top layer: hover ring, gold rings on your helping armies, red rings on defending armies, last dice roll.
  function overlay(svg, g, o) {
    const over = svg.querySelector("#over");
    if (!over) return;
    over.textContent = "";
    const ring = (t, cls, d) => {
      const p = sp().get(t.key);
      if (p && p.poly) el("polygon", { points: pts(p.poly.map(([x, y]) => [x + (p.x - x) * d / p.s, y + (p.y - y) * d / p.s])), class: cls }, over);   // on the globe
      else if (p) el("polygon", { points: top(p.x, p.y, p.s - d, p.e), class: cls }, over);
    };
    const opt = o.option;
    if (opt && opt.info) { opt.info.attackers.forEach((t) => ring(t, "ring-attack", 3)); opt.info.helpers.forEach((t) => ring(t, "ring-defend", 3)); }
    if (o.hover) ring(o.hover, "ring-hover" + (opt && opt.ok ? " can" : ""), 1);
    // What a click here would cost, e.g. "-1" (or "-2" for a ship on water); red when you can't do it.
    const hp = o.hover && opt && opt.kind && sp().get(o.hover.key);
    if (hp) {
      const cost = opt.cost || (opt.kind === "build" ? window.Buildings.TYPES[opt.building].cost : opt.kind === "bomb" ? R.SETTINGS.bombCost : 1);
      // What you have, in your colour, and what the click takes, in red: "💰 7 −1   ⚔ 8 −1". Faded when you can't.
      if (o.bank !== undefined && !o.menu) {          // (the hex menu layout shows these in the menu instead)
        const army = opt.kind === "place" ? -1 : opt.kind === "pickup" ? 1 : opt.kind === "attack" || opt.kind === "siege" ? (opt.info && opt.info.sink || opt.noArmy ? 0 : -1) : 0;
        amounts(over, hp.x + 14, hp.y - hp.e - 10, g.current, [["💰", o.bank, -cost], ["⚔", o.supply, army]], "amounts" + (opt.ok ? "" : " no"));
      }
      if ((opt.kind === "attack" || opt.kind === "siege") && opt.info && !o.menu) {
        const t = o.hover;
        const def = t.city ? R.cityNeed(g, t, opt.info.bySea) : opt.info.defence;
        const them = R.isSeat(t.owner) ? "p" + t.owner : "wild";
        miniDice(over, hp.x + 16, hp.y - hp.e - 1, opt.info.attack, "p" + g.current, 12);
        miniDice(over, hp.x + 16, hp.y - hp.e + 13, def, them, 9);
      }
    }
    const r = g.lastRoll, p = r && sp().get(r.key);
    if (p) {
      const txt = `${r.win ? "✔" : "✖"} ${Math.max(...r.a)} vs ${Math.max(...r.d)}`;
      el("text", { x: p.x, y: p.y - p.e - 18, class: "roll " + (r.win ? "won" : "lost") }, over).textContent = txt;
    }
  }

  // A short animation over the map for armies lost in a dice fight: the army token (in the colour of the seat
  // that lost it) jumps up with a red cross and fades away. lost = [{key, p, boom (a bomb: shown with an explosion)}].
  function fx(svg, lost) {
    const layer = el("g", { class: "fx" }, svg);
    for (const { key: k, p, boom, ship, army } of lost) {
      const s = sp().get(k);
      if (!s) continue;
      const grp = el("g", { class: "fx-fall" }, layer);
      if (!boom || army !== false) Icons.draw(ship ? "ship" : "army", grp, s.x, s.y - s.e + 2, { side: "p" + p });
      el("text", { x: s.x, y: s.y - s.e - 4, class: "fx-x" }, grp).textContent = boom ? "💥" : "✖";
    }
  }

  // A row of n tiny dice (rounded squares showing six pips, so they read as dice) in a side's colour: how many dice that side rolls.
  // More than 10 are shown as 10 dice and "+N".
  function miniDice(parent, x, y, n, side, s) {
    if (!(n > 0)) return;
    const shown = Math.min(n, 10);
    for (let i = 0; i < shown; i++) {
      const dx = x + i * (s + 2);
      el("rect", { x: dx, y, width: s, height: s, rx: s * 0.22, class: "mdie mdie-" + side }, parent);
      for (const [px, py] of [[0.28, 0.24], [0.28, 0.5], [0.28, 0.76], [0.72, 0.24], [0.72, 0.5], [0.72, 0.76]])
        el("circle", { cx: dx + s * px, cy: y + s * py, r: s * 0.09, class: "mdie-pip" }, parent);
    }
    if (n > shown) el("text", { x: x + shown * (s + 2) + 1, y: y + s - 0.5, class: "mdie-more" }, parent).textContent = "+" + (n - shown);
  }

  // A line of amounts: for each [icon, what you have, change] the icon, the number in the seat's colour and the change
  // in red (a minus) or green (a plus); a zero change leaves that item out.
  function amounts(parent, x, y, seat, items, cls) {
    const t = el("text", { x, y, class: cls }, parent);
    let first = true;
    for (const [icon, have, d] of items) {
      if (!d) continue;
      el("tspan", { dx: first ? 0 : 10, class: "am-icon" }, t).textContent = icon + " ";
      el("tspan", { class: `am-have seat-p${seat}` }, t).textContent = String(have);
      el("tspan", { dx: 3, class: d < 0 ? "am-minus" : "am-plus" }, t).textContent = d < 0 ? `−${-d}` : `+${d}`;
      first = false;
    }
    return t;
  }

  // What a click just spent, floating up from the hex and fading: what you have now, in your colour,
  // with the red minus of what it took ("💰 6 −1   ⚔ 7 −1").
  function spent(svg, key, seat, dBank, dSupply, bank, supply) {
    const s = sp().get(key);
    if (!s || (!dBank && !dSupply)) return;
    const grp = el("g", { class: "spent" }, svg);
    amounts(grp, s.x, s.y - s.e - 16, seat, [["💰", bank, dBank], ["⚔", supply, dSupply]], "amounts big");
  }

  // Where hex t sits on the tilted map (its ground level), in the same units as worldBox.
  function at(t) { const p = H.toPixel(t, SIZE); return { x: p.x, y: p.y * TILT, s: SIZE }; }

  // Globe only: turn the ball by (ax, ay) radians and redraw it from what the last full draw made (fast, for dragging).
  function spin(svg, dx, dy) { if (window.GlobeBoard && window.GlobeBoard.active) window.GlobeBoard.spin(svg, dx, dy); }

  window.Board = { draw, overlay, worldBox, at, TILT, fx, spent, spin, setSimple, isSimple: () => simple };
})();
