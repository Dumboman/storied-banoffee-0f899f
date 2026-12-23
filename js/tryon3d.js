// =========================================================
// PHILLIZ — 3D TRY-ON
// MediaPipe Face Landmarker follows the face (478 points + head pose),
// and the frame's real 3D model (GLB) is drawn on it with three.js.
// An invisible head shape hides the arms when they go behind the head.
// Everything runs on the device; nothing is uploaded.
// =========================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CANON_V, CANON_I } from './face-canon.js';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

// Where things sit on the standard MediaPipe face (cm). Eyes are at y 2.62, ±3.15 apart.
const EYE_Y = 2.62, CANON_PD = 63;
const FRONT_Z = 5.75;       // front of the frame (nose bridge skin is at z 5.24)
const EAR = { x: 7.75, z: -2.2 };

// face-api style 68 points, picked from MediaPipe's 478 (image-left first)
const MAP68 = [127, 234, 93, 132, 58, 172, 136, 150, 152, 379, 365, 397, 288, 361, 323, 454, 356,
  70, 63, 105, 66, 107, 336, 296, 334, 293, 300,
  168, 197, 5, 4, 98, 97, 2, 326, 327,
  33, 160, 158, 133, 153, 144, 362, 385, 387, 263, 373, 380,
  61, 39, 37, 0, 267, 269, 291, 405, 314, 17, 84, 181, 78, 82, 13, 312, 308, 317, 14, 87];

let vision = null, files = null, lmVideo = null, lmImage = null, lastTs = 0;

async function makeLandmarker(mode) {
  const opts = (delegate) => ({ baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: mode, numFaces: 2,
    outputFacialTransformationMatrixes: true, outputFaceBlendshapes: false, minFacePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { return await vision.FaceLandmarker.createFromOptions(files, opts('GPU')); }
  catch (e) { return await vision.FaceLandmarker.createFromOptions(files, opts('CPU')); }
}

export async function init() {
  vision = await import(MP + '/vision_bundle.mjs');
  files = await vision.FilesetResolver.forVisionTasks(MP + '/wasm');
  lmVideo = await makeLandmarker('VIDEO');
  setupGL();
  return true;
}

function avg(a) { let x = 0, y = 0; a.forEach((p) => { x += p.x; y += p.y; }); return { x: x / a.length, y: y / a.length }; }

// Finds the face. live = true for camera frames (uses tracking between frames).
export async function detect(src, live) {
  let r;
  if (live) {
    let ts = performance.now(); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
    r = lmVideo.detectForVideo(src, ts);
  } else {
    if (!lmImage) lmImage = await makeLandmarker('IMAGE');
    r = lmImage.detect(src);
  }
  if (!r || !r.faceLandmarks || !r.faceLandmarks.length) return null;
  const W = src.width || src.videoWidth, H = src.height || src.videoHeight;
  let k = 0, best = -1;
  r.faceLandmarks.forEach((L, i) => { let a = 1, b = 0, c = 1, d = 0; L.forEach((q) => { a = Math.min(a, q.x); b = Math.max(b, q.x); c = Math.min(c, q.y); d = Math.max(d, q.y); }); const s = (b - a) * (d - c); if (s > best) { best = s; k = i; } });
  const L = r.faceLandmarks[k], P = (i) => ({ x: L[i].x * W, y: L[i].y * H });
  const lm = MAP68.map(P);
  const p = { eyeL: avg(lm.slice(36, 42)), eyeR: avg(lm.slice(42, 48)), jawL: lm[0], jawR: lm[16], nose: lm[30], bridge: lm[27] };
  p.count = r.faceLandmarks.length; p.lm = lm;
  // face proportions for the face-shape guess (all divided by cheekbone width)
  const d = (a, b) => Math.hypot(P(a).x - P(b).x, P(a).y - P(b).y), cheek = d(234, 454);
  p.fs = { R: d(10, 152) / cheek, J: d(58, 288) / cheek, J2: d(172, 397) / cheek, F: d(54, 284) / cheek, C: d(136, 365) / cheek };
  const m = r.facialTransformationMatrixes && r.facialTransformationMatrixes[k];
  p.mat = m ? Array.from(m.data) : null;
  if (p.mat) {
    // Up close you see less of the sides of the head, so the face looks narrower; further away it looks wider.
    // Scale every reading to what it would be at 35 cm (fitted on a 3D head at 22–65 cm: steady to about ±4 mm).
    const g = (D) => (D - 15.66) / Math.sqrt(D * D - 18.5 * 18.5);
    p.dist = -p.mat[14];                                   // cm from the camera (for an average-size head)
    const D = Math.max(22, Math.min(90, p.dist));
    p.wr = Math.hypot(p.jawL.x - p.jawR.x, p.jawL.y - p.jawR.y) / Math.hypot(p.eyeL.x - p.eyeR.x, p.eyeL.y - p.eyeR.y) * g(35) / g(D);
  }
  return p;
}

// ---------- drawing ----------
let renderer, scene, camera, face, holder, frameObj = null, frameMeta = null, occl = [];
function setupGL() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 0.5));
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(0.3, 1, 1); scene.add(key);
  camera = new THREE.PerspectiveCamera(63, 1, 1, 10000);
  face = new THREE.Group(); face.matrixAutoUpdate = false; scene.add(face);
  // invisible head: the face mesh plus a rounded back of the head. They only block what is behind them.
  const hide = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(CANON_V, 3)); g.setIndex(CANON_I);
  const faceMesh = new THREE.Mesh(g, hide); faceMesh.position.z = -0.35; faceMesh.scale.x = 0.9; faceMesh.renderOrder = -1;  // a little narrower: arms rest just outside the temples
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), hide);
  skull.scale.set(6.6, 9.0, 8.6); skull.position.set(0, 1.6, -3.6); skull.renderOrder = -1;
  // ears: the curled ear tips go behind them
  const earL = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), hide), earR = earL.clone();
  earL.scale.set(1.1, 3.4, 2.4); earL.position.set(-8.3, 0.4, -3.4); earR.scale.copy(earL.scale); earR.position.set(8.3, 0.4, -3.4);
  earL.renderOrder = earR.renderOrder = -1;
  face.add(faceMesh, skull, earL, earR); occl = [faceMesh, skull, earL, earR];
  holder = new THREE.Group(); face.add(holder);
}

