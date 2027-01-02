import * as THREE from "three";

// Every part of the character is sculpted here in code: no model file to download.
// Head centre is the origin, the chin is near y = -1, +z faces the camera.

export type V3 = [number, number, number];

export function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const gauss = (d: number, s: number) => Math.exp(-(d * d) / (2 * s * s));
/** Smoothstep that also works with a > b. */
const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export const EYE = { x: 0.335, y: -0.18, w: 0.142, h: 0.112, r: 0.182 };

/* ---------- head ---------- */

let headCache: { geo: THREE.BufferGeometry; surf: (x: number, y: number) => number } | null = null;

/** Sculpts a face out of a dense sphere: jaw, cheeks, nose, lips and real eye openings. */
export function makeHead() {
  if (headCache) return headCache;
  const geo = new THREE.SphereGeometry(1, 180, 140);
  const p = geo.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const front: number[] = [];
  const skin = new THREE.Color("#ffd3ba"), blush = new THREE.Color("#ff9c8f"), lip = new THREE.Color("#e58a84"), deep = new THREE.Color("#5a2028");
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = smooth(-0.1, -1, y);
    let X = x * 0.7 * (1 - 0.2 * k);
    const Y = y * 1.02;
    let Z = z > 0 ? 0.84 * Math.pow(z, 0.84) * (1 - 0.05 * k) : z * 0.9 * (1 - 0.35 * k);
    c.copy(skin);
    if (z > 0) {
      const ax = Math.abs(X);
      Z += 0.1 * gauss(Y + 0.95, 0.12) * gauss(X, 0.17);
      Z -= 0.03 * gauss(ax - 0.42, 0.1) * gauss(Y + 0.62, 0.1);
      Z += 0.03 * gauss(ax - 0.36, 0.15) * gauss(Y + 0.45, 0.14);
      Z += 0.022 * gauss(X, 0.06) * smooth(0.02, -0.4, Y) * smooth(-0.62, -0.5, Y);
      Z += 0.046 * gauss(X, 0.044) * gauss(Y + 0.5, 0.055);
      Z += 0.012 * gauss(ax - 0.055, 0.028) * gauss(Y + 0.535, 0.03);
      Z += 0.012 * gauss(X, 0.13) * gauss(Y + 0.705, 0.024);
      Z += 0.02 * gauss(X, 0.11) * gauss(Y + 0.785, 0.03);
      Z -= 0.018 * gauss(X, 0.13) * gauss(Y + 0.745, 0.014);
      Z -= 0.045 * gauss(ax - EYE.x, 0.17) * gauss(Y - EYE.y, 0.12);
      front.push(X, Y, Z);
      const e = ((ax - EYE.x) / EYE.w) ** 2 + ((Y - EYE.y) / EYE.h) ** 2;
      const hole = smooth(1.16, 0.84, e);
      c.lerp(blush, 0.14 * gauss(ax - 0.4, 0.13) * gauss(Y + 0.45, 0.085) + 0.05 * gauss(X, 0.06) * gauss(Y + 0.5, 0.05));
      c.lerp(lip, 0.4 * gauss(X, 0.09) * gauss(Y + 0.768, 0.034) + 0.16 * gauss(X, 0.09) * gauss(Y + 0.71, 0.02));
      c.lerp(blush, 0.12 * smooth(2.1, 1.1, e));
      c.lerp(deep, hole);
      Z -= 0.24 * hole;
    }
    X *= 1;
    p.setXYZ(i, X, Y, Z);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const surf = (x: number, y: number) => {
    let best = 9, z = 0;
    for (let i = 0; i < front.length; i += 3) {
      const d = (front[i] - x) ** 2 + (front[i + 1] - y) ** 2;
      if (d < best) (best = d), (z = front[i + 2]);
    }
    return z;
  };
  return (headCache = { geo, surf });
}

/* ---------- swept shapes: hair locks, brows, lashes, piping ---------- */

type SweepOpts = { segs?: number; radial?: number; out?: (p: THREE.Vector3) => THREE.Vector3 };

/** Sweeps an ellipse along a curve. `w` and `h` give its width and thickness at t. */
export function sweep(curve: THREE.Curve<THREE.Vector3>, w: (t: number) => number, h: (t: number) => number, o: SweepOpts = {}) {
  const { segs = 16, radial = 8, out = (v) => v.clone().normalize() } = o;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    curve.getPoint(t, P);
    curve.getTangent(t, T);
    const n = out(P);
    n.addScaledVector(T, -n.dot(T)).normalize();
    const b = new THREE.Vector3().crossVectors(T, n).normalize();
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const cw = Math.cos(a) * w(t), ch = Math.sin(a) * h(t);
      pos.push(P.x + b.x * cw + n.x * ch, P.y + b.y * cw + n.y * ch, P.z + b.z * cw + n.z * ch);
      uv.push(j / radial, t);
    }
  }
  const row = radial + 1;
  for (let i = 0; i < segs; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * row + j;
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
export const curveOf = (pts: V3[]) => new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q)));

