/*
MODULE: hexgrid.js
ROLE: Library (used by fog.js, rules.js, ai.js and game.js on index.html)
PURPOSE: Hex-map maths and map making: axial coordinates, neighbours, distance, pixel positions, water bodies and coasts, and a seeded random map (hex-shaped, with four-way symmetry so every seat gets the same ground) with lakes and islands or an inland sea, landmarks (hills, forests, fort ruins), starting farms, each seat's home cities and starting land, and wild cities.
INPUT: Hex.makeMap(seed, {radius, cities, wild}); seed is a whole number (same seed = same map); cities = home cities per seat; wild = wild cities per quarter of the map.
OUTPUT: window.Hex = {key, neighbours, distance, toPixel, rng, makeMap, coastBodies, harbourBodies}. A map is {radius, globe (ball size, Globe shape only: see globemap.js), kind ("Lakes and islands"|"Inland sea"), tiles: Map key->tile, list: [tile]}; tile = {q, r, key, land, terrain ("plain"|"hill"|"forest"|"ruins"), owner (0 none, 1-4 the seats Blue/Red/Orange/Purple; rules.js gives the rest to the wild, 5), city, army (0/1), cut, supplied, hits, fresh (0, or turns a new landing may survive), body (water: its body id), shore (land: ids of water bodies it touches), building (null|"farm"|"barracks"|"harbour"|"tower"), ready, home (true for each seat's gold capital)}. Cities with owner 0 are the wild cities. coastBodies(map, p) = harbourBodies(map, p) = Set of water-body ids p's working harbours touch (the rules no longer use it to cross water: attacks from the water need a supplied sea lane, see ships.js).
DEPENDENCIES: none (plain browser JavaScript).

*/
(function () {
  "use strict";
  const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const key = (q, r) => q + "," + r;

  // On a globe (tiles with gn, gi) distances and neighbours come from the ball's shape (globe-geo.js).
  function distance(a, b) {
    if (a.gn && b.gn !== undefined) return window.Globe.geometry(a.gn).dist(a.gi, b.gi);
    const dq = a.q - b.q, dr = a.r - b.r;
    return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2;
  }

  function neighbours(map, t) {
    if (t.gn) return window.Globe.geometry(t.gn).nb[t.gi].map((i) => map.list[i]);
    const out = [];
    for (const [dq, dr] of DIRS) {
      const n = map.tiles.get(key(t.q + dq, t.r + dr));
      if (n) out.push(n);
    }
    return out;
  }

  // Pointy-top hexes: centre of a tile in pixels for a given hex size (centre-to-corner).
  function toPixel(t, size) {
    return { x: size * Math.sqrt(3) * (t.q + t.r / 2), y: size * 1.5 * t.r };
  }

  // Small seeded random-number generator (mulberry32): returns numbers 0..1.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Water bodies p's working harbours touch: the only way to cross water (cities on the shore can't).
  function harbourBodies(map, p) {
    const out = new Set();
    for (const t of map.list) if (t.owner === p && t.building === "harbour" && t.ready) for (const b of t.shore) out.add(b);
    return out;
  }
  const coastBodies = harbourBodies;   // kept under the old name: what p can cross

  function makeMap(seed, opts) {
    if (opts.globe) return window.GlobeMap.make(seed, opts);      // the Globe map shape (globemap.js)
    if (opts.layout === "random" && window.RandomMap) return window.RandomMap.make(seed, opts);   // random quarters, no symmetry (randommap.js)
    const rand = rng(seed);
    const lakes = rand() < 0.5;                     // map type is chosen once, so failed tries don't favour one type
    for (let attempt = 0; attempt < 60; attempt++) {
      const map = buildMap(rand, opts, lakes);
      if (map) return map;
    }
    return buildMap(rand, Object.assign({}, opts, { wild: 0, cities: Math.max(2, opts.cities - 1) }), false);
  }

  // The map has four-way symmetry: the top-left quarter is made, then copied to the other three
  // (turned half a circle, mirrored left-right, mirrored top-bottom). Seat i+1 starts in copy i:
  // Blue top-left, Red bottom-right, Orange top-right, Purple bottom-left.
  function buildMap(rand, opts, lakesMap) {
    const R = opts.radius;
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];
    const tiles = new Map(), list = [];
    for (let q = -R; q <= R; q++) {
      for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
        const t = { q, r, key: key(q, r), land: true, terrain: "plain", owner: 0, city: false, army: 0,
          cut: 0, supplied: false, hits: 0, fresh: 0, body: -1, shore: [], building: null, ready: false, home: false };
        tiles.set(t.key, t);
        list.push(t);
      }
    }
    const map = { radius: R, tiles, list, kind: "" };
    const images = (t) => [t, tiles.get(key(-t.q, -t.r)), tiles.get(key(-t.q - t.r, t.r)), tiles.get(key(t.q + t.r, -t.r))];
    const all = (t, f) => { for (const x of new Set(images(t))) f(x); };
    const xOf = (t) => t.q + t.r / 2;                // left (-) to right (+)
    const quarter = (t) => xOf(t) < 0 && t.r < 0;    // the top-left quarter, copied to the others
    const keep = new Set();                           // island hexes that must stay land
    const islandCities = [];

    function lake(len) {
      let t = pick(list);
      for (let s = 0; s < len; s++) {
        if (!keep.has(t.key)) all(t, (x) => { x.land = false; });
        t = pick(neighbours(map, t));
      }
    }

    const scale = R / 9;
    if (lakesMap) {
      // Lakes and islands: several large lakes, and an island with an empty city in each quarter.
      map.kind = "Lakes and islands";
      const lakes = Math.round((3 + Math.floor(rand() * 3)) * scale);
      for (let i = 0; i < lakes; i++) lake(Math.round((3 + Math.floor(rand() * 6)) * scale));
      const spots = list.filter((t) => quarter(t) && xOf(t) <= -3 && t.r <= -3 && distance(t, { q: 0, r: 0 }) <= R - 3);
      if (!spots.length) return null;
      const c = pick(spots);
      for (const t of list.filter((x) => distance(x, c) <= 2)) all(t, (x) => { x.land = false; });
      for (const t of [c].concat(neighbours(map, c).slice(0, 2))) all(t, (x) => { x.land = true; keep.add(x.key); });
      islandCities.push(c);
    } else {
      // Inland sea: water down the middle, land bridges at the top and bottom, small islands in it.
      map.kind = "Inland sea";
      for (const t of list) if (Math.abs(xOf(t)) <= 2 && Math.abs(t.r) <= R - 3) t.land = false;
      const lakes = Math.round((1 + Math.floor(rand() * 3)) * scale);
      for (let i = 0; i < lakes; i++) lake(Math.round((2 + Math.floor(rand() * 4)) * scale));
      const spots = list.filter((t) => xOf(t) === -1 && t.r <= -2 && t.r >= -(R - 5));
      if (!spots.length) return null;
      const c = pick(spots);
      for (const t of [c].concat(neighbours(map, c).filter((n) => xOf(n) < 0 && n.r < 0).slice(0, 1))) all(t, (x) => { x.land = true; keep.add(x.key); });
      islandCities.push(c);
    }

    // Tiny specks of land (under 3 hexes, not planned islands) become water.
    const seenLand = new Set();
    for (const s of list) {
      if (!s.land || seenLand.has(s.key)) continue;
      const part = [s], todo = [s];
      seenLand.add(s.key);
      while (todo.length) {
        const t = todo.pop();
        for (const n of neighbours(map, t)) if (n.land && !seenLand.has(n.key)) { seenLand.add(n.key); part.push(n); todo.push(n); }
      }
      if (part.length < 3 && !part.some((t) => keep.has(t.key))) for (const t of part) t.land = false;
    }

    // Number the water bodies and note which bodies each land hex touches.
    let bodies = 0;
    for (const s of list) {
      if (s.land || s.body >= 0) continue;
      const id = bodies++, todo = [s];
      s.body = id;
      while (todo.length) {
        const t = todo.pop();
        for (const n of neighbours(map, t)) if (!n.land && n.body < 0) { n.body = id; todo.push(n); }
      }
    }
    for (const t of list) {
      if (t.land) t.shore = [...new Set(neighbours(map, t).filter((n) => !n.land).map((n) => n.body))];
    }

    // Place `count` cities from `pool`, at least `minD` apart from each other and from `others` (and all their copies).
    function place(pool, count, minD, others) {
      const got = [];
      for (let tries = 0; tries < 800 && got.length < count && pool.length; tries++) {
        const c = pick(pool);
        const near = got.concat(others).flatMap(images);
        if (near.every((o) => distance(o, c) >= minD) && images(c).slice(1).every((o) => distance(o, c) >= minD)) got.push(c);
      }
      return got;
    }

    // Home cities in the top-left quarter, copied to each seat. The first is each seat's gold capital.
    const minD = R >= 13 ? 5 : 4;
    const homeSpots = list.filter((t) => t.land && !keep.has(t.key) && quarter(t) && xOf(t) <= -3 && t.r <= -2);
    const homes = place(homeSpots, opts.cities, minD, islandCities);
    if (homes.length < opts.cities) return null;
    for (const c of homes) {
      images(c).forEach((x, i) => {
        x.city = true; x.home = c === homes[0]; x.owner = i + 1;
        for (const n of neighbours(map, x)) if (n.land && !n.city) n.owner = i + 1;
      });
    }

    // Wild cities (owned by the wild side): the islands, the centre if it is land, and more in each quarter.
    const wildSpots = list.filter((t) => t.land && !t.owner && !keep.has(t.key) && quarter(t));
    const want = Math.max(0, (opts.wild || 0) - islandCities.length);
    const extra = place(wildSpots, want, 3, homes.concat(islandCities));
    const wild = islandCities.concat(extra);
    for (const c of wild) all(c, (x) => { x.city = true; });
    const centre = tiles.get(key(0, 0));
    if (centre.land && !centre.owner && neighbours(map, centre).every((n) => !n.city)) { centre.city = true; wild.push(centre); }

    // Landmarks, copied to each quarter: hill clusters (natural fortresses), forest patches (block sight), fort ruins.
    const plainLand = () => list.filter((t) => t.land && !t.city && quarter(t) && t.terrain === "plain");
    function patch(kind, count, maxLen) {
      for (let i = 0; i < count; i++) {
        let t = pick(plainLand());
        for (let s = 0; s < 1 + Math.floor(rand() * maxLen); s++) {
          if (t.land && !t.city && t.terrain === "plain") all(t, (x) => { x.terrain = kind; });
          t = pick(neighbours(map, t));
        }
      }
    }
    patch("hill", Math.round((2 + Math.floor(rand() * 2)) * scale), 3);
    patch("forest", Math.round((2 + Math.floor(rand() * 2)) * scale), 4);
    const allHomes = homes.flatMap(images);
    const ruinSpots = list.filter((t) => t.land && !t.city && !t.owner && t.terrain === "plain" && quarter(t)
      && allHomes.every((c) => distance(c, t) >= 3));
    if (!ruinSpots.length) return null;
    all(pick(ruinSpots), (x) => { x.terrain = "ruins"; });

    // Starting farms (working buildings): one in the fields around each wild city, and around half of the home cities.
    for (const c of wild.concat(homes.filter((_, i) => i % 2 === 0))) {
      const fields = list.filter((t) => t.land && !t.city && t.terrain === "plain" && !t.building && distance(t, c) === 2 && (c === centre || quarter(t)));
      if (fields.length) all(pick(fields), (x) => { x.building = "farm"; x.ready = true; });
    }
    return map;
  }

  window.Hex = { key, neighbours, distance, toPixel, rng, makeMap, coastBodies, harbourBodies };
})();
