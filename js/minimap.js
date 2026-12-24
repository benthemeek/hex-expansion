/*
MODULE: minimap.js
ROLE: Library (used by game.js on index.html)
PURPOSE: The small whole-map key at the top of the side panel: every hex the viewer has explored as a tiny flat tile (unexplored ones dark, ones out of sight now slightly dimmed, as last seen), coloured by who owns it (Blue, Red, Orange, Purple; the wild and no-man's land green, water dark), with the cities the viewer knows of as dots (the gold capitals gold) and a white frame showing the part of the map the big board is showing. Clicking it moves the big board there. On a Globe map it is a flat world map instead (longitude across, latitude up); a click turns the ball to show that spot.
INPUT: Minimap.attach(svg) once; Minimap.draw(game, {view(tile) -> Fog view}) after each move; Minimap.frame([x, y, w, h]) when the big board's view changes.
OUTPUT: window.Minimap = {attach, draw, frame}: fills the given <svg>.
DEPENDENCIES: board.js (window.Board: worldBox, at, TILT), camera.js (window.Camera: centerOn), rules.js (window.Rules), loaded first; colours from style.css.

*/
(function () {
  "use strict";
  const SVG = "http://www.w3.org/2000/svg";
  let svg = null, frameRect = null, box = [0, 0, 100, 100], globe = false;

  function el(tag, attrs, parent) {
    const e = document.createElementNS(SVG, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  // A flat hex on the tilted map, slightly larger than its cell so the tiles touch.
  function hex(x, y, s) {
    const T = window.Board.TILT, out = [];
    for (let i = 0; i < 6; i++) {
      const a = Math.PI / 180 * (60 * i - 30);
      out.push((x + s * Math.cos(a)).toFixed(1) + "," + (y + s * Math.sin(a) * T).toFixed(1));
    }
    return out.join(" ");
  }

  // Map point under a click on the mini map.
  function toMap(e) {
    const r = svg.getBoundingClientRect();
    const s = Math.min(r.width / box[2], r.height / box[3]);
    const ox = (r.width - box[2] * s) / 2, oy = (r.height - box[3] * s) / 2;
    return [box[0] + (e.clientX - r.left - ox) / s, box[1] + (e.clientY - r.top - oy) / s];
  }

  function attach(el0) {
    svg = el0;
    svg.addEventListener("click", (e) => { const [x, y] = toMap(e);
      if (globe) window.GlobeBoard.faceDir(window.GlobeBoard.fromMini(x, y));      // a globe: turn the ball to show that spot
      else window.Camera.centerOn(x, y); });
  }

  function draw(g, o) {
    const R = window.Rules, B = window.Board;
    globe = !!g.map.globe;
    if (globe) return drawGlobe(g, o, R);
    box = B.worldBox(g);
    svg.setAttribute("viewBox", box.map((n) => n.toFixed(1)).join(" "));
    svg.textContent = "";
    const tiles = el("g", {}, svg), marks = el("g", {}, svg);
    for (const t of g.map.list) {
      const { x, y, s } = B.at(t), v = o.view(t);
      // Only what the viewer has explored: unexplored hexes stay dark; remembered ones show what was last seen.
      const cls = v.state === "hidden" ? "mm-fog" : !v.land ? (R.isSeat(v.owner) ? `mm-water mm-lane mm-p${v.owner}` : "mm-water") : R.isSeat(v.owner) ? `mm-p${v.owner}` : v.owner === R.WILD ? "mm-wild" : "mm-open";
      el("polygon", { points: hex(x, y, s + 1), class: cls + (v.state === "memory" ? " mm-old" : "") }, tiles);
      if (v.state !== "hidden" && v.city) el("circle", { cx: x, cy: y, r: s * 0.55, class: "mm-city" + (t.home ? " mm-home" : "") }, marks);
    }
    frameRect = el("rect", { class: "mm-frame", x: box[0], y: box[1], width: box[2], height: box[3] }, svg);
    frame(window.Camera.view());
  }

  // A globe as a flat world map (longitude across, latitude up), only what the viewer has explored.
  function drawGlobe(g, o, R) {
    box = window.GlobeBoard.miniBox;
    svg.setAttribute("viewBox", box.join(" "));
    svg.textContent = ""; frameRect = null;
    el("rect", { x: box[0], y: box[1], width: box[2], height: box[3], class: "mm-fog" }, svg);
    const tiles = el("g", {}, svg), marks = el("g", {}, svg);
    for (const t of g.map.list) {
      const v = o.view(t);
      if (v.state === "hidden") continue;
      const { x, y, w, h } = window.GlobeBoard.mini(g, t);
      const cls = !v.land ? (R.isSeat(v.owner) ? `mm-water mm-lane mm-p${v.owner}` : "mm-water") : R.isSeat(v.owner) ? `mm-p${v.owner}` : v.owner === R.WILD ? "mm-wild" : "mm-open";
      for (const dx of [0, x - w / 2 < box[0] ? 400 : x + w / 2 > box[0] + box[2] ? -400 : null]) if (dx !== null)
        el("rect", { x: x + dx - w / 2 - 0.5, y: y - h / 2 - 0.5, width: w + 1, height: h + 1, class: cls + (v.state === "memory" ? " mm-old" : "") }, tiles);
      if (v.city) el("circle", { cx: x, cy: y, r: h * 0.5, class: "mm-city" + (t.home ? " mm-home" : "") }, marks);
    }
  }

  // Outline the part of the map the big board is showing.
  function frame(vb) {
    if (!frameRect) return;
    const full = vb[2] >= box[2] - 1;
    frameRect.setAttribute("visibility", full ? "hidden" : "visible");
    ["x", "y", "width", "height"].forEach((k, i) => frameRect.setAttribute(k, vb[i].toFixed(1)));
  }

  window.Minimap = { attach, draw, frame };
})();