function merge(list: THREE.BufferGeometry[], names: string[]) {
  const g = new THREE.BufferGeometry();
  for (const n of names) {
    const size = list[0].attributes[n].itemSize;
    const arr = new Float32Array(list.reduce((s, x) => s + x.attributes[n].array.length, 0));
    let o = 0;
    for (const x of list) arr.set(x.attributes[n].array as Float32Array, o), (o += x.attributes[n].array.length);
    g.setAttribute(n, new THREE.BufferAttribute(arr, size));
  }
  const idx: number[] = [];
  let base = 0;
  for (const x of list) {
    const ix = x.index!.array;
    for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base);
    base += x.attributes.position.count;
  }
  g.setIndex(idx);
  return g;
}

/** A point over the skull: polar angle from the crown, azimuth from the front, and how far it lifts off. */
function scalp(theta: number, phi: number, lift: number): V3 {
  return [0.76 * lift * Math.sin(theta) * Math.sin(phi), 1.02 * lift * Math.cos(theta) + 0.02, 0.9 * lift * Math.sin(theta) * Math.cos(phi)];
}

let hairCache: THREE.BufferGeometry | null = null;

/** About 190 tapered locks in layers, all growing from the crown. */
export function makeHair() {
  if (hairCache) return hairCache;
  const r = rng(11);
  const j = (s: number) => (r() - 0.5) * 2 * s;
  const locks: THREE.BufferGeometry[] = [];
  const tones = ["#f4e8ef", "#e6d2de", "#d0afc3", "#fbf5f9", "#b08aa6"].map((h) => new THREE.Color(h));
  const add = (t0: number, t1: number, p0: number, p1: number, l0: number, l1: number, flick: number, width: number, tone = 0, root = 0.55) => {
    const pts: V3[] = [];
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const lift = l0 + (l1 - l0) * t + 0.05 * Math.sin(t * Math.PI) + flick * t * t * t;
      pts.push(scalp(t0 + (t1 - t0) * t, p0 + (p1 - p0) * (t * t * 0.6 + t * 0.4), lift));
    }
    const prof = (t: number) => Math.max(0.002, Math.pow(Math.sin(Math.PI * Math.min(1, Math.pow(t * 0.985 + 0.015, 0.6))), 0.85));
    const g = sweep(curveOf(pts), (t) => width * prof(t), (t) => width * 0.34 * prof(t), { segs: 14, radial: 6 });
    const n = g.attributes.position.count, ph = r() * 6.28;
    const sway = new Float32Array(n * 2), col = new Float32Array(n * 3);
    const c = tones[Math.min(4, Math.floor(r() * 3.4) + tone)], dark = new THREE.Color("#7d5876"), q = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const t = g.attributes.uv.getY(i);
      sway.set([t * t, ph], i * 2);
      q.copy(c).lerp(dark, 0.42 * (1 - smooth(0, 0.4, t)) * (tone ? 1 : root) + 0.14 * smooth(0.75, 1, t));
      col.set([q.r, q.g, q.b], i * 3);
    }
    g.setAttribute("aSway", new THREE.BufferAttribute(sway, 2));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    locks.push(g);
  };
  // long under layer: sides and back, down to the nape
  for (let i = 0; i < 44; i++) {
    const phi = 1.12 + (i / 43) * (Math.PI * 2 - 2.24);
    add(0.5, 2.15 + j(0.16), phi, phi + j(0.12), 1.05, 0.98, 0.02 + r() * 0.13, 0.15, 1);
  }
  // side locks in front of the ears
  for (const s of [1, -1])
    for (let i = 0; i < 7; i++) add(0.55, 1.95 + j(0.2), s * (0.95 + i * 0.07), s * (0.98 + i * 0.07 + j(0.04)), 1.09, 1.02, -0.05 + r() * 0.09, 0.13, i % 2);
  // middle layer
  for (let i = 0; i < 46; i++) {
    const phi = 0.8 + (i / 45) * (Math.PI * 2 - 1.6);
    add(0.25, 1.45 + j(0.28), phi + j(0.08), phi + j(0.3), 1.1, 1.13, 0.05 + r() * 0.2, 0.155, r() > 0.6 ? 1 : 0);
  }
  // fringe: a loose centre parting, points falling between and beside the eyes
  for (let i = 0; i < 17; i++) {
    const u = (i / 16) * 2 - 1;
    const len = 1.47 + 0.2 * Math.abs(u) + (i % 2 ? 0 : 0.15) + (i === 8 ? 0.06 : 0) + j(0.05);
    add(0.12 + r() * 0.15, len, u * 0.75 + j(0.05), u * 0.98 + j(0.06) + 0.05, 1.07, 1.05, 0.03 + r() * 0.05, 0.13 + r() * 0.035, i % 3 === 1 ? 1 : 0);
  }
  for (let i = 0; i < 20; i++) {
    const u = (i / 19) * 2 - 1;
    add(0.05 + r() * 0.1, 1.08 + j(0.2), u * 1.2, u * 1.25 + j(0.12), 1.17, 1.18, 0.06 + r() * 0.16, 0.135, i % 4 === 1 ? 1 : 0, 0.2);
  }
  // tousled crown
  for (let i = 0; i < 40; i++) {
    const phi = (i / 40) * Math.PI * 2;
    add(0.04, 0.72 + j(0.25), phi, phi + j(0.4), 1.13, 1.24, 0.08 + r() * 0.3, 0.15, 0, 0.1);
  }
  hairCache = merge(locks, ["position", "normal", "uv", "color", "aSway"]);
  return hairCache;
}

