// stitch.js: crochet built from real yarn paths, and the hook that works them.
//
// Every stitch is the path yarn takes through a UK double crochet (US single crochet), worked flat in rows and turned:
//   up from behind through the stitch below, over the front as two legs (loop 1), then a second loop pulled through both,
//   which lies along the top and waits for the next stitch.
// Local axes of a stitch: u runs the way the work is going, v up the rows, w towards the person crocheting. One stitch is 1 wide.
import * as THREE from 'three';

export const H = .84, YR = .185; // row height and yarn radius, in stitch widths
const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => (t = clamp(t), t * t * (3 - 2 * t));
const rnd = (a, b = 0) => { let t = (Math.imul(a + 91, 374761393) ^ Math.imul(b + 17, 668265263)) >>> 0; t = Math.imul(t ^ t >>> 13, 1274126177) >>> 0; return ((t ^ t >>> 16) >>> 0) / 4294967296; };

// Loop 1: down the back, through the stitch below, up the front, over, down the front and out the back.
const B = [[-.7, .68, -.24], [-.46, .42, -.29], [-.22, .1, -.28], [-.14, -.17, -.13], [-.17, -.15, .16], [-.28, .12, .28], [-.33, .44, .28], [-.25, .7, .2], [0, .82, .15], [.25, .7, .2], [.33, .44, .28], [.28, .12, .28], [.17, -.15, .16], [.14, -.17, -.13], [.2, .12, -.28], [.22, .44, -.3], [.12, .68, -.2]];
// Loop 2: comes forward through loop 1 and the loop before it, then lies along the top as a link of chain.
const C = [[.12, .68, -.2], [.02, .82, .02], [.18, .92, .16], [.55, .89, .22], [.95, .86, .2], [1.16, .84, 0], [.95, .85, -.2], [.55, .86, -.23], [.3, .68, -.24]];
// The same loop at the end of a row, standing up as the turning chain.
const E = [[.12, .68, -.2], [.02, .82, .02], [.2, .92, .17], [.42, 1.16, .2], [.46, 1.5, .17], [.36, 1.72, 0], [.46, 1.48, -.17], [.44, 1.12, -.2], [.3, .68, -.24]];
const PATHS = { B, C, E };

/* ---------- Tubes ---------- */
export function curve(ctrl, per) { // smooth line through the points, as a flat array
  const n = ctrl.length, out = [], g = i => ctrl[clamp(i, 0, n - 1)];
  for (let i = 0; i < n - 1; i++) { const a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t; for (let q = 0; q < 3; q++) out.push(.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)); } }
  out.push(...ctrl[n - 1]); return out;
}
export class Tube { // one length of yarn whose path can change every frame
  constructor(max, sides = 9, r = YR) { this.max = max; this.R = sides; this.r = r; const V = max * (sides + 1), g = this.geometry = new THREE.BufferGeometry();
    for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(V * n).fill(k === 'color' ? 1 : 0), n).setUsage(THREE.DynamicDrawUsage));
    const I = new Uint32Array((max - 1) * sides * 6); let q = 0; for (let i = 0; i < max - 1; i++) for (let k = 0; k < sides; k++) { const v = i * (sides + 1) + k, o = v + sides + 1; I[q++] = v; I[q++] = v + 1; I[q++] = o; I[q++] = v + 1; I[q++] = o + 1; I[q++] = o; } g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4); }
  // from skips the start of the path, so the twist stays put as a loop grows from its far end.
  set(p, end = 0) { const n = Math.min(this.max, p.length / 3), { R, r } = this, g = this.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array; let ax = 0, ay = 0, az = 1, run = 0, v = 0;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * 3, b = Math.min(n - 1, i + 1) * 3, j = i * 3; let tx = p[b] - p[a], ty = p[b + 1] - p[a + 1], tz = p[b + 2] - p[a + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      if (!i) { if (Math.abs(tz) > .9) { ax = 1; az = 0; } } let d = ax * tx + ay * ty + az * tz; ax -= d * tx; ay -= d * ty; az -= d * tz; d = Math.hypot(ax, ay, az) || 1; ax /= d; ay /= d; az /= d;
      const bx = ty * az - tz * ay, by = tz * ax - tx * az, bz = tx * ay - ty * ax; if (i) run += Math.hypot(p[j] - p[j - 3], p[j + 1] - p[j - 2], p[j + 2] - p[j - 1]);
      const w = end && (i === 0 || i === n - 1) ? r * .5 : r;
      for (let k = 0; k <= R; k++, v++) { const c = Math.cos(k / R * TAU), s = Math.sin(k / R * TAU), nx = ax * c + bx * s, ny = ay * c + by * s, nz = az * c + bz * s; N[v * 3] = nx; N[v * 3 + 1] = ny; N[v * 3 + 2] = nz; P[v * 3] = p[j] + nx * w; P[v * 3 + 1] = p[j + 1] + ny * w; P[v * 3 + 2] = p[j + 2] + nz * w; U[v * 2] = run / (r * 8.5); U[v * 2 + 1] = k / R; } }
    g.setDrawRange(0, Math.max(0, n - 1) * R * 6); this.verts = v; for (const k of ['position', 'normal', 'uv']) g.attributes[k].needsUpdate = true; return this; }
}
// Maps stitch axes to the scene: work lies flat, rows grow away from you, right-handers work towards the left.
export const toScene = hand => ([u, v, w]) => [-u * hand, w, -v * hand * hand];

