/*
MODULE: frontier.js
ROLE: Library (used by board.js, globeboard.js and view3d.js on index.html)
PURPOSE: Finds the outside edges of each side's territory (where the next hex, as far as the viewer knows, is not theirs), so every map view can draw the same darker, wider band round the whole territory.
INPUT: Frontier.edges(game, view(tile) -> Fog view, tile) ; Frontier.across(game, tile); Frontier.bands(corners, middle, edges, k).
OUTPUT: window.Frontier = {edges -> a list with true for each outside edge, or null (not a player's hex, or none outside), across -> the neighbour over each edge (undefined at the map's rim), bands -> one four-cornered strip [[x, y] x 4] per outside edge, k = its width as a share of the hex}. Edge i runs from corner i to corner i + 1 (flat maps: it faces 60 * i degrees; globes: the order in globe-geo.js).
DEPENDENCIES: hexgrid.js (window.Hex), rules.js (window.Rules, used when called), globe-geo.js (window.Globe) for globes.
*/
(function () {
  "use strict";
  const H = window.Hex, kept = new WeakMap();                 // neighbours never change during a game: worked out once per map
  function across(g, t) {
    let all = kept.get(g.map); if (!all) kept.set(g.map, all = new Map());
    let list = all.get(t.key); if (list) return list;
    const ns = H.neighbours(g.map, t);
    if (g.map.globe) {
      const G = window.Globe.geometry(g.map.globe), cs = G.corners[t.gi];
      list = cs.map((a, j) => {
        const b = cs[(j + 1) % cs.length]; let best, far = -Infinity;
        for (const n of ns) { const c = G.c[n.gi], d = c[0] * (a[0] + b[0]) + c[1] * (a[1] + b[1]) + c[2] * (a[2] + b[2]); if (d > far) { far = d; best = n; } }
        return best;
      });
    } else {
      list = [undefined, undefined, undefined, undefined, undefined, undefined]; const p = H.toPixel(t, 1);
      for (const n of ns) { const q = H.toPixel(n, 1); list[((Math.round(Math.atan2(q.y - p.y, q.x - p.x) * 3 / Math.PI) % 6) + 6) % 6] = n; }
    }
    all.set(t.key, list); return list;
  }
  function edges(g, view, t) {
    const v = view(t); if (v.state === "hidden" || !window.Rules.isSeat(v.owner)) return null;
    const out = across(g, t).map((n) => { const w = n && view(n); return !w || w.state === "hidden" || w.owner !== v.owner; });
    return out.includes(true) ? out : null;
  }
  // Strips meet neatly: at a corner where the territory goes on, the strip ends along the shared edge; else toward the middle.
  function bands(c, mid, out, k) {
    const n = c.length, to = (a, b) => a.map((x, i) => x + (b[i] - x) * k), res = [];
    for (let i = 0; i < n; i++) if (out[i]) {
      const j = (i + 1) % n, a = c[i], b = c[j];
      res.push([a, b, to(b, out[j] ? mid : c[(j + 1) % n]), to(a, out[(i + n - 1) % n] ? mid : c[(i + n - 1) % n])]);
    }
    return res;
  }
  window.Frontier = { across, edges, bands };
})();
