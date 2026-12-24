/*
MODULE: endchart.js
ROLE: Part (of the game page)
PURPOSE: The end-of-game charts in the win banner: four small line charts (Resources, Army supply, Hexes held, Cities)
         with one line per side in its colour, turn by turn through the whole game, plus a legend. Pointing at (or
         tapping) a chart shows a line across all four charts at that turn and every side's numbers there.
INPUT: EndChart.draw(container element, game) — uses game.history ([{turn, v: {seat: [resources, supply, hexes, cities]}}],
       filled by Turns.record), game.order and Rules.NAMES.
OUTPUT: window.EndChart = {draw}; fills the container with the legend, the four SVG charts and the hover read-out.
DEPENDENCIES: rules.js (window.Rules.NAMES), style.css (.ec-* styles, --p1..--p4 seat colours).
*/
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const MEASURES = ["Resources", "Army supply", "Hexes held", "Cities"];
  const W = 320, H = 150, L = 34, RT = 10, T = 10, B = 22;   // chart size and margins (SVG units)

  function el(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  // A "nice" top for the y axis and 3-4 gridline steps.
  function niceMax(m) {
    if (m <= 4) return 4;
    const step = Math.pow(10, Math.floor(Math.log10(m)));
    for (const f of [1, 2, 2.5, 5, 10]) if (f * step * 4 >= m) return f * step * 4;
    return m;
  }

  function draw(box, g) {
    const N = window.Rules.NAMES, hist = (g.history || []).filter((h) => h && h.v);
    box.innerHTML = "";
    if (hist.length < 2) { box.innerHTML = '<p class="ec-none">Not enough turns played for a chart.</p>'; return; }
    const seats = g.order.slice();
    const turns = hist.map((h) => h.turn), t0 = turns[0], t1 = turns[turns.length - 1];
    const x = (t) => L + (W - L - RT) * (t1 === t0 ? 0 : (t - t0) / (t1 - t0));

    // Legend: each side's colour and name (the winner marked).
    const legend = document.createElement("div");
    legend.className = "ec-legend";
    legend.innerHTML = seats.map((p) => `<span><i class="ec-key p${p}"></i>${N[p]}${g.winner === p ? " 🏆" : ""}</span>`).join("");
    box.appendChild(legend);

    const grid = document.createElement("div");
    grid.className = "ec-grid";
    box.appendChild(grid);
    const read = document.createElement("div");
    read.className = "ec-read";
    read.textContent = "Point at a chart to see every side's numbers on that turn.";
    box.appendChild(read);

    const cursors = [];
    MEASURES.forEach((name, m) => {
      const card = document.createElement("div");
      card.className = "ec-card";
      card.innerHTML = `<div class="ec-title">${name}</div>`;
      grid.appendChild(card);
      const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, class: "ec-svg", role: "img", "aria-label": `${name} per side by turn` }, card);
      let max = 0;
      for (const h of hist) for (const p of seats) if (h.v[p]) max = Math.max(max, h.v[p][m]);
      const top = niceMax(max), y = (v) => T + (H - T - B) * (1 - v / top);
      // Recessive grid and axis labels.
      for (let i = 0; i <= 4; i++) {
        const v = top * i / 4, yy = y(v);
        el("line", { x1: L, x2: W - RT, y1: yy, y2: yy, class: i ? "ec-gridline" : "ec-axis" }, svg);
        el("text", { x: L - 5, y: yy + 3.5, class: "ec-tick", "text-anchor": "end" }, svg).textContent = Math.round(v * 10) / 10;
      }
      const tickTurns = [t0, Math.round((t0 + t1) / 2), t1].filter((t, i, a) => a.indexOf(t) === i);
      for (const t of tickTurns) el("text", { x: x(t), y: H - 6, class: "ec-tick", "text-anchor": t === t0 ? "start" : t === t1 ? "end" : "middle" }, svg).textContent = `turn ${t}`;
      // One 2px line per side, in its colour.
      for (const p of seats) {
        const pts = hist.filter((h) => h.v[p]).map((h) => `${x(h.turn).toFixed(1)},${y(h.v[p][m]).toFixed(1)}`);
        if (pts.length) el("polyline", { points: pts.join(" "), class: `ec-line p${p}` }, svg);
      }
      const cur = el("line", { x1: 0, x2: 0, y1: T, y2: H - B, class: "ec-cursor", visibility: "hidden" }, svg);
      cursors.push(cur);
      // Hover / tap anywhere on the chart (a target bigger than the lines).
      const hit = el("rect", { x: L, y: T, width: W - L - RT, height: H - T - B, class: "ec-hit" }, svg);
      const at = (e) => {
        const r = svg.getBoundingClientRect(), sx = (e.clientX - r.left) * W / r.width;
        let best = hist[0];
        for (const h of hist) if (Math.abs(x(h.turn) - sx) < Math.abs(x(best.turn) - sx)) best = h;
        show(best);
      };
      hit.addEventListener("pointermove", at);
      hit.addEventListener("pointerdown", at);
      hit.addEventListener("pointerleave", () => show(null));
    });

    function show(h) {
      for (const c of cursors) {
        if (!h) { c.setAttribute("visibility", "hidden"); continue; }
        c.setAttribute("x1", x(h.turn)); c.setAttribute("x2", x(h.turn)); c.setAttribute("visibility", "visible");
      }
      if (!h) { read.textContent = "Point at a chart to see every side's numbers on that turn."; return; }
      read.innerHTML = `<b>Turn ${h.turn}</b> ` + seats.filter((p) => h.v[p]).map((p) => {
        const [res, sup, hex, cit] = h.v[p];
        return `<span><i class="ec-key p${p}"></i>${N[p]}: ${res} resources · ${sup} army supply · ${hex} hexes · ${cit} cities</span>`;
      }).join("");
    }
  }

  window.EndChart = { draw };
})();
