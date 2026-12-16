import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// "O peso": boneco dourado anda devagar, curvado de esforço. Dois bonecos cinza passam
// rápido com caixinhas e debocham. A câmera abre: ele arrasta uma pedra enorme amarrada.
// Frase fixa em cima. Sem narração.
export const FPS = 30;
const D = "peso_carrega";
const BG = "#050608";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BARLOW = "'Barlow Condensed', sans-serif";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ tempos
const T_ENTER = 2.2;             // os cinza entram pela esquerda
const T_SAY1 = 4.3, T_SAY1_END = 7.0;
const T_SAY2 = 7.2, T_SAY2_END = 9.6;
const T_REVEAL = 10.0, T_REVEAL_END = 12.6;
const T_LABEL = 12.4;
const T_LIGHT = T_REVEAL;                 // as luzes acendem (piscam 3 vezes)
const T_TURN = T_REVEAL + 0.25;           // os cinza viram para trás
const T_SHOCK = T_REVEAL + 0.95;          // susto: braços para cima, caixas caem
const lightK = (t: number) => {
  if (t < T_LIGHT) return 0;
  const u = t - T_LIGHT;
  if (u < 0.08) return 0.7; if (u < 0.16) return 0.05; if (u < 0.26) return 0.85; if (u < 0.36) return 0.15;
  return clamp01(0.6 + (u - 0.36) * 1.5);
};
const CARD_T = 17.8;
export const TOTAL = CARD_T + CARTAO_DUR;

// ------------------------------------------------------------------ caminhantes (passos)
type St = { t0: number; t1: number; f: number; from: number; to: number };
type Walker = { steps: St[]; x0: [number, number] };
const makeWalker = (x0: number, t0: number, len: number, dur: number, tEnd: number, pause = 0): Walker => {
  const feet: [number, number] = [x0 - len * 0.25, x0 + len * 0.25];
  const w: Walker = { steps: [], x0: [feet[0], feet[1]] };
  let f = 0, T = t0;
  while (T < tEnd) {
    const to = feet[1 - f] + len * 0.5;
    w.steps.push({ t0: T, t1: T + dur, f, from: feet[f], to });
    feet[f] = to; f = 1 - f; T += dur + pause;
  }
  return w;
};
const footAt = (w: Walker, f: number, t: number) => {
  let x = w.x0[f], lift = 0;
  for (const s of w.steps) {
    if (s.f !== f) continue;
    if (t >= s.t1) x = s.to;
    else if (t > s.t0) { const u = (t - s.t0) / (s.t1 - s.t0); x = lerp(s.from, s.to, u * u * (3 - 2 * u)); lift = Math.sin(u * Math.PI); }
  }
  return { x, lift };
};
// ele: passos curtos e pesados, com uma pausinha entre um e outro
const HERO = makeWalker(0, 0.2, 0.36, 0.62, T_REVEAL + 0.4, 0.12);
// os dois cinza: rápidos, entram por trás e passam
const G1 = makeWalker(-1.7, T_ENTER, 0.62, 0.36, 8.3);
const G2 = makeWalker(-1.75, T_ENTER + 0.9, 0.62, 0.36, 9.95);
const hipOf = (w: Walker, t: number) => (footAt(w, 0, t).x + footAt(w, 1, t).x) / 2;
const ROCK_GAP = 3.3;

// ------------------------------------------------------------------ rosto
type Face = { brow: number; browUp: number; smile: number; open: number; eye: number; lid: number; look: number; blush: number };
const FACE: Record<string, Face> = {
  esforco: { brow: 0.7, browUp: -0.006, smile: -0.6, open: 0.22, eye: 0.85, lid: 0.62, look: 0.1, blush: 0.85 },
  cansado: { brow: -0.5, browUp: 0.012, smile: -0.75, open: 0.35, eye: 0.9, lid: 0.55, look: -0.4, blush: 0.7 },
  firme: { brow: 0.45, browUp: -0.006, smile: -0.1, open: 0, eye: 0.95, lid: 0.32, look: 0.2, blush: 0.2 },
  deboche: { brow: 0.3, browUp: 0.004, smile: 0.8, open: 0, eye: 1, lid: 0.45, look: 0, blush: 0 },
  curioso: { brow: -0.25, browUp: 0.016, smile: 0.2, open: 0, eye: 1.1, lid: 0.1, look: 0, blush: 0 },
  susto: { brow: -0.45, browUp: 0.028, smile: 0, open: 1, eye: 1.3, lid: 0, look: 0.5, blush: 0 },
};
const mixFace = (a: Face, b: Face, k: number): Face => { const o: any = {}; (Object.keys(a) as (keyof Face)[]).forEach((n) => (o[n] = lerp(a[n], b[n], k))); return o; };
const blink = (t: number, list: number[]) => list.some((b) => t > b && t < b + 0.12);
const heroFace = (t: number): Face => {
  let f = { ...FACE.esforco };
  f = mixFace(f, FACE.cansado, 0.45 * er(t, T_SAY1 + 0.6, T_SAY1 + 1.2) * (1 - er(t, T_REVEAL_END - 0.5, T_REVEAL_END)));
  f = mixFace(f, FACE.firme, er(t, T_REVEAL_END - 0.5, T_REVEAL_END + 0.4));
  f.open = f.open * (0.6 + 0.4 * Math.abs(Math.sin(t * 3.2)));   // ofegante
  if (blink(t, [1.6, 6.1, 9.0, 13.8, 16.4])) f = { ...f, lid: 1 };
  return f;
};
const greyFace = (t: number, sayA: number, sayB: number, base: Face): Face => {
  let f = { ...base };
  const talking = t > sayA && t < sayA + 1.2;
  if (talking) f = { ...f, open: 0.25 + 0.3 * Math.abs(Math.sin((t - sayA) * 14)) };
  f = mixFace(f, FACE.curioso, er(t, T_TURN, T_TURN + 0.3));
  f = mixFace(f, FACE.susto, er(t, T_SHOCK - 0.1, T_SHOCK + 0.15));
  if (blink(t, [3.1, 8.2])) f = { ...f, lid: 1 };
  return f;
};

