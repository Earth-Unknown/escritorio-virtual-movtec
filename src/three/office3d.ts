import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DIR_ANGLE } from "./avatar3d";
import {
  arcadeTex, blob, booksTex, box, brickTex, carpetTex, codeScreenTex, cyl, mat, panelTex, serverTex, slatsTex,
  texMat, tileTex, wallPlane, woodTex,
} from "./kit";
import {
  BOARDS, COLS, FLOOR, FURNITURE, MURALS, ROWS, SCREENS, SPACES, ZONES, type Floor, type Furn,
} from "../office/world";

/** Tela dinâmica (TV ou quadro) desenhada num canvas. */
export interface DynScreen {
  id: string;
  kind: "daily" | "team" | "lazer" | "board" | "mural";
  canvas: HTMLCanvasElement;
  tex: THREE.CanvasTexture;
  mesh: THREE.Mesh;
}

export interface OfficeBuild {
  group: THREE.Group;
  /** malhas estáticas (para achar o ponto 3D do clique) */
  solids: THREE.Mesh[];
  screens: Map<string, DynScreen>;
  /** âncoras dos nomes das áreas/espaços (em tiles) */
  labels: { text: string; x: number; y: number; z: number; kind: "zone" | "space" }[];
}

const WALL_H = 1.25;
const NORTH_H = 2.5;
const WALL_T = 0.28; // espessura visual das paredes internas

/** Z da face sul da parede (onde ficam TVs e quadros). */
export const wallFaceZ = (row: number) => (row === 0 ? 1 : row + 0.5 + WALL_T / 2);

// ------------------------------------------------------------------ chão
const FLOOR_MATS: Record<Exclude<Floor, "wall">, () => THREE.Material> = {
  wood: () => texMat("f-wood", () => woodTex()),
  darkWood: () => texMat("f-dark", () => woodTex("#c49a6c", "#b08657")),
  carpet: () => texMat("f-carpet", () => carpetTex("#b9bcc6", "#aeb1bc")),
  carpetBlue: () => texMat("f-blue", () => carpetTex("#a7b8d6", "#9cadcc")),
  carpetGreen: () => texMat("f-green", () => carpetTex("#b2cdb8", "#a6c3ad")),
  purple: () => texMat("f-purple", () => carpetTex("#9294da", "#8789d1")),
  meeting: () => texMat("f-meeting", () => carpetTex("#c9d3ea", "#bfcae4")),
  tile: () => texMat("f-tile", () => tileTex()),
};

function floorPlane(x0: number, y0: number, w: number, h: number, material: THREE.Material, yOff: number) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (w / 2), uv.getY(i) * (h / 2));
  const m = new THREE.Mesh(g, material);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x0 + w / 2, yOff, y0 + h / 2);
  m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ peças reutilizáveis
const WHITE = () => mat("#f4f5f8");
const DARK = () => mat("#2b2d3a");

function monitor(g: THREE.Group, x: number, z: number, accent: string, rotY = 0) {
  const m = new THREE.Group();
  m.position.set(x, 0, z);
  m.rotation.y = rotY;
  m.add(box(0.18, 0.02, 0.12, DARK(), 0, 0.545, 0));
  m.add(box(0.04, 0.2, 0.04, DARK(), 0, 0.64, -0.02));
  m.add(box(0.56, 0.34, 0.04, DARK(), 0, 0.84, 0));
  const scr = wallPlane(0.5, 0.29, texMat("code" + accent, () => codeScreenTex(accent), { emissive: true }), 0, 0.84, 0.021);
  m.add(scr);
  g.add(m);
}

function laptop(g: THREE.Group, x: number, z: number, accent: string, rotY = 0) {
  const l = new THREE.Group();
  l.position.set(x, 0, z);
  l.rotation.y = rotY;
  l.add(box(0.44, 0.02, 0.3, mat("#c9cdd8"), 0, 0.56, 0));
  l.add(box(0.36, 0.005, 0.16, mat("#9aa1b3"), 0, 0.572, 0.03));
  const hinge = new THREE.Group();
  hinge.position.set(0, 0.57, -0.15);
  hinge.rotation.x = -0.28;
  hinge.add(box(0.44, 0.3, 0.02, mat("#3f4454"), 0, 0.15, 0));
  hinge.add(wallPlane(0.4, 0.26, texMat("code" + accent, () => codeScreenTex(accent), { emissive: true }), 0, 0.15, 0.011));
  l.add(hinge);
  g.add(l);
}

