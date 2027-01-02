/*
MODULE: ball3d.js
ROLE: Library (used by view3d.js)
PURPOSE: The world itself when a Globe map is shown in 3D: a solid ball made of the game's own tiles (hexes and 12 pentagons), land raised from the sea, each tile edged in its owner's colour, white country borders, a thin glow and stars. Also works out where a piece stands on the ball and which tile the pointer is on.
INPUT: window.Ball3D(THREE, scene, models) -> {start(game map), ground(entries, changed entries, view), place(tile) , pick(ray, entries), show(on), R()}. entries as made by view3d.js: {t, d (see models3d.js), y}.
OUTPUT: window.Ball3D. place(tile) = {m: the matrix that stands a piece on that tile, up: [x, y, z]}; SCALE = how much smaller pieces are than on flat maps.
DEPENDENCIES: lib/three.min.js (passed in); globe-geo.js (window.Globe); frontier.js (window.Frontier) for neighbours and borders; models3d.js (tint, high, SIDE, PALE, LAND).
*/
window.Ball3D = (THREE, scene, M) => {
  "use strict";
  const SCALE = 0.93, DEEP = -0.95, V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  let G = null, R = 10, mesh = null, map = null, first = [], spots = [];
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.68, metalness: 0 });
  // Fine mottling, so grass and sea don't look like plain plastic.
  mat.onBeforeCompile = (s) => {
    s.vertexShader = "varying vec3 vP;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\n vP=position;");
    s.fragmentShader = `varying vec3 vP;
float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
` + s.fragmentShader.replace("#include <color_fragment>", "#include <color_fragment>\n diffuseColor.rgb*=.86+.17*n3(vP*3.+40.)+.11*n3(vP*11.);");
  };
  const sky = new THREE.Group(), glow = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: "varying vec3 n;varying vec3 e;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
    fragmentShader: "varying vec3 n;varying vec3 e;void main(){float k=pow(clamp(-dot(n,e)*2.4,0.,1.),2.);gl_FragColor=vec4(.35,.63,1.,k*.5);}" }));
  const dots = []; for (let i = 0; i < 700; i++) { const z = Math.sin(i * 91.7) , a = i * 2.39996, r = Math.sqrt(1 - z * z); dots.push(Math.cos(a) * r * 240, z * 240, Math.sin(a) * r * 240); }
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(dots, 3)), new THREE.PointsMaterial({ color: "#cfe0ff", size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.75 }));
  sky.add(glow, stars); sky.visible = false; scene.add(sky);

  function start(m) {
    map = m; G = window.Globe.geometry(m.globe); R = 1.47 * m.globe; glow.scale.setScalar(R * 1.13);
    if (mesh) { scene.remove(mesh); mesh.geometry.dispose(); }
    let n = 0; first = G.corners.map((c) => { const at = n; n += c.length * 27; return at; });
    const geo = new THREE.BufferGeometry(); for (const k of ["position", "normal", "color"]) geo.setAttribute(k, new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh);
    // Where things stand on each tile: x = east, y = straight up from the ball, z = south.
    spots = G.c.map((c) => {
      const up = V(c), x = Math.abs(c[1]) > 0.999 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0).cross(up).normalize(), z = x.clone().cross(up);
      return { up, m: new THREE.Matrix4().makeBasis(x, up, z).scale(new THREE.Vector3(SCALE, SCALE, SCALE)).setPosition(up.clone().multiplyScalar(R)) };
    });
  }

  // Rebuild the tiles that changed: an edge in the owner's colour, the ground inside it, and the walls down to the sea.
  function ground(all, changed, view) {
    const P = mesh.geometry.attributes.position, N = mesh.geometry.attributes.normal, C = mesh.geometry.attributes.color, a = new THREE.Vector3(), b = new THREE.Vector3(), nn = new THREE.Vector3();
    for (const e of changed) {
      const d = e.d, gi = e.t.gi, cs = G.corners[gi], n = cs.length, soft = d.s === "m" ? 0.4 : 0, dark = d.d ? 0.45 : 0, own = d.o > 0 && d.o < 5, side = own ? (d.n ? M.PALE : M.SIDE)[d.o] : null;
      const edge = d.s === "h" ? "#b4bec8" : !d.l ? side || "#2792c4" : side || "#d8b074", inside = d.s === "h" ? "#bcc6cf" : !d.l ? (own ? "#49bdec" : "#2fa9df") : d.o === 5 || own ? M.LAND[d.t || "plain"] : "#c9b676";
      const ce = M.tint(edge, soft, dark), ci = M.tint(inside, soft, dark), white = M.tint("#ffffff", soft, 0), top = R + e.y * SCALE, k = own ? 0.15 : 0.08, mid = V(G.c[gi]);
      const out = cs.map(V), inn = out.map((v) => v.clone().lerp(mid, k)); let i = first[gi];
      const put = (p, q, r, col) => { nn.copy(a.subVectors(q, p)).cross(b.subVectors(r, p)).normalize(); for (const v of [p, q, r]) { P.setXYZ(i, v.x, v.y, v.z); N.setXYZ(i, nn.x, nn.y, nn.z); C.setXYZ(i, col[0], col[1], col[2]); i++; } };
      const at = (v, h) => v.clone().multiplyScalar(h);
      const rim = d.w ? [...d.w].map((z) => z === "1") : null, strips = rim ? window.Frontier.bands(cs, G.c[gi], rim, 0.24) : null, cd = own ? M.tint(M.DARK[d.o], soft, dark) : ce;
      const near = d.l && e.t.country != null && d.s !== "h" ? window.Frontier.across({ map }, e.t) : null;
      for (let j = 0; j < n; j++) {
        const q = (j + 1) % n, o1 = at(out[j], top), o2 = at(out[q], top), i1 = at(inn[j], top + 0.045), i2 = at(inn[q], top + 0.045);
        let col = ce;
        // The outside of a territory: a low dark wall standing on the edge.
        if (rim) {
          const s = rim[j], lo = top, hi = top + (s ? 0.11 : 0), q4 = s ? strips.shift() : [cs[j], cs[j], cs[j], cs[j]], [b1, b2, b3, b4] = q4.map(V);
          put(at(b1, hi), at(b2, hi), at(b3, hi), cd); put(at(b1, hi), at(b3, hi), at(b4, hi), cd); put(at(b4, lo), at(b4, hi), at(b3, hi), cd); put(at(b4, lo), at(b3, hi), at(b3, lo), cd);
        } else for (let z = 0; z < 4; z++) put(o1, o1, o1, ce);
        if (near) {                                          // a country's border (World Conquest): the tile across this edge belongs to another
          const best = near[j];
          if (best && best.land && best.country != null && best.country !== e.t.country && view(best).state !== "hidden") col = white;
        }
        put(o1, o2, i2, col); put(o1, i2, i1, col); put(i1, i2, at(mid, top + 0.045), ci);
        const w1 = at(out[j], R + DEEP), w2 = at(out[q], R + DEEP); put(o1, w1, w2, ce); put(o1, w2, o2, ce);
      }
    }
    P.needsUpdate = N.needsUpdate = C.needsUpdate = true;
  }

  // The tile a line of sight meets first: step down through the heights things can have, and see which tile is there.
  function pick(ray, entries) {
    const o = ray.origin, d = ray.direction, b = o.dot(d), c0 = o.lengthSq(), p = new THREE.Vector3();
    for (let h = 1.25; h > -0.4; h -= 0.07) {
      const r = R + h, disc = b * b - c0 + r * r; if (disc < 0) continue;
      p.copy(d).multiplyScalar(-b - Math.sqrt(disc)).add(o).normalize();
      let best = 0, far = -2; for (let i = 0; i < G.c.length; i++) { const c = G.c[i], s = c[0] * p.x + c[1] * p.y + c[2] * p.z; if (s > far) { far = s; best = i; } }
      const e = entries.get(map.list[best].key); if (!e) continue;
      const aside = Math.acos(Math.min(1, far)) * R; if (h <= e.y * SCALE + 0.05 || (aside < 0.4 && h <= (e.y + e.tall) * SCALE)) return e;
    }
    return null;
  }
  return { start, ground, pick, place: (t) => spots[t.gi], R: () => R, SCALE, show(on) { sky.visible = on; if (mesh) mesh.visible = on; } };
};