const On: React.FC<{ yaw: number; elev: number; r?: number; children: React.ReactNode }> = ({ yaw, elev, r = 0.2, children }) => (
  <group rotation-y={yaw}><group rotation-z={elev}><group position={[r, 0, 0]}>{children}</group></group></group>
);
const FaceMesh: React.FC<{ f: Face; M: any; G: any; yaw: number; blush: THREE.Material; sweat?: number }> = ({ f, M, G, yaw, blush, sweat = -1 }) => {
  const arc = 2.1, sm = Math.abs(f.smile);
  const eyeH = 1.12 * f.eye;
  (blush as THREE.MeshBasicMaterial).opacity = 0.45 * f.blush;
  // gota de suor escorrendo na testa
  const drop = sweat >= 0 && sweat < 1 ? (
    <On yaw={0.85} elev={0.55 - sweat * 0.9} r={0.205}><mesh material={M.tear} scale={[0.6, 1.2, 0.6]}><sphereGeometry args={[0.017, 10, 8]} /></mesh></On>
  ) : null;
  return (
    <group rotation-y={yaw}>
      {[1, -1].map((side) => {
        const vis = Math.max(0.08, 1 - f.lid * 0.75);
        const h = eyeH * vis, cy = -eyeH * 0.05 * (1 - vis);
        return (
          <group key={side}>
            <On yaw={0.37 * side} elev={0.1}>
              <mesh material={M.white} position={[0, cy, 0]} scale={[0.32, h, 0.82]}><sphereGeometry args={[0.05, 20, 14]} /></mesh>
              {vis > 0.15 && <mesh material={M.eye} position={[0.012, cy + f.look * 0.012 * vis, -0.004 * side]} scale={[0.35, Math.min(1, h * 1.2), 1]}><sphereGeometry args={[0.03, 16, 12]} /></mesh>}
              {vis > 0.3 && <mesh material={M.shine} position={[0.022, cy + 0.01 + f.look * 0.012 * vis, 0.008 * side]}><sphereGeometry args={[0.008, 8, 6]} /></mesh>}
            </On>
            <On yaw={0.37 * side} elev={0.4 + f.browUp * 6}>
              <group rotation-x={f.brow * 0.85 * side}><mesh material={M.eye} geometry={G.brow} position={[0.004, 0, 0]} /></group>
            </On>
            {f.blush > 0.02 && (
              <On yaw={0.62 * side} elev={-0.12} r={0.199}><mesh material={blush} scale={[0.2, 0.6, 1]} renderOrder={2}><sphereGeometry args={[0.045, 14, 10]} /></mesh></On>
            )}
          </group>
        );
      })}
      <On yaw={0} elev={-0.52 + (f.smile > 0 ? 0.03 : -0.02) * sm}>
        <group rotation-y={Math.PI / 2}>
          {f.open > 0.12 ? (
            <mesh material={M.mouth} position={[0, -0.01 * f.open, 0.004]} scale={[1 + sm * 0.4 - f.open * 0.25, f.open * 1.05, 0.35]}><sphereGeometry args={[0.045, 18, 12]} /></mesh>
          ) : (
            <mesh material={M.eye} rotation-z={f.smile >= 0 ? -Math.PI / 2 - arc / 2 : Math.PI / 2 - arc / 2} scale={[1, Math.max(0.22, sm), 1]}><torusGeometry args={[0.058, 0.012, 8, 24, arc]} /></mesh>
          )}
        </group>
      </On>
      {drop}
    </group>
  );
};