function chair(g: THREE.Group, x: number, z: number, facing: Furn["facing"] = "down") {
  const c = new THREE.Group();
  c.position.set(x, 0, z);
  c.rotation.y = DIR_ANGLE[facing ?? "down"];
  const beige = mat("#d9c4a0");
  c.add(box(0.44, 0.07, 0.42, beige, 0, 0.34, 0.02));
  c.add(box(0.44, 0.44, 0.07, beige, 0, 0.6, -0.2));
  c.add(box(0.04, 0.24, 0.04, DARK(), 0, 0.19, 0));
  c.add(box(0.46, 0.03, 0.05, DARK(), 0, 0.05, 0));
  c.add(box(0.05, 0.03, 0.46, DARK(), 0, 0.05, 0));
  g.add(c);
}

function plant(g: THREE.Group, x: number, z: number, big: boolean) {
  const pot = mat("#c8693a");
  const leaf = mat("#2f9e5f"), leaf2 = mat("#4cc27a");
  const s = big ? 1.35 : 1;
  g.add(cyl(0.19 * s, 0.14 * s, 0.3 * s, pot, x, 0.15 * s, z));
  const pts = big
    ? [[0, 0.55, 0, 0.24], [-0.15, 0.75, 0.05, 0.2], [0.15, 0.8, -0.04, 0.2], [0, 1.0, 0, 0.18], [0.05, 1.2, 0.02, 0.13]]
    : [[0, 0.42, 0, 0.18], [-0.12, 0.55, 0.04, 0.14], [0.12, 0.58, -0.03, 0.14]];
  pts.forEach(([dx, y, dz, r], i) => g.add(blob(r, i % 2 ? leaf2 : leaf, x + dx, y, z + dz)));
}

function sofa(g: THREE.Group, f: Furn, cx: number, cz: number) {
  const s = new THREE.Group();
  s.position.set(cx, 0, cz);
  s.rotation.y = DIR_ANGLE[f.facing ?? "down"];
  const c = mat(f.color ?? "#f0a27a"), c2 = mat(new THREE.Color(f.color ?? "#f0a27a").multiplyScalar(0.88).getStyle());
  const w = f.w;
  s.add(box(w - 0.1, 0.28, 0.82, c2, 0, 0.14, 0));
  for (let i = 0; i < w; i++) s.add(box(0.96, 0.1, 0.62, c, -w / 2 + 0.5 + i, 0.33, 0.06));
  s.add(box(w - 0.1, 0.5, 0.2, c, 0, 0.45, -0.32));
  s.add(box(0.18, 0.42, 0.84, c2, -w / 2 + 0.12, 0.32, 0));
  s.add(box(0.18, 0.42, 0.84, c2, w / 2 - 0.12, 0.32, 0));
  g.add(s);
}

