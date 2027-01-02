/*
MODULE: view3d.js
ROLE: Part (of index.html)
PURPOSE: The "3D" map view: shows the same game as real 3D pieces you can turn, tilt and zoom. The flat map is still kept up to date underneath (hidden), so clicks, the hex menu, shields, dice and costs are the same ones, and you can switch at any time. Flat maps and globes (ball3d.js); Simple graphics uses the classic view.
INPUT: Every Board.draw / overlay / spent / fx / setSimple call (wrapped here); Motion.watch (moves to show); mouse, touch and wheel on the 3D picture (flat maps: drag = move, right drag or two fingers = turn; globes: drag = turn the world; wheel or pinch = zoom); the buttons #view3dbtn (Menu) and #viewpick (View: 3D, Classic, Simple, beside Fit).
OUTPUT: <canvas id="view3d"> and <svg id="marks3d"> in #boardwrap; "in3d" on <body>; localStorage "mapView" ("3d" / "classic"); window.View3D = {on(), rect(key) -> where a hex is on screen, stats()}. While on, Camera's view, centerOn, panPx and zoomAt act on the 3D view.
DEPENDENCIES: frontier.js (window.Frontier); loaded after board.js, camera.js, motion.js, minimap.js and hexmenu.js, before game.js. Loads lib/three.min.js, lib/OrbitControls.js, models3d.js, land3d.js and ball3d.js the first time 3D is switched on. CSS in depth.css.
*/
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id), B = window.Board, C = window.Camera, H = window.Hex, R = window.Rules;
  const FILES = ["lib/three.min.js", "lib/OrbitControls.js", "models3d.js", "land3d.js", "ball3d.js"], VER = "210", svg = $("board"), wrap = svg.parentNode;
  let want = false, last = null, over = null, V = null, loading = false, failed = "", was = false;
  try { want = localStorage.getItem("mapView") === "3d"; } catch (_) { /* no storage: classic */ }
  const views = [...document.querySelectorAll("#viewpick button")], TIPS = { "3d": "Real 3D: turn, tilt and zoom the map", classic: "The classic drawn map", simple: "Flat and plain: fastest, for slow devices" };
  const fits = () => !!last && !B.isSimple();
  const on = () => want && !!V && !failed && fits();

  function label() {
    const txt = failed ? "Map view: 3D not available" : `Map view: ${want ? "3D" : "Classic"}` + (want && last && !fits() ? " (not with Simple graphics)" : "");
    $("view3dbtn").querySelector(".lbl").textContent = txt; $("view3dbtn").classList.toggle("off", !want); $("view3dbtn").title = failed;
    const now = B.isSimple() ? "simple" : want && !failed ? "3d" : "classic";      // the View buttons: the one in use is lit
    for (const b of views) { const sel = b.dataset.view === now; b.classList.toggle("now", sel); b.setAttribute("aria-pressed", sel); b.title = TIPS[b.dataset.view]; }
    if (failed) { views[0].disabled = true; views[0].title = failed; }
    views[0].classList.toggle("wait", loading);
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
    if (now !== was) { was = now; if (!now && V && last && last.g.map.globe) V.leave(); if (window.HexMenu) window.HexMenu.place(); if (last && !last.g.map.globe) window.Minimap.frame(C.view()); }
    label();
  }
  function flip() {
    want = !want; try { localStorage.setItem("mapView", want ? "3d" : "classic"); } catch (_) { /* this visit only */ }
    show(); if (want && V) V.hint();
  }
  $("view3dbtn").addEventListener("click", flip);
  // The View buttons on the map: 3D, Classic or Simple (Simple graphics is game.js's own switch in the Menu).
  function choose(mode) {
    if (mode !== "simple" && want !== (mode === "3d")) flip();
    if (B.isSimple() !== (mode === "simple")) $("simplegfx").click();
    label();
  }
  for (const b of views) b.addEventListener("click", (e) => { e.stopPropagation(); choose(b.dataset.view); });

  // Turning the classic globe (a new player's turn, a click on the mini map) turns the 3D one too.
  const GB = window.GlobeBoard, flatBall = { face: GB.face, faceDir: GB.faceDir };
  GB.face = (g, p) => { flatBall.face(g, p); if (on()) V.faceSeat(p); };
  GB.faceDir = (c) => { if (on()) V.faceDir(c); else flatBall.faceDir(c); };

  // The same calls that draw the flat map also feed the 3D one.
  const flat = Object.assign({}, B), flatCam = Object.assign({}, C);
  B.draw = (s, g, o) => { const first = !last || last.g.map.globe !== g.map.globe; last = { g, o }; flat.draw(s, g, o); if (on() !== was || (want && !V) || first) show(); else if (on()) V.draw(g, o); };
  B.overlay = (s, g, o) => { flat.overlay(s, g, o); over = o; if (on()) V.marks(o); };
  B.spent = (...a) => { flat.spent(...a); if (on()) V.floating(a[1], svg.querySelector(":scope > .spent:last-of-type") || svg.lastElementChild); };
  B.fx = (s, lost) => { flat.fx(s, lost); if (on()) { const l = svg.lastElementChild; lost.filter((f) => !last.g.map.globe || GB.spots.has(f.key)).forEach((f, i) => { if (l.children[i]) V.floating(f.key, l.children[i]); }); } };
  B.setSimple = (v) => { flat.setSimple(v); if (last) show(); else label(); };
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
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.5, 500), rig = cam.clone(), ctl = new THREE.OrbitControls(rig, canvas);   // rig: what the mouse moves; cam: what is drawn (the same on flat maps, tilted on a globe)
    ctl.enableDamping = true; ctl.dampingFactor = 0.14; ctl.maxPolarAngle = 1.38; ctl.minDistance = 5; ctl.maxDistance = 140; ctl.screenSpacePanning = false;
    ctl.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; ctl.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
    const sky = new THREE.HemisphereLight("#ffffff", "#7fb0a0", 0.5), sun = new THREE.DirectionalLight("#fff1d6", 0.74);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sky, sun, sun.target);
    const M = window.Models3D(THREE), L = window.Land3D(THREE, scene), W3 = window.Ball3D(THREE, scene, M), calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    let globe = false, tiles = new Map(), game = "", half = [10, 10], dirty = 3, glide = null, landSig = "", landTimer = 0, hops = [], awake = false, hintDone = false, shown = [];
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

    const UP = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4();
    const shadowBox = (r) => { const S = sun.shadow.camera; Object.assign(S, { left: -r, right: r, top: r, bottom: -r, near: 1, far: r * 4 }); S.updateProjectionMatrix(); };
    // Switch between a flat map (drag moves it) and a globe (drag turns it).
    function mode(isBall) {
      globe = isBall; M.ball.value = globe ? 1 : 0; W3.show(globe); if (L.show) L.show(!globe); document.body.classList.toggle("ball3d", globe);
      ctl.enablePan = !globe; ctl.minPolarAngle = globe ? 0.08 : 0; ctl.maxPolarAngle = globe ? Math.PI - 0.08 : 1.38; ctl.target.set(0, 0, 0);
      ctl.mouseButtons = { LEFT: globe ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; ctl.touches = { ONE: globe ? THREE.TOUCH.ROTATE : THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }; ctl.rotateSpeed = 1;
      sky.intensity = globe ? 0.62 : 0.5; tip.textContent = globe ? "Drag to turn the world · wheel or pinch to zoom" : "Drag to move · right-drag (or two fingers) to turn · wheel to zoom";
    }
    // Stand a tile's pieces on the ball (its ground is drawn by ball3d.js).
    function onBall(e) {
      const q = W3.place(e.t); e.up = q.up; e.p = q.up.clone().multiplyScalar(W3.R() + e.y * W3.SCALE); e.parts = e.parts.filter((p) => p.kind !== "tile" && p.kind !== "cap");
      for (const p of e.parts) { p.m = m4.fromArray(p.m).premultiply(q.m).toArray(); if (p.v[0]) { const f = new THREE.Vector3(p.v[1], p.v[2], p.v[3]).applyMatrix4(q.m); p.v = [p.v[0], f.x, f.y, f.z]; } }
    }
    // Which armies and buildings are new on the ball (on flat maps motion.js tells).
    function ballMoves(g, changed) {
      if (calm.matches || !window.Anim || !window.Anim.on()) return;
      const all = changed.filter(({ d, old }) => old && old.s === "v" && d.s === "v" && (((d.a || d.b) && (!(old.a || old.b) || old.o !== d.o)) || (d.u && d.u !== old.u)));
      if (all.length > 8) return;
      for (const { key, t, d, old } of all) {
        if ((d.a || d.b) && (!(old.a || old.b) || old.o !== d.o)) { const ship = !!d.b, from = window.Motion.origin(g, t, d.o, d.l, ship ? "ship" : "army", old.o !== d.o); hops.push({ key, cls: ship ? "mv-sail" : "mv-march", from: from && from.key, t0: 0 }); }
        if (d.u && d.u !== old.u) hops.push({ key, cls: "mv-build", from: null, t0: 0 });
      }
    }

    function draw(g, o) {
      const id = `${g.seed}/${g.scenario || ""}/${g.map.list.length}/${g.startedAt}`, fresh = id !== game;
      if (fresh) { tiles = new Map(); game = id; hops = []; clearTimeout(landTimer); landSig = ""; mode(!!g.map.globe); if (globe) W3.start(g.map); }
      const changed = [];
      for (const t of g.map.list) {
        const v = o.view(t), seat = R.isSeat(v.owner), p = globe ? { x: 0, y: 0 } : H.toPixel(t, 1);
        const d = { x: p.x, z: p.y, i: globe ? t.gi + 1 : 0, s: v.state[0], l: !!v.land, o: v.owner || 0, t: v.terrain === "plain" ? "" : v.terrain, u: v.building || "", f: !!v.building && !v.ready, c: !!v.city, g: !!v.city && !!t.home,
          a: v.army && v.land ? v.owner : 0, b: v.army && !v.land ? v.ship : 0, n: seat && !v.supplied, w: (window.Frontier.edges(g, o.view, t) || []).map((b) => (b ? 1 : 0)).join(""), d: v.state === "visible" && v.owner === R.WILD && !!(o.starving && o.starving.has(t.key)) };
        const sig = Object.values(d).join("|"), old = tiles.get(t.key);
        if (old && old.sig === sig) { old.t = t; continue; }
        const e = { key: t.key, t, d, sig, y: M.high(d), parts: M.tile(d), edge: !globe && H.neighbours(g.map, t).length < 6, old: old && old.d,
          tall: d.c ? 1 : d.u === "tower" ? 1 : d.t === "hill" ? 0.6 : d.t === "forest" || d.b ? 0.5 : d.a || d.u ? 0.4 : 0 };
        if (globe) onBall(e); else { e.up = UP; e.p = new THREE.Vector3(d.x, e.y, d.z); }
        changed.push(e); tiles.set(t.key, e);
      }
      if (globe && changed.length) { W3.ground(tiles, changed, o.view); if (!fresh) ballMoves(g, changed); }
      if (fresh && globe) { shadowBox(W3.R() + 2); size(); opening(); }
      else if (fresh) {
        half = [1, 1]; for (const e of tiles.values()) { half[0] = Math.max(half[0], Math.abs(e.d.x) + 1); half[1] = Math.max(half[1], Math.abs(e.d.z) + 1); }
        shadowBox(Math.hypot(...half) + 2);
        sun.position.set(-16, 27, 13).multiplyScalar(half[0] / 14); size(); opening();
      }
      if (changed.length) fill();
      const sig = id + [...tiles.values()].filter((e) => e.edge && e.d.s !== "h").map((e) => e.key).join(" ");
      if (!globe && sig !== landSig) {
        const run = () => { landSig = sig; L.paint([...tiles.values()].map((e) => e.d), g.scenario && window.SCENARIOS && window.SCENARIOS[g.scenario] ? window.SCENARIOS[g.scenario].grid || null : null, half); gl.shadowMap.needsUpdate = true; kick(); };
        clearTimeout(landTimer); if (fresh) run(); else landTimer = setTimeout(run, 500);
      }
      kick();
    }

    // ---- Armies hop in from next door, ships sail, buildings rise (told by motion.js). ----
    if (window.Motion) window.Motion.watch = (key, cls, from) => { if (on() && !calm.matches) hops.push({ key, cls, from, t0: 0 }); };
    const off = new THREE.Vector3();
    function hopping(now) {
      if (!hops.length) return false;
      hops = hops.filter((h) => {
        const e = tiles.get(h.key), f = h.from && tiles.get(h.from); if (!e || h.cls === "mv-lift") return false;
        if (!h.t0) h.t0 = now;
        const k = Math.min(1, (now - h.t0) / (h.cls === "mv-sail" ? 850 : 650)), s = k * k * (3 - 2 * k), what = h.cls === "mv-build" ? "build" : "army";
        let rise = 0; off.set(0, 0, 0);
        if (what === "build") rise = -0.9 * (1 - s);
        else if (f) { off.subVectors(f.p, e.p).multiplyScalar(1 - s); rise = h.cls === "mv-sail" ? 0 : Math.sin(Math.PI * k) * 1.15; }
        else rise = (1 - s) * 2.2;
        off.addScaledVector(e.up, rise);
        for (const p of e.parts) if (p.w === what) { const m = bags[p.kind].mesh, a = m.instanceMatrix.array, i = p.i * 16; a[i + 12] = p.m[12] + off.x; a[i + 13] = p.m[13] + off.y; a[i + 14] = p.m[14] + off.z; m.instanceMatrix.needsUpdate = true; }
        return k < 1;
      });
      gl.shadowMap.needsUpdate = true; return true;
    }

    // ---- Rings on the ground, and the flat map's own markers (shields, names, dice, costs) standing over their hexes. ----
    const rings = [], ringGeo = new THREE.RingGeometry(0.78, 0.97, 6, 1, Math.PI / 6).rotateX(-Math.PI / 2);
    function ring(i, key, color) {
      const e = tiles.get(key); if (!e) return i;
      const m = rings[i] || (rings[i] = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ depthTest: false, transparent: true, opacity: 0.95 })), scene.add(rings[i]), rings[i]);
      m.renderOrder = 9; m.material.color.set(color); m.position.copy(e.p).addScaledVector(e.up, 0.1); m.quaternion.setFromUnitVectors(UP, e.up); if (globe) m.quaternion.setFromRotationMatrix(m4.extractRotation(W3.place(e.t).m)); m.userData.e = e; m.visible = true; return i + 1;
    }
    const MARKS = ".shield, .shield-n, .skull, .skull-n, .cutmark, .moat-n, .citylabel";
    function stand(key, nodes, cls) {
      const e = tiles.get(key); if (!e || !nodes.length) return null;
      // On the classic globe markers are drawn round 0,0 of their hex; rings, dice and costs at the hex's present spot.
      const spot = globe && cls !== "m3-hex" && GB.spots.get(key), f = globe ? spot || { x: 0, y: 0 } : B.at(e.t), lift = globe ? 0 : spotLift(e), w = document.createElementNS(NS, "g"), inner = document.createElementNS(NS, "g");
      inner.setAttribute("transform", `translate(${-f.x} ${-(f.y - lift)})`); for (const n of nodes) { const c = inner.appendChild(n.cloneNode(true)); if (globe && n.matches(".maplabel")) for (const a of ["display", "transform", "opacity"]) c.removeAttribute(a); }
      w.setAttribute("class", "m3 " + (cls || "")); w.appendChild(inner); return { w, e };
    }
    // How far the flat map raises this hex: read from its picture, so the copied markers sit in the same place.
    function spotLift(e) { const q = svg.querySelector(`#base [data-key="${e.key}"] > .top`), f = B.at(e.t); if (!q) return 0; const ys = q.getAttribute("points").split(" ").map((s) => +s.split(",")[1]); return f.y - (Math.min(...ys) + Math.max(...ys)) / 2; }
    function marks(o) {
      let i = 0; const opt = o && o.option;
      if (opt && opt.info) { for (const t of opt.info.attackers) i = ring(i, t.key, "#ffd166"); for (const t of opt.info.helpers) i = ring(i, t.key, "#ff4d3d"); }
      if (o && o.hover) i = ring(i, o.hover.key, opt && opt.ok ? "#fff03a" : "#ffffff");
      for (; i < rings.length; i++) { rings[i].visible = false; rings[i].userData.hid = false; }
      const keep = [...top.querySelectorAll(".m3-float")]; top.textContent = ""; shown = shown.filter((s) => keep.includes(s.w));
      for (const grp of svg.querySelectorAll("#base .hex")) { const n = grp.querySelectorAll(MARKS); if (n.length) { const s = stand(grp.dataset.key, n, "m3-hex"); if (s) { shown.push(s); top.appendChild(s.w); } } }
      const g = last.g, r = g.lastRoll, roll = svg.querySelector("#over > .roll"); if (r && roll) { const s = stand(r.key, [roll]); if (s) { shown.push(s); top.appendChild(s.w); } }
      if (o && o.hover) { const n = svg.querySelectorAll("#over > .amounts, #over > .mdie, #over > .mdie-pip, #over > .mdie-more"), s = stand(o.hover.key, n); if (s) { shown.push(s); top.appendChild(s.w); } }
      const names = svg.querySelectorAll(".maplabel"); (g.map.labels || []).filter((l) => g.map.tiles.get(l.key)).forEach((l, n) => { const s = names[n] && stand(l.key, [names[n]], "m3-hex"); if (s) { s.name = l.big ? "big" : "small"; shown.push(s); top.prepend(s.w); } });
      for (const w of keep) top.appendChild(w);
      kick();
    }
    function floating(key, node) { const s = node && stand(key, [node], "m3-float"); if (!s) return; shown.push(s); top.appendChild(s.w); setTimeout(() => { s.w.remove(); shown = shown.filter((q) => q !== s); }, 1700); kick(); }
    const v3 = new THREE.Vector3();
    const facing = (e) => !globe || v3.copy(cam.position).sub(e.p).normalize().dot(e.up) > 0.1;   // not round the back of the ball
    function project(e, lift) { const hid = !facing(e); v3.copy(e.p).addScaledVector(e.up, lift || 0).project(cam); return { x: (v3.x + 1) / 2 * canvas.clientWidth, y: (1 - v3.y) / 2 * canvas.clientHeight, far: hid || v3.z > 1 }; }
    const pxPerHex = (e) => canvas.clientHeight / 2 / Math.tan(cam.fov * Math.PI / 360) / Math.max(1, cam.position.distanceTo(e.p));
    function follow() {
      const f = globe ? 30 : B.at(last.g.map.list[0]).s;
      for (const r of rings) if (r.visible || r.userData.hid) { const back = !facing(r.userData.e); r.visible = !back; r.userData.hid = back; }
      for (const s of shown) {
        const p = project(s.e, 0.1), k = Math.max(0.55, Math.min(2.4, pxPerHex(s.e) / f)), off = p.far || p.x < -60 || p.y < -60 || p.x > canvas.clientWidth + 60 || p.y > canvas.clientHeight + 60
          || (globe && s.name && (s.name === "big") === (pxPerHex(s.e) > 30));   // a globe's names: continents from afar, regions close by
        if (off) s.w.setAttribute("display", "none"); else { s.w.removeAttribute("display"); s.w.setAttribute("transform", `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${k.toFixed(3)})`); }
      }
    }
    function rect(key) {
      const e = tiles.get(key); if (!e) return null;
      sync(); const b = canvas.getBoundingClientRect(), p = project(e), w = pxPerHex(e) * Math.sqrt(3), h = w * 0.9;
      if (p.far) return { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 };
      return { left: b.left + p.x - w / 2, right: b.left + p.x + w / 2, top: b.top + p.y - h / 2, bottom: b.top + p.y + h / 2, width: w, height: h };
    }

    // ---- Moving the view ----
    const reach = () => Math.max(half[0] * 2.25 / cam.aspect, half[1] * 1.75) / 2 / Math.tan(cam.fov * Math.PI / 360) * 1.06;
    function go(pos, aim, snap) { glide = [pos, aim]; if (snap || calm.matches) { rig.position.copy(pos); ctl.target.copy(aim); glide = null; } kick(); }
    // Draw from the rig's place. On a globe the nearer you are, the more the view tilts, so pieces are seen from the side.
    const nor = new THREE.Vector3(), dir = new THREE.Vector3(), foot = new THREE.Vector3(), lit = new THREE.Vector3(); let litTimer = 0;
    function sync() {
      if (!globe) { cam.position.copy(rig.position); cam.up.set(0, 1, 0); cam.lookAt(ctl.target); cam.updateMatrixWorld(); return; }
      const r = W3.R(), D = rig.position.length(), h = D - r; dir.copy(rig.position).normalize(); nor.set(0, 1, 0).addScaledVector(dir, -dir.y).normalize();
      const t = Math.max(0, Math.min(1, 1 - (h - 4) / (r * 2.2))), a = 0.95 * t * t * (3 - 2 * t); foot.copy(dir).multiplyScalar(r);
      cam.position.copy(foot).addScaledVector(dir, h * Math.cos(a)).addScaledVector(nor, -h * Math.sin(a)); cam.up.copy(nor).multiplyScalar(Math.cos(a)).addScaledVector(dir, Math.sin(a)); cam.lookAt(foot); cam.updateMatrixWorld();
      ctl.rotateSpeed = Math.max(0.03, 0.11 * h / r);
      sun.position.copy(dir).multiplyScalar(2.1).addScaledVector(nor, 1.15).addScaledVector(v3.copy(nor).cross(dir), -1.25).multiplyScalar(r);
      if (lit.distanceToSquared(dir) > 0.003) { lit.copy(dir); gl.shadowMap.needsUpdate = true; }   // shadows are costly: redrawn every few degrees while turning, and once more at rest
      else if (lit.distanceToSquared(dir) > 1e-9) { clearTimeout(litTimer); litTimer = setTimeout(() => { lit.copy(dir); gl.shadowMap.needsUpdate = true; kick(); }, 120); }
    }
    const spin = (c, h, snap) => go(c.clone().normalize().multiplyScalar(W3.R() + h), new THREE.Vector3(), snap);
    const wide = () => W3.R() * (1.3 / Math.sin(cam.fov * Math.PI / 360) / Math.min(1, cam.aspect) - 1);
    function faceDir(c) { spin(new THREE.Vector3(c[0], c[1], c[2]), (glide ? glide[0] : rig.position).length() - W3.R(), false); }
    function faceSeat(p) { if (!globe) return; const all = [...tiles.values()], e = all.find((q) => q.t.home && q.t.owner === p) || all.find((q) => q.t.city && q.t.owner === p); if (e) spin(e.up, rig.position.length() - W3.R(), false); }
    function whole(snap) {
      if (globe) { ctl.minDistance = W3.R() + 4; ctl.maxDistance = W3.R() + wide() * 1.5; spin(rig.position.lengthSq() ? rig.position : UP, wide(), snap === true); return; }
      ctl.minDistance = 5; const d = reach(); ctl.maxDistance = d * 1.6; go(new THREE.Vector3(0, d * 0.72, d * 0.72 + 1), new THREE.Vector3(0, 0, half[1] * 0.1), snap === true); }
    // A new game opens looking at your own capital if most of the map is still under cloud, else at the whole map.
    function opening() {
      if (globe) rig.position.copy(([...tiles.values()].find((e) => e.t.home && e.t.owner === (last.o.viewer || last.g.current)) || [...tiles.values()][0]).up);
      whole(true); const all = [...tiles.values()], home = all.find((e) => e.d.g && e.d.s === "v" && e.d.o === (last.o.viewer || e.d.o));
      if (!home || all.filter((e) => e.d.s === "h").length < all.length * 0.5) return;
      if (globe) { spin(home.up, 9, true); return; }
      const d = Math.min(reach(), 15), x = home.d.x * 0.85, z = home.d.z * 0.85; go(new THREE.Vector3(x, d * 0.72, z + d * 0.72), new THREE.Vector3(x, 0, z), true);
    }
    function zoom(f, smooth) { if (globe) { const h = (glide ? glide[0] : rig.position).length() - W3.R(); spin(glide ? glide[0] : rig.position, Math.min(wide() * 1.5, Math.max(4, h / f)), !smooth); sync(); return; } const to = glide ? glide[1] : ctl.target, from = glide ? glide[0] : rig.position, d = from.clone().sub(to); d.setLength(Math.min(ctl.maxDistance, Math.max(ctl.minDistance, d.length() / f))); go(to.clone().add(d), to.clone(), !smooth); sync(); }
    function shift(dx, dz, snap) { const m = new THREE.Vector3(dx, 0, dz); go(rig.position.clone().add(m), ctl.target.clone().add(m), snap); sync(); }
    function pan(px, py) {
      if (globe) { const s = new THREE.Spherical().setFromVector3(rig.position), k = (s.radius - W3.R()) * 2 * Math.tan(cam.fov * Math.PI / 360) / canvas.clientHeight / W3.R(); s.theta -= px * k / Math.max(0.3, Math.sin(s.phi)); s.phi = Math.max(0.08, Math.min(Math.PI - 0.08, s.phi - py * k)); go(new THREE.Vector3().setFromSpherical(s), new THREE.Vector3(), true); sync(); return; }
      const a = ground(canvas.clientWidth / 2, canvas.clientHeight / 2), b = ground(canvas.clientWidth / 2 + px, canvas.clientHeight / 2 + py);
      if (a && b) shift(a.x - b.x, a.z - b.z, true);
    }
    const center = (x, y) => { const s = B.at(last.g.map.list[0]).s; shift(x / s - ctl.target.x, y / s / B.TILT - ctl.target.z, false); };
    const ray = new THREE.Raycaster(), aim = (px, py) => { sync(); ray.setFromCamera({ x: px / canvas.clientWidth * 2 - 1, y: 1 - py / canvas.clientHeight * 2 }, cam); return ray.ray; };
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
      const r = aim(px, py); if (globe) return W3.pick(r, tiles); let best = null, d = Infinity;
      for (const e of tiles.values()) {
        const tall = e.tall;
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
      if (hit && globe && !GB.spots.has(hit.key)) flatBall.faceDir(rig.position.toArray());   // the classic globe underneath must show this hex too
      C.wasDrag(); ((hit && svg.querySelector(`#base [data-key="${hit.key}"]`)) || svg).dispatchEvent(new MouseEvent("click", { bubbles: true }));   // the game's own click handling takes it from here
    });
    canvas.addEventListener("wheel", () => { glide = null; kick(); }, { passive: true });
    canvas.addEventListener("keydown", (e) => {
      const k = e.key, s = new THREE.Spherical().setFromVector3(rig.position.clone().sub(ctl.target));
      if (k === "ArrowLeft") s.theta -= 0.15; else if (k === "ArrowRight") s.theta += 0.15; else if (k === "ArrowUp") s.phi = Math.max(0.05, s.phi - 0.1); else if (k === "ArrowDown") s.phi = Math.min(ctl.maxPolarAngle, s.phi + 0.1); else return;
      e.preventDefault(); go(new THREE.Vector3().setFromSpherical(s).add(ctl.target), ctl.target.clone(), false);
    });
    let told = 0;
    ctl.addEventListener("change", () => kick());
    function size() { const w = svg.clientWidth || wrap.clientWidth, h = svg.clientHeight || wrap.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); canvas.style.height = top.style.height = h + "px"; cam.aspect = rig.aspect = w / h; cam.updateProjectionMatrix(); rig.updateProjectionMatrix(); kick(); }
    new ResizeObserver(size).observe(wrap);

    // ---- Drawing: full speed while something is moved, 30 times a second for waving flags, not at all when nothing moves. ----
    let prev = 0, frames = 0, since = 0, fps = 0, cost = 0; const eye = new THREE.Vector3();
    function wake() { if (!awake) { awake = true; requestAnimationFrame(frame); } }
    function frame(t) {
      if (!on() || document.hidden) { awake = false; return; }
      requestAnimationFrame(frame);
      if (glide) {
        const from = rig.position.length(); rig.position.lerp(glide[0], 0.16); ctl.target.lerp(glide[1], 0.16); if (globe) rig.position.setLength(from + (glide[0].length() - from) * 0.16);   // round the ball, not through it
        if (rig.position.distanceTo(glide[0]) < 0.02) glide = null; dirty = 3;
      }
      if (!globe) { const c = ctl.target, x = Math.max(-half[0], Math.min(half[0], c.x)), z = Math.max(-half[1], Math.min(half[1], c.z)); if (x !== c.x || z !== c.z) { rig.position.x += x - c.x; rig.position.z += z - c.z; c.x = x; c.z = z; } }
      ctl.update(); if (hopping(t)) dirty = 3;
      const alive = window.Anim && window.Anim.on() && !calm.matches;
      if (!dirty && !(alive && t - prev > 32)) return;
      if (dirty) dirty--; prev = t; if (alive) M.clock.value = t / 1000 % 1000;
      const shade = !document.body.classList.contains("no-shadows"); if (sun.castShadow !== shade) { sun.castShadow = shade; gl.shadowMap.needsUpdate = true; }
      sync(); const t0 = performance.now(); gl.render(scene, cam); cost += (performance.now() - t0 - cost) * 0.1;
      if (eye.distanceToSquared(cam.position) > 1e-7 || dirty) { follow(); if (t - told > 60 || !dirty) { told = t; eye.copy(cam.position); if (window.HexMenu) window.HexMenu.place(); if (!globe) window.Minimap.frame(box()); } }
      frames++; if (t - since > 1000) { fps = Math.round(frames * 1000 / (t - since)); frames = 0; since = t; }
    }
    document.addEventListener("visibilitychange", kick);
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); failed = "The 3D picture stopped. Reload the page to start it again."; show(); });
    function hint() { if (hintDone) return; hintDone = true; tip.hidden = false; setTimeout(() => { tip.hidden = true; }, 7000); }
    return { faceDir, faceSeat, leave: () => flatBall.faceDir(rig.position.toArray()), draw, marks, floating, rect, box, center, pan, zoom, whole, hint, wake: kick, size, stats: () => ({ fps, cost: +cost.toFixed(1), pieces: Object.values(bags).reduce((a, b) => a + (b.n || 0), 0), pick, project: (k) => rect(k), hops: hops.length, cam, rig, tiles }) };
  }
  window.View3D = { on, rect: (key) => (on() ? V.rect(key) : null), stats: () => V && V.stats() };
  label();
})();