// ------------------------------------------------------------------ boneco
const L1 = 0.37, L2 = 0.37, ANK = 0.065;
type Rig = { ax?: number; hx: number; hy: number; lean: number; head: [number, number]; headTurn: number; a: [number, number]; b: [number, number]; sw: [number, number]; fo: [number, number] };
const walkRig = (w: Walker, t: number, o: { lean: number; swing: number; fo: number; lift: number; bob: number; carry?: boolean }): Rig => {
  const feet = [footAt(w, 0, t), footAt(w, 1, t)];
  const hx = (feet[0].x + feet[1].x) / 2;
  const fy = feet.map((f) => ANK + f.lift * o.lift);
  let hy = Infinity;
  feet.forEach((f, i) => { const dx = f.x - hx; hy = Math.min(hy, fy[i] + Math.sqrt(Math.max(0.01, (L1 + L2 - 0.03) ** 2 - dx * dx))); });
  hy -= o.bob;
  const ab = feet.map((f, i) => {
    const dx = f.x - hx, dy = fy[i] - hy;
    const d = Math.min(L1 + L2 - 0.001, Math.hypot(dx, dy));
    const th = Math.atan2(dx, -dy);
    const al = Math.acos(Math.min(1, d / (2 * L1)));
    return [th + al, 2 * al];
  });
  const sw = feet.map((f) => (o.carry ? 0.95 : -o.swing * ((f.x - hx) / 0.15))) as [number, number];
  return { hx, hy, lean: o.lean, head: [0.03, 0], headTurn: 0, a: [ab[0][0], ab[1][0]], b: [ab[0][1], ab[1][1]], sw, fo: o.carry ? [1.25, 1.25] : [o.fo, o.fo] };
};
const Figure: React.FC<{ turn?: number; r: Rig; z: number; mat: THREE.Material; G: any; M: any; face: Face; faceYaw: number; blush: THREE.Material; box?: boolean; belt?: boolean; sweat?: number }> = ({ turn = 0, r, z, mat, G, M, face, faceYaw, blush, box, belt, sweat }) => (
  <group position={[r.hx, r.hy, z]} rotation-y={turn}>
    {[0, 1].map((i) => {
      const kx = L1 * Math.sin(r.a[i]), ky = -L1 * Math.cos(r.a[i]);
      const fx = kx + L2 * Math.sin(r.a[i] - r.b[i]), fy = ky - L2 * Math.cos(r.a[i] - r.b[i]);
      const zz = i === 0 ? 0.1 : -0.1;
      return (
        <group key={i}>
          <group position={[0, 0, zz]} rotation-z={r.a[i]}>
            <mesh geometry={G.limb} material={mat} position={[0, -0.19, 0]} castShadow />
            <group position={[0, -L1, 0]} rotation-z={-r.b[i]}><mesh geometry={G.limb} material={mat} position={[0, -0.19, 0]} castShadow /></group>
          </group>
          <mesh geometry={G.foot} material={mat} position={[fx + 0.05, fy, zz]} castShadow />
        </group>
      );
    })}
    {belt && <mesh material={M.rope} rotation-x={Math.PI / 2} position={[0, 0.08, 0]}><torusGeometry args={[0.17, 0.03, 8, 24]} /></mesh>}
    <group rotation-z={-r.lean}>
      <mesh geometry={G.torso} material={mat} position={[0, 0.3, 0]} castShadow />
      {[0, 1].map((s) => (
        <group key={s} position={[0, 0.55, s ? -0.15 : 0.15]} rotation={[r.ax ? (s ? -r.ax : r.ax) : 0, 0, r.sw[s]]}>
          <mesh geometry={G.arm} material={mat} position={[0, -0.16, 0]} castShadow />
          <group position={[0, -0.31, 0]} rotation-z={r.fo[s]}><mesh geometry={G.arm} material={mat} position={[0, -0.14, 0]} castShadow /></group>
        </group>
      ))}
      {box && <mesh material={M.box} position={[0.36, 0.42, 0]} rotation-z={0.05} castShadow><boxGeometry args={[0.22, 0.17, 0.26]} /></mesh>}
      <group position={[r.head[0], 0.86 + r.head[1], 0]} rotation-z={r.lean * 0.55} rotation-y={r.headTurn}>
        <mesh geometry={G.head} material={mat} castShadow />
        <FaceMesh f={face} M={M} G={G} yaw={faceYaw} blush={blush} sweat={sweat} />
      </group>
    </group>
  </group>
);