function buildFurniture(f: Furn, g: THREE.Group) {
  const cx = f.x + f.w / 2, cz = f.y + f.h / 2;
  switch (f.kind) {
    case "rug":
      g.add(box(f.w, 0.012, f.h, mat(f.color ?? "#c9a26b"), cx, 0.008, cz));
      g.add(box(f.w - 0.3, 0.014, f.h - 0.3, mat(new THREE.Color(f.color ?? "#c9a26b").multiplyScalar(1.12).getStyle()), cx, 0.01, cz));
      break;
    case "desk": {
      const accent = f.color ?? "#3b9cff";
      g.add(box(f.w - 0.12, 0.05, 0.8, WHITE(), cx, 0.52, cz));
      g.add(box(f.w - 0.12, 0.012, 0.04, DARK(), cx, 0.548, cz + 0.38));
      g.add(box(0.05, 0.5, 0.76, DARK(), cx - f.w / 2 + 0.1, 0.25, cz));
      g.add(box(0.05, 0.5, 0.76, DARK(), cx + f.w / 2 - 0.1, 0.25, cz));
      g.add(box(f.w - 0.3, 0.3, 0.04, DARK(), cx, 0.32, cz - 0.34));
      if (f.variant === "laptop") {
        laptop(g, cx, cz, accent);
        g.add(box(0.24, 0.01, 0.3, mat("#fef3c7"), cx + 0.6, 0.55, cz));
      } else {
        if (f.variant === "dual") {
          monitor(g, cx - 0.3, cz - 0.22, accent, 0.12);
          monitor(g, cx + 0.3, cz - 0.22, accent, -0.12);
        } else {
          monitor(g, cx, cz - 0.22, accent);
          // headset em cima da mesa
          const hs = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 12, Math.PI), DARK());
          hs.position.set(cx - 0.6, 0.56, cz + 0.05);
          hs.rotation.x = -Math.PI / 2;
          g.add(hs);
          g.add(box(0.05, 0.04, 0.07, mat(accent), cx - 0.69, 0.56, cz + 0.05));
          g.add(box(0.05, 0.04, 0.07, mat(accent), cx - 0.51, 0.56, cz + 0.05));
        }
        g.add(box(0.42, 0.02, 0.13, mat("#d5d8e2"), cx, 0.555, cz + 0.12));
        g.add(box(0.05, 0.02, 0.08, mat("#d5d8e2"), cx + 0.32, 0.555, cz + 0.12));
      }
      g.add(cyl(0.04, 0.04, 0.09, mat("#ffffff"), cx - 0.72, 0.59, cz + 0.12));
      break;
    }
    case "chair":
      chair(g, cx, cz, f.facing);
      break;
    case "plant":
      plant(g, cx, cz, false);
      break;
    case "bigPlant":
      plant(g, cx, cz, true);
      break;
    case "shelf": {
      g.add(box(f.w - 0.1, 1.5, 0.4, mat("#8b5a3c"), cx, 0.75, cz - 0.2));
      g.add(wallPlane(f.w - 0.24, 1.38, texMat("books", () => booksTex()), cx, 0.75, cz + 0.005));
      break;
    }
    case "sofa":
      sofa(g, f, cx, cz);
      break;
    case "coffeeTable":
      g.add(box(f.w - 0.4, 0.05, 0.6, mat("#c99a6b"), cx, 0.3, cz));
      g.add(box(f.w - 0.6, 0.27, 0.4, mat("#a77a50"), cx, 0.14, cz));
      g.add(cyl(0.05, 0.05, 0.08, mat("#ffffff"), cx - 0.2, 0.37, cz));
      g.add(box(0.2, 0.04, 0.14, mat("#f59e0b"), cx + 0.2, 0.34, cz));
      break;
    case "meetingTable": {
      g.add(box(f.w - 0.3, 0.07, f.h - 0.5, WHITE(), cx, 0.55, cz));
      g.add(box(f.w - 1.5, 0.075, 0.08, mat("#7f1d1d"), cx, 0.552, cz));
      for (const dx of [-f.w / 2 + 0.8, f.w / 2 - 0.8]) g.add(box(0.3, 0.52, 0.8, mat("#6b2d2d"), cx + dx, 0.26, cz));
      for (let i = 0; i < 4; i++) {
        const x = f.x + 1 + i * 2 + 0.5;
        laptop(g, x, cz - 0.6, "#7c5cff", Math.PI);
        laptop(g, x, cz + 0.6, "#22c55e");
      }
      g.add(cyl(0.06, 0.06, 0.22, mat("#bfe3ff"), cx, 0.7, cz));
      break;
    }
    case "counter":
      g.add(box(f.w, 0.88, 0.8, mat("#e9ecf5"), cx, 0.44, cz - 0.05));
      g.add(box(f.w + 0.04, 0.05, 0.84, mat("#cbd2e1"), cx, 0.9, cz - 0.05));
      for (let i = 0; i < f.w; i++) g.add(box(0.85, 0.6, 0.01, mat("#d5d9e6"), f.x + 0.5 + i, 0.42, cz + 0.36));
      g.add(box(0.3, 0.38, 0.28, mat("#3a3a44"), f.x + 0.4, 1.12, cz - 0.1));
      g.add(box(0.1, 0.06, 0.02, mat("#ef4444", "#ef4444"), f.x + 0.4, 1.2, cz + 0.05));
      g.add(cyl(0.045, 0.04, 0.09, mat("#ffffff"), f.x + 0.85, 0.97, cz));
      g.add(cyl(0.045, 0.04, 0.09, mat("#ffffff"), f.x + 1.05, 0.97, cz));
      g.add(box(0.5, 0.02, 0.36, mat("#b8c0d4"), f.x + f.w - 0.6, 0.93, cz - 0.05));
      break;
    case "fridge":
      g.add(box(0.8, 1.9, 0.72, mat("#dfe4ee"), cx, 0.95, cz - 0.08));
      g.add(box(0.8, 0.02, 0.73, mat("#b9c0d0"), cx, 1.25, cz - 0.08));
      g.add(box(0.04, 0.3, 0.04, mat("#9aa3b8"), cx + 0.3, 1.5, cz + 0.3));
      g.add(box(0.04, 0.3, 0.04, mat("#9aa3b8"), cx + 0.3, 0.9, cz + 0.3));
      break;
    case "cafeTable":
      g.add(box(f.w - 0.2, 0.05, 0.82, mat("#c99a6b"), cx, 0.55, cz));
      g.add(cyl(0.04, 0.04, 0.52, DARK(), cx - 0.5, 0.27, cz));
      g.add(cyl(0.04, 0.04, 0.52, DARK(), cx + 0.5, 0.27, cz));
      g.add(cyl(0.18, 0.18, 0.02, DARK(), cx - 0.5, 0.01, cz));
      g.add(cyl(0.18, 0.18, 0.02, DARK(), cx + 0.5, 0.01, cz));
      g.add(cyl(0.05, 0.04, 0.08, mat("#ffffff"), cx - 0.3, 0.62, cz - 0.1));
      g.add(cyl(0.12, 0.12, 0.015, mat("#f8fafc"), cx + 0.35, 0.585, cz + 0.05));
      g.add(cyl(0.07, 0.07, 0.03, mat("#f59e0b"), cx + 0.35, 0.6, cz + 0.05));
      break;
    case "cooler":
      g.add(box(0.4, 0.8, 0.4, mat("#e5e7eb"), cx, 0.4, cz));
      g.add(cyl(0.15, 0.15, 0.4, mat("#7cc4ff"), cx, 1.0, cz));
      break;
    case "lamp":
      g.add(cyl(0.12, 0.14, 0.03, DARK(), cx, 0.015, cz));
      g.add(cyl(0.02, 0.02, 1.4, DARK(), cx, 0.7, cz));
      g.add(cyl(0.12, 0.2, 0.22, mat("#f8d27a", "#f8d27a"), cx, 1.45, cz));
      break;
    case "cabinet":
      g.add(box(f.w - 0.1, 0.75, 0.55, mat("#8b5a3c"), cx, 0.38, cz - 0.15));
      for (let i = 0; i < f.w; i++) g.add(box(0.8, 0.5, 0.01, mat("#6e4630"), f.x + 0.5 + i, 0.38, cz + 0.13));
      g.add(box(0.28, 0.3, 0.24, mat("#3a3a44"), cx + 0.8, 0.92, cz - 0.15));
      g.add(cyl(0.045, 0.04, 0.09, mat("#ffffff"), cx - 0.6, 0.8, cz - 0.1));
      g.add(cyl(0.045, 0.04, 0.09, mat("#ffffff"), cx - 0.4, 0.8, cz - 0.1));
      break;
    case "server":
      for (let i = 0; i < f.w; i++) {
        const x = f.x + 0.5 + i;
        g.add(box(0.82, 1.9, 0.8, mat("#1f2430"), x, 0.95, cz));
        g.add(wallPlane(0.72, 1.8, texMat("server", () => serverTex(), { emissive: true }), x, 0.95, cz + 0.401));
      }
      break;
    case "beanbag": {
      const b = blob(0.34, mat(f.color ?? "#3b82f6"), cx, 0.2, cz, 2);
      b.scale.set(1, 0.6, 1);
      g.add(b);
      break;
    }
    case "pingpong":
      g.add(box(f.w - 0.4, 0.06, f.h - 0.3, mat("#2f9e6b"), cx, 0.55, cz));
      g.add(box(f.w - 0.45, 0.065, 0.02, mat("#ffffff"), cx, 0.551, cz));
      g.add(box(0.02, 0.14, f.h - 0.3, mat("#f3f4f6"), cx, 0.62, cz));
      for (const dx of [-1.4, 1.4]) for (const dz of [-0.6, 0.6]) g.add(box(0.05, 0.52, 0.05, DARK(), cx + dx, 0.26, cz + dz));
      g.add(blob(0.03, mat("#ffffff"), cx + 0.5, 0.62, cz + 0.2, 1));
      break;
    case "arcade":
      g.add(box(0.8, 1.6, 0.7, mat("#312e81"), cx, 0.8, cz));
      g.add(wallPlane(0.6, 0.5, texMat("arcade", () => arcadeTex(), { emissive: true }), cx, 1.2, cz + 0.352));
      g.add(box(0.7, 0.08, 0.3, mat("#1e1b4b"), cx, 0.85, cz + 0.45));
      break;
    case "poster":
      break;
  }
}

