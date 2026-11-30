import * as THREE from "three";
import type { Look } from "../office/types";
import { buildAvatar, lookKey, poseAvatar, type Avatar3D } from "./avatar3d";

/** Um único renderizador pequeno, reaproveitado pelas miniaturas e pelo editor (economiza WebGL). */
let shared: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera } | null = null;
const avatars = new Map<string, Avatar3D>();
const thumbs = new Map<string, string>();

function get() {
  if (shared) return shared;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a8fa8", 1.8));
  const sun = new THREE.DirectionalLight("#ffffff", 1.4);
  sun.position.set(2, 3, 4);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  shared = { renderer, scene, camera };
  return shared;
}

function avatarFor(look: Look) {
  const key = lookKey(look);
  let a = avatars.get(key);
  if (!a) {
    a = buildAvatar(look);
    a.root.children[0].visible = false; // sem sombra no chão
    avatars.set(key, a);
    if (avatars.size > 40) avatars.delete(avatars.keys().next().value!);
  }
  return a;
}

/** Desenha o bonequinho num canvas 2D (corpo inteiro girando, ou só busto). */
export function renderAvatar(target: HTMLCanvasElement, look: Look, opts: { angle: number; t: number; moving: boolean; bust: boolean }) {
  const { renderer, scene, camera } = get();
  const a = avatarFor(look);
  scene.add(a.root);
  a.root.rotation.y = opts.angle;
  poseAvatar(a, { moving: opts.moving, sitting: false, t: opts.t, speaking: false });
  camera.aspect = target.width / target.height;
  if (opts.bust) {
    camera.position.set(0, 0.86, 1.35);
    camera.lookAt(0, 0.78, 0);
  } else {
    camera.position.set(0, 0.75, 3.1);
    camera.lookAt(0, 0.55, 0);
  }
  camera.updateProjectionMatrix();
  renderer.setSize(target.width, target.height, false);
  renderer.render(scene, camera);
  scene.remove(a.root);
  const ctx = target.getContext("2d")!;
  ctx.clearRect(0, 0, target.width, target.height);
  ctx.drawImage(renderer.domElement, 0, 0);
}

/** Miniatura do rosto (imagem pronta, em cache). */
export function avatarThumb(look: Look): string {
  const key = lookKey(look);
  const hit = thumbs.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = 72;
  renderAvatar(c, look, { angle: 0, t: 0, moving: false, bust: true });
  const url = c.toDataURL("image/png");
  thumbs.set(key, url);
  return url;
}