const cache = new Map();
const loader = new GLTFLoader();
function loadGLB(url) {
  if (!cache.has(url)) cache.set(url, new Promise((ok, no) => loader.load(url, ok, undefined, no)));
  return cache.get(url);
}

// Bakes every mesh into one model space with plain float positions (admin-uploaded files can be compressed).
function bake(root) {
  root.updateMatrixWorld(true);
  const out = new THREE.Group(), meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  for (const m of meshes) {
    const g = m.geometry.clone();
    for (const name of ['position', 'normal']) {
      const a = g.getAttribute(name); if (!a) continue;
      const f = new Float32Array(a.count * 3);
      for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); }
      g.setAttribute(name, new THREE.BufferAttribute(f, 3));
    }
    g.applyMatrix4(m.matrixWorld);
    const mesh = new THREE.Mesh(g, m.material); mesh.renderOrder = 1;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    mats.forEach((mt) => { if (mt.transparent) mt.depthWrite = false; });
    out.add(mesh);
  }
  return out;
}

let wantUrl = null;
export async function setFrame(url) {
  wantUrl = url;
  if (!url) { if (frameObj) holder.remove(frameObj); frameObj = null; frameMeta = null; return false; }
  const gltf = await loadGLB(url);
  if (wantUrl !== url) return false;
  const obj = bake(gltf.scene);
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3());
  const W = size.x, zFront = box.max.z;
  // centre on the lenses: the clear lens mesh if there is one, else the front part
  let lensBox = null;
  obj.traverse((o) => { if (o.isMesh) { const mats = Array.isArray(o.material) ? o.material : [o.material]; if (mats.some((m) => /lens/i.test(m.name || ''))) { const b = new THREE.Box3().setFromObject(o); lensBox = lensBox ? lensBox.union(b) : b; } } });
  let cy;
  if (lensBox) cy = (lensBox.min.y + lensBox.max.y) / 2;
  else { let lo = 1e9, hi = -1e9; obj.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getZ(i) > zFront - W * 0.08) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); } }); cy = (lo + hi) / 2; }
  const cx = (box.min.x + box.max.x) / 2;
  // keep the original positions so the arms can be re-spread for each face size
  const orig = [];
  obj.traverse((o) => { if (o.isMesh) { o.position.set(-cx, -cy, -zFront); orig.push([o, Float32Array.from(o.geometry.getAttribute('position').array)]); } });
  if (frameObj) holder.remove(frameObj);
  frameObj = obj; holder.add(obj);
  frameMeta = { W, cx, cy, zFront, depth: size.z, orig, splayKey: '' };
  return true;
}
export function hasFrame() { return !!frameObj; }