// ------------------------------------------------------------------ telas dinâmicas
function makeScreen(id: string, kind: DynScreen["kind"], x: number, w: number, wallRow: number, h: number, y: number, pxW = 512): DynScreen {
  const pxH = Math.round((pxW * h) / w);
  const canvas = document.createElement("canvas");
  canvas.width = pxW;
  canvas.height = pxH;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const material = new THREE.MeshBasicMaterial({ map: tex });
  const z = wallFaceZ(wallRow) + 0.03;
  const mesh = wallPlane(w, h, material, x + w / 2, y, z);
  mesh.userData.pick = { kind: kind === "board" ? "board" : kind === "mural" ? "mural" : "screen", id };
  return { id, kind, canvas, tex, mesh };
}

/**
 * Prende tela + moldura na parede. Nas paredes baixas (salas de baixo) a tela fica maior,
 * passa um pouco do topo da parede e inclina pra câmera, pra ser legível no celular.
 */
function mount(group: THREE.Group, scr: DynScreen, cx: number, y: number, fz: number, w: number, h: number, tilt: number, frame: THREE.Material) {
  const holder = new THREE.Group();
  holder.position.set(cx, y, fz + 0.02);
  holder.rotation.x = -tilt;
  holder.add(box(w + 0.1, h + 0.1, 0.05, frame, 0, 0, -0.02));
  scr.mesh.position.set(0, 0, 0.01);
  holder.add(scr.mesh);
  group.add(holder);
}