// Shade baked into each vertex from how closely the neighbouring yarn crowds it.
function occlude(geo, n, around) { const P = geo.attributes.position.array, N = geo.attributes.normal.array, K = geo.attributes.color.array;
  for (let i = 0; i < n; i++) { let o = 0; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], a = N[i * 3], b = N[i * 3 + 1], c = N[i * 3 + 2]; for (let j = 0; j < around.length; j += 3) { const dx = around[j] - x, dy = around[j + 1] - y, dz = around[j + 2] - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 1.2) continue; const d = Math.sqrt(d2), f = (dx * a + dy * b + dz * c) / d; if (f > .05) o += f * YR * YR / (d2 + .004); }
    const s = clamp(1.1 / (1 + o * .17), .3, 1.05); K[i * 3] = K[i * 3 + 1] = K[i * 3 + 2] = s; } }

// Ready-made geometry for finished stitches: loop 1, loop 2, and a plain link for the starting chain.
export function stitchParts(hand = 1, per = 4, sides = 8) { const S = toScene(hand), out = {}, around = [];
  const push = (path, du, dv, flip) => { const c = curve(path, 5); for (let i = 0; i < c.length; i += 3) around.push(...S([flip * (c[i] + du), c[i + 1] + dv, flip * c[i + 2]])); };
  for (let a = -1; a <= 1; a++) { push(B, a, 0, 1); push(C, a, 0, 1); push(B, a, -H, -1); push(C, a, -H, -1); push(B, a, H, -1); }
  for (const [k, path] of [['B', B], ['C', C], ['D', D], ['E', E], ['K', K]]) { const p = curve(path, per), q = []; for (let i = 0; i < p.length; i += 3) q.push(...S([p[i], p[i + 1], p[i + 2]])); const t = new Tube(q.length / 3, sides).set(q); occlude(t.geometry, t.verts, around); t.geometry.boundingSphere = null; t.geometry.computeBoundingSphere(); out[k] = t.geometry; }
  return out; }

/* ---------- The first loop of a row, coming off the turning chain ---------- */
const D = [[-.42, .66, -.2], [-.5, .82, .02], [-.36, .92, .16], [-.2, .9, .2], [-.05, .86, .2], [.16, .84, 0], [-.05, .85, -.2], [-.35, .86, -.23], [-.7, .68, -.24]]; // measured from the first stitch of the row
PATHS.D = D;
const K = [[-.7, .68, -.24], [-.46, .6, -.36], [-.12, .6, -.36], [.12, .68, -.2]]; // the bar along the back of the starting chain
const HR = .165, V = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(x => x / l); };
const shift = (p, du) => p.map(q => [q[0] + du, q[1], q[2]]);
const hook = (tip, dir) => ({ tip, dir: unit(dir) }), blendHook = (a, b, t) => ({ tip: V(a.tip, b.tip, t), dir: unit(V(a.dir, b.dir, t)) });
const REST = hook([.3, 1.5, .5], [.82, .36, -.3]), PRE = hook([-.2, -.42, .5], [.58, .6, -.55]), IN = hook([.86, 1.02, -.5], [.6, .72, -.36]), OUT = hook([.62, 1.32, .62], [.84, .3, -.36]), OFF = hook([.42, 1.36, .56], [.82, .36, -.3]);

