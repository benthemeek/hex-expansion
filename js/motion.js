/*
MODULE: motion.js
ROLE: Library (used by board.js on index.html)
PURPOSE: Movement on the flat map in full graphics: an army hops in from a neighbouring hex of its own side when it takes a hex or is placed (it drops in from above if there is none) and lifts off when picked up; ships glide in along their lane; new buildings pop up; a hex that changes hands glows once in its new colour.
INPUT: Motion.note(svg, game, tile, before, after, {spot(key) -> {x, y, e, s}, top(x, y, s, e) -> points}) for each redrawn hex, before and after being what was drawn there ({state, land, owner, army, ship, building, city}); Motion.flush() after a redraw.
OUTPUT: window.Motion = {note, flush, busy() -> true while something is moving, watch (set by view3d.js: called with hex key, kind of move and the hex it came from), snap(view) -> the fields it compares}: short-lived shapes in <g id="moves"> (a light <svg id="movelayer"> over the map, so the map itself is not repainted), removed when they finish; the real picture is hidden meanwhile (class "arriving").
DEPENDENCIES: camera.js (window.Camera.onMove), animations.js (window.Anim.on), icons.js (window.Icons), hexgrid.js (window.Hex), rules.js (window.Rules); keyframes in depth.css.
*/
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", calm = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  const MAX = 8;                                            // more changes than this at once is a new turn or viewer, not a move
  let list = [];
  const snap = (v) => ({ state: v.state, land: v.land, owner: v.owner, army: v.army || 0, ship: v.ship || 0, building: v.building || "", city: !!v.city });

  function note(svg, g, t, a, b, o) { list.push({ svg, g, t, a, b, o }); }

  function layer(svg) {
    let m = document.getElementById("moves");
    if (!m) {
      const top = document.createElementNS(NS, "svg"); top.id = "movelayer"; top.setAttribute("aria-hidden", "true");
      m = document.createElementNS(NS, "g"); m.id = "moves"; top.appendChild(m); svg.parentNode.insertBefore(top, svg.nextSibling);
      window.Camera.onMove((v) => (window.Camera.gliding() && !m.firstChild) || m.setAttribute("transform", `translate(${v.x.toFixed(2)} ${v.y.toFixed(2)}) scale(${v.s.toFixed(5)})`));
    }
    return m;
  }
  // A picture that plays one movement over the map; the one standing on the hex waits out of sight until it is done.
  function play(svg, kind, side, x, y, cls, dx, dy, real) {
    const w = document.createElementNS(NS, "g");
    w.setAttribute("class", "mv held " + cls);              // held at its starting place until the changed map has been drawn
    w.style.setProperty("--dx", dx.toFixed(1) + "px"); w.style.setProperty("--dy", dy.toFixed(1) + "px");
    window.Icons.draw(kind, w, x, y, { side });
    if (real) real.classList.add("arriving");
    const end = () => { w.remove(); if (real) real.classList.remove("arriving"); };
    w.addEventListener("animationend", (e) => { if (e.target === w) end(); });
    setTimeout(end, 1500);                                  // in case the page was hidden and never said it ended
    layer(svg).appendChild(w);
    requestAnimationFrame(() => requestAnimationFrame(() => w.classList.remove("held")));
  }
  const seat = (p) => window.Rules.isSeat(p), tell = (key, cls, from) => { if (window.Motion.watch) window.Motion.watch(key, cls, from ? from.key : null); };   // the 3D view shows the same moves

  // The neighbour an army hops in from: for a new army a castle or barracks next door, else one with an army, else any of its side's.
  function origin(g, t, owner, land, kind, taken) {
    const mine = window.Hex.neighbours(g.map, t).filter((n) => n.owner === owner), home = kind === "army" && !taken && mine.find((n) => n.city || n.building === "barracks");
    return home || mine.find((n) => n.army && !n.land === !land) || mine.find((n) => n.army) || mine[0] || null;
  }

  function flush() {
    const todo = list; list = [];
    if (!todo.length || calm.matches || !window.Anim || !window.Anim.on()) return;
    const moved = todo.filter(({ a, b }) => a.state === "visible" && b.state === "visible" && (a.owner !== b.owner || !a.army !== !b.army || a.building !== b.building));
    if (!moved.length || moved.length > MAX) return;
    for (const { svg, g, t, a, b, o } of moved) {
      const p = o.spot(t.key), grp = svg.querySelector(`#base > [data-key="${t.key}"]`);
      if (!p || !grp) continue;
      const taken = a.owner !== b.owner && seat(b.owner), cx = p.x, cy = p.y - p.e;
      if (taken) {
        const glow = document.createElementNS(NS, "polygon");
        glow.setAttribute("points", o.top(p.x, p.y, p.s, p.e)); glow.setAttribute("class", "claim claim-p" + b.owner);
        glow.addEventListener("animationend", () => glow.remove()); setTimeout(() => glow.remove(), 1500);
        layer(svg).appendChild(glow);
      }
      if (b.army && (!a.army || taken)) {
        const kind = !b.land && b.ship ? "ship" : "army", side = "p" + (b.ship || b.owner), real = grp.querySelector(":scope > .icon-" + kind);
        const m = real && /translate\(([-\d.]+) ([-\d.]+)\)/.exec(real.getAttribute("transform"));
        if (!m) continue;
        const x = +m[1], y = +m[2];
        const from = origin(g, t, b.owner, b.land, kind, taken), q = from && o.spot(from.key);
        tell(t.key, kind === "ship" ? "mv-sail" : "mv-march", q ? from : null);
        if (q) play(svg, kind, side, x, y, kind === "ship" ? "mv-sail" : "mv-march", q.x - cx, q.y - q.e - cy, real);
        else play(svg, kind, side, x, y, "mv-drop", 0, 0, real);
      } else if (a.army && !b.army && a.owner === b.owner && seat(a.owner) && !(g.lastRoll && (g.lastRoll.fell || []).some((f) => f.key === t.key))) {
        play(svg, a.ship && !a.land ? "ship" : "army", "p" + (a.ship || a.owner), cx, cy, "mv-lift", 0, 0, null);
      }
      if (b.building && b.building !== a.building && !b.city) {
        const real = grp.querySelector(":scope > .icon-" + b.building);
        const m = real && /translate\(([-\d.]+) ([-\d.]+)\)/.exec(real.getAttribute("transform"));
        tell(t.key, "mv-build", null);
        if (m) play(svg, b.building, "p" + b.owner, +m[1], +m[2], "mv-build", 0, 0, real);
      }
    }
  }
  window.Motion = { origin, note, flush, snap, busy: () => !!document.querySelector("#moves > .mv") };
})();
