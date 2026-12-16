import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// "Um mês ruim": boneco dourado anda numa linha de luz, a linha despenca e ele cai.
// No fundo do poço, a câmera abre e mostra que a linha é um gráfico de anos subindo:
// a queda é só um mês ruim. Ele levanta e volta a subir. Frase no fim. Sem narração.
export const FPS = 30;
const D = "mes_ruim";
const BG = "#050608";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BARLOW = "'Barlow Condensed', sans-serif";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

const pchip = (K: [number, number][]) => {
  const n = K.length, h: number[] = [], d: number[] = [], m: number[] = [];
  for (let i = 0; i < n - 1; i++) { h.push(K[i + 1][0] - K[i][0]); d.push((K[i + 1][1] - K[i][1]) / h[i]); }
  m.push(0);
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]));
  m.push(0);
  return (t: number) => {
    if (t <= K[0][0]) return K[0][1];
    if (t >= K[n - 1][0]) return K[n - 1][1];
    let i = 0; while (t > K[i + 1][0]) i++;
    const u = (t - K[i][0]) / h[i], u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * K[i][1] + (u3 - 2 * u2 + u) * h[i] * m[i] + (-2 * u3 + 3 * u2) * K[i + 1][1] + (u3 - u2) * h[i] * m[i + 1];
  };
};

// ------------------------------------------------------------------ a linha (gráfico)
const PTS: [number, number][] = [
  [-24, -38], [-22, -31], [-20.5, -33], [-18, -25], [-16.5, -27], [-14, -18], [-12.5, -20], [-10, -12], [-8.5, -13.5], [-6, -6], [-4.5, -7], [-2.5, -1.2], [-1, 0], [3, 0],
  [4.4, -1.6], [4.9, -1.75], [6.6, -3.6], [8.6, -4.3], [9.6, -4.25], [12, -3.2], [15, -1.6], [19, 0.6], [26, 4.5],
];
const Y = pchip(PTS);
const slope = (x: number) => (Y(x + 0.05) - Y(x - 0.05)) / 0.1;
const X0 = -24, X1 = 26;
const DIP_X = 9.1;
const YEARS: [string, number][] = [["2022", -20.5], ["2023", -12.5], ["2024", -4.5]];

// ------------------------------------------------------------------ tempos
const T_TRIP = 2.75, T_SLIDE = 3.05, T_SLIDE_END = 4.9, T_CURL = 5.4;
const T_THINK = 5.7, T_OUT = 8.0, T_OUT_END = 10.4, T_BACK = 11.6, T_BACK_END = 13.0;
const T_RISE = 12.6, T_WALK2 = 13.6;
const TXT = [15.0, 15.9, 17.0];
const CARD_T = 20.0;
export const TOTAL = CARD_T + CARTAO_DUR;

// ------------------------------------------------------------------ passos
type St = { t0: number; t1: number; f: number; from: number; to: number };
const STEPS: St[] = [];
const FEET = [0.25, 0.45];
let nxt = 0;
const step = (t0: number, dur: number, to: number) => { STEPS.push({ t0, t1: t0 + dur, f: nxt, from: FEET[nxt], to }); FEET[nxt] = to; nxt = 1 - nxt; return t0 + dur; };
let T = 0.2;
while (FEET[1 - nxt] < 2.6) T = step(T, 0.34, FEET[1 - nxt] + 0.3);
// no fundo: pés juntos no vale, depois a subida
const WALK1_END = T;
FEET[0] = DIP_X - 0.08; FEET[1] = DIP_X + 0.08; nxt = 0;
T = T_WALK2;
while (T < CARD_T - 0.6) T = step(T, 0.44, FEET[1 - nxt] + 0.27);
const footAt = (f: number, t: number) => {
  let x = f === 0 ? 0.25 : 0.45, lift = 0;
  for (const s of STEPS) {
    if (s.f !== f) continue;
    if (t >= s.t1) x = s.to;
    else if (t > s.t0) { const u = (t - s.t0) / (s.t1 - s.t0); x = lerp(s.from, s.to, u * u * (3 - 2 * u)); lift = Math.sin(u * Math.PI); }
  }
  if (t >= T_SLIDE && t < T_WALK2) x = f === 0 ? DIP_X - 0.08 : DIP_X + 0.08;
  if (t >= T_WALK2) {
    x = f === 0 ? DIP_X - 0.08 : DIP_X + 0.08; lift = 0;
    for (const s of STEPS) {
      if (s.f !== f || s.t0 < T_WALK2) continue;
      if (t >= s.t1) x = s.to;
      else if (t > s.t0) { const u = (t - s.t0) / (s.t1 - s.t0); x = lerp(s.from, s.to, u * u * (3 - 2 * u)); lift = Math.sin(u * Math.PI); }
    }
  }
  return { x, lift };
};