// ------------------------------------------------------------------ montagem
export function buildOffice(): OfficeBuild {
  const group = new THREE.Group();
  const temp = new THREE.Group(); // tudo que vai ser "fundido" para ficar leve

  // chão: madeira em tudo + chão de cada área por cima
  temp.add(floorPlane(0, 0, COLS, ROWS, FLOOR_MATS.wood(), 0));
  for (const z of ZONES) {
    const f = FLOOR[z.y0][z.x0];
    if (f === "wall" || f === "wood") continue;
    const e = 0.5 - WALL_T / 2;
    temp.add(floorPlane(z.x0 - e, z.y0 - e, z.x1 - z.x0 + 1 + 2 * e, z.y1 - z.y0 + 1 + 2 * e, FLOOR_MATS[f](), 0.004));
  }

  // paredes
  const brick = texMat("brick", () => brickTex());
  const slats = texMat("slats", () => slatsTex());
  const panel = texMat("panel", () => panelTex());
  const cap = mat("#eceef4");
  const isWall = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS && FLOOR[y][x] === "wall";
  const wallBox = (w: number, h: number, d: number, m: THREE.Material, x: number, z: number) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
    if (m !== panel) for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(w, d), uv.getY(i) * h);
    const wall = new THREE.Mesh(geo, m);
    wall.position.set(x, h / 2, z);
    temp.add(wall);
    temp.add(box(w + 0.02, 0.04, d + 0.02, cap, x, h + 0.02, z));
  };
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      if (!isWall(tx, ty)) continue;
      if (ty === 0) { wallBox(1, NORTH_H, 1, panel, tx + 0.5, ty + 0.5); continue; } // fundo com janelas
      const h = ty === ROWS - 1 ? 0.3 : WALL_H;
      const m: THREE.Material = ty === ROWS - 1 ? cap : ty === 11 || ty === 15 ? slats : brick;
      const cx = tx + 0.5, cz = ty + 0.5, t = WALL_T;
      // poste no meio + "braços" até as paredes vizinhas (juntas limpas)
      wallBox(t, h, t, m, cx, cz);
      const half = (1 - t) / 2;
      if (isWall(tx - 1, ty)) wallBox(half, h, t, m, cx - t / 2 - half / 2, cz);
      if (isWall(tx + 1, ty)) wallBox(half, h, t, m, cx + t / 2 + half / 2, cz);
      if (isWall(tx, ty - 1) && ty - 1 > 0) wallBox(t, h, half, m, cx, cz - t / 2 - half / 2);
      if (isWall(tx, ty + 1)) wallBox(t, h, half, m, cx, cz + t / 2 + half / 2);
    }
  }

  // móveis
  for (const f of FURNITURE) buildFurniture(f, temp);

  // funde tudo por material (poucas chamadas de desenho = rápido no celular)
  temp.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  temp.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    let geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    if (geo.index) geo = geo.toNonIndexed();
    for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(name)) geo.deleteAttribute(name);
    const list = buckets.get(mesh.material) ?? [];
    list.push(geo);
    buckets.set(mesh.material, list);
  });
  const solids: THREE.Mesh[] = [];
  for (const [material, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, material);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    solids.push(m);
  }

  // TVs e quadros (dinâmicos)
  const screens = new Map<string, DynScreen>();
  const frameMat = mat("#14121f");
  for (const s of SCREENS) {
    const onNorth = s.wallRow === 0;
    const w = s.w * 0.96;
    const h = s.kind === "team" ? (onNorth ? 1.15 : w * 0.5625) : 1.75;
    const y = s.kind === "team" ? (onNorth ? 1.35 : 0.35 + h / 2) : 1.3;
    const scr = makeScreen(s.id, s.kind, s.x, w, s.wallRow, h, y);
    mount(group, scr, s.x + w / 2, y, wallFaceZ(s.wallRow), w, h, onNorth ? 0 : 0.32, frameMat);
    screens.set(s.id, scr);
  }
  for (const b of BOARDS) {
    const h = 1.0, y = 1.3;
    const fz = wallFaceZ(b.wallRow);
    group.add(box(b.w + 0.08, h + 0.08, 0.04, mat("#c7ccd8"), b.x + b.w / 2, y, fz + 0.01));
    group.add(box(b.w * 0.8, 0.04, 0.08, mat("#c7ccd8"), b.x + b.w / 2, y - h / 2 - 0.04, fz + 0.05));
    const scr = makeScreen("board:" + b.id, "board", b.x, b.w, b.wallRow, h, y);
    group.add(scr.mesh);
    screens.set("board:" + b.id, scr);
  }

  // mural de pé: quadro de cortiça com moldura de madeira, pés e bandeja
  for (const m of MURALS) {
    const h = m.w * 0.62, y = 0.42 + h / 2, cx = m.x + m.w / 2;
    const scr = makeScreen("mural:" + m.id, "mural", m.x, m.w, 0, h, y, 1024);
    const holder = new THREE.Group();
    holder.position.set(cx, 0, m.z);
    holder.rotation.x = -0.12;
    const wood = mat("#7a4a2b"), woodLight = mat("#9a6439");
    holder.add(box(m.w + 0.16, h + 0.16, 0.07, wood, 0, y, -0.03));
    holder.add(box(m.w + 0.22, 0.06, 0.12, woodLight, 0, y + h / 2 + 0.08, 0));
    holder.add(box(m.w * 0.85, 0.04, 0.12, woodLight, 0, y - h / 2 - 0.07, 0.04));
    for (const dx of [-m.w / 2 + 0.12, m.w / 2 - 0.12]) {
      holder.add(box(0.07, y - h / 2 + 0.05, 0.07, wood, dx, (y - h / 2) / 2, -0.03));
      holder.add(box(0.12, 0.04, 0.5, wood, dx, 0.02, -0.03));
    }
    scr.mesh.position.set(0, y, 0.012);
    holder.add(scr.mesh);
    group.add(holder);
    screens.set("mural:" + m.id, scr);
  }

  const labels: OfficeBuild["labels"] = [
    ...ZONES.map((z) => ({
      text: (z.team ? "🔒 " : z.id === "daily" ? "🎥 " : z.id === "musica" ? "🎵 " : z.id === "lazer" ? "🎮 " : "") + z.name,
      x: (z.x0 + z.x1 + 1) / 2, y: 0.05, z: z.y1 + 0.55, kind: "zone" as const,
    })),
    ...SPACES.map((s) => ({
      text: s.name, x: (s.x0 + s.x1 + 1) / 2, y: 1.25, z: s.y0 + 0.2, kind: "space" as const,
    })),
  ];

  return { group, solids, screens, labels };
}