/* ---------- eyes ---------- */

/** The upper lash line, drawn on the lid's edge so it closes with the lid. */
export function makeLash(side: 1 | -1) {
  const R = EYE.r + 0.014;
  const pts: V3[] = [];
  for (let i = 0; i <= 10; i++) {
    const a = -0.78 + (i / 10) * 1.62;
    pts.push([side * R * Math.sin(a), i === 10 ? -0.012 : 0, R * Math.cos(a)]);
  }
  return sweep(curveOf(pts), (t) => 0.006 + 0.02 * Math.pow(Math.sin(Math.PI * Math.min(0.97, 0.12 + t * 0.72)), 0.8), (t) => 0.012 * (1 - t * 0.5), { segs: 24, radial: 8 });
}

export function makeBrow(side: 1 | -1) {
  const { surf } = makeHead();
  const pts = [0, 0.25, 0.5, 0.75, 1].map((t): V3 => {
    const x = side * (0.15 + t * 0.37), y = -0.025 + t * 0.085 - 0.05 * t ** 4;
    return [x, y, surf(x, y) + 0.008];
  });
  return sweep(curveOf(pts), (t) => 0.031 * Math.sin(Math.PI * (0.24 + t * 0.72)), () => 0.014, { segs: 16, radial: 6 });
}

/** Mouth line with a second shape for the smile. */
export function makeMouth() {
  const { surf } = makeHead();
  const line = (w: number, up: number) =>
    sweep(
      curveOf([-1, -0.6, -0.25, 0, 0.25, 0.6, 1].map((u): V3 => {
        const x = u * w, y = -0.746 + up * u * u - 0.006 * Math.cos(u * 6) * (1 - Math.abs(u));
        return [x, y, surf(x, y) + 0.006];
      })),
      (t) => 0.0035 + 0.0055 * Math.sin(Math.PI * t),
      () => 0.006,
      { segs: 24, radial: 6 },
    );
  const g = line(0.115, 0), smile = line(0.165, 0.032);
  g.morphAttributes.position = [smile.attributes.position];
  return g;
}

/* ---------- clothes ---------- */

