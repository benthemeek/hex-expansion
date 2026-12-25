/*
MODULE: waterstyles.js
ROLE: Library (used by hexgrid.js, randommap.js and globemap.js for custom maps)
PURPOSE: Shapes the water of a custom map in one of three styles (New game > Map options > Water style):
         lakes  — separate clusters of 6 to 30 water hexes, away from the map's edge and from each other;
         rivers — bands of water 2 to 3 hexes wide winding from the map's edge toward the middle (on a globe: between two
                  far-apart spots), each with a land ford across it so no side is cut off;
         seas   — open water with a large home island in each side's area and smaller islands that don't touch each
                  other (straits between them), until the map has its share of land.
         "mixed" (or none) is not handled here: each map maker keeps its usual water.
INPUT: WaterStyles.shape(style, ctx), ctx = {list, nb(t), rand, zone(t) -> may this call change t, set(t, land) (a mirrored
       map copies the change to every quarter), edgeDist(t) -> steps to the map's edge (Infinity on a globe),
       riverEnds() -> [start hex, goalDist(t)] or null, seas: wipe(t) (may become sea), homeSeeds() -> [hex] where home islands
       grow, homeShare (part of the land in home islands); keep(t) -> must stay land, target: water hexes wanted in the zone}.
OUTPUT: window.WaterStyles = {shape, STYLES, share(style) -> the usual water share for a style}. It changes tiles' land flags.
DEPENDENCIES: none.

*/
(function () {
  "use strict";
  const STYLES = ["mixed", "lakes", "rivers", "seas"];
  const SHARE = { lakes: 0.18, rivers: 0.15, seas: 0.38 };      // water share used when the Water slider is unticked

  function shape(style, ctx) {
    if (!SHARE[style]) return;
    const { list, nb, rand, zone, set, edgeDist } = ctx;
    const pick = (a) => a[Math.floor(rand() * a.length)];
    const byKey = new Map(list.map((t) => [t.key, t]));
    const ford = new Set();                                       // river crossings: stay land
    const keep = (t) => ctx.keep(t) || ford.has(t.key);
    const zoneWater = () => list.filter((t) => zone(t) && !t.land).length;
    const wet = (t, v) => { if (!v && keep(t)) return false; if (t.land === v) return false; set(t, v); return true; };

    // A lake: a compact blob of `size` water hexes grown from a seed; it never touches other water (so it stays its own lake)
    // unless `touch` is set (seas), and keeps `margin` steps from the map's edge.
    function blob(size, margin, touch) {
      const seeds = list.filter((t) => zone(t) && t.land && !keep(t) && edgeDist(t) >= margin
        && (touch || nb(t).every((n) => n.land && nb(n).every((m) => m.land))));
      if (!seeds.length) return 0;
      const mine = new Set(), first = pick(seeds);
      if (!wet(first, false)) return 0;
      mine.add(first.key);
      let grown = 1, guard = 0;
      while (grown < size && guard++ < size * 30) {
        const cand = [];
        for (const k of mine) for (const n of nb(byKey.get(k))) {
          if (!n.land || keep(n) || !zone(n) || edgeDist(n) < margin || cand.includes(n)) continue;
          if (!touch && nb(n).some((m) => !m.land && !mine.has(m.key))) continue;     // would join another body of water
          cand.push(n);
        }
        if (!cand.length) break;
        cand.sort((a, b) => nb(b).filter((m) => mine.has(m.key)).length - nb(a).filter((m) => mine.has(m.key)).length);   // compact: hug the lake
        const n = cand[Math.floor(Math.pow(rand(), 2) * cand.length)];
        if (wet(n, false)) { mine.add(n.key); grown++; }
      }
      return grown;
    }

    // A river: a winding band 2 to 3 hexes wide from `start`, stepping mostly toward lower goalDist, stopping at the goal.
    function river(start, goalDist, withFord, width) {
      const path = [start];
      let t = start, guard = 0;
      while (goalDist(t) > 1 && guard++ < 200) {
        const steps = nb(t).filter((n) => !path.includes(n));
        if (!steps.length) break;
        const closer = steps.filter((n) => goalDist(n) < goalDist(t)), side = steps.filter((n) => goalDist(n) === goalDist(t));
        t = rand() < 0.72 && closer.length ? pick(closer) : side.length && rand() < 0.8 ? pick(side) : pick(closer.length ? closer : steps);
        path.push(t);
      }
      const cells = [];
      path.forEach((p, i) => {
        if (wet(p, false)) cells.push(p);
        const extra = width >= 3 || (width === 2.5 && rand() < 0.5) ? 2 : 1;          // a second (and sometimes third) hex across
        const side = nb(p).filter((n) => n.land && !path.includes(n));
        for (let k = 0; k < extra && side.length; k++) { const n = side.splice(Math.floor(rand() * side.length), 1)[0]; if (wet(n, false)) cells.push(n); }
      });
      if (withFord && path.length > 4) {                                                   // land crossings: everything within 2 steps of a point on the river
        const fords = path.length > 14 ? 2 : 1, mine = new Set(cells.map((c) => c.key));
        for (let f = 0; f < fords; f++) {
          const p = path[Math.floor(path.length * (fords === 1 ? 0.5 : f === 0 ? 0.33 : 0.66))];
          const near = new Set([p.key]);
          for (const x of nb(p)) { near.add(x.key); for (const y of nb(x)) near.add(y.key); }
          for (const k of near) { const x = byKey.get(k); if (mine.has(k) && !x.land) set(x, true); if (mine.has(k) || k === p.key) ford.add(k); }
        }
      }
      return cells.length;
    }

    const target = ctx.target;
    if (style === "lakes") {
      for (let i = 0; i < 60 && zoneWater() < target; i++) {
        const left = target - zoneWater();
        if (left < 4) break;
        blob(Math.max(6, Math.min(30, left, 6 + Math.floor(rand() * 25))), 2, false);
      }
    } else if (style === "rivers") {
      for (let i = 0; i < 6 && zoneWater() < target; i++) {
        const ends = ctx.riverEnds();
        if (!ends) break;
        river(ends[0], ends[1], true, 2.5);
      }
    } else if (style === "seas") {
      // Seas: everything becomes open water, then land is raised: a large home island in each side's area and smaller
      // islands that don't touch each other, until the map has its share of land.
      const wipe = ctx.wipe || zone;
      for (const t of list) if (wipe(t) && !keep(t)) set(t, false);
      const zoneCount = list.filter(zone).length, landWanted = zoneCount - target;
      const land = () => list.filter((t) => zone(t) && t.land).length;
      const raise = (seed, size, margin, mine) => {             // grow an island of `size` land hexes that never touches other land
        if (!mine) { if (!seed || seed.land) return null; mine = new Set([seed.key]); set(seed, true); }
        for (let grown = mine.size === 1 ? 1 : 0, guard = 0; grown < size && guard++ < size * 30;) {
          const cand = [];
          for (const k of mine) for (const n of nb(byKey.get(k))) {
            if (n.land || !zone(n) || edgeDist(n) < margin || cand.includes(n)) continue;
            if (nb(n).some((m) => m.land && !mine.has(m.key))) continue;      // keep a strait between islands
            cand.push(n);
          }
          if (!cand.length) break;
          cand.sort((a, b) => nb(b).filter((m) => mine.has(m.key)).length - nb(a).filter((m) => mine.has(m.key)).length);
          const n = cand[Math.floor(Math.pow(rand(), 2.5) * cand.length)];
          set(n, true); mine.add(n.key); grown++;
        }
        return mine;
      };
      const homes = ctx.homeSeeds ? ctx.homeSeeds() : [];
      const homeIsles = homes.map((h) => raise(h, Math.round(landWanted * (ctx.homeShare || 0.7) / Math.max(1, homes.length)), 2)).filter(Boolean);
      for (let i = 0; i < 80 && land() < landWanted; i++) {
        const spots = list.filter((t) => zone(t) && !t.land && edgeDist(t) >= 2 && nb(t).every((n) => !n.land && nb(n).every((m) => !m.land)));
        if (!spots.length) break;
        raise(pick(spots), Math.min(landWanted - land(), 4 + Math.floor(rand() * 12)), 2);
      }
      // Still short of land (no room for more islands): the home islands grow (right to the coast if they must).
      for (let i = 0; i < 4 && land() < landWanted && homeIsles.length; i++)
        for (const isle of homeIsles) raise(null, Math.ceil((landWanted - land()) / homeIsles.length), i < 2 ? 1 : 0, isle);
    }
  }

  window.WaterStyles = { shape, STYLES, share: (s) => SHARE[s] || 0 };
})();
