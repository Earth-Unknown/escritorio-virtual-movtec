import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { DIR_ANGLE } from "./avatar3d";
import { blob, box, canvasTexture, codeScreenTex, cyl, mat, texMat, wallPlane } from "./kit";
import type { DeskDecor } from "../office/decor";
import type { DeskInfo } from "../office/world";

/** Tudo que fica em cima da mesa + a cadeira, montado conforme a Lojinha. */

const DARK = () => mat("#2b2d3a");
const TOP = 0.545; // altura do tampo

/** Junta as malhas por material (poucas chamadas de desenho). */
export function mergeByMaterial(src: THREE.Object3D): THREE.Mesh[] {
  src.updateMatrixWorld(true);
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  src.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || Array.isArray(mesh.material)) return;
    let geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    if (geo.index) geo = geo.toNonIndexed();
    for (const name of Object.keys(geo.attributes)) if (!["position", "normal", "uv"].includes(name)) geo.deleteAttribute(name);
    const list = buckets.get(mesh.material) ?? [];
    list.push(geo);
    buckets.set(mesh.material, list);
  });
  const out: THREE.Mesh[] = [];
  for (const [material, geos] of buckets) {
    const merged = mergeGeometries(geos, false);
    if (!merged) continue;
    const m = new THREE.Mesh(merged, material);
    m.castShadow = true;
    m.receiveShadow = true;
    out.push(m);
  }
  return out;
}

function monitor(g: THREE.Group, x: number, z: number, accent: string, rotY = 0, lift = 0, w = 0.56) {
  const m = new THREE.Group();
  m.position.set(x, 0, z);
  m.rotation.y = rotY;
  m.add(box(0.18, 0.02, 0.12, DARK(), 0, TOP, 0));
  m.add(box(0.04, 0.2 + lift, 0.04, DARK(), 0, 0.64 + lift / 2, -0.03));
  m.add(box(w, 0.34, 0.04, DARK(), 0, 0.84 + lift, 0));
  m.add(wallPlane(w - 0.06, 0.29, texMat("code" + accent, () => codeScreenTex(accent), { emissive: true }), 0, 0.84 + lift, 0.021));
  g.add(m);
}

