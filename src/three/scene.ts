import * as THREE from "three";
import { STATUS_COLORS } from "../office/look";
import type { Dir, Look, Status } from "../office/types";
import { COLS, ROWS, TILE, type DeskInfo } from "../office/world";
import type { DeskDecor } from "../office/decor";
import { buildDeskKit } from "./desk3d";
import { DIR_ANGLE, buildAvatar, lookKey, poseAvatar, turnTowards, type Avatar3D } from "./avatar3d";
import { buildOffice, type DynScreen, type OfficeBuild } from "./office3d";

export interface AvatarState {
  id: string;
  x: number; // px do mundo
  y: number;
  dir: Dir;
  sitting: boolean;
  moving: boolean;
  look: Look;
  name: string;
  status: Status;
  muted: boolean;
  speaking: boolean;
  /** 0 fora do alcance · 1 verde (dá pra conversar) · 2 amarelo (conectando) */
  link: 0 | 1 | 2;
  bubble: { text: string; until: number } | null;
  waveUntil: number;
  isMe: boolean;
}

export type Pick =
  | { kind: "avatar"; id: string }
  | { kind: "screen"; id: string }
  | { kind: "board"; id: string }
  | { kind: "mural"; id: string }
  | { kind: "floor"; x: number; y: number };

/** Inclinação da câmera (graus acima do horizonte). */
const PITCH = THREE.MathUtils.degToRad(44);
const BASE_VIEW = 11; // tiles visíveis no lado menor da tela