// posição do quadril em x
const slideX = (t: number) => {
  const u = clamp01((t - T_SLIDE) / (T_SLIDE_END - T_SLIDE));
  const k = u < 0.7 ? 0.7 * Math.pow(u / 0.7, 1.7) : 0.7 + 0.3 * ease((u - 0.7) / 0.3);
  return lerp(3.02, DIP_X, k);
};
const hipX = (t: number) => {
  if (t < T_TRIP) { const a = footAt(0, t).x, b = footAt(1, t).x; return (a + b) / 2; }
  if (t < T_SLIDE) { const a = footAt(0, T_TRIP).x, b = footAt(1, T_TRIP).x; return lerp((a + b) / 2, 3.02, er(t, T_TRIP, T_SLIDE)); }
  if (t < T_WALK2) return slideX(t);
  return (footAt(0, t).x + footAt(1, t).x) / 2;
};

// ------------------------------------------------------------------ rosto
// brow > 0 = sobrancelha em V (firme/bravo), < 0 = preocupado/triste; smile -1..1; open 0..1; eye 0..1
type Face = { brow: number; browUp: number; smile: number; open: number; eye: number; lid: number; look: number; blush: number };
const FACE: Record<string, Face> = {
  tranquilo: { brow: 0, browUp: 0, smile: 0.55, open: 0, eye: 1, lid: 0.15, look: 0, blush: 0.25 },
  preocupado: { brow: -0.5, browUp: 0.012, smile: -0.45, open: 0.18, eye: 1.05, lid: 0, look: 0.4, blush: 0 },
  susto: { brow: -0.4, browUp: 0.026, smile: 0, open: 1, eye: 1.25, lid: 0, look: 0, blush: 0 },
  triste: { brow: -0.8, browUp: 0.01, smile: -1, open: 0, eye: 0.95, lid: 0.55, look: -1, blush: 0 },
  firme: { brow: 0.45, browUp: -0.006, smile: 0.12, open: 0, eye: 0.95, lid: 0.32, look: 0.25, blush: 0 },
  feliz: { brow: -0.18, browUp: 0.014, smile: 1, open: 0, eye: 1, lid: 0.25, look: 0.1, blush: 0.85 },
};
const mixFace = (a: Face, b: Face, k: number): Face => { const o: any = {}; (Object.keys(a) as (keyof Face)[]).forEach((n) => (o[n] = lerp(a[n], b[n], k))); return o; };
const faceAt = (t: number): Face => {
  let f = { ...FACE.tranquilo };
  f = mixFace(f, FACE.preocupado, er(t, 2.3, 2.6));
  f = mixFace(f, FACE.susto, er(t, T_TRIP - 0.05, T_TRIP + 0.15));
  f = mixFace(f, FACE.preocupado, er(t, 4.2, 4.6) * 0.6);
  f = mixFace(f, FACE.triste, er(t, T_SLIDE_END - 0.2, T_CURL));
  f = mixFace(f, FACE.preocupado, er(t, T_BACK_END - 0.8, T_RISE) * 0.5);
  f = mixFace(f, FACE.firme, er(t, T_RISE + 0.3, T_WALK2 + 0.3));
  f = mixFace(f, FACE.feliz, er(t, TXT[1] - 0.2, TXT[1] + 0.5));
  // piscar
  const bl = [1.4, 7.2, 10.0, 14.6, 18.2].some((b) => t > b && t < b + 0.12);
  if (bl) f = { ...f, lid: 1 };
  return f;
};
// cada traço fica colado na superfície da cabeça (raio 0.2): gira em yaw/elevação e sai até a casca
const On: React.FC<{ yaw: number; elev: number; r?: number; children: React.ReactNode }> = ({ yaw, elev, r = 0.2, children }) => (
  <group rotation-y={yaw}><group rotation-z={elev}><group position={[r, 0, 0]}>{children}</group></group></group>
);
const FaceMesh: React.FC<{ f: Face; M: any; G: any; t: number }> = ({ f, M, G, t }) => {
  const arc = 2.1, sm = Math.abs(f.smile);
  const eyeH = 1.12 * f.eye;
  M.blush.opacity = 0.45 * f.blush;
  const tears = [6.2, 7.4, 8.6, 9.8, 11.0].map((t0, i) => {
    const age = t - t0; if (age < 0 || age > 1.1) return null;
    const z = i % 2 ? 1 : -1;
    return <mesh key={i} material={M.tear} position={[0.185 + age * 0.02, -0.01 - age * age * 0.33, 0.072 * z]} scale={[0.7, 1.15, 0.7]}><sphereGeometry args={[0.017, 10, 8]} /></mesh>;
  });
  return (
    <group rotation-y={-1.0 - 0.35 * er(t, T_CURL, T_CURL + 0.6) * (1 - er(t, T_RISE, T_WALK2))}>
      {[1, -1].map((side) => (
        <group key={side}>
          {/* olho: branco + pupila + brilho; a pálpebra "corta" o olho por cima e deixa um traço de cílio inclinado */}
          {(() => {
            const vis = Math.max(0.08, 1 - f.lid * 0.75);      // quanto do olho aparece
            const h = eyeH * vis, cy = -eyeH * 0.05 * (1 - vis); // olho fica mais baixo quando a pálpebra desce
            const tilt = side * (f.brow < 0 ? -0.5 : 0.35) * Math.abs(f.brow) * Math.min(1, f.lid * 2.5);
            return (
              <On yaw={0.37 * side} elev={0.1}>
                <mesh material={M.white} position={[0, cy, 0]} scale={[0.32, h, 0.82]}><sphereGeometry args={[0.05, 20, 14]} /></mesh>
                {vis > 0.15 && <mesh material={M.eye} position={[0.012, cy + f.look * 0.012 * vis, -0.004 * side]} scale={[0.35, Math.min(1, h * 1.2), 1]}><sphereGeometry args={[0.03, 16, 12]} /></mesh>}
                {vis > 0.3 && <mesh material={M.shine} position={[0.022, cy + 0.01 + f.look * 0.012 * vis, 0.008 * side]}><sphereGeometry args={[0.008, 8, 6]} /></mesh>}
                {f.lid > 0.05 && (
                  <group position={[0.017, cy + 0.05 * h, 0]} rotation-x={tilt}>
                    <mesh material={M.eye} geometry={G.brow} scale={[0.8, 0.8, 1.05]} />
                  </group>
                )}
              </On>
            );
          })()}
          {/* sobrancelha grossa */}
          <On yaw={0.37 * side} elev={0.4 + f.browUp * 6}>
            <group rotation-x={f.brow * 0.85 * side}>
              <mesh material={M.eye} geometry={G.brow} position={[0.004, 0, 0]} />
            </group>
          </On>
          {/* bochecha corada */}
          {f.blush > 0.02 && (
            <On yaw={0.62 * side} elev={-0.12} r={0.199}>
              <mesh material={M.blush} scale={[0.2, 0.6, 1]} renderOrder={2}><sphereGeometry args={[0.045, 14, 10]} /></mesh>
            </On>
          )}
        </group>
      ))}
      {/* boca */}
      <On yaw={0} elev={-0.36 + (f.smile > 0 ? 0.04 : -0.02) * sm}>
        <group rotation-y={Math.PI / 2}>
          {f.open > 0.12 ? (
            <mesh material={M.mouth} position={[0, -0.01 * f.open, 0.004]} scale={[1 + sm * 0.4 - f.open * 0.25, f.open * 1.05, 0.35]}><sphereGeometry args={[0.045, 18, 12]} /></mesh>
          ) : (
            <mesh material={M.eye} rotation-z={f.smile >= 0 ? -Math.PI / 2 - arc / 2 : Math.PI / 2 - arc / 2} scale={[1, Math.max(0.22, sm), 1]}><torusGeometry args={[0.058, 0.012, 8, 24, arc]} /></mesh>
          )}
        </group>
      </On>
      {tears}
    </group>
  );
};