export function laptop(g: THREE.Group, x: number, z: number, accent: string, rotY = 0) {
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

// ------------------------------------------------------------------ enfeites (centro da base em 0,0)
function item(id: string, accent: string): THREE.Group {
  const g = new THREE.Group();
  const y = TOP;
  switch (id) {
    case "xmas": {
      g.add(cyl(0.05, 0.06, 0.06, mat("#b45309"), 0, y + 0.03, 0));
      g.add(cyl(0.02, 0.02, 0.06, mat("#7c2d12"), 0, y + 0.08, 0));
      const green = mat("#15803d"), green2 = mat("#16a34a");
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.2, 10), green).translateY(y + 0.19));
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.17, 10), green2).translateY(y + 0.29));
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.14, 10), green).translateY(y + 0.38));
      g.add(blob(0.03, mat("#facc15", "#facc15"), 0, y + 0.47, 0, 0));
      const balls = [[0.1, 0.16, 0.06, "#ef4444"], [-0.09, 0.2, 0.07, "#3b82f6"], [0.05, 0.28, 0.08, "#facc15"], [-0.05, 0.34, 0.06, "#ef4444"], [0.0, 0.14, 0.13, "#e879f9"]];
      for (const [bx, by, bz, c] of balls) g.add(blob(0.022, mat(c as string, c as string), bx as number, y + (by as number), bz as number, 0));
      break;
    }
    case "clock": {
      const face = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 20), mat("#f8fafc"));
      face.rotation.x = Math.PI / 2;
      face.position.set(0, y + 0.14, 0);
      g.add(face);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.015, 6, 20), mat(accent));
      rim.position.set(0, y + 0.14, 0);
      g.add(rim);
      g.add(box(0.012, 0.07, 0.01, DARK(), 0, y + 0.17, 0.022));
      const min = box(0.01, 0.09, 0.01, DARK(), 0.03, y + 0.15, 0.024);
      min.rotation.z = -1.0;
      g.add(min);
      g.add(box(0.1, 0.03, 0.06, mat(accent), 0, y + 0.015, 0));
      break;
    }
    case "plant":
      g.add(cyl(0.06, 0.045, 0.09, mat("#c8693a"), 0, y + 0.045, 0));
      g.add(blob(0.07, mat("#2f9e5f"), 0, y + 0.14, 0));
      g.add(blob(0.05, mat("#4cc27a"), 0.04, y + 0.19, 0.01));
      break;
    case "cactus": {
      g.add(cyl(0.055, 0.045, 0.07, mat("#e2b07a"), 0, y + 0.035, 0));
      const c = mat("#3f9e4d");
      g.add(cyl(0.035, 0.035, 0.18, c, 0, y + 0.16, 0, 8));
      g.add(cyl(0.02, 0.02, 0.07, c, 0.05, y + 0.17, 0, 6));
      g.add(cyl(0.02, 0.02, 0.06, c, -0.05, y + 0.13, 0, 6));
      g.add(blob(0.02, mat("#f472b6"), 0, y + 0.26, 0, 0));
      break;
    }
    case "coffee": {
      g.add(cyl(0.045, 0.04, 0.1, mat("#ffffff"), 0, y + 0.05, 0));
      g.add(cyl(0.04, 0.04, 0.005, mat("#5b3a1e"), 0, y + 0.1, 0));
      const h = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 6, 10), mat("#ffffff"));
      h.position.set(0.05, y + 0.05, 0);
      g.add(h);
      break;
    }
    case "headset": {
      const hs = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.015, 6, 12, Math.PI), DARK());
      hs.position.set(0, y + 0.015, 0);
      hs.rotation.x = -Math.PI / 2;
      g.add(hs);
      g.add(box(0.05, 0.04, 0.07, mat(accent), -0.09, y + 0.02, 0));
      g.add(box(0.05, 0.04, 0.07, mat(accent), 0.09, y + 0.02, 0));
      break;
    }
    case "photo": {
      const f = new THREE.Group();
      f.position.set(0, y, 0);
      f.rotation.x = -0.2;
      f.add(box(0.18, 0.14, 0.02, mat("#8b5a2b"), 0, 0.08, 0));
      f.add(wallPlane(0.14, 0.1, texMat("photo", () => canvasTexture(64, 48, (ctx) => {
        const gr = ctx.createLinearGradient(0, 0, 0, 48);
        gr.addColorStop(0, "#7dd3fc"); gr.addColorStop(1, "#fde68a");
        ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 48);
        ctx.fillStyle = "#16a34a"; ctx.fillRect(0, 36, 64, 12);
        ctx.font = "22px sans-serif"; ctx.fillText("❤️", 20, 32);
      })), 0, 0.08, 0.011));
      g.add(f);
      break;
    }
    case "lamp": {
      g.add(cyl(0.06, 0.07, 0.02, DARK(), 0, y + 0.01, 0));
      const arm = box(0.02, 0.26, 0.02, mat(accent), 0.02, y + 0.14, 0);
      arm.rotation.z = -0.25;
      g.add(arm);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.08, 12, 1, true), mat(accent));
      shade.position.set(0.06, y + 0.27, 0.02);
      shade.rotation.z = 0.5;
      g.add(shade);
      g.add(blob(0.03, mat("#fff7cc", "#fde68a"), 0.05, y + 0.25, 0.02, 0));
      break;
    }
    case "books":
      [["#ef4444", 0.07], ["#3b82f6", 0.06], ["#f59e0b", 0.07]].forEach(([c, w], i) => {
        const b = box(0.22, 0.04, 0.15, mat(c as string), 0, y + 0.02 + i * 0.04, 0);
        b.rotation.y = (i - 1) * 0.15 + (w as number);
        g.add(b);
      });
      break;
    case "speaker":
      g.add(box(0.1, 0.18, 0.1, DARK(), 0, y + 0.09, 0));
      g.add(cyl(0.035, 0.035, 0.01, mat(accent), 0, y + 0.06, 0.05).rotateX(Math.PI / 2));
      g.add(cyl(0.02, 0.02, 0.01, mat(accent), 0, y + 0.13, 0.05).rotateX(Math.PI / 2));
      break;
    case "trophy": {
      const gold = mat("#f5c542", "#a16207");
      g.add(box(0.1, 0.04, 0.1, DARK(), 0, y + 0.02, 0));
      g.add(cyl(0.015, 0.015, 0.08, gold, 0, y + 0.08, 0));
      g.add(cyl(0.07, 0.03, 0.1, gold, 0, y + 0.17, 0));
      break;
    }
    case "cat": {
      const o = mat("#f59e0b"), w = mat("#fff7ed");
      g.add(blob(0.08, o, 0, y + 0.07, 0));
      g.add(blob(0.06, o, 0, y + 0.17, 0.04));
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), o).translateX(-0.035).translateY(y + 0.23).translateZ(0.04));
      g.add(new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.05, 4), o).translateX(0.035).translateY(y + 0.23).translateZ(0.04));
      g.add(blob(0.012, DARK(), -0.022, y + 0.18, 0.095, 0));
      g.add(blob(0.012, DARK(), 0.022, y + 0.18, 0.095, 0));
      g.add(blob(0.03, w, 0, y + 0.07, 0.07, 0));
      const tail = box(0.02, 0.02, 0.14, o, 0.07, y + 0.04, -0.06);
      tail.rotation.y = 0.6;
      g.add(tail);
      break;
    }
    case "duck": {
      const yl = mat("#facc15");
      g.add(blob(0.07, yl, 0, y + 0.06, 0));
      g.add(blob(0.045, yl, 0, y + 0.14, 0.03));
      g.add(box(0.05, 0.015, 0.04, mat("#f97316"), 0, y + 0.135, 0.08));
      g.add(blob(0.01, DARK(), -0.02, y + 0.16, 0.065, 0));
      g.add(blob(0.01, DARK(), 0.02, y + 0.16, 0.065, 0));
      break;
    }
    case "gift":
      g.add(box(0.14, 0.12, 0.14, mat("#ef4444"), 0, y + 0.06, 0));
      g.add(box(0.03, 0.125, 0.145, mat("#facc15"), 0, y + 0.06, 0));
      g.add(box(0.145, 0.125, 0.03, mat("#facc15"), 0, y + 0.06, 0));
      g.add(blob(0.03, mat("#facc15"), 0, y + 0.14, 0, 0));
      break;
    case "snowman": {
      const w = mat("#f8fafc");
      g.add(blob(0.07, w, 0, y + 0.06, 0));
      g.add(blob(0.05, w, 0, y + 0.16, 0));
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.05, 6), mat("#f97316"));
      nose.rotation.x = Math.PI / 2;
      nose.position.set(0, y + 0.17, 0.07);
      g.add(nose);
      g.add(cyl(0.04, 0.04, 0.05, DARK(), 0, y + 0.22, 0));
      g.add(blob(0.01, DARK(), -0.018, y + 0.18, 0.045, 0));
      g.add(blob(0.01, DARK(), 0.018, y + 0.18, 0.045, 0));
      g.add(box(0.11, 0.02, 0.03, mat("#ef4444"), 0, y + 0.115, 0.03));
      break;
    }
  }
  return g;
}