const COAT: [number, number, number, number][] = [
  // y, half width, half depth, front opening (half angle)
  [-1.5, 0.5, 0.4, 0.95],
  [-1.62, 0.84, 0.48, 0.92],
  [-1.78, 1.14, 0.55, 0.85],
  [-2.05, 1.3, 0.63, 0.7],
  [-2.5, 1.24, 0.68, 0.48],
  [-3.0, 1.1, 0.65, 0.25],
  [-3.5, 1.01, 0.63, 0.1],
  [-4.2, 1.12, 0.7, 0.14],
  [-5.0, 1.28, 0.8, 0.24],
];
function coatAt(v: number) {
  const f = v * (COAT.length - 1), i = Math.min(COAT.length - 2, Math.floor(f)), t = f - i;
  const c = (k: number) => {
    const a = COAT[Math.max(0, i - 1)][k], b = COAT[i][k], d = COAT[i + 1][k], e = COAT[Math.min(COAT.length - 1, i + 2)][k];
    return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
  };
  return [c(0), c(1), c(2), c(3)];
}
/** Torso surface. `inset` shrinks it (lining, shirt); `open` keeps the front opening. */
export function makeTorso(inset: number, open: boolean, v0 = 0, v1 = 1, vneck = 0) {
  const A = 72, B = 52, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= B; i++) {
    const [y, rx, rz, gap] = coatAt(v0 + (i / B) * (v1 - v0));
    const g0 = open ? gap : 0;
    for (let j = 0; j <= A; j++) {
      const a = g0 + (j / A) * (Math.PI * 2 - g0 * 2);
      const fold = open ? 0.014 * Math.sin(a * 7 + y * 3.1) * Math.sin(y * 4.3 + a * 2) + 0.01 * Math.sin(y * 11 + Math.sin(a * 3) * 2.5) * smooth(-2.3, -3, y) : 0;
      const s = Math.sin(a), c = Math.cos(a), k = 1 - inset + fold;
      const drop = vneck * (1 - i / B) ** 3 * Math.exp(-(Math.min(a, Math.PI * 2 - a) ** 2) / 0.12);
      pos.push(Math.sign(s) * Math.pow(Math.abs(s), 0.86) * rx * k, y - drop, c * rz * k);
      uv.push((j / A) * 8, (i / B) * 8);
    }
  }
  for (let i = 0; i < B; i++)
    for (let j = 0; j < A; j++) {
      const a = i * (A + 1) + j;
      idx.push(a, a + A + 1, a + 1, a + 1, a + A + 1, a + A + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** The coat's front edge, for the red piping. */
export function coatEdge(side: 1 | -1) {
  const pts: V3[] = [];
  for (let i = 3; i <= 20; i++) {
    const [y, rx, rz, gap] = coatAt(i / 20);
    pts.push([side * Math.pow(Math.sin(gap), 0.86) * rx * 1.005, y, Math.cos(gap) * rz * 1.01]);
  }
  return curveOf(pts);
}

/** Sleeve along -y, with soft folds near the elbow. */
export function makeSleeve(len: number, r0: number, r1: number, phase: number) {
  const pts: V3[] = [[0, 0.06, 0], [0, -len / 2, 0], [0, -len, 0]];
  const f = (t: number) => Math.sin(Math.PI * Math.min(0.5, t * 4 + 0.16)) * (r0 + (r1 - r0) * t) + (0.012 * Math.sin(t * 9 + phase) + 0.008 * Math.sin(t * 23 + phase * 2)) * Math.sin(t * Math.PI);
  return sweep(curveOf(pts), f, f, { segs: 28, radial: 20, out: () => new THREE.Vector3(0, 0, 1) });
}

/** Places `count` fur tufts around a tube; returns matrices for an InstancedMesh. */
export function furMatrices(curve: THREE.Curve<THREE.Vector3>, radius: (t: number) => number, count: number, seed: number, len = 0.17) {
  const r = rng(seed), list: THREE.Matrix4[] = [];
  const P = new THREE.Vector3(), T = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < count; i++) {
    const t = (i + r()) / count;
    curve.getPoint(t, P);
    curve.getTangent(t, T);
    const n = new THREE.Vector3(0.31, 0.9, 0.2).addScaledVector(T, -T.dot(new THREE.Vector3(0.31, 0.9, 0.2))).normalize();
    n.applyAxisAngle(T, r() * Math.PI * 2);
    const at = P.clone().addScaledVector(n, radius(t) * 0.86);
    const dir = n.clone().multiplyScalar(0.55).addScaledVector(T, (r() - 0.5) * 0.9).add(new THREE.Vector3((r() - 0.5) * 0.5, -0.6, (r() - 0.5) * 0.5)).normalize();
    const s = 0.7 + r() * 0.7;
    list.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromUnitVectors(up, dir), new THREE.Vector3(s, s * (len / 0.17), s)));
  }
  return list;
}

/* ---------- fox mask ---------- */

/** Kitsune mask: a polar height field with a pointed muzzle, flat-mapped for the painted face. */
export function makeFoxMask() {
  const A = 96, R = 40, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= R; i++)
    for (let j = 0; j <= A; j++) {
      const a = (j / A) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), t = i / R;
      const down = Math.max(0, -c);
      const w = 0.37 * (1 - 0.62 * smooth(0.35, 1, down)), h = c > 0 ? 0.3 : 0.3 + 0.17 * smooth(0, 1, down);
      const x = s * w * t, y = c * h * t;
      const z = 0.17 * Math.sqrt(Math.max(0, 1 - t * t * 0.98)) + 0.15 * gauss(x, 0.075) * gauss(y + 0.25, 0.11) - 0.02 * gauss(Math.abs(x) - 0.16, 0.05) * gauss(y - 0.02, 0.04);
      pos.push(x, y, z);
      uv.push(x / 0.8 + 0.5, (y + 0.085) / 0.8 + 0.5);
    }
  for (let i = 0; i < R; i++)
    for (let j = 0; j < A; j++) {
      const a = i * (A + 1) + j;
      idx.push(a, a + 1, a + A + 1, a + 1, a + A + 2, a + A + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