// ------------------------------------------------------------------ boneco
const L1 = 0.37, L2 = 0.37, ANK = 0.1;
type Rig = { hx: number; hy: number; rot: number; lean: number; head: [number, number]; a: [number, number]; b: [number, number]; sw: [number, number]; fo: [number, number] };
const mix = (A: Rig, B: Rig, k: number): Rig => ({
  hx: lerp(A.hx, B.hx, k), hy: lerp(A.hy, B.hy, k), rot: lerp(A.rot, B.rot, k), lean: lerp(A.lean, B.lean, k),
  head: [lerp(A.head[0], B.head[0], k), lerp(A.head[1], B.head[1], k)],
  a: [lerp(A.a[0], B.a[0], k), lerp(A.a[1], B.a[1], k)], b: [lerp(A.b[0], B.b[0], k), lerp(A.b[1], B.b[1], k)],
  sw: [lerp(A.sw[0], B.sw[0], k), lerp(A.sw[1], B.sw[1], k)], fo: [lerp(A.fo[0], B.fo[0], k), lerp(A.fo[1], B.fo[1], k)],
});
const walkRig = (t: number, uphill: number): Rig => {
  const feet = [footAt(0, t), footAt(1, t)];
  const hx = (feet[0].x + feet[1].x) / 2;
  const fy = feet.map((f) => Y(f.x) + ANK + f.lift * 0.1);
  let hy = Infinity;
  feet.forEach((f, i) => { const dx = f.x - hx; hy = Math.min(hy, fy[i] + Math.sqrt(Math.max(0.01, (L1 + L2 - 0.03) ** 2 - dx * dx))); });
  const ab = feet.map((f, i) => {
    const dx = f.x - hx, dy = fy[i] - hy;
    const d = Math.min(L1 + L2 - 0.001, Math.hypot(dx, dy));
    const th = Math.atan2(dx, -dy);
    const al = Math.acos(Math.min(1, d / (2 * L1)));
    return [th + al, 2 * al];
  });
  const moving = Math.min(1, Math.abs(feet[0].x - feet[1].x) / 0.1);
  const sw = feet.map((f) => -0.4 * ((f.x - hx) / 0.15) * moving) as [number, number];
  const breathe = Math.sin(t * 2.4) * 0.01;
  return { hx, hy: hy + breathe, rot: 0, lean: 0.06 + uphill * 0.14, head: [0.02 + uphill * 0.03, 0], a: [ab[0][0], ab[1][0]], b: [ab[0][1], ab[1][1]], sw, fo: [0.3 + uphill * 0.2, 0.3 + uphill * 0.2] };
};
const slideRig = (x: number): Rig => ({ hx: x, hy: Y(x) + 0.24, rot: Math.atan(slope(x)) * 0.55, lean: -0.45, head: [-0.06, 0.02], a: [1.35, 1.55], b: [0.25, 0.45], sw: [2.6, 2.3], fo: [0.25, 0.35] });
const curlRig = (x: number, t: number): Rig => {
  const sob = Math.sin(t * 5.5) * 0.02 * er(t, T_CURL, T_CURL + 0.5);
  return { hx: x - 0.12, hy: Y(x) + 0.15, rot: 0, lean: 0.8 + sob, head: [0.13, -0.09 - sob], a: [2.2, 2.32], b: [2.0, 2.12], sw: [1.15, 1.25], fo: [0.95, 1.05] };
};
const rigAt = (t: number): Rig => {
  if (t < T_TRIP) return walkRig(t, 0);
  if (t < T_SLIDE + 0.35) { const k = er(t, T_TRIP, T_SLIDE + 0.35); const w = walkRig(T_TRIP, 0); w.lean = lerp(0.06, 0.5, Math.sin(k * Math.PI)); return mix(w, slideRig(hipX(t)), k); }
  if (t < T_SLIDE_END - 0.15) return slideRig(hipX(t));
  if (t < T_RISE) return mix(slideRig(DIP_X), curlRig(DIP_X, t), er(t, T_SLIDE_END - 0.15, T_CURL));
  if (t < T_WALK2) {
    const k = er(t, T_RISE, T_WALK2);
    const st = walkRig(T_WALK2 - 0.01, 0); st.lean = lerp(0.6, 0.0, k); st.head = [0.06, 0.02 * k];
    return mix(curlRig(DIP_X, t), st, k);
  }
  return walkRig(t, clamp01(slope(hipX(t)) * 2));
};