// ------------------------------------------------------------------ câmera
type Cam = { tx: number; ty: number; d: number };
const mixCam = (A: Cam, B: Cam, k: number): Cam => {
  const d = Math.exp(lerp(Math.log(A.d), Math.log(B.d), k));
  const kt = Math.abs(B.d - A.d) > 1 ? clamp01((d - A.d) / (B.d - A.d)) : k;
  return { tx: lerp(A.tx, B.tx, kt), ty: lerp(A.ty, B.ty, kt), d };
};
const camAt = (t: number): Cam => {
  const hx = hipOf(HERO, t);
  const close: Cam = { tx: hx + 0.25, ty: 0.85, d: 6.2 };
  // quando os cinza chegam, a câmera recua um pouco para caber os três
  const group: Cam = { tx: hx + 0.5, ty: 0.95, d: 7.6 };
  const ahead: Cam = { tx: hx + 0.85, ty: 1.0, d: 8.6 };
  const wide: Cam = { tx: hx - 1.35, ty: 2.0, d: 21 };
  let c = mixCam(close, group, er(t, T_ENTER + 0.8, T_SAY1));
  c = mixCam(c, ahead, er(t, T_SAY2 + 0.8, T_REVEAL - 0.2));
  c = mixCam(c, wide, er(t, T_REVEAL + 0.35, T_REVEAL_END + 0.4));
  return c;
};
const FOV = 34;
const makeCam = (t: number) => {
  const c = camAt(t);
  const cam = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 200);
  cam.position.set(c.tx, c.ty + 0.6 + 0.03 * c.d, c.d);
  cam.lookAt(c.tx, c.ty, 0);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return { cam, c };
};
const toScreen = (cam: THREE.PerspectiveCamera, x: number, y: number, z = 0) => {
  const v = new THREE.Vector3(x, y, z).project(cam);
  return [(v.x + 1) * 540, (1 - v.y) * 960] as [number, number];
};

// ------------------------------------------------------------------ texturas
const glowTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};
const noiseTex = (seed: number, base: string, spread: number, cracks: number) => {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(spread * hash(i, seed));
    x.fillStyle = `rgba(${v},${v},${v},${0.08 + hash(i, seed + 1) * 0.18})`;
    const r = 0.8 + hash(i, seed + 2) * 4;
    x.beginPath(); x.arc(hash(i, seed + 3) * 512, hash(i, seed + 4) * 512, r, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < cracks; i++) {
    x.strokeStyle = `rgba(20,16,12,${0.35 + hash(i, seed + 5) * 0.4})`; x.lineWidth = 1 + hash(i, seed + 6) * 2.2;
    x.beginPath(); let px = hash(i, seed + 7) * 512, py = hash(i, seed + 8) * 512; x.moveTo(px, py);
    for (let k = 0; k < 6; k++) { px += (hash(i * 7 + k, seed) - 0.5) * 90; py += (hash(i * 5 + k, seed + 9) - 0.5) * 90; x.lineTo(px, py); }
    x.stroke();
  }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};
// pedra alta e arredondada, irregular
// textura de corda: 3 fios torcidos (u = comprimento, v = volta)
const ropeTex = (rep: number) => {
  const W = 128, H = 64, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!, img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ph = ((x / W + y / H) * 3) % 1;               // posição dentro do fio
    const shade = Math.pow(Math.sin(ph * Math.PI), 0.6); // fio arredondado, vão escuro entre fios
    const fiber = 0.9 + 0.1 * Math.sin((x * 0.9 - y * 2.3) * 1.7) * Math.sin(y * 1.3 + x * 0.21);
    const v = Math.max(0, Math.min(1, (0.18 + 0.82 * shade) * fiber));
    const i = (y * W + x) * 4;
    img.data[i] = 255 * v; img.data[i + 1] = 214 * v; img.data[i + 2] = 140 * v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(rep, 1); tx.anisotropy = 8;
  tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};
// anel que encosta na superfície da pedra (raio medido na própria malha)
const ringOnRock = (geo: THREE.BufferGeometry, y: number, off: number) => {
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const rc = new THREE.Raycaster(); const pts: THREE.Vector3[] = [];
  for (let k = 0; k < 96; k++) {
    const th = (k / 96) * Math.PI * 2, d = new THREE.Vector3(Math.cos(th), 0, Math.sin(th));
    rc.set(new THREE.Vector3(0, y, 0), d);
    const hit = rc.intersectObject(mesh)[0];
    const r = hit ? hit.distance : 1.1;
    pts.push(new THREE.Vector3(d.x * (r + off), y, d.z * (r + off)));
  }
  return pts;
};
const rockGeo = () => {
  const g = new THREE.SphereGeometry(1, 64, 48);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 1 + 0.07 * Math.sin(v.x * 5 + v.y * 3) + 0.05 * Math.sin(v.z * 7 - v.y * 4) + 0.04 * Math.sin(v.x * 11 + v.z * 9);
    const taper = v.y > 0 ? 1 - 0.32 * v.y : 1 - 0.05 * v.y * v.y;
    p.setXYZ(i, v.x * n * taper * 1.25, v.y * 2.15 * n, v.z * n * taper * 1.1);
  }
  g.computeVertexNormals();
  return g;
};