// ------------------------------------------------------------------ cadeiras
function chairMesh(kind: DeskDecor["chair"], accent: string): THREE.Group {
  const c = new THREE.Group();
  if (kind === "bola") {
    c.add(blob(0.3, mat(accent), 0, 0.3, 0.02, 2));
    return c;
  }
  if (kind === "gamer") {
    const black = mat("#1f2130"), col = mat(accent);
    c.add(box(0.5, 0.09, 0.46, black, 0, 0.36, 0.02));
    c.add(box(0.12, 0.08, 0.4, col, -0.2, 0.42, 0.02));
    c.add(box(0.12, 0.08, 0.4, col, 0.2, 0.42, 0.02));
    c.add(box(0.5, 0.78, 0.09, black, 0, 0.78, -0.22));
    c.add(box(0.14, 0.7, 0.1, col, -0.2, 0.78, -0.2));
    c.add(box(0.14, 0.7, 0.1, col, 0.2, 0.78, -0.2));
    c.add(box(0.26, 0.14, 0.1, col, 0, 1.08, -0.18));
    c.add(box(0.05, 0.22, 0.05, DARK(), 0, 0.2, 0));
    c.add(box(0.06, 0.2, 0.3, black, -0.27, 0.5, 0.02));
    c.add(box(0.06, 0.2, 0.3, black, 0.27, 0.5, 0.02));
  } else if (kind === "executiva") {
    const leather = mat("#6b3f22"), l2 = mat("#7c4a29");
    c.add(box(0.5, 0.1, 0.46, leather, 0, 0.36, 0.02));
    c.add(box(0.5, 0.72, 0.1, l2, 0, 0.76, -0.22));
    c.add(box(0.44, 0.08, 0.06, leather, 0, 1.1, -0.21));
    c.add(box(0.06, 0.06, 0.36, DARK(), -0.27, 0.52, 0.02));
    c.add(box(0.06, 0.06, 0.36, DARK(), 0.27, 0.52, 0.02));
    c.add(box(0.04, 0.16, 0.04, DARK(), -0.27, 0.44, 0.18));
    c.add(box(0.04, 0.16, 0.04, DARK(), 0.27, 0.44, 0.18));
    c.add(box(0.05, 0.24, 0.05, DARK(), 0, 0.19, 0));
  } else {
    const beige = mat("#d9c4a0");
    c.add(box(0.44, 0.07, 0.42, beige, 0, 0.34, 0.02));
    c.add(box(0.44, 0.44, 0.07, beige, 0, 0.6, -0.2));
    c.add(box(0.04, 0.24, 0.04, DARK(), 0, 0.19, 0));
  }
  c.add(box(0.46, 0.03, 0.05, DARK(), 0, 0.05, 0));
  c.add(box(0.05, 0.03, 0.46, DARK(), 0, 0.05, 0));
  return c;
}