interface AvatarEntry {
  av: Avatar3D;
  label: HTMLDivElement;
  labelKey: string;
  bubble: HTMLDivElement;
  bubbleKey: string;
  ring: THREE.Mesh;
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export class OfficeScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 300);
  private sun: THREE.DirectionalLight;
  private office: OfficeBuild;
  private avatars = new Map<string, AvatarEntry>();
  private raycaster = new THREE.Raycaster();
  private ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private labelEls: HTMLDivElement[] = [];
  private tmp = new THREE.Vector3();
  private target = new THREE.Vector3(COLS / 2, 0, ROWS / 2);
  private viewH = BASE_VIEW;
  private width = 1;
  private height = 1;

  constructor(private canvas: HTMLCanvasElement, private overlay: HTMLDivElement) {
    const mobile = matchMedia("(pointer: coarse)").matches;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.75 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !mobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene.background = new THREE.Color("#1c1a2b");

    this.scene.add(new THREE.HemisphereLight("#ffffff", "#8a8fa8", 1.6));
    this.sun = new THREE.DirectionalLight("#fff4e6", 1.5);
    this.sun.castShadow = !mobile;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -16;
    sc.right = sc.top = 16;
    sc.near = 1;
    sc.far = 80;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun, this.sun.target);

    this.office = buildOffice();
    this.scene.add(this.office.group);

    for (const l of this.office.labels) {
      const el = document.createElement("div");
      el.className = l.kind === "zone" ? "zone-label" : "space-label";
      el.innerHTML = l.kind === "space" ? `<span class="wave-ic">((·))</span> ${escapeHtml(l.text)}` : escapeHtml(l.text);
      overlay.appendChild(el);
      this.labelEls.push(el);
    }
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.width = Math.max(1, r.width);
    this.height = Math.max(1, r.height);
    this.renderer.setSize(this.width, this.height, false);
  }

  /** Câmera: segue o alvo (px) com zoom, ou mostra o escritório inteiro. */
  setCamera(targetPx: { x: number; y: number }, zoom: number, overview: boolean, snap = false) {
    const aspect = this.width / this.height;
    if (overview) {
      this.target.set(COLS / 2, 0, ROWS / 2 + 0.6);
      const vertical = ROWS * Math.sin(PITCH) + 2.6 * Math.cos(PITCH);
      this.viewH = Math.max(vertical, COLS / aspect) * 1.03;
    } else {
      const want = new THREE.Vector3(targetPx.x / TILE, 0, targetPx.y / TILE);
      this.target.lerp(want, snap ? 1 : 0.15);
      this.viewH = (aspect >= 1 ? BASE_VIEW : BASE_VIEW / aspect) / zoom;
    }
    const halfH = this.viewH / 2, halfW = halfH * aspect;
    this.camera.left = -halfW;
    this.camera.right = halfW;
    this.camera.top = halfH;
    this.camera.bottom = -halfH;
    this.camera.updateProjectionMatrix();
    const dist = 60;
    this.camera.position.set(this.target.x, this.target.y + Math.sin(PITCH) * dist, this.target.z + Math.cos(PITCH) * dist);
    this.camera.lookAt(this.target);
    // sol acompanha a câmera (sombras só perto de onde se olha)
    this.sun.position.set(this.target.x - 8, 20, this.target.z + 10);
    this.sun.target.position.copy(this.target);
  }

  /** Quantos px do mundo cada px da tela anda (pra arrastar a vista). */
  dragScale() {
    const k = (this.viewH / this.height) * TILE;
    return { x: k, y: k / Math.sin(PITCH) };
  }
  /** Para onde a câmera está olhando agora (px do mundo). */
  lookingAt() {
    return { x: this.target.x * TILE, y: this.target.z * TILE };
  }

  /** Troca o que fica em cima de uma mesa (Lojinha). */
  setDeskKit(d: DeskInfo, decor: DeskDecor) {
    const old = this.office.deskKits.get(d.id);
    if (old) {
      this.office.group.remove(old);
      old.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    const kit = buildDeskKit(d, decor);
    this.office.group.add(kit);
    this.office.deskKits.set(d.id, kit);
  }

  /** Atualiza bonecos, nomes e balões e desenha o quadro. */
  render(list: AvatarState[], t: number, dt: number) {
    const seen = new Set<string>();
    for (const a of list) {
      seen.add(a.id);
      let e = this.avatars.get(a.id);
      const key = lookKey(a.look);
      if (e && e.av.lookKey !== key) {
        this.scene.remove(e.av.root);
        e.av = buildAvatar(a.look);
        e.av.root.userData.avatarId = a.id;
        this.scene.add(e.av.root);
      }
      if (!e) {
        const av = buildAvatar(a.look);
        av.root.userData.avatarId = a.id;
        av.root.rotation.y = DIR_ANGLE[a.dir];
        this.scene.add(av.root);
        const label = document.createElement("div");
        label.className = "av-label";
        const bubble = document.createElement("div");
        bubble.className = "av-bubble";
        this.overlay.append(label, bubble);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.34, 0.5, 32),
          new THREE.MeshBasicMaterial({ color: "#22c55e", transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.renderOrder = 2;
        ring.visible = false;
        this.scene.add(ring);
        e = { av, label, labelKey: "", bubble, bubbleKey: "", ring };
        this.avatars.set(a.id, e);
      }
      const { av } = e;
      av.root.position.set(a.x / TILE, 0, a.y / TILE);
      turnTowards(av, DIR_ANGLE[a.dir], a.sitting ? 1 : dt);
      poseAvatar(av, { moving: a.moving, sitting: a.sitting, t, speaking: a.speaking });

      // círculo verde/amarelo nos pés
      e.ring.visible = a.link > 0 && !(a.isMe && a.muted);
      if (e.ring.visible) {
        e.ring.position.set(a.x / TILE, 0.03, a.y / TILE);
        (e.ring.material as THREE.MeshBasicMaterial).color.set(a.link === 1 ? "#22c55e" : "#f59e0b");
        const pulse = a.speaking ? 1 + Math.sin(t * 9) * 0.1 : 1;
        e.ring.scale.setScalar(pulse);
      }

      // nome por cima (HTML, nítido)
      const lk = `${a.name}|${a.status}|${a.muted}|${a.speaking}|${a.isMe}|${a.waveUntil > t}`;
      if (lk !== e.labelKey) {
        e.labelKey = lk;
        e.label.className = `av-label${a.isMe ? " me" : ""}${a.speaking ? " speaking" : ""}`;
        e.label.innerHTML =
          `<i style="background:${STATUS_COLORS[a.status]}"></i>${escapeHtml(a.name)}${a.muted ? " 🔇" : ""}` +
          (a.waveUntil > t ? `<span class="av-wave">👋</span>` : "");
      }
      const bk = a.bubble && a.bubble.until > t ? a.bubble.text : "";
      if (bk !== e.bubbleKey) {
        e.bubbleKey = bk;
        e.bubble.textContent = bk.length > 80 ? bk.slice(0, 77) + "…" : bk;
        e.bubble.style.display = bk ? "block" : "none";
      }
      const p = this.project(a.x / TILE, a.sitting ? 1.15 : 1.3, a.y / TILE);
      e.label.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -100%)`;
      e.label.style.zIndex = String(Math.round(a.y));
      if (bk) e.bubble.style.transform = `translate(${p.x}px, ${p.y - 26}px) translate(-50%, -100%)`;
    }
    for (const [id, e] of this.avatars) {
      if (seen.has(id)) continue;
      this.scene.remove(e.av.root);
      this.scene.remove(e.ring);
      e.ring.geometry.dispose();
      e.label.remove();
      e.bubble.remove();
      this.avatars.delete(id);
    }

    this.office.labels.forEach((l, i) => {
      const p = this.project(l.x, l.y, l.z);
      this.labelEls[i].style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`;
    });

    this.renderer.render(this.scene, this.camera);
  }

  private project(x: number, y: number, z: number) {
    this.tmp.set(x, y, z).project(this.camera);
    return { x: ((this.tmp.x + 1) / 2) * this.width, y: ((1 - this.tmp.y) / 2) * this.height };
  }

  /** O que está embaixo do toque (sx, sy relativos ao canvas). */
  pick(sx: number, sy: number): Pick | null {
    const ndc = new THREE.Vector2((sx / this.width) * 2 - 1, -(sy / this.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);

    // pessoas (também pelo nome flutuante)
    for (const [id, e] of this.avatars) {
      const r = e.label.getBoundingClientRect(), c = this.canvas.getBoundingClientRect();
      const lx = sx + c.left, ly = sy + c.top;
      if (lx >= r.left && lx <= r.right && ly >= r.top && ly <= r.bottom) return { kind: "avatar", id };
    }
    const avHits = this.raycaster.intersectObjects([...this.avatars.values()].map((e) => e.av.root), true);
    for (const h of avHits) {
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.avatarId) o = o.parent;
      if (o) return { kind: "avatar", id: o.userData.avatarId as string };
    }
    // TVs e quadros
    const scrHits = this.raycaster.intersectObjects([...this.office.screens.values()].map((s) => s.mesh), false);
    if (scrHits.length) {
      const pk = scrHits[0].object.userData.pick as { kind: "screen" | "board" | "mural"; id: string };
      if (pk.kind === "board") return { kind: "board", id: pk.id.replace("board:", "") };
      if (pk.kind === "mural") return { kind: "mural", id: pk.id.replace("mural:", "") };
      return { kind: "screen", id: pk.id };
    }
    // ponto no chão (ou em cima de um móvel, usando o x/z de onde bateu)
    const hits = this.raycaster.intersectObjects(this.office.solids, false);
    const pt = hits.length ? hits[0].point : this.raycaster.ray.intersectPlane(this.ground, new THREE.Vector3());
    if (!pt) return null;
    return { kind: "floor", x: pt.x * TILE, y: pt.z * TILE };
  }

  /** Desenha numa TV/quadro (ctx, largura, altura) e atualiza a textura. */
  drawScreen(id: string, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void) {
    const s: DynScreen | undefined = this.office.screens.get(id);
    if (!s) return;
    const ctx = s.canvas.getContext("2d")!;
    draw(ctx, s.canvas.width, s.canvas.height);
    s.tex.needsUpdate = true;
  }

  dispose() {
    for (const e of this.avatars.values()) {
      e.label.remove();
      e.bubble.remove();
    }
    this.labelEls.forEach((el) => el.remove());
    this.renderer.dispose();
  }
}
