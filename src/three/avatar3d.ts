import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ACC_COLORS, HAIR_COLORS, PANTS, SHIRTS, SKINS, shade } from "../office/look";
import type { Look } from "../office/types";
import { box, mat } from "./kit";

/** Bonequinho 3D estilo "chibi" (cabeção). 1 unidade = 1 tile. Frente = +Z. */
export interface Avatar3D {
  root: THREE.Group; // posição/rotação no mundo
  body: THREE.Group; // sobe/desce (andar, sentar)
  legL: THREE.Group;
  legR: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  lookKey: string;
}

const headGeo = new RoundedBoxGeometry(0.46, 0.42, 0.42, 3, 0.1);
const hairCapGeo = new RoundedBoxGeometry(0.5, 0.2, 0.46, 2, 0.08);
const puffGeo = new THREE.IcosahedronGeometry(0.29, 1);
const bunGeo = new THREE.IcosahedronGeometry(0.1, 1);
const cupGeo = new THREE.CylinderGeometry(0.07, 0.07, 0.06, 12);
const bandGeo = new THREE.TorusGeometry(0.255, 0.022, 6, 16, Math.PI);
const pompomGeo = new THREE.IcosahedronGeometry(0.06, 1);
const shadowGeo = new THREE.CircleGeometry(0.28, 20);
const shadowMat = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.18, depthWrite: false });

export const lookKey = (l: Look) => JSON.stringify(l);

function pivot(x: number, y: number, z: number) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  return g;
}