// Five points round the shaft, s back from the tip, opening towards base.
function ring(h, s, base, turn = 1) { const c = add(h.tip, h.dir, -s); let up = add(c, base, -1); up = unit(add(up, h.dir, -dot(up, h.dir))); const side = cross(h.dir, up).map(x => x * turn), r = HR + YR * .92; return [-118, -62, 0, 62, 118].map((a, i) => { const q = a * Math.PI / 180; return add(add(add(c, up, Math.cos(q) * r), side, Math.sin(q) * r), h.dir, (i - 2) * -.045); }); }
// A loop held on the hook: its two ends stay in the work, the rest goes round the shaft.
function held(path, h, s, slack = 0) { const n = path.length - 1, base = V(path[0], path[n], .5), R = ring(h, s, base); return [path[0], V(path[0], R[0], .5), ...R, V(R[4], path[n], .5), path[n]].map((p, i) => i === 1 || i === 7 ? add(p, [0, 0, .05]) : p); }
function heldB(h, s) { const R = ring(h, s, [0, 0, .2]); return B.map((p, i) => i >= 6 && i <= 10 ? R[i - 6] : i === 5 ? V(B[5], R[0], .45) : i === 11 ? V(B[11], R[4], .45) : p); }
const along = (pts, t) => { const c = pts.length - 1, x = clamp(t) * c, i = Math.min(c - 1, Math.floor(x)), f = x - i, g = k => pts[clamp(k, 0, c)], a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2); return [0, 1, 2].map(q => .5 * (2 * b[q] + (d[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * f * f + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * f * f * f)); };

export function hookMesh() { const prof = [[0, 0], [.06, .02], [.11, .06], [.15, .13], [.175, .22], [.18, .34], [.17, .5], [.165, .72], [.165, 1], [.165, 3], [.165, 4.2]], pts = []; for (let i = 0; i <= 90; i++) { const y = i < 50 ? i / 50 : 1 + (i - 50) / 40 * 3.4; let k = prof.findIndex(p => p[1] >= y); if (k < 1) k = 1; const a = prof[k - 1], b = prof[Math.min(k, prof.length - 1)]; pts.push(new THREE.Vector2(Math.max(.001, y < .2 ? .178 * Math.sqrt(Math.max(0, 1 - Math.pow(1 - y / .2, 2))) : mix(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1] || 1)))), y)); }
  const g = new THREE.LatheGeometry(pts, 40), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), lip = ease((y - .17) / .07) * (1 - ease((y - .34) / .4)); if (x > 0 && lip > 0) { const cut = mix(.17, .015, lip); P.setX(i, Math.min(x, cut + .0 * z)); } } g.computeVertexNormals();
  const o = new THREE.Group(), metal = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#ecca90', metalness: .9, roughness: .32 }));
  const hp = [[.165, 4.3], [.25, 4.42], [.3, 4.7], [.3, 5.2], [.27, 6.2], [.25, 7.5], [.29, 9.5], [.31, 11], [.26, 11.7], [.12, 12], [0, 12.02]].map(p => new THREE.Vector2(...p)), handle = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(hp).getPoints(60), 32), new THREE.MeshPhysicalMaterial({ color: '#3f6b5c', roughness: .42, clearcoat: .6, clearcoatRoughness: .25 }));
  o.add(metal, handle); for (const m of o.children) m.castShadow = m.receiveShadow = true; return o; }