// quanto a cabeça compensa a inclinação do corpo (no chão ele ergue um pouco o rosto)
const HEADUP = (t: number) => 0.25 + 0.45 * er(t, T_CURL, T_CURL + 0.6) * (1 - er(t, T_RISE, T_WALK2));
const Figure: React.FC<{ r: Rig; mat: THREE.Material; G: any; M: any; t: number }> = ({ r, mat, G, M, t }) => (
  <group position={[r.hx, r.hy, 0.12]} rotation-z={r.rot}>
    {[0, 1].map((i) => {
      const kx = L1 * Math.sin(r.a[i]), ky = -L1 * Math.cos(r.a[i]);
      const fx = kx + L2 * Math.sin(r.a[i] - r.b[i]), fy = ky - L2 * Math.cos(r.a[i] - r.b[i]);
      const z = i === 0 ? 0.1 : -0.1;
      return (
        <group key={i}>
          <group position={[0, 0, z]} rotation-z={r.a[i]}>
            <mesh geometry={G.limb} material={mat} position={[0, -0.19, 0]} />
            <group position={[0, -L1, 0]} rotation-z={-r.b[i]}>
              <mesh geometry={G.limb} material={mat} position={[0, -0.19, 0]} />
            </group>
          </group>
          <mesh geometry={G.foot} material={mat} position={[fx + 0.05, fy, z]} />
        </group>
      );
    })}
    <group rotation-z={-r.lean}>
      <mesh geometry={G.torso} material={mat} position={[0, 0.3, 0]} />
      {[0, 1].map((s) => (
        <group key={s} position={[0, 0.55, s ? -0.15 : 0.15]} rotation-z={r.sw[s]}>
          <mesh geometry={G.arm} material={mat} position={[0, -0.16, 0]} />
          <group position={[0, -0.31, 0]} rotation-z={r.fo[s]}>
            <mesh geometry={G.arm} material={mat} position={[0, -0.14, 0]} />
          </group>
        </group>
      ))}
      <group position={[r.head[0], 0.86 + r.head[1], 0]} rotation-z={r.lean * HEADUP(t)}>
        <mesh geometry={G.head} material={mat} />
        <FaceMesh f={faceAt(t)} M={M} G={G} t={t} />
      </group>
    </group>
  </group>
);

