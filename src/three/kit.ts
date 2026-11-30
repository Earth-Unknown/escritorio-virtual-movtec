import * as THREE from "three";

/** Peças básicas do 3D: materiais em cache, caixas e texturas desenhadas em canvas. */

const matCache = new Map<string, THREE.MeshLambertMaterial>();

export function mat(color: string, emissive?: string): THREE.MeshLambertMaterial {
  const key = color + "|" + (emissive ?? "");
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color });
    if (emissive) {
      m.emissive = new THREE.Color(emissive);
      m.emissiveIntensity = 0.9;
    }
    matCache.set(key, m);
  }
  return m;
}

const texMatCache = new Map<string, THREE.MeshLambertMaterial>();
/** Material com textura (em cache pela chave). */
export function texMat(key: string, make: () => THREE.Texture, opts: { emissive?: boolean } = {}) {
  let m = texMatCache.get(key);
  if (!m) {
    const map = make();
    m = new THREE.MeshLambertMaterial({ map });
    if (opts.emissive) {
      m.emissive = new THREE.Color("#ffffff");
      m.emissiveMap = map;
      m.emissiveIntensity = 0.85;
    }
    texMatCache.set(key, m);
  }
  return m;
}

const boxGeo = new THREE.BoxGeometry(1, 1, 1);

/** Caixa com centro em (x, y, z) e tamanho (w, h, d). */
export function box(
  w: number, h: number, d: number, material: THREE.Material | THREE.Material[], x: number, y: number, z: number,
): THREE.Mesh {
  const m = new THREE.Mesh(boxGeo, material);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  return m;
}

export function cyl(rTop: number, rBot: number, h: number, material: THREE.Material, x: number, y: number, z: number, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), material);
  m.position.set(x, y, z);
  return m;
}

export function blob(r: number, material: THREE.Material, x: number, y: number, z: number, detail = 1) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), material);
  m.position.set(x, y, z);
  return m;
}

/** Plano vertical virado para o sul (+Z), para telas e quadros. */
export function wallPlane(w: number, h: number, material: THREE.Material, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.position.set(x, y, z);
  return m;
}

export function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, repeat?: [number, number]) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

// ------------------------------------------------------------------ texturas
export const woodTex = (a = "#e9dcc6", b = "#dccbb0") =>
  canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = b;
      ctx.fillRect(0, i * 16 + 15, 128, 1);
      const seam = ((i * 37) % 4) * 32 + 10;
      ctx.fillRect(seam, i * 16, 1, 15);
      ctx.fillStyle = "#00000008";
      ctx.fillRect(0, i * 16 + 4, 128, 3);
    }
  });

export const carpetTex = (a: string, b: string) =>
  canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = b;
    for (let y = 0; y < 64; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < 64; x += 4) ctx.fillRect(x, y, 2, 2);
  });

export const tileTex = () =>
  canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = "#f4f4f8";
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#dedfe8";
    ctx.fillRect(0, 31, 64, 2);
    ctx.fillRect(31, 0, 2, 64);
    ctx.fillRect(0, 0, 64, 1);
    ctx.fillRect(0, 0, 1, 64);
  });

export const brickTex = () =>
  canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = "#c9c4bd";
    ctx.fillRect(0, 0, 64, 64);
    for (let row = 0; row < 8; row++) {
      const off = row % 2 ? 8 : 0;
      for (let col = -1; col < 4; col++) {
        const shade = 150 + ((row * 7 + col * 13) % 4) * 8;
        ctx.fillStyle = `rgb(${shade - 20},${shade - 24},${shade - 28})`;
        ctx.fillRect(col * 16 + off + 1, row * 8 + 1, 14, 6);
      }
    }
  });

export const slatsTex = () =>
  canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = "#8f7d6b";
    ctx.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 6) {
      ctx.fillStyle = "#a8957f";
      ctx.fillRect(x, 0, 4, 64);
      ctx.fillStyle = "#7a6a5a";
      ctx.fillRect(x + 4, 0, 1, 64);
    }
  });

export const panelTex = () =>
  canvasTexture(128, 128, (ctx) => {
    ctx.fillStyle = "#d9dce6";
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = "#c3c7d4";
    ctx.fillRect(0, 0, 128, 3);
    ctx.fillRect(0, 0, 3, 128);
    // janela com céu
    const g = ctx.createLinearGradient(0, 18, 0, 100);
    g.addColorStop(0, "#8ec5ff");
    g.addColorStop(1, "#d6ecff");
    ctx.fillStyle = "#9aa3b8";
    ctx.fillRect(18, 16, 92, 82);
    ctx.fillStyle = g;
    ctx.fillRect(22, 20, 84, 74);
    ctx.fillStyle = "#9aa3b8";
    ctx.fillRect(62, 20, 4, 74);
  });

const SCREEN_COLS = ["#7dd3fc", "#f9a8d4", "#fde68a", "#86efac", "#c4b5fd"];
export const codeScreenTex = (accent: string) =>
  canvasTexture(128, 80, (ctx) => {
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, 128, 80);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 128, 7);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = SCREEN_COLS[i % SCREEN_COLS.length];
      const indent = (i % 4) * 6;
      ctx.fillRect(6 + indent, 12 + i * 5.5, 20 + ((i * 37) % 70), 3);
    }
  });

export const booksTex = () =>
  canvasTexture(64, 64, (ctx) => {
    ctx.fillStyle = "#6e4630";
    ctx.fillRect(0, 0, 64, 64);
    const cols = ["#ef4444", "#3b82f6", "#f59e0b", "#10b981", "#8b5cf6", "#ec4899", "#f3f4f6"];
    for (let row = 0; row < 3; row++) {
      ctx.fillStyle = "#8b5a3c";
      ctx.fillRect(0, row * 21 + 19, 64, 3);
      for (let x = 2, i = 0; x < 60; i++) {
        const w = 3 + ((i * 7 + row) % 3);
        const h = 12 + ((i + row) % 5);
        ctx.fillStyle = cols[(i + row * 2) % cols.length];
        ctx.fillRect(x, row * 21 + 19 - h, w, h);
        x += w + 1;
      }
    }
  });

export const serverTex = () =>
  canvasTexture(32, 96, (ctx) => {
    ctx.fillStyle = "#1f2430";
    ctx.fillRect(0, 0, 32, 96);
    for (let k = 0; k < 10; k++) {
      ctx.fillStyle = "#394155";
      ctx.fillRect(3, 4 + k * 9, 26, 6);
      ctx.fillStyle = k % 2 ? "#22c55e" : "#38bdf8";
      ctx.fillRect(5, 6 + k * 9, 2, 2);
      ctx.fillStyle = k === 4 ? "#f59e0b" : "#22c55e";
      ctx.fillRect(9, 6 + k * 9, 2, 2);
    }
  });

export const arcadeTex = () =>
  canvasTexture(64, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 64, 64);
    g.addColorStop(0, "#7c3aed");
    g.addColorStop(1, "#ec4899");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = "#facc15";
    for (let i = 0; i < 5; i++) ctx.fillRect(8 + i * 11, 20 + ((i * 7) % 20), 6, 6);
    ctx.fillStyle = "#22d3ee";
    ctx.fillRect(28, 50, 8, 6);
  });
