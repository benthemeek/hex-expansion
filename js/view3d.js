/*
MODULE: view3d.js
ROLE: Part (of index.html)
PURPOSE: The "3D" map view: shows the same game as real 3D pieces you can turn, tilt and zoom. The flat map is still kept up to date underneath (hidden), so clicks, the hex menu, shields, dice and costs are the same ones, and you can switch at any time. Flat maps only: globes and Simple graphics use the classic view.
INPUT: Every Board.draw / overlay / spent / fx / setSimple call (wrapped here); Motion.watch (moves to show); mouse, touch and wheel on the 3D picture (drag = move, right drag or two fingers = turn, wheel or pinch = zoom); the buttons #view3dbtn (Menu) and #view3dq (beside Fit).
OUTPUT: <canvas id="view3d"> and <svg id="marks3d"> in #boardwrap; "in3d" on <body>; localStorage "mapView" ("3d" / "classic"); window.View3D = {on(), rect(key) -> where a hex is on screen, stats()}. While on, Camera's view, centerOn, panPx and zoomAt act on the 3D view.
DEPENDENCIES: loaded after board.js, camera.js, motion.js, minimap.js and hexmenu.js, before game.js. Loads lib/three.min.js, lib/OrbitControls.js, models3d.js and land3d.js the first time 3D is switched on. CSS in depth.css.
*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id), B = window.Board, C = window.Camera, H = window.Hex, R = window.Rules;
  const FILES = ["lib/three.min.js", "lib/OrbitControls.js", "models3d.js", "land3d.js"], VER = "201", svg = $("board"), wrap = svg.parentNode;
  let want = false, last = null, over = null, V = null, loading = false, failed = "", was = false;
  try { want = localStorage.getItem("mapView") === "3d"; } catch (_) { /* no storage: classic */ }
  const fits = () => !!last && !last.g.map.globe && !B.isSimple();
  const on = () => want && !!V && !failed && fits();

  function label() {
    const txt = failed ? "Map view: 3D not available" : `Map view: ${want ? "3D" : "Classic"}` + (want && last && !fits() ? " (not on this map)" : "");
    $("view3dbtn").querySelector(".lbl").textContent = txt; $("view3dbtn").classList.toggle("off", !want); $("view3dbtn").title = failed;
    $("view3dq").textContent = loading ? "…" : want ? "Classic" : "3D"; $("view3dq").title = failed || (want ? "Back to the classic map" : "See the map in 3D");
    $("view3dq").hidden = !!failed || !!last && !fits();
  }
  function load(i) {
    if (i >= FILES.length) {
      loading = false;
      try { V = make(window.THREE); } catch (e) { console.warn("3D view:", e); failed = "This browser can't show 3D. Turn on hardware acceleration in its settings, or use another device."; }
      show(); return;
    }
    const s = document.createElement("script"); s.src = `js/${FILES[i]}?v=${VER}`; s.dataset.cfasync = "false";
    s.onload = () => load(i + 1); s.onerror = () => { loading = false; failed = "The 3D files didn't load. Reload the page to try again."; show(); };
    document.head.appendChild(s);
  }
  function show() {
    if (want && !V && !loading && !failed) { loading = true; load(0); }
    const now = on();
    document.body.classList.toggle("in3d", now); if (window.Anim && window.Anim.shadowsFor) window.Anim.shadowsFor(now);
    if (now) { V.draw(last.g, last.o); V.marks(over); V.wake(); }
    if (now !== was) { was = now; if (window.HexMenu) window.HexMenu.place(); if (last && !last.g.map.globe) window.Minimap.frame(C.view()); }
    label();
  }
  function flip() {
    want = !want; try { localStorage.setItem("mapView", want ? "3d" : "classic"); } catch (_) { /* this visit only */ }
    show(); if (want && V) V.hint();
  }
  $("view3dbtn").addEventListener("click", flip); $("view3dq").addEventListener("click", flip);

  // The same calls that draw the flat map also feed the 3D one.
  const flat = Object.assign({}, B), flatCam = Object.assign({}, C);
  B.draw = (s, g, o) => { const first = !last || last.g.map.globe !== g.map.globe; last = { g, o }; flat.draw(s, g, o); if (on() !== was || (want && !V) || first) show(); else if (on()) V.draw(g, o); };
  B.overlay = (s, g, o) => { flat.overlay(s, g, o); over = o; if (on()) V.marks(o); };
  B.spent = (...a) => { flat.spent(...a); if (on()) V.floating(a[1], svg.querySelector(":scope > .spent:last-of-type") || svg.lastElementChild); };
  B.fx = (s, lost) => { flat.fx(s, lost); if (on()) { const l = svg.lastElementChild; lost.forEach((f, i) => { if (l.children[i]) V.floating(f.key, l.children[i]); }); } };
  B.setSimple = (v) => { flat.setSimple(v); if (last) show(); };
  C.view = () => (on() ? V.box() : flatCam.view());
  C.centerOn = (x, y) => (on() ? V.center(x, y) : flatCam.centerOn(x, y));
  C.panPx = (x, y) => (on() ? V.pan(x, y || 0) : flatCam.panPx(x, y));
  C.zoomAt = (f, x, y) => (on() ? V.zoom(f) : flatCam.zoomAt(f, x, y));
  for (const [id, f] of [["zoomin", 1.35], ["zoomout", 1 / 1.35], ["zoomfit", 0]])
    $(id).addEventListener("click", (e) => { if (!on()) return; e.stopImmediatePropagation(); if (f) V.zoom(f, true); else V.whole(); });

  function make(THREE) {
    const NS = "http://www.w3.org/2000/svg", canvas = document.createElement("canvas"); canvas.id = "view3d"; canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "3D map. Drag to move, right-drag to turn, wheel to zoom.");
    const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    wrap.insertBefore(canvas, svg.nextSibling);
    const top = document.createElementNS(NS, "svg"); top.id = "marks3d"; top.setAttribute("aria-hidden", "true"); wrap.insertBefore(top, canvas.nextSibling);
    const tip = document.createElement("div"); tip.id = "tip3d"; tip.textContent = "Drag to move · right-drag (or two fingers) to turn · wheel to zoom"; tip.hidden = true; wrap.appendChild(tip);
    gl.setPixelRatio(Math.min(devicePixelRatio, 2)); gl.outputEncoding = THREE.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap; gl.shadowMap.autoUpdate = false;
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.5, 500), ctl = new THREE.OrbitControls(cam, canvas);
    ctl.enableDamping = true; ctl.dampingFactor = 0.14; ctl.maxPolarAngle = 1.38; ctl.minDistance = 5; ctl.maxDistance = 140; ctl.screenSpacePanning = false;
    ctl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; ctl.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    const sky = new THREE.HemisphereLight("#ffffff", "#7fb0a0", 0.5), sun = new THREE.DirectionalLight("#fff1d6", 0.74);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sky, sun, sun.target);
    const M = window.Models3D(THREE), L = window.Land3D(THREE, scene), calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let tiles = new Map(), game = "", half = [10, 10], dirty = 3, glide = null, landSig = "", landTimer = 0, hops = [], awake = false, hintDone = false, shown = [];
    const kick = () => { dirty = Math.max(dirty, 3); wake(); };

    // ---- The pieces: one list per solid shape, drawn in a single go. Only hexes that changed are built again. ----
    const bags = {};
    for (const k in M.shapes) bags[k] = { mesh: null, room: 0 };
    function fill() {
      const count = {}; for (const k in bags) count[k] = 0;
      for (const t of tiles.values()) for (const p of t.parts) count[p.kind]++;
      for (const k in bags) {
        const b = bags[k], n = count[k];
        if (n > b.room) {
          if (b.mesh) { scene.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.dispose(); }
          b.room = Math.ceil(n * 1.25) + 16;
          const geo = M.shapes[k].clone(); geo.setAttribute("aMove", new THREE.InstancedBufferAttribute(new Float32Array(b.room * 4), 4));
          b.mesh = new THREE.InstancedMesh(geo, M.material, b.room); b.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(b.room * 3), 3);
          b.mesh.castShadow = b.mesh.receiveShadow = true; b.mesh.frustumCulled = false; scene.add(b.mesh);
        }
        if (b.mesh) { b.mesh.count = n; b.mesh.visible = n > 0; } b.n = 0;
      }
      for (const t of tiles.values()) for (const p of t.parts) {
        const b = bags[p.kind], i = p.i = b.n++; b.mesh.instanceMatrix.array.set(p.m, i * 16); b.mesh.instanceColor.array.set(p.c, i * 3); b.mesh.geometry.attributes.aMove.array.set(p.v, i * 4);
      }
      for (const k in bags) if (bags[k].mesh) { const m = bags[k].mesh; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.aMove.needsUpdate = true; }
      gl.shadowMap.needsUpdate = true;
    }

    function draw(g, o) {
      const id = `${g.seed}/${g.scenario || ""}/${g.map.list.length}/${g.startedAt}`, fresh = id !== game;
      if (fresh) { tiles = new Map(); game = id; hops = []; clearTimeout(landTimer); landSig = ""; }
      let changed = false;
      for (const t of g.map.list) {
        const v = o.view(t), seat = R.isSeat(v.owner), p = H.toPixel(t, 1);
        const d = { x: p.x, z: p.y, s: v.state[0], l: !!v.land, o: v.owner || 0, t: v.terrain === "plain" ? "" : v.terrain, u: v.building || "", f: !!v.building && !v.ready, c: !!v.city, g: !!v.city && !!t.home,
          a: v.army && v.land ? v.owner : 0, b: v.army && !v.land ? v.ship : 0, n: seat && !v.supplied, d: v.state === "visible" && v.owner === R.WILD && !!(o.starving && o.starving.has(t.key)) };
        const sig = Object.values(d).join("|"), old = tiles.get(t.key);
        if (old && old.sig === sig) { old.t = t; continue; }
        changed = true; tiles.set(t.key, { key: t.key, t, d, sig, y: M.high(d), parts: M.tile(d), edge: H.neighbours(g.map, t).length < 6 });
      }
      if (fresh) {
        half = [1, 1]; for (const e of tiles.values()) { half[0] = Math.max(half[0], Math.abs(e.d.x) + 1); half[1] = Math.max(half[1], Math.abs(e.d.z) + 1); }
        const r = Math.hypot(...half) + 2, S = sun.shadow.camera; Object.assign(S, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 4 }); S.updateProjectionMatrix();
        sun.position.set(-16, 27, 13).multiplyScalar(half[0] / 14); size(); opening();
      }
      if (changed) fill();
      const sig = id + [...tiles.values()].filter((e) => e.edge && e.d.s !== "h").map((e) => e.key).join(" ");
      if (sig !== landSig) {
        const run = () => { landSig = sig; L.paint([...tiles.values()].map((e) => e.d), g.scenario && window.SCENARIOS && window.SCENARIOS[g.scenario] ? window.SCENARIOS[g.scenario].grid || null : null, half); gl.shadowMap.needsUpdate = true; kick(); };
        clearTimeout(landTimer); if (fresh) run(); else landTimer = setTimeout(run, 500);
      }
      kick();
    }

    // ---- Armies hop in from next door, ships sail, buildings rise (told by motion.js). ----
    if (window.Motion) window.Motion.watch = (key, cls, from) => { if (on() && !calm.matches) hops.push({ key, cls, from, t0: 0 }); };
    function hopping(now) {
      if (!hops.length) return false;
      hops = hops.filter((h) => {
        const e = tiles.get(h.key), f = h.from && tiles.get(h.from); if (!e || h.cls === "mv-lift") return false;
        if (!h.t0) h.t0 = now;
        const k = Math.min(1, (now - h.t0) / (h.cls === "mv-sail" ? 850 : 650)), s = k * k * (3 - 2 * k), what = h.cls === "mv-build" ? "build" : "army";
        let dx = 0, dy = 0, dz = 0;
        if (what === "build") dy = -0.9 * (1 - s);
        else if (f) { dx = (f.d.x - e.d.x) * (1 - s); dz = (f.d.z - e.d.z) * (1 - s); dy = (f.y - e.y) * (1 - s) + (h.cls === "mv-sail" ? 0 : Math.sin(Math.PI * k) * 1.15); }
        else dy = (1 - s) * 2.2;
        for (const p of e.parts) if (p.w === what) { const m = bags[p.kind].mesh, a = m.instanceMatrix.array, i = p.i * 16; a[i + 12] = p.m[12] + dx; a[i + 13] = p.m[13] + dy; a[i + 14] = p.m[14] + dz; m.instanceMatrix.needsUpdate = true; }
        return k < 1;
      });
      gl.shadowMap.needsUpdate = true; return true;
    }

    // ---- Rings on the ground, and the flat map's own markers (shields, names, dice, costs) standing over their hexes. ----
    const rings = [], ringGeo = new THREE.RingGeometry(0.78, 0.97, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2);
    function ring(i, key, color) {
      const e = tiles.get(key); if (!e) return i;
      const m = rings[i] || (rings[i] = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.95 })), scene.add(rings[i]), rings[i]);
      m.renderOrder = 9; m.material.color.set(color); m.position.set(e.d.x, e.y + 0.1, e.d.z); m.visible = true; return i + 1;
    }
    const MARKS = ".shield, .shield-n, .skull, .skull-n, .cutmark, .moat-n, .citylabel";
    function stand(key, nodes, cls) {
      const e = tiles.get(key); if (!e || !nodes.length) return null;
      const f = B.at(e.t), lift = spotLift(e), w = document.createElementNS(NS, "g"), inner = document.createElementNS(NS, "g");
      inner.setAttribute("transform", `translate(${-f.x} ${-(f.y - lift)})`); for (const n of nodes) inner.appendChild(n.cloneNode(true));
      w.setAttribute("class", "m3 " + (cls || "")); w.appendChild(inner); return { w, e };
    }
    // How far the flat map raises this hex: read from its picture, so the copied markers sit in the same place.
    function spotLift(e) { const q = svg.querySelector(`#base > [data-key="${e.key}"] > .top`), f = B.at(e.t); if (!q) return 0; const ys = q.getAttribute("points").split(" ").map((s) => +s.split(",")[1]); return f.y - (Math.min(...ys) + Math.max(...ys)) / 2; }
    function marks(o) {
      let i = 0; const opt = o && o.option;
      if (opt && opt.info) { for (const t of opt.info.attackers) i = ring(i, t.key, "#ffd166"); for (const t of opt.info.helpers) i = ring(i, t.key, "#ff4d3d"); }
      if (o && o.hover) i = ring(i, o.hover.key, opt && opt.ok ? "#fff03a" : "#ffffff");
      for (; i < rings.length; i++) rings[i].visible = false;
      const keep = [...top.querySelectorAll(".m3-float")]; top.textContent = ""; shown = shown.filter((s) => keep.includes(s.w));
      for (const grp of svg.querySelectorAll("#base > .hex")) { const n = grp.querySelectorAll(MARKS); if (n.length) { const s = stand(grp.dataset.key, n); if (s) { shown.push(s); top.appendChild(s.w); } } }
      const g = last.g, r = g.lastRoll, roll = svg.querySelector("#over > .roll"); if (r && roll) { const s = stand(r.key, [roll]); if (s) { shown.push(s); top.appendChild(s.w); } }
      if (o && o.hover) { const n = svg.querySelectorAll("#over > .amounts, #over > .mdie, #over > .mdie-pip, #over > .mdie-more"), s = stand(o.hover.key, n); if (s) { shown.push(s); top.appendChild(s.w); } }
      const names = svg.querySelectorAll(".maplabel"); (g.map.labels || []).filter((l) => g.map.tiles.get(l.key)).forEach((l, n) => { const s = names[n] && stand(l.key, [names[n]]); if (s) { shown.push(s); top.prepend(s.w); } });
      for (const w of keep) top.appendChild(w);
      kick();
    }
    function floating(key, node) { const s = node && stand(key, [node], "m3-float"); if (!s) return; shown.push(s); top.appendChild(s.w); setTimeout(() => { s.w.remove(); shown = shown.filter((q) => q !== s); }, 1700); kick(); }
    const v3 = new THREE.Vector3();
    function project(x, y, z) { v3.set(x, y, z).project(cam); return { x: (v3.x + 1) / 2 * canvas.clientWidth, y: (1 - v3.y) / 2 * canvas.clientHeight, far: v3.z > 1 }; }
    const pxPerHex = (e) => canvas.clientHeight / 2 / Math.tan(cam.fov * Math.PI / 360) / Math.max(1, cam.position.distanceTo(v3.set(e.d.x, e.y, e.d.z)));
    function follow() {
      const f = B.at(last.g.map.list[0]).s;
      for (const s of shown) {
        const p = project(s.e.d.x, s.e.y + 0.1, s.e.d.z), k = Math.max(0.55, Math.min(2.4, pxPerHex(s.e) / f)), off = p.far || p.x < -60 || p.y < -60 || p.x > canvas.clientWidth + 60 || p.y > canvas.clientHeight + 60;
        if (off) s.w.setAttribute("display", "none"); else { s.w.removeAttribute("display"); s.w.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${k.toFixed(3)})`); }
      }
    }
    function rect(key) {
      const e = tiles.get(key); if (!e) return null;
      cam.updateMatrixWorld(); const b = canvas.getBoundingClientRect(), p = project(e.d.x, e.y, e.d.z), w = pxPerHex(e) * Math.sqrt(3), h = w * 0.9;
      if (p.far) return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
      return { left: b.left + p.x - w / 2, right: b.left + p.x + w / 2, top: b.top + p.y - h / 2, bottom: b.top + p.y + h / 2, width: w, height: h };
    }

    // ---- Moving the view ----
    const reach = () => Math.max(half[0] * 2.25 / cam.aspect, half[1] * 1.75) / 2 / Math.tan(cam.fov * Math.PI / 360) * 1.06;
    function go(pos, aim, snap) { glide = [pos, aim]; if (snap || calm.matches) { cam.position.copy(pos); ctl.target.copy(aim); glide = null; } kick(); }
    function whole(snap) { const d = reach(); ctl.maxDistance = d * 1.6; go(new THREE.Vector3(0, d * 0.72, d * 0.72 + 1), new THREE.Vector3(0, 0, half[1] * 0.1), snap === true); }
    // A new game opens looking at your own capital if most of the map is still under cloud, else at the whole map.
    function opening() {
      whole(true); const all = [...tiles.values()], home = all.find((e) => e.d.g && e.d.s === "v" && e.d.o === (last.o.viewer || e.d.o));
      if (!home || all.filter((e) => e.d.s === "h").length < all.length * 0.5) return;
      const d = Math.min(reach(), 15), x = home.d.x * 0.85, z = home.d.z * 0.85; go(new THREE.Vector3(x, d * 0.72, z + d * 0.72), new THREE.Vector3(x, 0, z), true);
    }
    function zoom(f, smooth) { const to = glide ? glide[1] : ctl.target, from = glide ? glide[0] : cam.position, d = from.clone().sub(to); d.setLength(Math.min(ctl.maxDistance, Math.max(ctl.minDistance, d.length() / f))); go(to.clone().add(d), to.clone(), !smooth); cam.updateMatrixWorld(); }
    function shift(dx, dz, snap) { const m = new THREE.Vector3(dx, 0, dz); go(cam.position.clone().add(m), ctl.target.clone().add(m), snap); cam.updateMatrixWorld(); }
    function pan(px, py) {
      const a = ground(canvas.clientWidth / 2, canvas.clientHeight / 2), b = ground(canvas.clientWidth / 2 + px, canvas.clientHeight / 2 + py);
      if (a && b) shift(a.x - b.x, a.z - b.z, true);
    }
    const center = (x, y) => { const s = B.at(last.g.map.list[0]).s; shift(x / s - ctl.target.x, y / s / B.TILT - ctl.target.z, false); };
    const ray = new THREE.Raycaster(), aim = (px, py) => { cam.updateMatrixWorld(); ray.setFromCamera({ x: px / canvas.clientWidth * 2 - 1, y: 1 - py / canvas.clientHeight * 2 }, cam); return ray.ray; };
    function level(r, y) { const k = (y - r.origin.y) / r.direction.y; return k > 0 ? { x: r.origin.x + r.direction.x * k, z: r.origin.z + r.direction.z * k, k } : null; }
    const ground = (px, py) => level(aim(px, py), 0);
    function box() {                                         // what the view covers, as a box on the flat map (for the mini map)
      const W = canvas.clientWidth, h = canvas.clientHeight, s = B.at(last.g.map.list[0]).s, far = half[0] + half[1], c = [[0, h * 0.06], [W, h * 0.06], [W, h], [0, h]].map(([x, y]) => ground(x, y) || { x: x ? far : -far, z: -far });
      const cut = (v, m) => Math.max(-m, Math.min(m, v)), x = c.map((p) => cut(p.x, half[0] + 1)), z = c.map((p) => cut(p.z, half[1] + 1)), x0 = Math.min(...x), z0 = Math.min(...z);
      return [x0 * s, z0 * s * B.TILT, (Math.max(...x) - x0) * s, (Math.max(...z) - z0) * s * B.TILT];
    }

    // ---- Which hex is under the pointer: the nearest one whose top, wall or standing piece the line of sight meets. ----
    function inHex(dx, dz, r) { dx = Math.abs(dx); dz = Math.abs(dz); return dx <= r * 0.866 && dz <= r - dx * 0.577; }
    function pick(px, py) {
      const r = aim(px, py); let best = null, d = Infinity;
      for (const e of tiles.values()) {
        const tall = e.d.c ? 1 : e.d.u === "tower" ? 1 : e.d.t === "hill" ? 0.6 : e.d.t === "forest" || e.d.b ? 0.5 : e.d.a || e.d.u ? 0.4 : 0;
        for (const [y, size] of [[e.y + 0.05, 1], [e.y - 0.15, 1], [e.y - 0.35, 1], [e.y + tall * 0.5, tall ? 0.5 : 0], [e.y + tall, tall ? 0.34 : 0]]) {
          const p = size && level(r, y); if (p && p.k < d && inHex(p.x - e.d.x, p.z - e.d.z, size)) { d = p.k; best = e; }
        }
      }
      return best;
    }
    let down = null, many = false;
    canvas.addEventListener("pointerdown", (e) => { if (e.isPrimary) { down = [e.clientX, e.clientY, e.button]; many = false; } else many = true; glide = null; kick(); });
    canvas.addEventListener("pointermove", (e) => { if (down && e.isPrimary && Math.hypot(e.clientX - down[0], e.clientY - down[1]) >= (e.pointerType === "mouse" ? 5 : 10)) down[3] = true; });
    canvas.addEventListener("pointercancel", () => { down = null; });
    canvas.addEventListener("pointerup", (e) => {
      if (!e.isPrimary || !down) return;
      const still = !down[3] && !many && down[2] === 0; down = null;
      if (!still) return;
      const b = canvas.getBoundingClientRect(), hit = pick(e.clientX - b.left, e.clientY - b.top);
      C.wasDrag(); ((hit && svg.querySelector(`#base > [data-key="${hit.key}"]`)) || svg).dispatchEvent(new MouseEvent("click", { bubbles: true }));   // the game's own click handling takes it from here
    });
    canvas.addEventListener("wheel", () => { glide = null; kick(); }, { passive: true });
    canvas.addEventListener("keydown", (e) => {
      const k = e.key, s = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target));
      if (k === "ArrowLeft") s.theta -= 0.15; else if (k === "ArrowRight") s.theta += 0.15; else if (k === "ArrowUp") s.phi = Math.max(0.05, s.phi - 0.1); else if (k === "ArrowDown") s.phi = Math.min(1.38, s.phi + 0.1); else return;
      e.preventDefault(); go(new THREE.Vector3().setFromSpherical(s).add(ctl.target), ctl.target.clone(), false);
    });
    let told = 0;
    ctl.addEventListener("change", () => kick());
    function size() { const w = svg.clientWidth || wrap.clientWidth, h = svg.clientHeight || wrap.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); canvas.style.height = top.style.height = h + "px"; cam.aspect = w / h; cam.updateProjectionMatrix(); kick(); }
    new ResizeObserver(size).observe(wrap);

    // ---- Drawing: full speed while something is moved, 30 times a second for waving flags, not at all when nothing moves. ----
    let prev = 0, frames = 0, since = 0, fps = 0, cost = 0; const eye = new THREE.Vector3();
    function wake() { if (!awake) { awake = true; requestAnimationFrame(frame); } }
    function frame(t) {
      if (!on() || document.hidden) { awake = false; return; }
      requestAnimationFrame(frame);
      if (glide) { cam.position.lerp(glide[0], 0.16); ctl.target.lerp(glide[1], 0.16); if (cam.position.distanceTo(glide[0]) < 0.02) glide = null; dirty = 3; }
      const c = ctl.target, x = Math.max(-half[0], Math.min(half[0], c.x)), z = Math.max(-half[1], Math.min(half[1], c.z)); if (x !== c.x || z !== c.z) { cam.position.x += x - c.x; cam.position.z += z - c.z; c.x = x; c.z = z; }
      ctl.update(); if (hopping(t)) dirty = 3;
      const alive = window.Anim && window.Anim.on() && !calm.matches;
      if (!dirty && !(alive && t - prev > 32)) return;
      if (dirty) dirty--; prev = t; if (alive) M.clock.value = t / 1000 % 1000;
      const shade = !document.body.classList.contains("no-shadows"); if (sun.castShadow !== shade) { sun.castShadow = shade; gl.shadowMap.needsUpdate = true; }
      const t0 = performance.now(); gl.render(scene, cam); cost += (performance.now() - t0 - cost) * 0.1;
      if (eye.distanceToSquared(cam.position) > 1e-7 || dirty) { follow(); if (t - told > 60 || !dirty) { told = t; eye.copy(cam.position); if (window.HexMenu) window.HexMenu.place(); window.Minimap.frame(box()); } }
      frames++; if (t - since > 1000) { fps = Math.round(frames * 1000 / (t - since)); frames = 0; since = t; }
    }
    document.addEventListener("visibilitychange", kick);
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); failed = "The 3D picture stopped. Reload the page to start it again."; show(); });
    function hint() { if (hintDone) return; hintDone = true; tip.hidden = false; setTimeout(() => { tip.hidden = true; }, 7000); }
    return { draw, marks, floating, rect, box, center, pan, zoom, whole, hint, wake: kick, size, stats: () => ({ fps, cost: +cost.toFixed(1), pieces: Object.values(bags).reduce((a, b) => a + (b.n || 0), 0), pick, project: (k) => rect(k), hops: hops.length, cam, tiles }) };
  }
  window.View3D = { on, rect: (key) => (on() ? V.rect(key) : null), stats: () => V && V.stats() };
  label();
})();