export function buildAvatar(look: Look): Avatar3D {
  const skin = mat(SKINS[look.skin] ?? SKINS[0]);
  const skinDark = mat(shade(SKINS[look.skin] ?? SKINS[0], -30));
  const hairHex = HAIR_COLORS[look.hairColor] ?? HAIR_COLORS[0];
  const hair = mat(hairHex);
  const shirtHex = SHIRTS[look.shirt] ?? SHIRTS[0];
  const shirt = mat(shirtHex);
  const sleeve = mat(shade(shirtHex, -18));
  const pants = mat(PANTS[look.pants] ?? PANTS[0]);
  const shoe = mat("#1f2130");
  const dark = mat("#1b1b22");
  const white = mat("#f3f4f6");
  const accHex = ACC_COLORS[look.accColor] ?? ACC_COLORS[0];
  const acc = mat(accHex);

  const root = new THREE.Group();
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.012;
  root.add(shadow);

  const body = new THREE.Group();
  root.add(body);

  // pernas (pivô no quadril)
  const legL = pivot(-0.085, 0.27, 0);
  const legR = pivot(0.085, 0.27, 0);
  for (const leg of [legL, legR]) {
    leg.add(box(0.13, 0.24, 0.15, pants, 0, -0.12, 0));
    leg.add(box(0.14, 0.06, 0.2, shoe, 0, -0.24, 0.025));
    body.add(leg);
  }

  // tronco
  body.add(box(0.36, 0.3, 0.22, shirt, 0, 0.42, 0));
  if (look.top === 1) {
    // moletom: capuz atrás + bolso + cordões
    body.add(box(0.3, 0.1, 0.08, sleeve, 0, 0.56, -0.12));
    body.add(box(0.2, 0.07, 0.01, sleeve, 0, 0.36, 0.111));
    body.add(box(0.015, 0.08, 0.01, white, -0.04, 0.5, 0.112));
    body.add(box(0.015, 0.08, 0.01, white, 0.04, 0.5, 0.112));
  } else if (look.top === 2) {
    // social: gola branca e gravata
    body.add(box(0.16, 0.05, 0.01, white, 0, 0.555, 0.111));
    body.add(box(0.05, 0.22, 0.012, acc, 0, 0.45, 0.113));
  } else if (look.top === 3) {
    // jaqueta aberta com camiseta por dentro
    body.add(box(0.12, 0.29, 0.01, white, 0, 0.42, 0.111));
    body.add(box(0.05, 0.05, 0.012, acc, 0, 0.48, 0.113));
  }

  // braços (pivô no ombro)
  const armL = pivot(-0.23, 0.55, 0);
  const armR = pivot(0.23, 0.55, 0);
  for (const arm of [armL, armR]) {
    arm.add(box(0.1, 0.24, 0.12, sleeve, 0, -0.12, 0));
    arm.add(box(0.09, 0.07, 0.1, skin, 0, -0.27, 0));
    body.add(arm);
  }

  // cabeça
  const head = new THREE.Group();
  head.position.set(0, 0.79, 0);
  body.add(head);
  head.add(new THREE.Mesh(headGeo, skin));
  head.add(box(0.05, 0.08, 0.02, dark, -0.09, 0.0, 0.21)); // olhos
  head.add(box(0.05, 0.08, 0.02, dark, 0.09, 0.0, 0.21));
  head.add(box(0.08, 0.02, 0.02, skinDark, 0, -0.1, 0.21)); // boca
  head.add(box(0.04, 0.1, 0.08, skin, -0.245, 0, 0)); // orelhas
  head.add(box(0.04, 0.1, 0.08, skin, 0.245, 0, 0));

  // cabelo
  const h = look.hair;
  if (h === 0 || h === 1 || h === 3) {
    const cap = new THREE.Mesh(hairCapGeo, hair);
    cap.position.set(0, 0.16, -0.01);
    head.add(cap);
    head.add(box(0.48, 0.3, 0.07, hair, 0, 0.02, -0.19)); // nuca
    head.add(box(0.44, 0.07, 0.04, hair, 0.02, 0.12, 0.2)); // franja
  }
  if (h === 1) {
    head.add(box(0.5, 0.5, 0.08, hair, 0, -0.12, -0.21));
    head.add(box(0.07, 0.42, 0.3, hair, -0.25, -0.08, -0.04));
    head.add(box(0.07, 0.42, 0.3, hair, 0.25, -0.08, -0.04));
  }
  if (h === 2) {
    const puff = new THREE.Mesh(puffGeo, hair);
    puff.scale.set(1.05, 0.75, 1);
    puff.position.set(0, 0.14, -0.03);
    head.add(puff);
  }
  if (h === 3) {
    const bun = new THREE.Mesh(bunGeo, hair);
    bun.position.set(0, 0.3, -0.1);
    head.add(bun);
  }

  // rosto
  if (look.beard === 1) {
    head.add(box(0.42, 0.14, 0.04, hair, 0, -0.14, 0.2));
    head.add(box(0.1, 0.02, 0.02, skinDark, 0, -0.1, 0.225));
  }
  if (look.beard === 2) head.add(box(0.16, 0.035, 0.03, hair, 0, -0.07, 0.215));
  if (look.glasses) {
    const frame = look.glasses === 3 ? acc : dark;
    const lens = look.glasses === 2 ? dark : mat("#dbeafe");
    for (const x of [-0.09, 0.09]) {
      head.add(box(0.13, 0.11, 0.015, frame, x, 0, 0.215));
      head.add(box(0.09, 0.07, 0.016, lens, x, 0, 0.218));
      if (look.glasses !== 2) head.add(box(0.035, 0.06, 0.017, dark, x, 0, 0.22));
    }
    head.add(box(0.06, 0.02, 0.015, frame, 0, 0.02, 0.215));
  }

  // cabeça: adereços
  if (look.hat === 1) {
    const band = new THREE.Mesh(bandGeo, dark);
    band.position.set(0, 0.02, 0);
    head.add(band);
    for (const x of [-0.25, 0.25]) {
      const c = new THREE.Mesh(cupGeo, acc);
      c.rotation.z = Math.PI / 2;
      c.position.set(x, 0, 0);
      head.add(c);
    }
    head.add(box(0.02, 0.02, 0.17, dark, -0.24, -0.08, 0.1));
    head.add(box(0.05, 0.03, 0.03, acc, -0.2, -0.09, 0.19));
  }
  if (look.hat === 2) {
    head.add(box(0.5, 0.14, 0.46, acc, 0, 0.21, 0));
    head.add(box(0.46, 0.025, 0.2, mat(shade(accHex, -35)), 0, 0.15, 0.3));
    head.add(box(0.06, 0.03, 0.06, mat(shade(accHex, -35)), 0, 0.29, 0));
  }
  if (look.hat === 3) {
    head.add(box(0.5, 0.2, 0.46, acc, 0, 0.21, 0));
    head.add(box(0.52, 0.06, 0.48, mat(shade(accHex, -30)), 0, 0.12, 0));
    const p = new THREE.Mesh(pompomGeo, white);
    p.position.set(0, 0.35, 0);
    head.add(p);
  }
  if (look.hat === 4) {
    head.add(box(0.1, 0.09, 0.05, acc, 0.12, 0.25, 0.05));
    head.add(box(0.1, 0.09, 0.05, acc, 0.24, 0.25, 0.05));
    head.add(box(0.05, 0.06, 0.06, mat(shade(accHex, -35)), 0.18, 0.25, 0.05));
  }

  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o !== shadow) o.castShadow = true;
  });
  return { root, body, legL, legR, armL, armR, lookKey: lookKey(look) };
}

export const DIR_ANGLE: Record<string, number> = { down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };

/** Anima: andar (pernas e braços balançam) ou sentado (pernas pra frente, corpo baixo). */
export function poseAvatar(a: Avatar3D, opts: { moving: boolean; sitting: boolean; t: number; speaking: boolean }) {
  const { moving, sitting, t } = opts;
  if (sitting) {
    a.legL.rotation.x = a.legR.rotation.x = -Math.PI / 2;
    a.armL.rotation.x = a.armR.rotation.x = -0.5;
    a.body.position.y = 0.06;
    return;
  }
  const swing = moving ? Math.sin(t / 95) * 0.6 : 0;
  a.legL.rotation.x = swing;
  a.legR.rotation.x = -swing;
  a.armL.rotation.x = -swing * 0.8;
  a.armR.rotation.x = swing * 0.8;
  a.body.position.y = moving ? Math.abs(Math.sin(t / 95)) * 0.03 : 0;
}

/** Gira suavemente até o ângulo alvo. */
export function turnTowards(a: Avatar3D, target: number, dt: number) {
  let cur = a.root.rotation.y;
  let diff = ((target - cur + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  cur += diff * Math.min(1, dt * 14);
  a.root.rotation.y = cur;
}