const ROCK_G = rockGeo();
const RINGS = [0.62, 0.76].map((y) => ringOnRock(ROCK_G, y - 2.15, 0.03));
const RING_GEOS = RINGS.map((pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 200, 0.03, 10, true));
// ------------------------------------------------------------------ mundo
const HERO_OPT = { lean: 0.5, swing: 0.2, fo: 1.1, lift: 0.06, bob: 0.05 };
const GREY_OPT = { lean: 0.04, swing: 0.3, fo: 0.3, lift: 0.1, bob: 0, carry: true };
const World: React.FC<{ t: number }> = ({ t }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 9, 30);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0;
    const floorT = noiseTex(3, "#4a3a2a", 70, 12); floorT.repeat.set(10, 10);
    const rockT = noiseTex(9, "#7a6c5c", 110, 55); rockT.repeat.set(2, 2);
    const add = (color: string, op: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false });
    const M = {
      floor: new THREE.MeshStandardMaterial({ map: floorT, bumpMap: floorT, bumpScale: 1.5, roughness: 0.85, color: "#8a6f52", envMapIntensity: 0.02 }),
      rock: new THREE.MeshStandardMaterial({ map: rockT, bumpMap: rockT, bumpScale: 4, roughness: 0.95, color: "#b8a68e", envMapIntensity: 0.15 }),
      rope: (() => { const tx = ropeTex(60); return new THREE.MeshStandardMaterial({ map: tx, bumpMap: tx, bumpScale: 3, color: "#f3c766", roughness: 0.85, metalness: 0.05, emissive: "#6a3e10", emissiveIntensity: 0.25 }); })(),
      ringRope: (() => { const tx = ropeTex(110); return new THREE.MeshStandardMaterial({ map: tx, bumpMap: tx, bumpScale: 3, color: "#f3c766", roughness: 0.85, metalness: 0.05, emissive: "#6a3e10", emissiveIntensity: 0.25 }); })(),
      box: new THREE.MeshStandardMaterial({ color: "#c9b28c", roughness: 0.8 }),
      eye: new THREE.MeshStandardMaterial({ color: "#1a1008", roughness: 0.4 }),
      white: new THREE.MeshStandardMaterial({ color: "#fbf6ea", roughness: 0.3, emissive: "#3a3328", emissiveIntensity: 0.4 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshStandardMaterial({ color: "#2a0d0d", roughness: 0.6 }),
      tear: new THREE.MeshPhysicalMaterial({ color: "#bfe4ff", roughness: 0.05, emissive: "#6fb8ff", emissiveIntensity: 0.5 }),
      guy: new THREE.MeshPhysicalMaterial({ color: "#f2bb56", metalness: 0.75, roughness: 0.28, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.16, envMapIntensity: 1.0 }),
      grey: new THREE.MeshPhysicalMaterial({ color: "#8d98ab", metalness: 0.35, roughness: 0.45, clearcoat: 0.6, envMapIntensity: 0.8 }),
    };
    const B = { hero: add("#ff6a5a", 0), g1: add("#ff6a5a", 0), g2: add("#ff6a5a", 0) };
    const G = {
      limb: new THREE.CapsuleGeometry(0.075, 0.26, 6, 12), arm: new THREE.CapsuleGeometry(0.06, 0.2, 6, 12),
      foot: new THREE.CapsuleGeometry(0.06, 0.1, 6, 12).rotateZ(Math.PI / 2), torso: new THREE.CapsuleGeometry(0.15, 0.36, 8, 16),
      head: new THREE.SphereGeometry(0.2, 32, 20), brow: new THREE.CapsuleGeometry(0.012, 0.056, 4, 8).rotateX(Math.PI / 2),
      rock: ROCK_G,
    };
    const glow = glowTex();
    const S = { pool: new THREE.SpriteMaterial({ map: glow, color: "#ffb860", transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false }), dust: new THREE.SpriteMaterial({ map: glow, color: "#d9c3a0", transparent: true, opacity: 0.35, depthWrite: false }) };
    return { M, G, S, B };
  }, []);
  const { M, G, S, B } = R;

  const { c } = makeCam(t);
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = FOV; cam.near = 0.1; cam.far = 200;
  cam.position.set(c.tx, c.ty + 0.6 + 0.03 * c.d, c.d);
  cam.lookAt(c.tx, c.ty, 0);
  cam.updateProjectionMatrix();

  const L = lightK(t);
  S.pool.opacity = 0.28 * L;
  M.floor.color.set("#8a6f52").multiplyScalar(0.22 + 0.78 * L);
  M.floor.envMapIntensity = 0.02 * L;
  const hero = walkRig(HERO, t, HERO_OPT);
  {
    const ph = t * 3.2;   // puxadas no ritmo da respiração
    const moving = t < T_REVEAL + 0.4 ? 1 : 0.35;
    hero.sw = [0.82 + 0.16 * moving * Math.sin(ph), 0.82 + 0.16 * moving * Math.sin(ph + 0.9)];
    hero.fo = [1.55 - 0.2 * moving * Math.sin(ph), 1.55 - 0.2 * moving * Math.sin(ph + 0.9)];
    hero.ax = 0.38;
  }
  hero.lean += Math.sin(t * 3.2) * 0.03;
  const g1 = walkRig(G1, t, GREY_OPT), g2 = walkRig(G2, t, GREY_OPT);
  // quem fala vira a cabeça para ele por um instante
  g1.headTurn = -0.5 * er(t, T_SAY1 - 0.3, T_SAY1) * (1 - er(t, T_SAY1 + 1.4, T_SAY1 + 1.8));
  g2.headTurn = -0.5 * er(t, T_SAY2 - 0.3, T_SAY2) * (1 - er(t, T_SAY2 + 1.4, T_SAY2 + 1.8));
  const turnK = er(t, T_TURN, T_TURN + 0.5);
  const shock = er(t, T_SHOCK - 0.05, T_SHOCK + 0.2);
  [g1, g2].forEach((g, i) => {
    const d = i * 0.12;
    const sk = er(t, T_SHOCK - 0.05 + d, T_SHOCK + 0.2 + d);
    g.sw = [lerp(g.sw[0], 2.5, sk), lerp(g.sw[1], 2.3, sk)];
    g.fo = [lerp(g.fo[0], 0.35, sk), lerp(g.fo[1], 0.45, sk)];
    g.lean = lerp(g.lean, -0.22, sk);
    g.hy += 0.06 * Math.sin(clamp01((t - T_SHOCK - d) / 0.35) * Math.PI);
  });
  const boxes = [g1, g2].map((g, i) => {
    const d = i * 0.12, z = i ? -1.35 : -0.85;
    const td = t - (T_SHOCK + d);
    if (td < 0) return null;
    const x0 = g.hx - 0.36, y0 = g.hy + 0.42;
    const y = Math.max(0.085, y0 - 4.9 * td * td);
    const rot = Math.min(td, 0.4) * 2.2;
    return <mesh key={i} material={M.box} position={[x0 - Math.min(td, 0.4) * 0.25, y, z]} rotation-z={rot} castShadow><boxGeometry args={[0.22, 0.17, 0.26]} /></mesh>;
  });

  // pedra arrastada atrás dele
  const rx = hero.hx - ROCK_GAP;
  const wob = Math.sin(t * 3.2) * 0.012;
  const rockH = 2.15;
  // corda: do anel da pedra até o cinto dele, com uma leve barriga
  const RR = 0.03;
  const ringA = RINGS[0];
  const fr = ringA.reduce((m, p) => (p.x > m.x ? p : m), ringA[0]);  // ponto da frente do anel
  const a = new THREE.Vector3(fr.x + RR, fr.y, fr.z).applyAxisAngle(new THREE.Vector3(0, 0, 1), wob).add(new THREE.Vector3(rx, rockH - 0.05, -0.1));
  const torsoM = new THREE.Matrix4().makeTranslation(hero.hx, hero.hy, 0.12).multiply(new THREE.Matrix4().makeRotationZ(-hero.lean));
  const handW = (sd: number) => {
    const zs = sd ? -0.15 : 0.15, ax = sd ? -(hero.ax ?? 0) : hero.ax ?? 0;
    const m = torsoM.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.55, zs))
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(ax, 0, hero.sw[sd])))
      .multiply(new THREE.Matrix4().makeTranslation(0, -0.31, 0)).multiply(new THREE.Matrix4().makeRotationZ(hero.fo[sd]));
    return new THREE.Vector3(0, -0.27, 0).applyMatrix4(m);
  };
  const h0 = handW(0), h1 = handW(1);
  const loc = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyMatrix4(torsoM);
  const neckBack = loc(-0.2, 0.62, 0.02), shoulderTop = loc(-0.01, 0.7, 0.14), chest = loc(0.21, 0.58, 0.14);
  const inv = torsoM.clone().invert();
  // colisores no espaço do tronco: tronco (cápsula), cabeça, ombros
  const pushOut = (w: THREE.Vector3) => {
    const p = w.clone().applyMatrix4(inv);
    for (let it = 0; it < 3; it++) {
      const cy = Math.max(0.12, Math.min(0.48, p.y)); const q = new THREE.Vector3(0, cy, 0);
      const cols: [THREE.Vector3, number][] = [[q, 0.15], [new THREE.Vector3(0.03, 0.86, 0), 0.2], [new THREE.Vector3(0, 0.55, 0.15), 0.065], [new THREE.Vector3(0, 0.55, -0.15), 0.065]];
      for (const [c, r] of cols) {
        const d = p.clone().sub(c), L0 = d.length(), need = r + RR + 0.004;
        if (L0 < need) p.copy(c).add(L0 > 1e-4 ? d.multiplyScalar(need / L0) : new THREE.Vector3(0, need, 0));
      }
    }
    const o = p.applyMatrix4(torsoM); o.y = Math.max(RR, o.y); return o;
  };
  // trecho pedra → nuca: corda esticada com a barriga da gravidade (parábola) e sem entrar no chão
  const pts: THREE.Vector3[] = [];
  const span = a.distanceTo(neckBack), sag = 0.035 * span;
  for (let i = 0; i <= 40; i++) {
    const u = i / 40, p = a.clone().lerp(neckBack, u); p.y -= 4 * sag * u * (1 - u); p.y = Math.max(RR, p.y); pts.push(p);
  }
  // trecho no corpo: por cima do ombro e pela frente do peito até as mãos, sempre por fora do corpo
  const body = new THREE.CatmullRomCurve3([neckBack, shoulderTop, chest, h0, h1]);
  for (let i = 1; i <= 40; i++) pts.push(body.getPoint(i / 40));
  // ponta solta: cai da mão de baixo pela gravidade
  const low = h0.y < h1.y ? h0 : h1;
  for (let i = 1; i <= 10; i++) { const u = i / 10; pts.push(new THREE.Vector3(low.x - 0.05 * u - 0.03 * u * u, Math.max(RR, low.y - 0.32 * u), low.z + 0.02 * u)); }
  // relaxa e empurra para fora do corpo algumas vezes
  let P = pts.map(pushOut);
  for (let k = 0; k < 4; k++) {
    P = P.map((p, i) => (i < 2 || i > P.length - 2 || (i === 70 || i === 80) ? p : p.clone().multiplyScalar(0.5).add(P[i - 1].clone().add(P[i + 1]).multiplyScalar(0.25))));
    P = P.map((p, i) => (i <= 40 ? p : pushOut(p)));
  }
  const b = neckBack;
  const mid = a.clone().lerp(b, 0.5); mid.y -= 0.05;
  const ropeGeo = useMemo(() => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 220, RR, 10, false), [Math.round(t * FPS)]);

  const dust = Array.from({ length: 14 }, (_, i) => {
    const life = (t * 0.6 + hash(i, 1)) % 1;
    return <sprite key={i} material={S.dust} position={[rx + 1.0 - life * 0.6 + hash(i, 2) * 0.3, 0.05 + life * 0.35, 0.5 + hash(i, 3) * 0.4]} scale={[0.25 + life * 0.35, 0.18 + life * 0.25, 1]} />;
  });
  const heroFaceNow = heroFace(t);
  const sweatT = ((t - 1.0) % 2.6) / 1.4;

  return (
    <>
      <ambientLight intensity={0.015 + 0.05 * L} color="#b8a48c" />
      <hemisphereLight args={["#6a5a4a", "#000000", 0.04 * L]} />
      {L > 0.01 && <spotLight position={[rx + 0.3, 9, 5]} target-position={[rx + 1.2, 0, 0]} angle={0.62} penumbra={0.7} intensity={95 * L} distance={30} decay={1.5} color="#ffd8a0" castShadow shadow-mapSize={[2048, 2048]} />}
      {L > 0.01 && <spotLight position={[hero.hx + 1.5, 7, 4]} target-position={[hero.hx + 1.0, 0, 0]} angle={0.6} penumbra={0.8} intensity={45 * L} distance={20} decay={1.6} color="#ffe2b8" />}
      {/* no escuro: só uma luz fraca sobre cada boneco */}
      <pointLight position={[hero.hx + 0.3, 1.6, 1.6]} intensity={1.6} distance={2.6} decay={1.6} color="#ffb04a" />
      <pointLight position={[g1.hx + 0.2, 1.7, 0.6]} intensity={1.2 * (1 - L) + 0.4} distance={2.6} decay={1.6} color="#b9c6e0" />
      <pointLight position={[g2.hx + 0.2, 1.7, 0.2]} intensity={1.2 * (1 - L) + 0.4} distance={2.6} decay={1.6} color="#b9c6e0" />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} material={M.floor} receiveShadow><planeGeometry args={[80, 40]} /></mesh>
      <sprite material={S.pool} position={[rx + 1.5, 0.02, 0.8]} scale={[11, 2.6, 1]} />

      {/* pedra + anéis de corda */}
      <group position={[rx, rockH - 0.05, -0.1]} rotation-z={wob}>
        <mesh geometry={G.rock} material={M.rock} castShadow receiveShadow />
        {RING_GEOS.map((g, i) => <mesh key={i} geometry={g} material={M.ringRope} castShadow />)}
      </group>
      <mesh geometry={ropeGeo} material={M.rope} castShadow />
      {[h0, h1].map((h, i) => <mesh key={i} material={M.guy} position={h} castShadow><sphereGeometry args={[0.07, 16, 12]} /></mesh>)}
      {dust}

      <Figure r={hero} z={0.12} mat={M.guy} G={G} M={M} face={heroFaceNow} faceYaw={-0.95} blush={B.hero} sweat={sweatT} />
      <Figure turn={-Math.PI * turnK} r={g1} z={-0.85} mat={M.grey} G={G} M={M} face={greyFace(t, T_SAY1, 0, FACE.deboche)} faceYaw={lerp(-1.0, 1.0, turnK)} blush={B.g1} box={t < T_SHOCK} />
      <Figure turn={-Math.PI * turnK} r={g2} z={-1.35} mat={M.grey} G={G} M={M} face={greyFace(t, T_SAY2, 0, FACE.deboche)} faceYaw={lerp(-1.0, 1.0, turnK)} blush={B.g2} box={t < T_SHOCK + 0.12} />
      {boxes}
    </>
  );
};

