/*
MODULE: randommap.js
ROLE: Library (used by hexgrid.js makeMap when the layout is "random")
PURPOSE: Makes a flat map with no symmetry: the map is split into four quarters (one per seat) and each quarter gets the
         same amounts of water, hills, forest, ruins, home cities, wild cities and starting farms, but in its own random
         places. Fair in totals, different in shape.
INPUT: RandomMap.make(seed, opts {radius, cities, wild}) — the same size options hexgrid.js makeMap gets.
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
    return build(rand, Object.assign({}, opts, { wild: 0, cities: Math.max(2, opts.cities - 1) }));
  }

  function build(rand, opts) {
    const R = opts.radius, pick = (arr) => arr[Math.floor(rand() * arr.length)];
    const tiles = new Map(), list = [];
    for (let q = -R; q <= R; q++) {
      for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
        const t = { q, r, key: H.key(q, r), land: true, terrain: "plain", owner: 0, city: false, army: 0,
          cut: 0, supplied: false, hits: 0, fresh: 0, body: -1, shore: [], building: null, ready: false, home: false };
        tiles.set(t.key, t);
        list.push(t);
      }
    }
    const map = { radius: R, tiles, list, kind: "Random quarters" };
    const nb = (t) => H.neighbours(map, t);
    const xOf = (t) => t.q + t.r / 2;
    // Quarter of a hex, numbered so seat i+1 starts in quarter i (-1 = on a line through the centre).
    const quarterOf = (t) => { const x = xOf(t); return x < 0 && t.r < 0 ? 0 : x > 0 && t.r > 0 ? 1 : x > 0 && t.r < 0 ? 2 : x < 0 && t.r > 0 ? 3 : -1; };
    const Q = [[], [], [], []];
    for (const t of list) { t.quarter = quarterOf(t); if (t.quarter >= 0) Q[t.quarter].push(t); }
    const keep = new Set();                         // island hexes that must stay land

    // The amounts every quarter gets (chosen once, so all four match).
    const size = Q[0].length;
    const waterHexes = Math.round(size * (0.14 + rand() * 0.14));
    const lakes = 2 + Math.floor(rand() * 3);
    const island = rand() < 0.6;
    const hillHexes = Math.round(size * (0.04 + rand() * 0.03));
    const forestHexes = Math.round(size * (0.05 + rand() * 0.04));

    // Islands: a small piece of land in open water, with a wild city on it (one per quarter, or none).
    const islandCities = [];
    if (island) {
      for (const part of Q) {
        const spots = part.filter((t) => list.every((x) => H.distance(x, t) > 2 || x.quarter === t.quarter) && H.distance(t, { q: 0, r: 0 }) <= R - 3);
        if (!spots.length) return null;
        const c = pick(spots);
        for (const t of list) if (H.distance(t, c) <= 2) t.land = false;
        for (const t of [c].concat(nb(c).slice(0, 2))) { t.land = true; keep.add(t.key); }
        islandCities.push(c);
      }
    }

    // Lakes: blobs grown inside each quarter until it has its share of water.
    for (const part of Q) {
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
      const spots = Q[i].filter((t) => t.land && !keep.has(t.key) && Math.abs(xOf(t)) >= 3 && Math.abs(t.r) >= 2);
      const got = place(spots, opts.cities, minD);
      if (got.length < opts.cities) return null;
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
    for (let i = 0; i < 4; i++) {
      const spots = Q[i].filter((t) => t.land && !t.city && !t.owner && t.terrain === "plain" && homes[i].every((c) => H.distance(c, t) >= 3));
      if (!spots.length) return null;
      pick(spots).terrain = "ruins";
    }

    // Starting farms (working buildings): one in the fields around each wild city, and around half of the home cities.
    for (const c of wild.concat(homes.flatMap((h) => h.filter((_, j) => j % 2 === 0)))) {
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
