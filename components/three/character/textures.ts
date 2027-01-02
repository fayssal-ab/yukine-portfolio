import * as THREE from "three";
import { rng } from "./geometry";

// Small canvas-painted textures, made once in the browser.

const cache = new Map<string, THREE.CanvasTexture>();
function paint(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, srgb = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const el = document.createElement("canvas");
  el.width = w;
  el.height = h;
  draw(el.getContext("2d")!);
  const t = new THREE.CanvasTexture(el);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

/** Eyeball: crimson iris melting into gold, as in the portrait. The iris sits at the sphere's +z. */
export const eyeTexture = () =>
  paint("eye", 2048, 1024, (c) => {
    c.fillStyle = "#fdf4f2";
    c.fillRect(0, 0, 2048, 1024);
    const x = 512, y = 512, R = 156;
    const s = c.createRadialGradient(x, y + 60, R, x, y, 420);
    s.addColorStop(0, "rgba(255,255,255,0)");
    s.addColorStop(1, "rgba(206,140,150,.75)");
    c.fillStyle = s;
    c.fillRect(0, 0, 1024, 1024);
    c.save();
    c.beginPath();
    c.ellipse(x, y, R * 0.84, R * 1.1, 0, 0, 7);
    c.clip();
    const g = c.createLinearGradient(0, y - R, 0, y + R);
    g.addColorStop(0, "#6d0414");
    g.addColorStop(0.3, "#d80f2a");
    g.addColorStop(0.66, "#f5222f");
    g.addColorStop(0.8, "#ff9a3c");
    g.addColorStop(1, "#ffd765");
    c.fillStyle = g;
    c.fillRect(x - R * 1.2, y - R * 1.2, R * 2.4, R * 2.4);
    const r = rng(5);
    for (let i = 0; i < 260; i++) {
      const a = r() * 6.283, d0 = R * (0.35 + r() * 0.15), d1 = R * (0.7 + r() * 0.28);
      c.strokeStyle = r() > 0.5 ? `rgba(255,214,140,${0.08 + r() * 0.2})` : `rgba(80,0,14,${0.1 + r() * 0.25})`;
      c.lineWidth = 1 + r() * 2.5;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * d0, y + Math.sin(a) * d0);
      c.lineTo(x + Math.cos(a) * d1, y + Math.sin(a) * d1);
      c.stroke();
    }
    c.restore();
    c.strokeStyle = "#35040d";
    c.lineWidth = 15;
    c.beginPath();
    c.ellipse(x, y, R * 0.84 - 5, R * 1.1 - 5, 0, 0, 7);
    c.stroke();
    c.fillStyle = "#12030a";
    c.beginPath();
    c.ellipse(x, y - 8, 42, 76, 0, 0, 7);
    c.fill();
  });

/** Fine streaks that run along each lock. */
export const hairTexture = () =>
  paint("hair", 256, 64, (c) => {
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 256, 64);
    // darker lock edges, so the clumps read like the drawn ones
    for (const u of [0, 128, 256]) {
      const g = c.createLinearGradient(u - 26, 0, u + 26, 0);
      g.addColorStop(0, "rgba(92,66,104,0)");
      g.addColorStop(0.5, "rgba(132,92,120,.6)");
      g.addColorStop(1, "rgba(92,66,104,0)");
      c.fillStyle = g;
      c.fillRect(u - 26, 0, 52, 64);
    }
    const r = rng(9);
    for (let i = 0; i < 150; i++) {
      c.fillStyle = `rgba(120,86,116,${r() * 0.3})`;
      c.fillRect(r() * 256, 0, 1 + r() * 2, 64);
    }
  });

/** Woven cloth, used as a bump map. */
export const clothTexture = () => {
  const t = paint("cloth", 128, 128, (c) => {
    const r = rng(3);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 128; x++) {
        const v = 128 + ((x + y) % 4 < 2 ? 34 : -34) + (r() - 0.5) * 50;
        c.fillStyle = `rgb(${v},${v},${v})`;
        c.fillRect(x, y, 1, 1);
      }
  }, false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  return t;
};

/** The painted fox face. */
export const maskTexture = () =>
  paint("mask", 512, 512, (c) => {
    c.fillStyle = "#fff8f2";
    c.fillRect(0, 0, 512, 512);
    c.lineCap = "round";
    const px = (x: number) => 256 + x, red = "#c8172c", ink = "#170811";
    c.fillStyle = red;
    c.beginPath();
    c.ellipse(256, 128, 15, 34, 0, 0, 7);
    c.fill();
    for (const s of [1, -1]) {
      c.strokeStyle = red;
      c.lineWidth = 15;
      c.beginPath();
      c.moveTo(px(s * 52), 196);
      c.quadraticCurveTo(px(s * 110), 190, px(s * 158), 132);
      c.stroke();
      c.strokeStyle = ink;
      c.lineWidth = 26;
      c.beginPath();
      c.moveTo(px(s * 46), 244);
      c.quadraticCurveTo(px(s * 92), 250, px(s * 146), 188);
      c.stroke();
      c.strokeStyle = red;
      c.lineWidth = 11;
      for (const k of [0, 1, 2]) {
        c.beginPath();
        c.moveTo(px(s * (82 + k * 8)), 300 + k * 27);
        c.lineTo(px(s * (150 - k * 20)), 282 + k * 32);
        c.stroke();
      }
    }
    c.fillStyle = ink;
    c.beginPath();
    c.ellipse(256, 418, 22, 15, 0, 0, 7);
    c.fill();
    c.strokeStyle = ink;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(216, 462);
    c.quadraticCurveTo(256, 480, 296, 462);
    c.stroke();
  });

/** The red moon from the channel art, in real pixels. */
export const moonTexture = () => {
  const N = 96;
  const t = paint("moon", N, N, (c) => {
    const B = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
    const crater = [[30, 26, 10, 6], [66, 20, 7, 4], [74, 48, 8, 9], [20, 58, 5, 5], [56, 72, 11, 6], [40, 46, 5, 3], [80, 68, 4, 4]];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const dx = x - 47.5, dy = y - 47.5;
        if (Math.hypot(dx, dy) > 47) continue;
        const shade = Math.hypot(dx + 7, dy + 5) - 42 > (B[y % 4][x % 4] / 16) * 5;
        const hole = crater.some(([a, b, w, h]) => ((x - a) / w) ** 2 + ((y - b) / h) ** 2 < 1);
        c.fillStyle = shade ? (hole ? "#8e1b2a" : "#c22a33") : hole ? "#ee4538" : "#ff7350";
        c.fillRect(x, y, 1, 1);
      }
  });
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  return t;
};