// ------------------------------------------------------------------ câmera (função pura: usada na cena e nas legendas)
type Cam = { tx: number; ty: number; d: number };
const FAR: Cam = { tx: -1.5, ty: -17, d: 142 };
const follow = (t: number, d: number, up: number): Cam => {
  const x = hipX(t);
  return { tx: x + 0.35, ty: Y(x) + up, d };
};
const mixCam = (A: Cam, B: Cam, k: number): Cam => {
  // o alvo acompanha o quanto a distância já mudou: o boneco não sai de quadro no zoom
  const d = Math.exp(lerp(Math.log(A.d), Math.log(B.d), k));
  const kt = Math.abs(B.d - A.d) > 1 ? clamp01((d - A.d) / (B.d - A.d)) : k;
  return { tx: lerp(A.tx, B.tx, kt), ty: lerp(A.ty, B.ty, kt), d };
};
const camAt = (t: number): Cam => {
  if (t < T_SLIDE) return follow(t, 7.2, 0.9);
  if (t < T_OUT) {
    // na queda a câmera vai atrás com atraso e se aproxima quando ele encolhe
    const lag = mixCam(follow(Math.max(T_SLIDE, t - 0.35), 7.8, 0.7), follow(t, 7.8, 0.7), 0.5);
    return mixCam(lag, { ...follow(t, 5.4, 0.55) }, er(t, T_CURL, T_OUT));
  }
  const near = follow(T_OUT, 5.4, 0.55);
  if (t < T_BACK) return mixCam(near, FAR, er(t, T_OUT, T_OUT_END));
  const back = follow(t, 7.0, 0.8);
  if (t < T_WALK2) return mixCam(FAR, back, er(t, T_BACK, T_BACK_END));
  // subindo: câmera abre aos poucos e deixa espaço em cima para a frase
  return mixCam(back, follow(t, 15, 2.4), er(t, T_WALK2 + 0.6, CARD_T - 0.5));
};
const FOV = 34;
const makeCam = (t: number) => {
  const c = camAt(t);
  const cam = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 600);
  const drift = Math.sin(t * 0.4) * 0.04 * c.d / 7;
  cam.position.set(c.tx + drift, c.ty + 0.05 * c.d, c.d);
  cam.lookAt(c.tx, c.ty, 0);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return { cam, c };
};
const toScreen = (cam: THREE.PerspectiveCamera, x: number, y: number) => {
  const v = new THREE.Vector3(x, y, 0).project(cam);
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
const groundTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#1a1714"; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(14 + hash(i, 1) * 40);
    x.fillStyle = `rgba(${v + 6},${v + 2},${v - 2},${0.2 + hash(i, 2) * 0.4})`;
    const r = 0.6 + hash(i, 3) * 3.5;
    x.beginPath(); x.arc(hash(i, 4) * 512, hash(i, 5) * 512, r, 0, Math.PI * 2); x.fill();
  }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};

