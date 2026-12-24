/*
MODULE: globe-geo.js
ROLE: Library (globe demo)
PURPOSE: Builds a round world of hexes for the globe demo: a "Goldberg" ball (the shape of a football) made by cutting each of the 20 faces of an icosahedron into small triangles and taking the tiles around every point. Every tile is a hexagon except exactly 12 pentagons (a ball can't be covered by hexagons alone). Gives each tile its neighbours, and a seeded test world: oceans, land, hills, forests, ice near the poles, the 12 pentagons as mountain peaks, 4 home cities spaced evenly around the ball (corners of a tetrahedron) and some wild cities.
INPUT: Globe.build(n, seed): n = how finely each face is cut (tiles = 10 x n x n + 2, e.g. 6 -> 362, 9 -> 812, 12 -> 1442); seed = any whole number.
OUTPUT: window.Globe = {build, geometry(n) (the ball's shape for the game: centres, corners, neighbours, pentagons, dist(i, j) steps apart; worked out once per size), rng, noise3}. build returns {n, seed, tiles: [{id, c: [x, y, z] centre on the unit ball, corners: [[x, y, z]] in order around the tile, nb: [ids of touching tiles], pent: bool, land: bool, terrain: "water"|"plain"|"forest"|"hill"|"ice", h: height (1 = sea level), city: 0 | 1-4 (a seat's home) | 5 (wild), owner: 0-4}]}.
DEPENDENCIES: none (plain browser JavaScript).
*/
"use strict";
(function () {
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

  // The 12 corners and 20 faces of an icosahedron.
  const P = (1 + Math.sqrt(5)) / 2;
  const V = [[-1, P, 0], [1, P, 0], [-1, -P, 0], [1, -P, 0], [0, -1, P], [0, 1, P], [0, -1, -P], [0, 1, -P], [P, 0, -1], [P, 0, 1], [-P, 0, -1], [-P, 0, 1]].map(norm);
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

  // Seeded random numbers and smooth 3D noise (for coastlines that look natural).
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
  function noise3(seed) {
    const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed * 144665) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const fade = (t) => t * t * (3 - 2 * t), lerp = (a, b, t) => a + (b - a) * t;
    const one = (x, y, z) => { const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = fade(x - xi), yf = fade(y - yi), zf = fade(z - zi);
      const c = (dx, dy, dz) => hash(xi + dx, yi + dy, zi + dz);
      return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), xf), lerp(c(0, 1, 0), c(1, 1, 0), xf), yf), lerp(lerp(c(0, 0, 1), c(1, 0, 1), xf), lerp(c(0, 1, 1), c(1, 1, 1), xf), yf), zf); };
    return (p, f) => one(p[0] * f + 31.7, p[1] * f + 17.3, p[2] * f + 5.1) * 0.6 + one(p[0] * f * 2.1, p[1] * f * 2.1, p[2] * f * 2.1) * 0.3 + one(p[0] * f * 4.3, p[1] * f * 4.3, p[2] * f * 4.3) * 0.1;
  }

  // The shape of a ball cut n times per face (the same for every game of that size, so it is worked out once):
  // {n, count, c: [centre], corners: [[corner]], nb: [[neighbour ids]], pent: [bool], dist(i, j) -> steps apart}.
  const shapes = new Map();
  function geometry(n) {
    if (shapes.has(n)) return shapes.get(n);
    const w = build(n, 1, true), count = w.tiles.length, rows = new Map();
    const nb = w.tiles.map((t) => t.nb);
    // Steps between tiles across touching tiles (a row per starting tile, worked out when first asked for).
    const dist = (i, j) => {
      let row = rows.get(i);
      if (!row) { row = new Uint16Array(count).fill(65535); row[i] = 0; const todo = [i];
        for (let k = 0; k < todo.length; k++) { const a = todo[k]; for (const b of nb[a]) if (row[b] === 65535) { row[b] = row[a] + 1; todo.push(b); } }
        rows.set(i, row); }
      return row[j];
    };
    const g = { n, count, c: w.tiles.map((t) => t.c), corners: w.tiles.map((t) => t.corners), nb, pent: w.tiles.map((t) => t.pent), dist };
    shapes.set(n, g);
    return g;
  }

  function build(n, seed, shapeOnly) {
    // 1. Cut each face into n x n small triangles; points on the ball become tile centres (shared points merged).
    const pts = [], ids = new Map(), tris = [];
    const pid = (v) => { const k = v.map((x) => Math.round(x * 1e5)).join(","); if (!ids.has(k)) { ids.set(k, pts.length); pts.push(v); } return ids.get(k); };
    for (const [a, b, c] of F) {
      const A = V[a], B = V[b], C = V[c], grid = [];
      for (let i = 0; i <= n; i++) { grid[i] = []; for (let j = 0; j <= n - i; j++) {
        const p = [0, 1, 2].map((k) => A[k] + (B[k] - A[k]) * i / n + (C[k] - A[k]) * j / n);
        grid[i][j] = pid(norm(p)); } }
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
        tris.push([grid[i][j], grid[i + 1][j], grid[i][j + 1]]);
        if (i + j < n - 1) tris.push([grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]]);
      }
    }
    // 2. Each small triangle's middle is a corner of the three tiles around it; triangle sides make neighbours.
    const cornersOf = pts.map(() => []), nb = pts.map(() => new Set());
    for (const t of tris) {
      const m = norm([0, 1, 2].map((k) => (pts[t[0]][k] + pts[t[1]][k] + pts[t[2]][k]) / 3));
      for (let k = 0; k < 3; k++) { cornersOf[t[k]].push(m); nb[t[k]].add(t[(k + 1) % 3]); nb[t[k]].add(t[(k + 2) % 3]); }
    }
    const tiles = pts.map((c, id) => {
      // Put the corners in order around the centre (counter-clockwise seen from outside).
      const u = norm(cross(c, Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), w = cross(c, u);
      const corners = cornersOf[id].sort((p, q) => Math.atan2(dot(p, w), dot(p, u)) - Math.atan2(dot(q, w), dot(q, u)));
      return { id, c, corners, nb: [...nb[id]], pent: corners.length === 5, land: false, terrain: "water", h: 1, city: 0, owner: 0 };
    });
    if (shapeOnly) return { n, tiles };

    // 3. A seeded test world.
    const R = rng(seed * 7919 + n), N = noise3(seed), f = 1.6;
    const val = tiles.map((t) => N(t.c, f));
    const sea = [...val].sort((a, b) => a - b)[Math.floor(val.length * 0.55)]; // about half water once ice, peaks and homes are added
    for (const t of tiles) {
      const v = val[t.id];
      if (v > sea) { t.land = true; t.terrain = "plain"; const r = N(t.c, f * 3.3); if (v > sea + 0.15) t.terrain = "hill"; else if (r > 0.62) t.terrain = "forest"; }
      if (Math.abs(t.c[1]) > 0.93) { t.land = true; t.terrain = "ice"; }                // polar ice caps
      if (t.pent) { t.land = true; t.terrain = "hill"; }                               // the 12 pentagons are always mountain peaks
    }
    // Four homes at the corners of a tetrahedron (equally far from each other), turned by the seed.
    const a1 = R() * Math.PI * 2, a2 = R() * Math.PI * 2;
    const turn = (v) => { let [x, y, z] = v; [x, z] = [x * Math.cos(a1) - z * Math.sin(a1), x * Math.sin(a1) + z * Math.cos(a1)]; [y, z] = [y * Math.cos(a2) - z * Math.sin(a2), y * Math.sin(a2) + z * Math.cos(a2)]; return [x, y, z]; };
    const homes = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map((v) => norm(turn(v)));
    homes.forEach((hv, i) => {
      let best = null; for (const t of tiles) if (!t.pent && (!best || dot(t.c, hv) > dot(best.c, hv))) best = t;
      best.city = i + 1; best.land = true; best.terrain = "plain"; best.owner = i + 1;
      for (const k of best.nb) { const t = tiles[k]; if (!t.pent) { t.land = true; if (t.terrain === "water" || t.terrain === "ice") t.terrain = "plain"; } t.owner = i + 1; }
    });
    // Wild cities: land tiles well away from every other city.
    const cities = tiles.filter((t) => t.city);
    for (const t of [...tiles].sort(() => R() - 0.5)) {
      if (!t.land || t.pent || t.terrain === "ice" || t.terrain === "hill" || t.city) continue;
      if (cities.some((c) => dot(c.c, t.c) > Math.cos(3.2 / n * 1.9))) continue;
      t.city = 5; cities.push(t); if (cities.length >= 4 + Math.round(n * 1.2)) break;
    }
    for (const t of tiles) t.h = !t.land ? 1 : t.terrain === "hill" ? 1.05 : t.terrain === "ice" ? 1.02 : 1.025;
    return { n, seed, tiles };
  }

  window.Globe = { build, geometry, rng, noise3 };
})();
