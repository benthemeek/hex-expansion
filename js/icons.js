/*
MODULE: icons.js
ROLE: Library (used by board.js on index.html)
PURPOSE: Draws the little 3D-looking pictures that stand on the hexes: castles for cities (flag in the owner's colour), grey snow-capped mountains on hills, ships (a boat with a sail in its side's colour), cities (walled blocks, gold for starting cities, with a wooden dock when they touch water), armies (tokens), hills (pyramids), forests (cones), fort ruins, water waves, and the four buildings (farm, barracks, harbour, tower). Every picture stays within about 17 px of its hex centre and 20 px above it (hexes are 52 px wide), so nothing spills into the next hex.
INPUT: Icons.draw(kind, parent <g>, x, y, opts) with kind one of city, army, ship, hill, forest, ruins, waves, farm, barracks, harbour, tower; opts {side: "p1"-"p4" (seat colour), faded: bool, dock: bool (city touching water), home: bool (starting city, drawn gold)}.
OUTPUT: window.Icons = {draw, TILT_UP}: SVG shapes added to parent.
DEPENDENCIES: animations.js (window.Anim.delay, optional: clock-based timing for flags, trees and waves); colours and shading classes in style.css (.lit, .shade, .dark).

*/
(function () {
  "use strict";
  const SVG = "http://www.w3.org/2000/svg";
  const TILT_UP = 0.55;     // how far a block's top face leans back (depth -> upward shift)
  const SCALE = 1.25;       // picture size (1.25 still keeps them inside a hex)

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVG, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    parent.appendChild(e);
    return e;
  }
  const anim = (seed, period) => (window.Anim ? window.Anim.delay(seed, period) : "");   // animations.js: clock-based timing
  const P = (pts) => pts.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");

  // A box standing on the ground at (x, y): width w, depth d (drawn up and right), height h.
  // Front face uses `cls`, the right side is shaded, the top is lit.
  function box(g, x, y, w, h, d, cls) {
    const dx = d * 0.6, dy = d * TILT_UP, l = x - w / 2, r = x + w / 2;
    el("polygon", { points: P([[r, y], [r + dx, y - dy], [r + dx, y - h - dy], [r, y - h]]), class: cls + " dark" }, g);
    el("polygon", { points: P([[l, y - h], [r, y - h], [r + dx, y - h - dy], [l + dx, y - h - dy]]), class: cls + " lit" }, g);
    el("polygon", { points: P([[l, y], [r, y], [r, y - h], [l, y - h]]), class: cls }, g);
  }

  // A pyramid / cone with a lit left half and a shaded right half.
  function peak(g, x, y, w, h, cls) {
    el("polygon", { points: P([[x - w / 2, y], [x, y - h], [x, y + 2]]), class: cls + " lit" }, g);
    el("polygon", { points: P([[x, y + 2], [x, y - h], [x + w / 2, y]]), class: cls + " dark" }, g);
  }

  // A grey mountain peak with a jagged snow cap on its top third (lit left face, shaded right face).
  function mountain(g, x, y, w, h) {
    peak(g, x, y, w, h, "rock");
    const k = 0.38, sy = y - h + h * k, lx = x - (w / 2) * k, rx = x + (w / 2) * k;
    el("polygon", { points: P([[x, y - h], [lx, sy], [x - w * 0.09, sy - h * 0.07], [x, sy + h * 0.06]]), class: "snow lit" }, g);
    el("polygon", { points: P([[x, y - h], [x, sy + h * 0.06], [x + w * 0.1, sy - h * 0.05], [rx, sy]]), class: "snow dark" }, g);
  }

  // Battlements: a row of small blocks along the front top edge of a wall (centre x, top y, width w).
  function merlons(g, x, y, w, cls) {
    const n = Math.max(2, Math.round(w / 3.2)), step = w / n;
    for (let i = 0; i < n; i += 1) if (i % 2 === 0 || n === 2) box(g, x - w / 2 + step * (i + 0.5), y, step, 1.8, 1.2, cls);
  }

  // A simple dock: a low flat deck with upright posts standing just outside its corners, rising above it (front at y).
  function dock(g, x, y) {
    const bx = 6 * 0.6, by = 6 * TILT_UP;                       // how far the deck's back edge sits up and right
    box(g, x - 8.9 + bx, y - by, 1.6, 5, 1.6, "wood");          // back posts first (behind the deck)
    box(g, x + 8.9 + bx, y - by, 1.6, 5, 1.6, "wood");
    box(g, x, y - 1.5, 16, 1.3, 6, "wood");                     // the deck, just above the water
    box(g, x - 8.9, y, 1.6, 5, 1.6, "wood");                    // front posts
    box(g, x + 8.9, y, 1.6, 5, 1.6, "wood");
  }

  // Which ruins picture (full graphics): "fort" (a square fort with a broken front wall, the default) or "columns".
  // Pick with ?ruins=columns in the address, or localStorage ruinStyle; kept so the two can be compared.
  const RUIN_STYLE = (() => { try { return new URLSearchParams(location.search).get("ruins") || localStorage.getItem("ruinStyle") || "fort"; } catch (e) { return "fort"; } })();

  // A small square fort seen from above, with smooth wall tops: back, left and right walls round a courtyard, the front wall broken through
  // (one piece standing, one sheared off on a slant, a block of rubble in the gap).
  function fortRuin(g, x, y) {
    const D = 9, t = 1.6, h = 6, W = 18, gy = y + 6;
    const bx = x + (D - t) * 0.6, by = gy - (D - t) * TILT_UP;
    box(g, bx, by, W, h, t, "ruin");                                                          // back wall
    box(g, x - W / 2 + t / 2, gy, t, h, D, "ruin");                                           // left wall
    box(g, x + W / 2 - t / 2, gy, t, h, D, "ruin");                                           // right wall
    box(g, x - W / 2 + 3.5, gy, 7, h, t, "ruin");                                             // front wall, left piece

    const l = x + 2.5, r = x + W / 2, dx = t * 0.6, dy = t * TILT_UP, lo = 2.4;               // front wall, right piece: slanted
    el("polygon", { points: P([[r, gy], [r + dx, gy - dy], [r + dx, gy - h - dy], [r, gy - h]]), class: "ruin dark" }, g);
    el("polygon", { points: P([[l, gy - lo], [r, gy - h], [r + dx, gy - h - dy], [l + dx, gy - lo - dy]]), class: "ruin lit" }, g);
    el("polygon", { points: P([[l, gy], [r, gy], [r, gy - h], [l, gy - lo]]), class: "ruin" }, g);
    box(g, x, gy + 0.6, 3, 1.4, 2, "ruin");                                                   // rubble in the gap
  }

  const DRAW = {
    city(g, x, y, o) {
      if (window.SIMPLE_GFX) {                             // simple graphics: a keep (trapezoid) behind a single wall with a door
        const m = o.home ? "gold" : "stone";
        el("polygon", { points: P([[x - 6, y + 1], [x - 4.5, y - 11], [x + 4.5, y - 11], [x + 6, y + 1]]), class: m }, g);
        el("rect", { x: x - 11, y: y - 1, width: 22, height: 8, class: m }, g);
        el("path", { d: `M${x - 2.4},${y + 7} v-3.4 a2.4,2.4 0 0 1 4.8,0 v3.4 Z`, class: "gate" }, g);
        return;
      }
      if (o.dock) dock(g, x + 9, y + 15);                   // port city: a little wooden dock in front
      // A castle: a tall keep with a flag at the back, a curtain wall with a gate and two corner towers (smooth tops).
      const m = o.home ? "gold" : "stone";                  // starting cities (capitals) are gold
      box(g, x, y - 1, 8, 13, 5, m);                        // keep
      el("path", { d: `M${x + 1.5},${y - 15} V${y - 22}`, class: "mast" }, g);                        // flagpole
      el("polygon", { points: P([[x + 1.5, y - 22], [x + 14.5, y - 19.3], [x + 1.5, y - 16.6]]), class: "flag flag-wave flag-" + (o.side || "p0"), style: anim(x * 0.13 + y * 0.29, 2.4) }, g);   // waves on the pole (animations.js)
      box(g, x, y + 5, 20, 5, 4, m);                        // curtain wall
      el("path", { d: `M${x - 2.2},${y + 5} v-2.6 a2.2,2.2 0 0 1 4.4,0 v2.6 Z`, class: "gate" }, g);  // gate
      for (const tx of [x - 10, x + 10]) {                  // corner towers, taller than the wall
        box(g, tx, y + 6, 5.5, 10, 3.5, m);
        el("rect", { x: tx - 0.6, y: y - 1, width: 1.2, height: 2.6, class: "gate" }, g);         // arrow slit
      }
    },
    army(g, x, y, o) {
      if (window.SIMPLE_GFX) {                             // simple graphics: a disc in the side's colour with a white chevron
        el("circle", { cx: x, cy: y - 2, r: 7, class: "army army-" + o.side + " simple-unit" }, g);
        el("path", { d: `M${x - 3.5},${y} l3.5,-3.5 l3.5,3.5`, class: "chevron" }, g);
        return;
      }
      const rx = 8, ry = 3.2, h = 9, c = "army army-" + o.side;
      el("ellipse", { cx: x, cy: y + 4, rx: rx + 2, ry: ry + 1, class: "shadow" }, g);
      el("path", { d: `M${x - rx},${y + 3} V${y + 3 - h} A${rx},${ry} 0 0 0 ${x + rx},${y + 3 - h} V${y + 3} A${rx},${ry} 0 0 1 ${x - rx},${y + 3} Z`, class: c + " dark" }, g);
      el("ellipse", { cx: x, cy: y + 3 - h, rx, ry, class: c + " lit" }, g);
      el("path", { d: `M${x - 4},${y - 1} l4,-3 l4,3`, class: "chevron" }, g);
    },
    ship(g, x, y, o) {                                     // a small boat: wooden hull, mast, sail in the seat's colour
      if (window.SIMPLE_GFX) {                             // simple graphics: a hull and one sail in the side's colour
        el("path", { d: `M${x - 11},${y + 1} H${x + 11} L${x + 7},${y + 6} H${x - 7} Z`, class: "hull" }, g);
        el("polygon", { points: P([[x - 1, y - 14], [x + 8, y - 1], [x - 7, y - 1]]), class: "army army-" + o.side + " simple-unit" }, g);
        return;
      }
      el("ellipse", { cx: x, cy: y + 6, rx: 12, ry: 3, class: "shadow" }, g);
      g = el("g", { class: "bob", style: anim(x * 0.31 + y * 0.17, 3.4) }, g);   // rocks on the water (depth.css)
      el("path", { d: `M${x - 11},${y + 1} H${x + 11} L${x + 7},${y + 6} H${x - 7} Z`, class: "hull" }, g);
      el("path", { d: `M${x},${y + 1} V${y - 15}`, class: "mast" }, g);
      el("path", { d: `M${x + 1},${y - 14} L${x + 9},${y - 2} H${x + 1} Z`, class: "army army-" + o.side + " lit" }, g);
      el("path", { d: `M${x - 1},${y - 12} L${x - 7},${y - 2} H${x - 1} Z`, class: "army army-" + o.side + " dark" }, g);
    },
    hill(g, x, y) {                                        // snow-capped grey mountains
      if (window.SIMPLE_GFX) { peak(g, x, y + 4, 18, 15, "rock"); return; }   // simple graphics: one plain peak
      mountain(g, x - 5, y + 4, 17, 15);
      mountain(g, x + 6, y + 5, 14, 11);
    },
    forest(g, x, y) {                                      // two pine trees: a trunk and three stacked, narrowing tiers
      if (window.SIMPLE_GFX) { peak(g, x, y + 4, 12, 13, "tree"); return; }   // simple graphics: one plain tree
      for (const [dx, dy, k] of [[-6, 0, 1.1], [6, 4, 1.43]]) {          // two trees, the front one a little bigger (30% bigger since 2026-12-29)
        const bx = x + dx, by = y + dy;
        const t = el("g", { class: "sway", style: anim(bx * 0.37 + by * 0.21, 5) }, g);   // each tree sways from its foot (animations.js)
        el("path", { d: `M${bx},${by - 1} v${(4 * k / 1.1).toFixed(1)}`, class: "trunk" }, t);
        for (const [up, w, h] of [[0, 10, 7], [4.5, 7.6, 6.5], [8.5, 5, 6]]) peak(t, bx, by - up * k, w * k, h * k, "tree");
      }
    },
    ruins(g, x, y) {
      if (window.SIMPLE_GFX) {                             // simple graphics: two broken grey pillars
        el("rect", { x: x - 8, y: y - 8, width: 5, height: 12, class: "ruin" }, g);
        el("rect", { x: x + 2, y: y - 3, width: 6, height: 7, class: "ruin" }, g);
        return;
      }
      if (RUIN_STYLE === "fort") return fortRuin(g, x, y);
      // Old columns on a plain stone slab (smaller than a castle): two standing with a beam across them, one broken halfway and a stump.
      box(g, x, y + 7, 19, 2, 7, "ruin");                                                       // slab
      const col = (cx, h, broken) => {                                                          // a column standing on the slab
        const by = y + 4.6;
        box(g, cx, by, 3.4, 1, 2.2, "ruin");                                                    // base
        if (!broken) { box(g, cx, by - 1, 2.4, h - 2, 1.6, "ruin"); box(g, cx, by - h + 1, 3.6, 1.2, 2.4, "ruin"); return; }
        const l = cx - 1.2, r = cx + 1.2, t = by - 1 - h, cut = Math.min(2.4, h * 0.4);         // broken: sheared off on a slant
        el("polygon", { points: P([[r, by - 1], [r + 1, by - 1.9], [r + 1, t + cut - 0.9], [r, t + cut]]), class: "ruin dark" }, g);
        el("polygon", { points: P([[l, t], [l + 1, t - 0.9], [r + 1, t + cut - 0.9], [r, t + cut]]), class: "ruin lit" }, g);   // the slanted cut face
        el("polygon", { points: P([[l, by - 1], [r, by - 1], [r, t + cut], [l, t]]), class: "ruin" }, g);
      };
      col(x - 6, 10); col(x - 1.5, 10);
      box(g, x - 3.75, y - 5.4, 8, 1.6, 2.6, "ruin");                                           // beam across the two
      col(x + 3.5, 5.5, true); col(x + 7.5, 2.5, true);
    },
    waves(g, x, y) {
      el("path", { d: `M${x - 10},${y - 2} q3,-3 6,0 t6,0 M${x - 2},${y + 4} q3,-3 6,0 t6,0`, class: "wave", style: anim(x * 0.71 + y * 0.43, 6) }, g);   // now and then rolls and fades (animations.js)
    },
    farm(g, x, y) {
      if (window.SIMPLE_GFX) {                             // simple graphics: just three yellow furrows
        el("path", { d: `M${x - 10},${y - 3} H${x + 10} M${x - 11},${y + 1} H${x + 11} M${x - 10},${y + 5} H${x + 10}`, class: "farm" }, g);
        return;
      }
      let d = "";
      for (let i = -2; i <= 2; i++) d += `M${x - 12 + Math.abs(i) * 2.5},${y + i * 2.6} H${x + 12 - Math.abs(i) * 2.5} `;
      el("path", { d, class: "farm" }, g);
    },
    barracks(g, x, y) {
      if (window.SIMPLE_GFX) {                             // simple graphics: a brown tent with a black doorway
        el("polygon", { points: P([[x - 10, y + 5], [x, y - 10], [x + 10, y + 5]]), class: "wood" }, g);
        el("polygon", { points: P([[x - 3, y + 5], [x, y - 2], [x + 3, y + 5]]), class: "gate" }, g);
        return;
      }
      box(g, x, y + 3, 16, 6, 6, "wood");
      el("polygon", { points: P([[x - 8, y - 3], [x + 8, y - 3], [x + 11.6, y - 6.3], [x - 4.4, y - 6.3]]), class: "roof" }, g);
      el("path", { d: `M${x - 6},${y - 5} V${y - 14} l6,2 l-6,2`, class: "flag" }, g);
      el("rect", { x: x - 1.5, y: y - 0.8, width: 3, height: 3.8, class: "gate" }, g);         // a small black door
    },
    harbour(g, x, y) {
      if (window.SIMPLE_GFX) {                             // simple graphics: a brown building, a black door and an anchor sign
        el("rect", { x: x - 8, y: y - 8, width: 16, height: 13, class: "wood" }, g);
        el("rect", { x: x - 6, y: y - 1, width: 4, height: 6, class: "gate" }, g);
        el("path", { d: `M${x + 3},${y - 6} v7 M${x + 0.8},${y - 4} h4.4 M${x + 0.2},${y - 1.5} q2.8,3.4 5.6,0`, class: "anchor" }, g);
        return;
      }
      // A wooden building with a door and an anchor sign (the simple picture with depth), and a dock in front.
      box(g, x - 2, y + 2, 15, 12, 5, "wood");
      el("rect", { x: x - 8, y: y - 4, width: 4, height: 6, class: "gate" }, g);
      el("path", { d: `M${x + 1},${y - 8} v7 M${x - 1.2},${y - 6} h4.4 M${x - 1.8},${y - 3.5} q2.8,3.4 5.6,0`, class: "anchor", style: "stroke-width:1.1" }, g);
      dock(g, x + 4, y + 10);
    },
    tower(g, x, y) {
      if (window.SIMPLE_GFX) {                             // simple graphics: a tall stone block, a black door and a small black window
        el("rect", { x: x - 4, y: y - 16, width: 8, height: 21, class: "stone" }, g);
        el("rect", { x: x - 1.6, y: y + 0.5, width: 3.2, height: 4.5, class: "gate" }, g);
        el("rect", { x: x - 1.2, y: y - 13, width: 2.4, height: 2.6, class: "gate" }, g);
        return;
      }
      // The simple tower with depth: a tall stone block, a black door and a small black window.
      box(g, x - 1, y + 5, 8, 21, 4, "stone");
      el("rect", { x: x - 2.6, y: y + 0.5, width: 3.2, height: 4.5, class: "gate" }, g);
      el("rect", { x: x - 2.2, y: y - 13, width: 2.4, height: 2.6, class: "gate" }, g);
    },
  };

  const CAST = { city: [16, 5.5, 5, 6.5], hill: [14, 4.5, 6, 5.5], forest: [12, 4, 5, 6], barracks: [12, 4.5, 5, 3.5], harbour: [11, 4, 4, 3], tower: [8, 3, 6, 5], ruins: [13, 4.5, 4, 5.5] };
  function draw(kind, parent, x, y, o = {}) {
    const g = el("g", { class: "icon icon-" + kind + (o.faded ? " faded" : ""),
      transform: `translate(${x} ${y}) scale(${SCALE}) translate(${-x} ${-y})` }, parent);
    // A soft shadow on the ground, falling to the lower right (full graphics; depth.css): [width, depth, across, down].
    const sh = !window.SIMPLE_GFX && CAST[kind];
    if (sh) el("ellipse", { class: "cast", cx: x + sh[2], cy: y + sh[3], rx: sh[0], ry: sh[1], transform: `rotate(14 ${x + sh[2]} ${y + sh[3]})` }, g);
    DRAW[kind](g, x, y, o);
    return g;
  }

  window.Icons = { draw, TILT_UP };
})();
