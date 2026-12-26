/*
MODULE: camera.js
ROLE: Part (of index.html)
PURPOSE: Zoom and scroll for the map: mouse wheel (or a two-finger pinch on a phone) zooms in and out around the pointer, dragging with the mouse or one finger moves the map, and the +, − and Fit buttons do the same; works by changing the <svg> viewBox, so the map is never redrawn for it. On a Globe map dragging turns the ball instead (setSpin).
INPUT: Camera.attach(svg, {zoomIn, zoomOut, fit} buttons); Camera.setWorld([x, y, w, h]) for a new map (shows all of it); Camera.wasDrag() tells a click handler the mouse was dragged, not clicked.
OUTPUT: window.Camera = {attach, setWorld, wasDrag, fit, centerOn(x, y) (move the view there), onChange(f) (f([x, y, w, h]) after every view change), view() -> [x, y, w, h], panPx(dx, dy) (move by screen pixels), zoomAt(f, cx, cy) (zoom by f around a screen point), resetFingers() (forget every finger, e.g. on a new game), setPinch(on), pinchOn()}.
DEPENDENCIES: none.

*/
(function () {
  "use strict";
  const MAX_ZOOM = 6;
  let svg = null, world = [0, 0, 100, 100], vb = [0, 0, 100, 100], drag = null, dragged = false, spinner = null;
  const watchers = [];

  function apply() {
    // Keep the view within the map (with a little room at the edges).
    const [wx, wy, ww, wh] = world;
    vb[2] = Math.min(ww, Math.max(ww / MAX_ZOOM, vb[2]));
    vb[3] = vb[2] * wh / ww;
    vb[0] = Math.min(wx + ww - vb[2] * 0.5, Math.max(wx - vb[2] * 0.5, vb[0]));
    vb[1] = Math.min(wy + wh - vb[3] * 0.5, Math.max(wy - vb[3] * 0.5, vb[1]));
    if (vb[2] >= ww) { vb[0] = wx; vb[1] = wy; }
    svg.setAttribute("viewBox", vb.map((n) => n.toFixed(1)).join(" "));
    for (const f of watchers) f(vb.slice());
  }

  // Move the view so map point (x, y) is in the middle, keeping the zoom.
  function centerOn(x, y) { vb[0] = x - vb[2] / 2; vb[1] = y - vb[3] / 2; apply(); }
  // Call f([x, y, w, h]) whenever the view changes.
  function onChange(f) { watchers.push(f); }
  const view = () => vb.slice();

  function setWorld(box) { world = box.slice(); fit(); }
  function fit() { vb = world.slice(); apply(); }

  // Map position under a screen point.
  function toMap(cx, cy) {
    const r = svg.getBoundingClientRect();
    // The svg keeps its shape (xMidYMid meet): work out the scale and the empty bands.
    const s = Math.min(r.width / vb[2], r.height / vb[3]);
    const ox = (r.width - vb[2] * s) / 2, oy = (r.height - vb[3] * s) / 2;
    return [vb[0] + (cx - r.left - ox) / s, vb[1] + (cy - r.top - oy) / s, s];
  }

  function zoom(f, cx, cy) {
    const r = svg.getBoundingClientRect();
    if (cx === undefined) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    const [mx, my] = toMap(cx, cy);
    vb[0] = mx - (mx - vb[0]) / f; vb[1] = my - (my - vb[1]) / f;
    vb[2] /= f; vb[3] /= f;
    apply();
  }

  // Move the view by screen pixels (positive dx moves the map's content to the right).
  function panPx(dx, dy) { const s = toMap(0, 0)[2]; vb[0] -= dx / s; vb[1] -= (dy || 0) / s; apply(); }
  // Zoom by factor f (below 1 = out) around screen point (cx, cy).
  function zoomAt(f, cx, cy) { zoom(f, cx, cy); }

  let resetFingers = () => {};
  // Pinch zoom can be switched off from the Menu (kept between visits); then extra fingers are ignored and only
  // the + / - buttons and the mouse wheel zoom.
  let noPinch = false;
  try { noPinch = localStorage.getItem("noPinch") === "1"; } catch (e) {}
  function setPinch(on) { noPinch = !on; try { localStorage.setItem("noPinch", noPinch ? "1" : "0"); } catch (e) {} resetFingers(); }
  function attach(el, buttons) {
    svg = el;
    svg.addEventListener("wheel", (e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY); }, { passive: false });
    // Mouse, pen and fingers all arrive as pointer events. One pointer drags; two fingers pinch to zoom.
    const fingers = new Map();
    let pinch = null;
    const startDrag = (e) => { drag = { x: e.clientX, y: e.clientY, vx: vb[0], vy: vb[1], s: toMap(e.clientX, e.clientY)[2] }; };
    svg.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // A "primary" pointer starts a fresh touch: no other finger can still be down, so forget any finger whose lift
      // the phone never reported (iPhone Safari sometimes drops it). Otherwise that ghost finger makes every later
      // touch look like a pinch, and taps stop selecting hexes.
      if (e.isPrimary) { fingers.clear(); pinch = null; }
      if (noPinch && fingers.size >= 1) return;                   // pinch zoom switched off: ignore extra fingers
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (fingers.size === 2) {                                   // second finger down: switch from dragging to pinching
        const [a, b] = [...fingers.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; drag = null; dragged = true;
        return;
      }
      if (fingers.size === 1) { startDrag(e); dragged = false; }
    });
    window.addEventListener("pointermove", (e) => {
      if (fingers.has(e.pointerId)) fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && fingers.size >= 2) {
        const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        zoom(d / pinch.d, (a.x + b.x) / 2, (a.y + b.y) / 2); pinch.d = d;
        return;
      }
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!dragged && Math.hypot(dx, dy) < (e.pointerType === "mouse" ? 5 : 10)) return;   // small wobbles still count as a click (a tap)
      dragged = true;
      svg.classList.add("dragging");
      if (spinner) { spinner((e.clientX - (drag.lx ?? drag.x)) / drag.s, (e.clientY - (drag.ly ?? drag.y)) / drag.s); drag.lx = e.clientX; drag.ly = e.clientY; return; }   // a globe: dragging turns it
      vb[0] = drag.vx - dx / drag.s; vb[1] = drag.vy - dy / drag.s;
      apply();
    });
    const lift = (e) => {
      fingers.delete(e.pointerId);
      if (pinch && fingers.size < 2) pinch = null;
      if (fingers.size === 1) { const [f] = [...fingers.values()]; startDrag({ clientX: f.x, clientY: f.y }); }   // one finger left: carry on dragging
      else { drag = null; svg.classList.remove("dragging"); }
    };
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    svg.addEventListener("lostpointercapture", lift);
    // Leaving the page (app switch, notification, lock screen) or the touch ending outside the page: drop all fingers.
    const reset = () => { fingers.clear(); pinch = null; drag = null; svg.classList.remove("dragging"); };
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("touchend", (e) => { if (e.touches.length === 0) reset(); }, { passive: true });
    window.addEventListener("touchcancel", reset, { passive: true });
    resetFingers = reset;                                         // also called when a new game starts
    if (buttons.zoomIn) buttons.zoomIn.addEventListener("click", () => zoom(1.4));
    if (buttons.zoomOut) buttons.zoomOut.addEventListener("click", () => zoom(1 / 1.4));
    if (buttons.fit) buttons.fit.addEventListener("click", fit);
  }

  // True once after a drag, so the click that ends a drag doesn't also act on a hex.
  function wasDrag() { const d = dragged; dragged = false; return d; }

  // Globe maps: f(dx, dy) is called with each drag movement (map units) instead of moving the view; null for flat maps.
  function setSpin(f) { spinner = f || null; }

  window.Camera = { attach, setWorld, wasDrag, fit, centerOn, onChange, view, setSpin, panPx, zoomAt, resetFingers: () => resetFingers(), setPinch, pinchOn: () => !noPinch };
})();
