/*
MODULE: camera.js
ROLE: Part (of index.html)
PURPOSE: Zoom and scroll for the map: mouse wheel (or a two-finger pinch on a phone) zooms in and out around the pointer, dragging with the mouse or one finger moves the map, and the +, − and Fit buttons do the same; works by changing the <svg> viewBox once a movement ends; while it lasts, the finished picture is slid and scaled as a whole (a CSS transform), so nothing is redrawn and it stays smooth. On a Globe map dragging turns the ball instead (setSpin).
INPUT: Camera.attach(svg, {zoomIn, zoomOut, fit} buttons); Camera.setWorld([x, y, w, h]) for a new map (shows all of it); Camera.wasDrag() tells a click handler the mouse was dragged, not clicked.
OUTPUT: window.Camera = {attach, setWorld, wasDrag, fit, centerOn(x, y) (move the view there), onChange(f) (f([x, y, w, h]) after every view change), view() -> [x, y, w, h], onMove(f) (f({x, y, s}) with where map point 0,0 is on the board in px and px per map unit, after every change), panPx(dx, dy) (move by screen pixels), zoomAt(f, cx, cy) (zoom by f around a screen point), resetFingers() (forget every finger, e.g. on a new game), setPinch(on), pinchOn()}.
DEPENDENCIES: none.

*/
(function () {
  "use strict";
  const MAX_ZOOM = 6;
  let svg = null, world = [0, 0, 100, 100], vb = [0, 0, 100, 100], drag = null, dragged = false, spinner = null;
  const watchers = [], movers = [];
  let told = 0, gliding = false, still = null, size = null, settle = 0;   // while gliding: the last real viewBox, and the board's place on screen

  const place = (v, w, h) => { const s = Math.min(w / v[2], h / v[3]); return { s, x: (w - v[2] * s) / 2 - v[0] * s, y: (h - v[3] * s) / 2 - v[1] * s }; };
  const rect = () => (gliding ? size : svg.getBoundingClientRect());
  function glide() {                                     // start moving the finished picture
    if (gliding || spinner) return;
    size = svg.getBoundingClientRect(); still = vb.slice(); gliding = true;
    svg.parentNode.classList.add("gliding");
  }
  function land() {                                      // the movement is over: draw it properly, once
    clearTimeout(settle); settle = 0; left = 0;
    if (!gliding) return;
    gliding = false; svg.style.transform = ""; svg.parentNode.classList.remove("gliding");
    apply();
  }

  function apply() {
    // Keep the view within the map (with a little room at the edges).
    const [wx, wy, ww, wh] = world;
    vb[2] = Math.min(ww, Math.max(ww / MAX_ZOOM, vb[2]));
    vb[3] = vb[2] * wh / ww;
    vb[0] = Math.min(wx + ww - vb[2] * 0.5, Math.max(wx - vb[2] * 0.5, vb[0]));
    vb[1] = Math.min(wy + wh - vb[3] * 0.5, Math.max(wy - vb[3] * 0.5, vb[1]));
    if (vb[2] >= ww) { vb[0] = wx; vb[1] = wy; }
    const r = rect(), now = place(vb, r.width, r.height);
    if (gliding) {
      const was = place(still, r.width, r.height), k = now.s / was.s;
      svg.style.transform = `translate(${(now.x - was.x * k).toFixed(2)}px, ${(now.y - was.y * k).toFixed(2)}px) scale(${k.toFixed(5)})`;
    } else svg.setAttribute("viewBox", vb.map((n) => n.toFixed(1)).join(" "));
    for (const f of movers) f(now);
    // The mini map's frame and the hex menu follow 5 times a second during a movement, and exactly when it ends.
    const t = performance.now();
    if (gliding && t - told < 200) return;
    told = t;
    for (const f of watchers) f(vb.slice());
  }

  // Move the view so map point (x, y) is in the middle, keeping the zoom.
  function centerOn(x, y) { vb[0] = x - vb[2] / 2; vb[1] = y - vb[3] / 2; apply(); }
  // Call f([x, y, w, h]) whenever the view changes.
  function onChange(f) { watchers.push(f); }
  function onMove(f) { movers.push(f); if (svg) { const r = rect(); f(place(vb, r.width, r.height)); } }
  const view = () => vb.slice();

  function setWorld(box) { world = box.slice(); fit(); }
  function fit() { vb = world.slice(); apply(); }

  // Map position under a screen point.
  function toMap(cx, cy) {
    const r = rect();
    // The svg keeps its shape (xMidYMid meet): work out the scale and the empty bands.
    const s = Math.min(r.width / vb[2], r.height / vb[3]);
    const ox = (r.width - vb[2] * s) / 2, oy = (r.height - vb[3] * s) / 2;
    return [vb[0] + (cx - r.left - ox) / s, vb[1] + (cy - r.top - oy) / s, s];
  }

  function zoom(f, cx, cy) {
    const r = rect();
    if (cx === undefined) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; }
    const [mx, my] = toMap(cx, cy);
    vb[0] = mx - (mx - vb[0]) / f; vb[1] = my - (my - vb[1]) / f;
    vb[2] /= f; vb[3] /= f;
    apply();
  }

  // Smooth zoom (wheel and + / - buttons): each click adds to what is left to do, and every frame does part of it on the
  // finished picture. The map is drawn sharply again once, a moment after the last click.
  let pinch = null;                                      // two fingers down: how far apart they are
  let left = 0, aimX, aimY, ticking = false, before = 0;
  function smooth(f, cx, cy) {
    if (spinner) { zoom(f, cx, cy); return; }
    glide(); clearTimeout(settle); settle = 0;
    left = Math.max(-2.5, Math.min(2.5, left + Math.log(f))); aimX = cx; aimY = cy;
    if (!ticking) { ticking = true; before = performance.now(); requestAnimationFrame(step); }
  }
  function step(now) {
    const dt = Math.min(50, Math.max(8, now - before)); before = now;
    if (!gliding || !left) { ticking = false; return; }
    const d = Math.abs(left) < 0.004 ? left : left * (1 - Math.exp(-dt / 65)), was = vb[2];
    zoom(Math.exp(d), aimX, aimY); left -= d;
    if (Math.abs(vb[2] - was) < 1e-6) left = 0;           // as far in or out as it goes
    if (left) { requestAnimationFrame(step); return; }
    ticking = false; settle = setTimeout(() => { if (!drag && !pinch) land(); }, 280);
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
    svg.addEventListener("wheel", (e) => { e.preventDefault(); const d = e.deltaY * (e.deltaMode ? 33 : 1); if (d) smooth(Math.exp(-Math.max(-100, Math.min(100, d)) * 0.00182), e.clientX, e.clientY); }, { passive: false });
    // Mouse, pen and fingers all arrive as pointer events. One pointer drags; two fingers pinch to zoom.
    const fingers = new Map();
    pinch = null;
    const startDrag = (e) => { drag = { x: e.clientX, y: e.clientY, vx: vb[0], vy: vb[1], s: toMap(e.clientX, e.clientY)[2] }; };
    svg.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      // A "primary" pointer starts a fresh touch: no other finger can still be down, so forget any finger whose lift
      // the phone never reported (iPhone Safari sometimes drops it). Otherwise that ghost finger makes every later
      // touch look like a pinch, and taps stop selecting hexes.
      if (e.isPrimary) { fingers.clear(); pinch = null; left = 0; }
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
        glide();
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
      glide();
      vb[0] = drag.vx - dx / drag.s; vb[1] = drag.vy - dy / drag.s;
      apply();
    });
    const lift = (e) => {
      fingers.delete(e.pointerId);
      if (pinch && fingers.size < 2) pinch = null;
      if (fingers.size === 1) { const [f] = [...fingers.values()]; startDrag({ clientX: f.x, clientY: f.y }); }   // one finger left: carry on dragging
      else { drag = null; svg.classList.remove("dragging"); land(); }
    };
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    svg.addEventListener("lostpointercapture", lift);
    // Leaving the page (app switch, notification, lock screen) or the touch ending outside the page: drop all fingers.
    const reset = () => { fingers.clear(); pinch = null; drag = null; svg.classList.remove("dragging"); land(); };
    window.addEventListener("blur", reset);
    document.addEventListener("visibilitychange", reset);
    window.addEventListener("touchend", (e) => { if (e.touches.length === 0) reset(); }, { passive: true });
    window.addEventListener("touchcancel", reset, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => { if (!gliding) apply(); }).observe(svg.parentNode);   // window resized, or the side panel hidden or shown
    else window.addEventListener("resize", () => { land(); apply(); });
    resetFingers = reset;                                         // also called when a new game starts
    if (buttons.zoomIn) buttons.zoomIn.addEventListener("click", () => smooth(1.4));
    if (buttons.zoomOut) buttons.zoomOut.addEventListener("click", () => smooth(1 / 1.4));
    if (buttons.fit) buttons.fit.addEventListener("click", () => { land(); fit(); });
  }

  // True once after a drag, so the click that ends a drag doesn't also act on a hex.
  function wasDrag() { const d = dragged; dragged = false; return d; }

  // Globe maps: f(dx, dy) is called with each drag movement (map units) instead of moving the view; null for flat maps.
  function setSpin(f) { spinner = f || null; }

  window.Camera = { onMove, gliding: () => gliding, attach, setWorld, wasDrag, fit, centerOn, onChange, view, setSpin, panPx, zoomAt, resetFingers: () => resetFingers(), setPinch, pinchOn: () => !noPinch };
})();