// ------------------------------------------------------------------ mundo
const World: React.FC<{ t: number }> = ({ t }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 1500; i++) { const x = lerp(X0, X1, i / 1500); pts.push(new THREE.Vector3(x, Y(x), 0)); }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = (r: number) => new THREE.TubeGeometry(curve, 1500, r, 10, false);
    const gt = groundTex(); gt.repeat.set(60, 60);
    const add = (color: string, op: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    const M = {
      ground: new THREE.MeshStandardMaterial({ map: gt, bumpMap: gt, bumpScale: 2, roughness: 1, color: "#5a5048", envMapIntensity: 0.04 }),
      core: new THREE.MeshBasicMaterial({ color: "#ffd27a", toneMapped: false }),
      glow: add("#ffae3c", 0.45), glow2: add("#ff9a2a", 0.18), far: new THREE.MeshBasicMaterial({ color: "#ffd27a", transparent: true, opacity: 0, toneMapped: false }), farGlow: add("#ffa63a", 0),
      eye: new THREE.MeshStandardMaterial({ color: "#1a1008", roughness: 0.4 }),
      white: new THREE.MeshStandardMaterial({ color: "#fbf6ea", roughness: 0.3, emissive: "#3a3328", emissiveIntensity: 0.4 }),
      lid: new THREE.MeshPhysicalMaterial({ color: "#f2bb56", metalness: 0.75, roughness: 0.28, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.16 }),
      blush: new THREE.MeshBasicMaterial({ color: "#ff6a5a", transparent: true, opacity: 0.0, depthWrite: false }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshStandardMaterial({ color: "#2a0d0d", roughness: 0.6 }),
      tear: new THREE.MeshPhysicalMaterial({ color: "#bfe4ff", roughness: 0.05, transmission: 0.3, emissive: "#6fb8ff", emissiveIntensity: 0.5 }),
      guy: new THREE.MeshPhysicalMaterial({ color: "#f2bb56", metalness: 0.75, roughness: 0.28, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.16, envMapIntensity: 1.0 }),
    };
    const G = {
      core: tube(0.05), glow: tube(0.09), glow2: tube(0.22), far: tube(0.32), farGlow: tube(1.1),
      limb: new THREE.CapsuleGeometry(0.075, 0.26, 6, 12), arm: new THREE.CapsuleGeometry(0.06, 0.2, 6, 12),
      foot: new THREE.CapsuleGeometry(0.06, 0.1, 6, 12).rotateZ(Math.PI / 2), torso: new THREE.CapsuleGeometry(0.15, 0.36, 8, 16),
      head: new THREE.SphereGeometry(0.2, 32, 20),
      brow: new THREE.CapsuleGeometry(0.012, 0.056, 4, 8).rotateX(Math.PI / 2),
    };
    const glow = glowTex();
    const sp = (color: string, op: number) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    const S = { halo: sp("#ff9a2a", 0.22), guy: sp("#ff9a2a", 0.3), dust: sp("#ffcf7a", 0.7) };
    return { M, G, S };
  }, []);
  const { M, G, S } = R;

  const { c } = makeCam(t);
  const cam = camera as THREE.PerspectiveCamera;
  const drift = Math.sin(t * 0.4) * 0.04 * c.d / 7;
  cam.fov = FOV; cam.near = 0.1; cam.far = 600;
  cam.position.set(c.tx + drift, c.ty + 0.05 * c.d, c.d);
  cam.lookAt(c.tx, c.ty, 0);
  cam.updateProjectionMatrix();

  const zf = clamp01((c.d - 12) / 50);
  M.far.opacity = zf; M.core.opacity = 1 - zf; M.core.transparent = true; M.farGlow.opacity = 0.22 * zf;
  M.glow.opacity = 0.45 * (1 - zf); M.glow2.opacity = 0.18 * (1 - zf);

  const r = rigAt(t);
  const hx = r.hx, hy = r.hy;
  // halo na parede ao longo da linha (só perto)
  const halos = Array.from({ length: 70 }, (_, i) => {
    const x = hx - 8 + i * 0.25; const y = Y(x);
    return <sprite key={i} material={S.halo} position={[x, y, -0.6]} scale={[1.6, 1.2, 1]} />;
  });
  // poeira ao cair
  const dust = t > T_SLIDE && t < T_SLIDE_END + 1.2 ? Array.from({ length: 18 }, (_, i) => {
    const t0 = T_SLIDE + 0.2 + (i / 18) * (T_SLIDE_END - T_SLIDE);
    const age = t - t0; if (age < 0 || age > 1.0) return null;
    const x0 = slideX(t0) - 0.1;
    return <sprite key={i} material={S.dust} position={[x0 - age * 0.3 * hash(i, 1), Y(x0) + 0.05 + age * (0.4 + hash(i, 2) * 0.4), 0.3]} scale={[0.06 * (1 - age), 0.06 * (1 - age), 1]} />;
  }) : null;

  return (
    <>
      <ambientLight intensity={0.05} color="#b8a48c" />
      <directionalLight position={[-3, 8, 6]} intensity={0.25} color="#ffe2c0" />
      <pointLight position={[hx, hy + 0.6, 1.4]} intensity={5} distance={5} decay={1.6} color="#ffb04a" />
      <pointLight position={[hx + 0.5, hy - 0.2, 0.8]} intensity={4} distance={3.5} decay={1.6} color="#ffc66a" />
      <mesh position={[0, -10, -0.9]} material={M.ground}><planeGeometry args={[500, 400]} /></mesh>
      {zf < 0.99 && halos}
      <mesh geometry={G.core} material={M.core} />
      {zf > 0.01 && <mesh geometry={G.far} material={M.far} />}
      <Figure r={r} mat={M.guy} G={G} M={M} t={t} />
      <sprite material={S.guy} position={[hx, hy + 0.4, 0.4]} scale={[1.7, 2.1, 1]} />
      {dust}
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
const Balao: React.FC<{ t: number; a: number; b: number; x: number; y: number; text: string; rot: number }> = ({ t, a, b, x, y, text, rot }) => {
  const k = er(t, a, a + 0.25), o = 1 - er(t, b, b + 0.35);
  if (k <= 0 || o <= 0) return null;
  const s = 0.6 + 0.4 * k + 0.08 * Math.sin(clamp01((t - a) / 0.35) * Math.PI);
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${s}) rotate(${rot}deg)`, opacity: k * o, background: "#f4f1ea", color: "#15120e", fontFamily: BARLOW, fontWeight: 700, fontSize: 54, padding: "12px 30px", borderRadius: 22, boxShadow: "0 10px 30px rgba(0,0,0,.6)", whiteSpace: "nowrap" }}>{text}</div>
  );
};
const Line: React.FC<{ t: number; a: number; text: string; color: string; size: number }> = ({ t, a, text, color, size }) => {
  const k = er(t, a, a + 0.7);
  return <div style={{ color, fontSize: size, opacity: k, transform: `translateY(${(1 - k) * 18}px)`, filter: `blur(${(1 - k) * 8}px)` }}>{text}</div>;
};

export const MesRuim: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const { cam, c } = makeCam(t);
  const r = rigAt(t);
  const fadeIn = 1 - er(t, 0, 0.6);
  const red = er(t, T_CURL - 0.2, T_THINK + 0.6) * (1 - er(t, T_OUT, T_OUT + 1.4));
  // pensamento em cima da cabeça
  const [px, py] = toScreen(cam, r.hx + 0.1, r.hy + 1.25);
  const th = er(t, T_THINK, T_THINK + 0.4) * (1 - er(t, T_OUT - 0.3, T_OUT + 0.2));
  // rótulos do gráfico
  const lab = er(t, T_OUT_END - 1.2, T_OUT_END - 0.3) * (1 - er(t, T_BACK, T_BACK + 0.6));
  const dip = toScreen(cam, DIP_X, Y(DIP_X));
  const dipK = er(t, T_OUT_END - 0.6, T_OUT_END + 0.2) * (1 - er(t, T_BACK, T_BACK + 0.6));
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <ThreeCanvas width={width} height={height} camera={{ fov: FOV, position: [0, 1, 8] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <World t={t} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 40%, rgba(0,0,0,.65) 100%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 55%, rgba(90,8,4,.35) 0%, rgba(60,4,2,.75) 100%)", opacity: red, mixBlendMode: "normal" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(5,6,8,.7) 0%, rgba(5,6,8,0) 28%)" }} />

      {/* o que despenca */}
      <Balao t={t} a={2.35} b={5.0} x={380} y={470} text="Te demitiram." rot={-3} />
      <Balao t={t} a={3.25} b={5.05} x={680} y={585} text="O dinheiro acabou." rot={2.5} />
      <Balao t={t} a={4.1} b={5.1} x={400} y={700} text="Te deixaram." rot={-2} />

      {/* pensamento */}
      {th > 0 && (
        <div style={{ position: "absolute", left: px, top: py, transform: `translate(-50%,-100%) scale(${0.7 + 0.3 * th})`, opacity: th, textAlign: "center" }}>
          <div style={{ background: "rgba(244,241,234,.92)", color: "#b3261e", fontFamily: BARLOW, fontWeight: 700, fontSize: 56, padding: "10px 34px", borderRadius: 40 }}>Acabou.</div>
          <div style={{ width: 18, height: 18, borderRadius: 9, background: "rgba(244,241,234,.9)", margin: "10px auto 0", transform: "translateX(-14px)" }} />
          <div style={{ width: 10, height: 10, borderRadius: 5, background: "rgba(244,241,234,.9)", margin: "8px auto 0", transform: "translateX(-24px)" }} />
        </div>
      )}

      {/* anos e "um mês ruim" quando a câmera abre */}
      {lab > 0 && YEARS.map(([y, x]) => {
        const [sx, sy] = toScreen(cam, x, Y(x));
        return <div key={y} style={{ position: "absolute", left: sx + 34, top: sy + 6, opacity: lab * 0.8, color: "#c9b99b", fontFamily: BARLOW, fontWeight: 700, fontSize: 40, letterSpacing: 2 }}>{y}</div>;
      })}
      {dipK > 0 && (
        <div style={{ position: "absolute", left: dip[0], top: dip[1], opacity: dipK }}>
          <div style={{ position: "absolute", left: -2, top: 14, width: 3, height: 70 * dipK, background: GOLD }} />
          <div style={{ position: "absolute", left: 0, top: 92, transform: "translateX(-50%)", color: WHITE, fontFamily: BARLOW, fontWeight: 700, fontSize: 50, whiteSpace: "nowrap", textShadow: "0 3px 12px rgba(0,0,0,.8)" }}>um mês ruim</div>
        </div>
      )}

      {/* frase final */}
      <div style={{ position: "absolute", top: 380, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, lineHeight: 1.12, letterSpacing: 1, textShadow: "0 4px 18px rgba(0,0,0,.7)" }}>
        <Line t={t} a={TXT[0]} text="Um mês ruim" color={WHITE} size={70} />
        <Line t={t} a={TXT[1]} text="não é uma vida ruim." color={GOLD} size={70} />
        <div style={{ height: 18 }} />
        <Line t={t} a={TXT[2]} text="A sua história ainda não terminou." color={WHITE} size={46} />
      </div>

      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 500, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: fadeIn }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
    </AbsoluteFill>
  );
};
