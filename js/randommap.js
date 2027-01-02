/*
MODULE: randommap.js
ROLE: Library (used by hexgrid.js makeMap when the layout is "random")
PURPOSE: Makes a flat map with no symmetry: the map is split into four quarters (one per seat) and each quarter gets the
         same amounts of water, hills, forest, ruins, home cities, wild cities and starting farms, but in its own random
         places. Fair in totals, different in shape.
INPUT: RandomMap.make(seed, opts {radius, cities, wild, custom}) (custom: New game > Map options {water, hills, forests (shares), ruins, farms}; null = usual amounts) — the same size options hexgrid.js makeMap gets.
OUTPUT: window.RandomMap = {make} -> a map {radius, tiles, list, kind: "Random quarters"} in the same form as hexgrid.js
        makes (tiles with land, terrain, owner, city, home, building, body, shore, ...). Seat i+1 starts in quarter i:
        Blue top-left, Red bottom-right, Orange top-right, Purple bottom-left. Lines through the centre stay land.
DEPENDENCIES: hexgrid.js (window.Hex: key, neighbours, distance, rng).
*/
(function () {
  "use strict";
  const H = window.Hex;

  function make(seed, opts) {
    const rand = H.rng(seed * 7919 + 13);
    for (let attempt = 0; attempt < 60; attempt++) {
      const map = build(rand, opts);
      if (map) return map;
    }
    if (opts.custom && opts.custom.water != null) return make(seed, Object.assign({}, opts, { custom: Object.assign({}, opts.custom, { water: null }) }));   // custom water left no room: usual water, all the cities
    return build(rand, Object.assign({}, opts, { wild: 0, cities: Math.max(2, opts.cities - 1) }));
  }

  function build(rand, opts) {
    const area = H.area(opts), R = area.radius, pick = (arr) => arr[Math.floor(rand() * arr.length)];
    const tiles = new Map(), list = [];
    for (const [q, r] of area.spots) {
      const t = { q, r, key: H.key(q, r), land: true, terrain: "plain", owner: 0, city: false, army: 0,
        cut: 0, supplied: false, hits: 0, fresh: 0, body: -1, shore: [], building: null, ready: false, home: false };
      tiles.set(t.key, t);
      list.push(t);
    }
    const map = { radius: R, rect: !!opts.wide, tiles, list, kind: "Random quarters" };
    const nb = (t) => H.neighbours(map, t);
    const xOf = (t) => t.q + t.r / 2;
    // Quarter of a hex, numbered so seat i+1 starts in quarter i (-1 = on a line through the centre).
    const quarterOf = (t) => { const x = xOf(t); return x < 0 && t.r < 0 ? 0 : x > 0 && t.r > 0 ? 1 : x > 0 && t.r < 0 ? 2 : x < 0 && t.r > 0 ? 3 : -1; };
    const Q = [[], [], [], []];
    for (const t of list) { t.quarter = quarterOf(t); if (t.quarter >= 0) Q[t.quarter].push(t); }
    const keep = new Set();                         // island hexes that must stay land

    // The amounts every quarter gets (chosen once, so all four match).
    const size = Q[0].length, C = opts.custom || {};   // custom map: {water, hills, forests (shares of the map), ruins, farms}
    const waterHexes = Math.round(size * (C.water != null ? C.water : 0.14 + rand() * 0.14));
    const lakes = 2 + Math.floor(rand() * 3);
    const island = rand() < 0.6;
    const hillHexes = Math.round(size * (C.hills != null ? C.hills : 0.04 + rand() * 0.03));
    const forestHexes = Math.round(size * (C.forests != null ? C.forests : 0.05 + rand() * 0.04));

    const near2 = (t) => { const out = []; for (let a = -2; a <= 2; a++) for (let b = Math.max(-2, -a - 2); b <= Math.min(2, 2 - a); b++) { const x = tiles.get(H.key(t.q + a, t.r + b)); if (x) out.push(x); } return out; };   // all hexes up to 2 steps away
    // Islands: a small piece of land in open water, with a wild city on it (one per quarter, or none).
    const islandCities = [];
    const styled = window.WaterStyles && C.waterStyle && C.waterStyle !== "mixed";
    if (styled) map.kind = { lakes: "Random quarters, lakes", rivers: "Random quarters, rivers", seas: "Random quarters, seas and islands" }[C.waterStyle];
    if (island && !styled) {
      for (const part of Q) {
        const spots = part.filter((t) => near2(t).every((x) => x.quarter === t.quarter) && area.edge(t) >= 3);
        if (!spots.length) return null;
        const c = pick(spots);
        for (const t of list) if (H.distance(t, c) <= 2) t.land = false;
        for (const t of [c].concat(nb(c).slice(0, 2))) { t.land = true; keep.add(t.key); }
        islandCities.push(c);
      }
    }

    // A water style (waterstyles.js): each quarter shaped on its own, to the same amount of water.
    if (styled) Q.forEach((part, qi) => window.WaterStyles.shape(C.waterStyle, {
      list, rand, nb, zone: (t) => t.quarter === qi, keep: (t) => keep.has(t.key), set: (t, v) => { t.land = v; },
      edgeDist: area.edge, ringWidth: R >= 18 ? 2 : 1,
      target: Math.round(size * (C.water != null ? C.water : window.WaterStyles.share(C.waterStyle))),
      riverEnds: () => { const s = part.filter((t) => area.edge(t) <= 1); return s.length ? [pick(s), (t) => H.distance(t, { q: 0, r: 0 })] : null; },
      wipe: (t) => t.quarter === qi || t.quarter === -1, homeShare: 0.85,
      homeSeeds: () => { const s = part.filter((t) => area.edge(t) >= 3 && H.distance(t, { q: 0, r: 0 }) >= 3); return s.length ? [pick(s)] : []; },
    }));
    // Lakes: blobs grown inside each quarter until it has its share of water.
    for (const part of styled ? [] : Q) {
      let water = part.filter((t) => !t.land).length;
      for (let i = 0; i < lakes && water < waterHexes; i++) {
        const goal = i === lakes - 1 ? waterHexes : water + Math.round((waterHexes - water) / (lakes - i));
        const free = part.filter((t) => t.land && !keep.has(t.key));
        if (!free.length) break;
        const lake = [pick(free)];
        lake[0].land = false; water++;
        let guard = 0;
        while (water < goal && guard++ < 500) {
          const edge = lake.flatMap(nb).filter((n) => n.land && n.quarter === part[0].quarter && !keep.has(n.key));
          if (!edge.length) break;
          const n = pick(edge); n.land = false; lake.push(n); water++;
        }
      }
    }

    // Tiny specks of land (under 3 hexes, not planned islands) become water.
    const seen = new Set();
    for (const s of list) {
      if (!s.land || seen.has(s.key)) continue;
      const part = [s], todo = [s];
      seen.add(s.key);
      while (todo.length) { const t = todo.pop(); for (const n of nb(t)) if (n.land && !seen.has(n.key)) { seen.add(n.key); part.push(n); todo.push(n); } }
      if (part.length < 3 && !part.some((t) => keep.has(t.key))) for (const t of part) t.land = false;
    }

    // Number the water bodies and note which bodies each land hex touches.
    let bodies = 0;
    for (const s of list) {
      if (s.land || s.body >= 0) continue;
      const id = bodies++, todo = [s];
      s.body = id;
      while (todo.length) { const t = todo.pop(); for (const n of nb(t)) if (!n.land && n.body < 0) { n.body = id; todo.push(n); } }
    }
    for (const t of list) if (t.land) t.shore = [...new Set(nb(t).filter((n) => !n.land).map((n) => n.body))];

    // Cities: `count` spots from `pool`, at least `minD` from each other and from every city already placed.
    const cities = [];
    function place(pool, count, minD) {
      const got = [];
      for (let tries = 0; tries < 800 && got.length < count && pool.length; tries++) {
        const c = pick(pool);
        if (cities.concat(got).every((o) => H.distance(o, c) >= minD)) got.push(c);
      }
      return got;
    }
    cities.push(...islandCities);

    // Home cities: the same number in each quarter, away from the centre lines; the first is the gold capital.
    const minD = R >= 13 ? 5 : 4;
    const homes = [];
    for (let i = 0; i < 4; i++) {
      // Close together and joined by the side's own land (Hex.homeCluster); the first is the gold capital.
      const spots = Q[i].filter((t) => t.land && !keep.has(t.key) && Math.abs(xOf(t)) >= 3 && Math.abs(t.r) >= 2);
      const cl = H.homeCluster({ nb, dist: H.distance, rand, n: opts.cities, pool: spots, walk: (t) => t.quarter === i && !keep.has(t.key),
        ok: (c) => cities.every((o) => H.distance(o, c) >= minD - 1) });
      if (!cl) return null;
      const got = cl.cities;
      for (const t of cl.path) t.owner = i + 1;
      got.forEach((c, j) => {
        c.city = true; c.home = j === 0; c.owner = i + 1;
        for (const n of nb(c)) if (n.land && !n.city) n.owner = i + 1;
      });
      cities.push(...got); homes.push(got);
    }

    // Wild cities: the islands plus the same number more in each quarter, and the centre if it is land.
    const wild = islandCities.slice();
    const want = Math.max(0, (opts.wild || 0) - (island ? 1 : 0));
    for (const part of Q) {
      const got = place(part.filter((t) => t.land && !t.owner && !keep.has(t.key)), want, 3);
      if (got.length < want) return null;
      cities.push(...got); wild.push(...got);
    }
    for (const c of wild) c.city = true;
    const centre = tiles.get(H.key(0, 0));
    if (centre.land && !centre.owner && nb(centre).every((n) => !n.city)) { centre.city = true; wild.push(centre); }

    // Landmarks: hill clusters and forest patches until each quarter has its share; one fort ruin per quarter.
    function grow(kind, target, maxLen) {
      for (const part of Q) {
        let have = 0, guard = 0;
        while (have < target && guard++ < 300) {
          let t = pick(part.filter((x) => x.land && !x.city && x.terrain === "plain"));
          if (!t) break;
          for (let s = 0; s < 1 + Math.floor(rand() * maxLen) && have < target; s++) {
            if (t.land && !t.city && t.terrain === "plain" && t.quarter === part[0].quarter) { t.terrain = kind; have++; }
            t = pick(nb(t));
          }
        }
      }
    }
    grow("hill", hillHexes, 3);
    grow("forest", forestHexes, 4);
    for (let i = 0; i < (C.ruins === false ? 0 : 4); i++) {
      const spots = Q[i].filter((t) => t.land && !t.city && !t.owner && t.terrain === "plain" && homes[i].every((c) => H.distance(c, t) >= 3));
      if (!spots.length && styled) continue;                          // a crowded island map: no fort ruin here rather than no map
      if (!spots.length) return null;
      pick(spots).terrain = "ruins";
    }

    // Starting farms (working buildings): one in the fields around each wild city, and around half of the home cities.
    for (const c of C.farms === false ? [] : wild.concat(homes.flatMap((h) => h.filter((_, j) => j % 2 === 0)))) {
      const near = (d) => list.filter((t) => t.land && !t.city && t.terrain === "plain" && !t.building && H.distance(t, c) === d && (c === centre || t.quarter === c.quarter));
      const fields = near(2).length ? near(2) : near(3);              // crowded city: a field one step further out
      if (fields.length) { const f = pick(fields); f.building = "farm"; f.ready = true; }
    }
    const farms = Q.map((part) => part.filter((t) => t.building === "farm").length);
    if (farms.some((n) => n !== farms[0])) return null;               // every quarter must get the same farms: try again
    return map;
  }

  window.RandomMap = { make };
})();