export function ballGeometry(radius = 1, r = .075) { const pts = [], n = 2600, T = 64; for (let i = 0; i <= n; i++) { const t = i / n, a = t * T * TAU, wrap = Math.floor(t * 8), f = t * 8 - wrap, tilt = wrap * 2.4, spread = (f - .5) * 1.7, R = radius * (.93 + .06 * Math.sin(i * .7 + wrap)); const c = Math.sqrt(Math.max(0, 1 - spread * spread * .72)), y = spread * .82, p = [Math.cos(a) * c, y, Math.sin(a) * c]; const ct = Math.cos(tilt), st = Math.sin(tilt), e = wrap * 1.7, ce = Math.cos(e), se = Math.sin(e); const q = [p[0] * ct - p[1] * st, p[0] * st + p[1] * ct, p[2]], l = Math.hypot(...q); pts.push([(q[0] * ce - q[2] * se) / l * R, q[1] / l * R, (q[0] * se + q[2] * ce) / l * R]); }
  const flat = pts.flat(), t = new Tube(pts.length, 6, r).set(flat), g = t.geometry, K = g.attributes.color, P = g.attributes.position; for (let i = 0; i < K.count; i++) { const l = Math.hypot(P.getX(i), P.getY(i), P.getZ(i)), s = clamp(.35 + (l - radius * .86) / (radius * .2) * .75, .3, 1.05); K.setXYZ(i, s, s, s); } return g; }

/* ---------- The work ----------
   steps run in the order she makes them. A block of N + 1 steps per row: N chains or stitches, then chain one and turn
   (after the last row that step is fastening off). done counts whole steps, t is progress through the next one. */