// Arms on the model point straight back; real arms spread out to clear the head.
function spreadArms(scale) {
  const m = frameMeta, hingeZ = m.zFront - m.W * 0.1, hw = m.W / 2;
  // in face units: hinge half-width and how far back the ear is
  const hingeX = hw * scale, hingeZc = FRONT_Z - (m.zFront - hingeZ) * scale;
  const spread = Math.max(0, (EAR.x + 0.55 - hingeX) / Math.max(1, hingeZc - EAR.z));
  const key = spread.toFixed(4); if (key === m.splayKey) return; m.splayKey = key;
  for (const [mesh, o] of m.orig) {
    const pos = mesh.geometry.getAttribute('position'), a = pos.array;
    for (let i = 0; i < pos.count; i++) {
      const x = o[i * 3], z = o[i * 3 + 2], dx = x - m.cx;
      a[i * 3] = x; a[i * 3 + 1] = o[i * 3 + 1]; a[i * 3 + 2] = z;
      if (z < hingeZ && Math.abs(dx) > hw * 0.55) a[i * 3] = x + Math.sign(dx) * (hingeZ - z) * spread;
    }
    pos.needsUpdate = true; mesh.geometry.computeBoundingSphere();
  }
}

// ---------- smoothing (steady when still, quick when moving) ----------
const sm = { pos: null, q: null, s: null, t: 0 };
export function resetSmooth() { sm.pos = null; }
function smoothMatrix(arr) {
  const M = new THREE.Matrix4().fromArray(arr), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  M.decompose(p, q, s);
  const now = performance.now(), dt = Math.min(0.1, Math.max(0.005, (now - sm.t) / 1000)); sm.t = now;
  if (!sm.pos) { sm.pos = p.clone(); sm.q = q.clone(); sm.s = s.clone(); }
  else {
    const speed = p.distanceTo(sm.pos) / dt;                 // cm per second
    const cutoff = 1.2 + 0.08 * speed, a = 1 / (1 + 1 / (2 * Math.PI * cutoff * dt));
    sm.pos.lerp(p, a);
    const turn = sm.q.angleTo(q) / dt, ac = 1.5 + 0.9 * turn, b = 1 / (1 + 1 / (2 * Math.PI * ac * dt));
    sm.q.slerp(q, Math.min(1, b));
    sm.s.lerp(s, a);
  }
  return new THREE.Matrix4().compose(sm.pos, sm.q, sm.s);
}

// Draws the frame for this face. Returns the canvas to lay over the picture.
// opts: { pdMm, frontMm, lift (fraction of eye distance), live, showHead }
export function render(mat, w, h, opts) {
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  face.matrix.copy(opts.live ? smoothMatrix(mat) : new THREE.Matrix4().fromArray(mat));
  face.matrixWorldNeedsUpdate = true;
  if (frameObj) {
    // frame size: the face model is a standard 63 mm PD face, so scale by the shopper's PD
    const scale = (opts.frontMm / 10) * (CANON_PD / (opts.pdMm || 63)) / frameMeta.W;
    holder.scale.setScalar(scale);
    holder.position.set(0, EYE_Y - 0.35 + (opts.lift || 0) * 6.3, FRONT_Z);
    spreadArms(scale);
  }
  occl.forEach((o) => { o.material.colorWrite = !!opts.showHead; });
  renderer.render(scene, camera);
  return renderer.domElement;
}