/** Posições livres no tampo (frente primeiro). */
const SLOTS: [number, number][] = [[0.7, 0.16], [-0.7, 0.16], [0.82, -0.24], [-0.82, -0.24], [-0.42, 0.27]];

const plateTex = (name: string) =>
  texMat("plate:" + name, () => canvasTexture(256, 48, (ctx) => {
    ctx.fillStyle = "#1f2130"; ctx.fillRect(0, 0, 256, 48);
    ctx.fillStyle = "#f5c542"; ctx.font = "bold 30px system-ui, sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(name.slice(0, 14), 128, 26);
  }));

/** Kit da mesa (enfeites, telas, plaquinha e cadeira), já juntado por material. */
export function buildDeskKit(d: DeskInfo, decor: DeskDecor): THREE.Group {
  const raw = new THREE.Group();
  const cx = d.x + d.w / 2, cz = d.y + 0.5;
  const top = new THREE.Group();
  top.position.set(cx, 0, cz);
  raw.add(top);
  const accent = decor.color;

  const n = decor.screens;
  const mz = -0.22;
  if (n === 1) monitor(top, 0, mz, accent);
  else if (n === 2) { monitor(top, -0.3, mz, accent, 0.12); monitor(top, 0.3, mz, accent, -0.12); }
  else if (n === 3) { monitor(top, -0.52, mz + 0.04, accent, 0.32, 0, 0.48); monitor(top, 0, mz, accent, 0, 0, 0.5); monitor(top, 0.52, mz + 0.04, accent, -0.32, 0, 0.48); }
  else if (n >= 4) {
    monitor(top, -0.29, mz, accent, 0.1); monitor(top, 0.29, mz, accent, -0.1);
    monitor(top, -0.29, mz - 0.02, accent, 0.1, 0.36); monitor(top, 0.29, mz - 0.02, accent, -0.1, 0.36);
  }
  if (decor.laptop) laptop(top, 0, n ? 0.08 : 0, accent);
  if (n && !decor.laptop) {
    top.add(box(0.42, 0.02, 0.13, mat("#d5d8e2"), 0, 0.555, 0.12));
    top.add(box(0.05, 0.02, 0.08, mat("#d5d8e2"), 0.32, 0.555, 0.12));
  }
  decor.items.slice(0, SLOTS.length).forEach((id, i) => {
    const it = item(id, accent);
    it.position.set(SLOTS[i][0], 0, SLOTS[i][1]);
    top.add(it);
  });
  if (decor.ownerName) {
    top.add(box(0.5, 0.1, 0.02, mat("#1f2130"), 0, 0.47, 0.41));
    top.add(wallPlane(0.48, 0.09, plateTex(decor.ownerName), 0, 0.47, 0.422));
  }

  const ch = chairMesh(decor.chair, accent);
  ch.position.set(cx, 0, d.y + 1.5);
  ch.rotation.y = DIR_ANGLE.up;
  raw.add(ch);

  const out = new THREE.Group();
  out.userData.deskId = d.id;
  for (const m of mergeByMaterial(raw)) out.add(m);
  return out;
}