export const PHASES = { ch: 2, st: 5, turn: 3, off: 2 };
export class Work {
  constructor(studio, yarn) { this.st = studio; this.yarn = yarn; const copy = () => { const u = yarn.userData; yarn.userData = {}; const m = yarn.clone(); yarn.userData = u; m.vertexColors = true; return m; }; this.copy = copy; this.rig = new THREE.Group(); this.flip = new THREE.Group(); this.act = new THREE.Group(); this.rig.add(this.flip, this.act); studio.scene.add(this.rig);
    this.tubes = [0, 1, 2, 3].map(() => { const t = new Tube(260, 11), m = copy(); t.mesh = new THREE.Mesh(t.geometry, m); t.mesh.castShadow = t.mesh.receiveShadow = true; t.mesh.frustumCulled = false; t.geometry.attributes.color.array.fill(.94); this.act.add(t.mesh); return t; });
    this.hook = hookMesh(); this.act.add(this.hook); this.ball = new THREE.Mesh(ballGeometry(), copy()); this.ball.castShadow = this.ball.receiveShadow = true; studio.scene.add(this.ball); this.done = 0; this.t = 0; }
  // grid[row][col], row 0 at the bottom, columns from the left of the picture. colours are hex values.
  load(grid, colours, hand = 1) { this.grid = grid; this.hand = hand; this.N = grid[0].length; this.R = grid.length; this.colours = colours.map(c => new THREE.Color(c)); const { N, R } = this, big = N * R > 1100;
    for (const m of Object.values(this.inst || {})) { this.flip.remove(m); m.dispose(); m.geometry.dispose(); } this.S = toScene(hand);
    const parts = stitchParts(hand, big ? 3 : 4, big ? 6 : 8), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1), I = this.inst = {}; const count = { B: N * R, C: (N - 1) * (R + 1), D: R + 1, E: R + 1, K: N };
    for (const k in count) { const m = I[k] = new THREE.InstancedMesh(parts[k], this.yarn, count[k]); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.flip.add(m); } const at = { B: 0, C: 0, D: 0, E: 0, K: 0 }, put = (k, r, i, c) => { const odd = r % 2, x = this.x(i) * (odd ? 1 : -1), s = 1 + .035 * (rnd(r * 97 + i, 5) - .5); Q.setFromAxisAngle(Z, odd ? 0 : Math.PI); M.compose(new THREE.Vector3(x, (rnd(i, r) - .5) * .04, this.z(r)), Q, one.clone().multiplyScalar(s)); I[k].setMatrixAt(at[k], M); I[k].setColorAt(at[k]++, this.colours[c].clone().multiplyScalar((r ? .96 : 1.2) + .08 * rnd(i, r + 50))); };
    for (let r = 0; r <= R; r++) { put('D', r, 0, this.colourAt(r, 0)); for (let i = 0; i < N; i++) { put(r ? 'B' : 'K', r, i, r ? this.colourAt(r, i) : this.colourAt(1, 0)); put(i < N - 1 ? 'C' : 'E', r, i, this.nextColour(r, i)); } }
    // the starting tail
    const tail = [[-.3, .7, -.2], [-.62, .82, .1], [-.95, .7, .22], [-.85, .48, .05], [-.6, .56, -.2], [-.8, .74, -.24], [-1.15, .6, -.1], [-1.7, .2, -.1], [-2.5, .05, .1], [-3.2, -.5, .1]].map(p => this.S(p)); this.tail ||= (() => { const t = new Tube(120, 8); t.mesh = new THREE.Mesh(t.geometry, this.copy()); t.mesh.castShadow = t.mesh.receiveShadow = true; this.flip.add(t.mesh); return t; })(); this.tail.set(curve(tail, 8), 1); this.tail.mesh.material.color.copy(this.colours[this.colourAt(0, 0)]); this.tail.mesh.position.set(-this.x(0), 0, this.z(0)); this.tail.mesh.rotation.z = Math.PI; 
    const last = R % 2 ? 1 : -1; this.end ||= (() => { const t = new Tube(120, 8); t.mesh = new THREE.Mesh(t.geometry, this.copy()); t.mesh.castShadow = t.mesh.receiveShadow = true; this.flip.add(t.mesh); return t; })(); this.end.set(curve([[.12, .68, -.2], [.02, .82, .02], [.2, .92, .17], [.46, .84, .16], [.62, .6, -.05], [1, .5, -.2], [1.7, .7, -.1], [2.5, .3, -.2], [3.2, .4, -.3]].map(p => this.S(p)), 8), 1); this.end.mesh.material.color.copy(this.colours[this.colourAt(R, N - 1)]); this.end.mesh.position.set(this.x(N - 1) * last, 0, this.z(R)); this.end.mesh.rotation.z = last > 0 ? 0 : Math.PI; return this; }
  x(k) { return this.hand * ((this.N - 1) / 2 - k); } // where stitch k of any row sits on screen: always worked the same way
  z(r) { return -(r - (this.R + 1) / 2) * H; }
  col(r, k) { return (r % 2 === 1) === (this.hand === 1) ? this.N - 1 - k : k; }
  colourAt(r, k) { r = Math.max(1, r); return this.grid[r - 1][this.col(r, r === 1 && k === undefined ? 0 : k)]; }
  nextColour(r, k) { if (!r) return this.colourAt(1, 0); if (k < this.N - 1) return this.colourAt(r, k + 1); return r < this.R ? this.colourAt(r + 1, 0) : this.colourAt(r, k); }
  get total() { return (this.R + 1) * (this.N + 1); }
  step(s) { const n = this.N + 1, row = Math.floor(s / n), k = s % n; return { row, k, kind: k < this.N ? row ? 'st' : 'ch' : row < this.R ? 'turn' : 'off' }; }
  // Draws the piece with `done` steps finished and t (0-1) of the next one.
  show(done, t = 0, ballAt = null) { const { N, R, inst: I } = this; done = clamp(done, 0, this.total); const over = done >= this.total, s = over ? { row: R, k: N, kind: 'off' } : this.step(done); if (over) t = 1;
    const made = over ? this.total : done, full = Math.floor(made / (N + 1)), j = made % (N + 1), ends = over; // loops already closed; the newest is still on the hook
    const f = PHASES[s.kind], q = Math.min(f - 1e-6, clamp(t) * f), ph = Math.floor(q), u = t >= 1 ? 1 : q - ph; this.now = { ...s, phase: ph, u };
    I.D.count = full + (j > 0 ? 1 : 0); I.C.count = full * (N - 1) + clamp(j - 1, 0, N - 1); I.E.count = full + (s.kind === 'turn' && ph === 2 ? 1 : 0); I.K.count = full ? N : clamp(j, 0, N); I.B.count = Math.max(0, (over ? N * R : (s.row - 1) * N + Math.min(s.k, N)));
    const turn = s.kind === 'turn' && ph === 2 ? ease(u) : 0; this.turning = turn; this.flip.rotation.z = this.hand * Math.PI * (s.row + 1 + turn); this.act.visible = !(turn > 0 && turn < 1);
    const kk = s.k, x = this.x(turn ? 0 : Math.min(kk, N - 1)), row = turn ? s.row + 1 : s.row; this.act.position.set(x, 0, this.z(row)); this.focus = [mix(this.x(Math.min(kk, N - 1)), this.x(0), turn), this.z(mix(s.row, row, turn))];
    if (over) this.flip.rotation.z = 0; /* finished: always show the front */ this.end.mesh.visible = over; this.tail.mesh.visible = true; if (over) { this.act.visible = false; this.ball.visible = false; I.E.count = full - 1; return this; }
    const far = ballAt ? [-(ballAt[0] - x) * this.hand, -(ballAt[2] - this.z(row)), ballAt[1]] : [9, 1.4, -.5], A0 = turn ? D : kk === 0 && (s.kind !== 'turn') ? D : shift(kk >= N ? E : C, kk >= N ? 0 : -1);
    const p = this.pose(s, ph, u, A0, turn, far), S = this.S, c0 = s.kind === 'turn' || s.kind === 'off' ? this.nextColour(s.row, N - 1) : s.kind === 'ch' ? this.colourAt(1, 0) : this.colourAt(s.row, kk), c1 = s.kind === 'st' && ph >= 3 ? this.nextColour(s.row, kk) : c0;
    const T = this.tubes, draw = (i, pts, per, c, end = 0) => { T[i].mesh.visible = !!pts; if (!pts) return; T[i].set(curve(pts.map(S), per), end); T[i].mesh.material.color.copy(this.colours[c]); };
    draw(0, p.A, 7, c0); draw(1, p.B, 7, c0); draw(2, p.C, 7, c1, p.cut || 0); draw(3, null);
    this.ball.material.color.copy(this.colours[c1]); this.ball.visible = !p.cut;
this.hook.visible = true; this.aim(p.hook); return this; }
  aim(h) { const S = this.S; const tip = S(h.tip), d = unit(S(h.dir)), y = d.map(a => -a); let nx = S([.35, -.8, -.3]); nx = unit(add(nx, y, -dot(nx, y))); this.hook.matrixAutoUpdate = false; this.hook.matrix.makeBasis(new THREE.Vector3(...nx), new THREE.Vector3(...y), new THREE.Vector3(...cross(nx, y))).setPosition(...tip); this.hook.matrixWorldNeedsUpdate = true; }
  // Yarn waiting to be used: from the work, behind it, off to the ball.
  slack(from, n, far, skip = 0) { const w = [from, add(from, [.8, -.36, -.46]), add(from, [2.4, -.3, -.55]), V(add(from, [2.4, -.3, -.55]), far, .55), far]; return Array.from({ length: n }, (_, i) => along(w, Math.pow((i + skip) / (n - 1 + skip), 1.5))); }
  pose(s, ph, u, A0, turn, far) { const e = ease(u), nA = A0.length - 1, end = A0[nA], TL = 7;
    if (s.kind === 'turn' && turn) { const h = REST; return { A: held(D, h, .85), B: null, C: this.slack(D[8], 16, far), hook: h }; }
    if (s.kind === 'off') { const h0 = shiftHook(REST, 1), h = ph ? blendHook(h0, hook([1.5, 3.9, .9], [.7, .55, -.3]), e) : h0, L = held(E, h, .85), base = E[8], stub = add(base, [2.4, -.35, -.35]), line = E.map((q, i) => i < 2 ? q : V(E[1], add(h.tip, h.dir, -.4), (i - 1) / 7)), run = to => Array.from({ length: 10 }, (_, i) => add(V(base, to, i / 9), [0, Math.sin(i / 9 * Math.PI) * -.25, 0]));
      if (!ph) return { A: L, B: null, C: u < .5 ? this.slack(base, 14, far) : run(V(add(base, [4, .1, -.3]), stub, ease(u * 2 - 1))), cut: u >= .5 ? 1 : 0, hook: h };
      return { A: L.map((q, i) => V(q, line[i], ease(u * 2.4 - 1.1))), B: null, C: u < .5 ? run(V(stub, add(base, [.25, 0, 0]), ease(u * 2))) : null, cut: 1, hook: h }; }
    if (s.kind === 'ch' || s.kind === 'turn') { // chain: wrap, pull through
      const T = s.kind === 'turn', path = T ? shift(D, 0).map(q => [-q[0], q[1] + H, -q[2]]) : s.k === this.N - 1 ? E : C, r0 = T ? shiftHook(REST, 1) : REST; // a turning chain is made before the flip, so its loop is drawn from the old side
      const wrapN = 9 + TL, C0 = this.slack(end, wrapN, far), yo = h => { const R = ring(h, .16, add(h.tip, [.2, -.6, -.7])); return [end, V(end, R[0], .55), ...R, ...this.slack(R[4], wrapN - 7, far, 1).map((q, i) => i ? q : add(q, [.12, -.08, -.1]))]; };
      if (!ph) return { A: held(A0, r0, .85), B: null, C: yo(r0).map((q, i) => V(C0[i], q, e)), hook: r0 };
      const back = T ? shiftHook(OFF, 1) : OFF, nx = T ? shiftHook(hook([.15, 2.25, .5], REST.dir), 1) : shiftHook(REST, 1), a = ease(u / .55), b = ease((u - .5) / .5), h = u < .5 ? blendHook(r0, hook(add(back.tip, back.dir, -.55), back.dir), a) : blendHook(hook(add(back.tip, back.dir, -.55), back.dir), nx, b), off = ease((u - .22) / .4);
      const loop = held(path, h, mix(.16, .85, b)), lead = [...loop, ...this.slack(path[8], TL + 1, far).slice(1)]; return { A: held(A0, h, mix(.85, -.1, clamp(u / .4))).map((q, i) => V(q, A0[i], off)), B: null, C: [end, ...lead].slice(0).map((q, i) => i < 2 ? q : V(yo(h)[Math.min(i, wrapN - 1)], q, ease(u * 1.6))), hook: h }; }
    // the stitch itself
    const nB = B.length, tot = nB + 9 + TL, all0 = this.slack(end, tot, far), wrap1 = h => { const R = ring(h, .16, add(h.tip, [.3, -.7, -.2])); return [end, V(end, R[0], .3), V(end, R[0], .6), V(end, R[0], .8), ...R, ...this.slack(R[4], tot - 9, far, 1)]; };
    const cOut = B[nB - 1], rest = this.slack(cOut, 9 + TL, far), wrap2 = h => { const R = ring(h, .15, add(h.tip, [.2, -.6, -.7])); return [cOut, V(cOut, R[0], .55), ...R, ...this.slack(R[4], 2 + TL, far, 1)]; };
    const split = a => ({ B: a.slice(0, nB + 1), C: a.slice(nB) });
    if (ph === 0) { const a = ease(u / .5), b = ease((u - .42) / .58), h = u < .42 ? blendHook(REST, PRE, a) : blendHook(blendHook(REST, PRE, a), IN, b); return { A: held(A0, h, mix(.85, 2, e)), ...split(all0), hook: h }; }
    if (ph === 1) return { A: held(A0, IN, 2), ...split(all0.map((q, i) => V(q, wrap1(IN)[i], e))), hook: IN };
    if (ph === 2) { const a = ease(u / .55), b = ease((u - .45) / .55), P2 = hook([-.12, -.24, .42], IN.dir), h = u < .45 ? blendHook(IN, P2, a) : blendHook(blendHook(IN, P2, a), OUT, b), to = [...heldB(h, mix(.16, .42, b)), ...rest], w = wrap1(h), sm = w.map((q, i) => V(q, to[i], ease(u * 1.5))); return { A: held(A0, h, mix(2, .92, ease(u * 1.3))), ...split(sm), hook: h }; }
    if (ph === 3) { const w = wrap2(OUT); return { A: held(A0, OUT, .92), B: [...heldB(OUT, .42), rest[0]], C: rest.map((q, i) => V(q, w[i], e)), hook: OUT }; }
    const path = s.k === this.N - 1 ? E : C, nx = shiftHook(REST, 1), mid = hook(add(OUT.tip, OUT.dir, -.62), OUT.dir), a = ease(u / .55), b = ease((u - .5) / .5), h = u < .5 ? blendHook(OUT, mid, a) : blendHook(mid, nx, b), offB = ease((u - .12) / .4), offA = ease((u - .25) / .4), w = wrap2(h), to = [...held(path, h, mix(.15, .85, b)), ...this.slack(path[8], TL, far, 1)];
    return { A: held(A0, h, mix(.92, -.1, clamp(u / .5))).map((q, i) => V(q, A0[i], offA)), B: [...heldB(h, mix(.42, -.1, clamp(u / .35))).map((q, i) => V(q, B[i], offB)), cOut], C: w.map((q, i) => V(q, to[i], ease(u * 1.7))), hook: h }; }
}
// The slip knot that starts everything: lay a loop, pull a second loop through it, tighten it on the hook.
const LAY = [[-3.4, .2, -.3], [-1.6, .3, -.3], [-.3, .4, -.3], [.7, .7, -.3], [1.1, 1.4, -.28], [.6, 2.1, -.2], [-.3, 2.15, -.12], [-.85, 1.5, 0], [-.55, .8, .1], [.1, .35, .12], [.7, .1, .05], [1.3, -.05, -.05], [1.9, -.1, -.15], [2.5, -.1, -.25], [3.1, -.05, -.3], [3.8, 0, -.3], [4.6, .05, -.3], [5.6, .1, -.3], [7, .2, -.3], [9, .3, -.3]];
const STRAIGHT = LAY.map((q, i) => [-3.4 + i * .68, .3 + .12 * Math.sin(i * .6), -.3]);
const THROUGH = LAY.map((q, i) => i < 9 ? q : [[-.2, .3, -.25], [-.1, .9, -.42], [-.05, 1.6, -.12], [-.05, 2.5, .22], [.2, 3.05, .22], [.48, 2.5, .22], [.42, 1.6, -.12], [.5, .9, -.42], [1.2, .2, -.4], [4, .1, -.35], [9, .3, -.3]][i - 9]);
Work.prototype.knot = function (t) { const q = Math.min(2.9999, clamp(t) * 3), ph = Math.floor(q), u = t >= 1 ? 1 : q - ph, e = ease(u), I = this.inst, T = this.tubes; for (const k in I) I[k].count = 0; this.now = { kind: 'knot', phase: ph, u, row: 0, k: 0 }; this.turning = 0; this.tail.mesh.visible = this.end.mesh.visible = false; this.act.visible = true; this.ball.visible = true; this.flip.rotation.z = Math.PI; this.act.position.set(this.x(0), 0, this.z(0)); this.focus = [this.x(0) + this.hand * .2, this.z(0) - .4];
  const c = this.colourAt(1, 0), far = hook([-1.6, 2.6, 1.4], REST.dir), h = blendHook(far, REST, ease(u * 1.7)); let pts;
  if (ph === 0) pts = STRAIGHT.map((q, i) => V(q, LAY[i], e)); else if (ph === 1) pts = LAY.map((q, i) => V(q, THROUGH[i], e));
  else { const R = ring(h, .85, [-.55, .7, -.1]), loop = held(D, h, .85), small = i => { const a = -1.9 + i * 1.25; return [-.55 + Math.cos(a) * .2, .6 + Math.sin(a) * .24, -.1 + .12 * Math.sin(i * 1.7)]; }, tight = THROUGH.map((q, i) => i < 2 ? [[-3.2, -.5, -.3], [-1.5, .3, -.2]][i] : i < 10 ? small(i - 2) : i === 10 ? D[0] : i < 16 ? R[i - 11] : i === 16 ? D[8] : this.slack(D[8], 4, [9, 1.4, -.5])[i - 16]); pts = THROUGH.map((q, i) => V(q, tight[i], ease(u * 1.5 - .5))); }
  T[0].mesh.visible = T[1].mesh.visible = T[3].mesh.visible = false; T[2].mesh.visible = true; T[2].set(curve(pts.map(this.S), 11), 1); T[2].mesh.material.color.copy(this.colours[c]); this.ball.material.color.copy(this.colours[c]); this.hook.visible = ph === 2; this.aim(h); return this; };
const shiftHook = (h, d) => ({ tip: [h.tip[0] + d, h.tip[1], h.tip[2]], dir: h.dir });

export function yarnMaterial(engine) { const m = engine.create({ id: '_yarn', params: { twist: 1, fibre: .55, dull: .95 }, bump: .4, relief: .65, wear: .2 }, 512); engine.repeat(m, 1, 1); m.vertexColors = true; m.aoMapIntensity = .5; m.sheen = .6; m.sheenRoughness = .6; m.sheenColor.set('#cfc3b6'); return m; }