// ------------------------------------------------------------------ textos
const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    f7.load().then((f) => { document.fonts.add(f); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};
const Fala: React.FC<{ t: number; a: number; b: number; x: number; y: number; text: string }> = ({ t, a, b, x, y, text }) => {
  const k = er(t, a, a + 0.3), o = 1 - er(t, b, b + 0.35);
  if (k <= 0 || o <= 0) return null;
  const cx = Math.max(300, Math.min(780, x));
  return (
    <div style={{ position: "absolute", left: cx, top: Math.max(585, Math.min(y, 610)), transform: `translate(-50%,-100%) translateY(${(1 - k) * 12}px)`, opacity: k * o, color: WHITE, fontFamily: BARLOW, fontWeight: 700, fontSize: 52, whiteSpace: "nowrap", textShadow: "0 3px 14px rgba(0,0,0,.85)" }}>{text}</div>
  );
};

export const PesoCarrega: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const { cam } = makeCam(t);
  const g1 = walkRig(G1, t, GREY_OPT), g2 = walkRig(G2, t, GREY_OPT);
  const [s1x, s1y] = toScreen(cam, g1.hx, g1.hy + 1.45, -0.85);
  const [s2x, s2y] = toScreen(cam, g2.hx, g2.hy + 1.45, -1.35);
  const rx = hipOf(HERO, t) - ROCK_GAP;
  const [lx, ly] = toScreen(cam, rx, 2.15 * 2 + 0.25, -0.1);
  const lab = er(t, T_LABEL, T_LABEL + 0.6);
  const fadeIn = 1 - er(t, 0, 0.6);
  const top = er(t, 0.4, 1.4);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <ThreeCanvas width={width} height={height} camera={{ fov: FOV, position: [0, 1, 8] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <World t={t} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 58%, rgba(0,0,0,0) 35%, rgba(0,0,0,.7) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(5,6,8,.75) 0%, rgba(5,6,8,0) 30%)" }} />

      <Fala t={t} a={T_SAY1} b={T_SAY1_END} x={s1x} y={s1y} text="Por que ele vai tão devagar?" />
      <Fala t={t} a={T_SAY2} b={T_SAY2_END} x={s2x} y={s2y} text="Vamos na frente." />
      {lab > 0 && (
        <div style={{ position: "absolute", left: Math.max(300, Math.min(780, lx)), top: Math.max(640, ly), transform: `translate(-50%,-100%) translateY(${(1 - lab) * 12}px)`, opacity: lab, color: WHITE, fontFamily: BARLOW, fontWeight: 700, fontSize: 56, whiteSpace: "nowrap", textShadow: "0 3px 14px rgba(0,0,0,.85)" }}>o que ele carrega</div>
      )}

      {/* frase fixa */}
      <div style={{ position: "absolute", top: 340, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 66, lineHeight: 1.1, letterSpacing: 1, textShadow: "0 4px 18px rgba(0,0,0,.7)", opacity: top }}>
        <div style={{ color: WHITE }}>Ninguém sabe o peso</div>
        <div style={{ color: GOLD }}>que você carrega.</div>
      </div>

      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 500, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: fadeIn }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
    </AbsoluteFill>
  );
};
