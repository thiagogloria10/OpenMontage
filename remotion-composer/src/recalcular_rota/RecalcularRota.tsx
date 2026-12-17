import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// "Recalcular a rota": Plano explicado em 3D. Carrinho dourado numa cidade escura, GPS que
// recalcula, mapa com becos sem saída, boneco dourado com rosto, montanha com estrada em curvas.
export const FPS = 30;
const D = "recalcular_rota";
const BG = "#07080b";
const GOLD = "#e8b04b";
const RED = "#e0483a";
const WHITE = "#f4f1ea";
const INTER = "InterOT";
const BARLOW = "BarlowOT";

const W = (PAL as any).words as { w: string; s: number; e: number }[];
const ws = (i: number) => W[i].s;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const backOut = (x: number) => { x = clamp01(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
// aparece em a, some em b
const hopYc = (k: number, h: number) => (k <= 0 || k >= 1 ? 0 : 4 * h * k * (1 - k));
const vis = (t: number, a: number, b: number, fin = 0.4, fout = 0.3) => backOut((t - a) / fin) * (1 - er(t, b - fout, b));

const wE = (i: number) => W[i].e;
export const CARD_T = wE(126) + 0.9;
export const TOTAL = CARD_T + CARTAO_DUR;

// ------------------------------------------------------------------ texturas
const canvasTex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const tx = new THREE.CanvasTexture(c); if (srgb) tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  return tx;
};
const glowTex = () => canvasTex(128, 128, (x) => {
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
}, false);
const numTex = (n: number) => canvasTex(1024, 512, (x) => {
  const gr = x.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, "#f7d27c"); gr.addColorStop(0.5, "#e3a640"); gr.addColorStop(1, "#b77a22");
  x.fillStyle = gr; x.fillRect(0, 0, 1024, 512);
  x.font = "800 230px Inter, DejaVu Sans, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "rgba(255,240,200,.55)"; x.fillText(String(n), 256 + 4, 262 + 5);
  x.fillStyle = "#3a2208"; x.fillText(String(n), 256, 262);
});
const coinTex = () => canvasTex(512, 512, (x) => {
  const gr = x.createRadialGradient(256, 220, 40, 256, 256, 256); gr.addColorStop(0, "#ffe09a"); gr.addColorStop(1, "#c88a2a");
  x.fillStyle = gr; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = "#8a5a14"; x.lineWidth = 22; x.beginPath(); x.arc(256, 256, 205, 0, Math.PI * 2); x.stroke();
  x.font = "800 190px Inter, DejaVu Sans, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "#7a4c10"; x.fillText("R$", 256, 266);
});
const paperTex = () => canvasTex(512, 640, (x) => {
  x.fillStyle = "#e9e1cf"; x.fillRect(0, 0, 512, 640);
  for (let i = 0; i < 4000; i++) { const v = 200 + hash(i, 3) * 40; x.fillStyle = `rgba(${v},${v - 10},${v - 30},${0.08 + hash(i, 4) * 0.12})`; x.fillRect(hash(i, 5) * 512, hash(i, 6) * 640, 2 + hash(i, 7) * 4, 2 + hash(i, 8) * 4); }
});
const qTex = () => canvasTex(256, 320, (x) => {
  const gr = x.createLinearGradient(0, 0, 0, 320); gr.addColorStop(0, "#f8cf6c"); gr.addColorStop(1, "#d99a2e");
  x.fillStyle = gr; x.fillRect(0, 0, 256, 320);
  x.font = "800 210px Inter, DejaVu Sans, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = "#3a2208"; x.fillText("?", 128, 170);
});

// ------------------------------------------------------------------ geometrias
const knotCurve = (seed: number, r: number) => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 * 2 + hash(i, seed) * 1.2;
    const rr = r * (0.45 + hash(i, seed + 1) * 0.6);
    pts.push(new THREE.Vector3(Math.cos(a) * rr, Math.sin(a * 1.3) * rr, (hash(i, seed + 2) - 0.5) * r * 0.7));
  }
  return new THREE.CatmullRomCurve3(pts, true, "catmullrom", 0.6);
};
const gearGeo = (teeth: number, ro: number, ri: number, hole: number, depth: number) => {
  const s = new THREE.Shape();
  const n = teeth * 4;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = i % 4 === 1 || i % 4 === 2 ? ro : ri;
    const p = [Math.cos(a) * r, Math.sin(a) * r];
    if (i === 0) s.moveTo(p[0], p[1]); else s.lineTo(p[0], p[1]);
  }
  const h = new THREE.Path(); h.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -depth / 2);
  return g;
};
const roundRect = (w: number, h: number, r: number) => {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return new THREE.ShapeGeometry(s, 8);
};
const brainPoints = (n: number) => {
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1;
    const u = hash(i, 1) * Math.PI * 2, v = Math.acos(2 * hash(i, 2) - 1);
    const rr = Math.pow(hash(i, 3), 0.35);
    let x = Math.sin(v) * Math.cos(u), y = Math.cos(v), z = Math.sin(v) * Math.sin(u);
    const fold = 1 + 0.07 * Math.sin(x * 14 + y * 9) * Math.sin(z * 11);
    x = side * 0.04 + side * Math.abs(x) * 0.58 * rr * fold; y = y * 0.72 * rr * fold; z = z * 0.95 * rr * fold;
    if (y < -0.35 && Math.abs(z) < 0.35) y = -0.35 + (y + 0.35) * 0.3;
    pos.set([x * 1.9, y * 1.3, z], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return g;
};

// ------------------------------------------------------------------ rosto
type Face = { brow: number; browUp: number; smile: number; open: number; eye: number; lid: number; look: number; blush: number };
const FACE: Record<string, Face> = {
  neutro: { brow: 0, browUp: 0, smile: 0.35, open: 0, eye: 1, lid: 0.12, look: 0, blush: 0 },
  feliz: { brow: -0.15, browUp: 0.008, smile: 1, open: 0.15, eye: 1, lid: 0.35, look: 0.1, blush: 0.35 },
  preocupado: { brow: -0.75, browUp: 0.014, smile: -0.4, open: 0, eye: 1.1, lid: 0, look: -0.4, blush: 0 },
  susto: { brow: -0.55, browUp: 0.026, smile: 0, open: 1, eye: 1.35, lid: 0, look: -0.3, blush: 0 },
  frustrado: { brow: -0.85, browUp: 0.01, smile: -0.85, open: 0.3, eye: 0.9, lid: 0.55, look: -0.5, blush: 0.45 },
  esforco: { brow: 0.8, browUp: -0.006, smile: -0.6, open: 0.25, eye: 0.85, lid: 0.65, look: 0.2, blush: 0.9 },
  orgulho: { brow: 0.2, browUp: 0, smile: 0.95, open: 0, eye: 1, lid: 0.4, look: 0.3, blush: 0.4 },
  desesperado: { brow: -0.8, browUp: 0.018, smile: -0.5, open: 0.75, eye: 1.2, lid: 0, look: 0.1, blush: 0.6 },
  incomodado: { brow: -0.35, browUp: 0.004, smile: -0.4, open: 0, eye: 0.95, lid: 0.5, look: -0.2, blush: 0.1 },
  bravo: { brow: 0.95, browUp: -0.008, smile: -0.8, open: 0.15, eye: 0.95, lid: 0.45, look: 0, blush: 0.9 },
  alivio: { brow: -0.25, browUp: 0.01, smile: 0.9, open: 0.2, eye: 1, lid: 0.3, look: 0, blush: 0.3 },
};
const mixFace = (a: Face, b: Face, k: number): Face => { const o: any = {}; (Object.keys(a) as (keyof Face)[]).forEach((n) => (o[n] = lerp(a[n], b[n], clamp01(k)))); return o; };
const blinkAt = (t: number, f: Face, seed: number) => {
  const per = 2.7 + seed * 0.6, ph = ((t + seed * 1.3) % per);
  return ph < 0.13 ? { ...f, lid: 1 } : f;
};
const On: React.FC<{ yaw: number; elev: number; r?: number; children: React.ReactNode }> = ({ yaw, elev, r = 0.2, children }) => (
  <group rotation-y={yaw}><group rotation-z={elev}><group position={[r, 0, 0]}>{children}</group></group></group>
);
const FaceMesh: React.FC<{ f: Face; FM: any; blush: THREE.MeshBasicMaterial; talk?: number }> = ({ f, FM, blush }) => {
  const arc = 2.1, sm = Math.abs(f.smile);
  const eyeH = 1.12 * f.eye;
  blush.opacity = 0.55 * f.blush;
  return (
    <group rotation-y={-Math.PI / 2}>
      {[1, -1].map((side) => {
        const v = Math.max(0.08, 1 - f.lid * 0.75);
        const h = eyeH * v, cy = -eyeH * 0.05 * (1 - v);
        return (
          <group key={side}>
            <On yaw={0.37 * side} elev={0.1}>
              <mesh material={FM.white} position={[0, cy, 0]} scale={[0.32, h, 0.82]}><sphereGeometry args={[0.05, 20, 14]} /></mesh>
              {v > 0.15 && <mesh material={FM.eye} position={[0.012, cy + f.look * 0.012 * v, -0.004 * side]} scale={[0.35, Math.min(1, h * 1.2), 1]}><sphereGeometry args={[0.03, 16, 12]} /></mesh>}
              {v > 0.3 && <mesh material={FM.shine} position={[0.022, cy + 0.01 + f.look * 0.012 * v, 0.008 * side]}><sphereGeometry args={[0.008, 8, 6]} /></mesh>}
            </On>
            <On yaw={0.37 * side} elev={0.4 + f.browUp * 6}>
              <group rotation-x={f.brow * 0.85 * side}><mesh material={FM.eye} position={[0.004, 0, 0]} rotation-x={Math.PI / 2}><capsuleGeometry args={[0.012, 0.056, 4, 8]} /></mesh></group>
            </On>
            {f.blush > 0.02 && <On yaw={0.62 * side} elev={-0.12} r={0.199}><mesh material={blush} scale={[0.2, 0.6, 1]} renderOrder={2}><sphereGeometry args={[0.045, 14, 10]} /></mesh></On>}
          </group>
        );
      })}
      <On yaw={0} elev={-0.52 + (f.smile > 0 ? 0.03 : -0.02) * sm}>
        <group rotation-y={Math.PI / 2}>
          {f.open > 0.12 ? (
            <mesh material={FM.mouth} position={[0, -0.01 * f.open, 0.004]} scale={[1 + sm * 0.4 - f.open * 0.25, f.open * 1.05, 0.35]}><sphereGeometry args={[0.045, 18, 12]} /></mesh>
          ) : (
            <mesh material={FM.eye} rotation-z={f.smile >= 0 ? -Math.PI / 2 - arc / 2 : Math.PI / 2 - arc / 2} scale={[1, Math.max(0.22, sm), 1]}><torusGeometry args={[0.058, 0.012, 8, 24, arc]} /></mesh>
          )}
        </group>
      </On>
    </group>
  );
};

// ------------------------------------------------------------------ boneco
type Pose = { x: number; y: number; rot: number; lean: number; tilt: number; aR: [number, number, number]; aL: [number, number, number]; legR: number; legL: number; s: number; hy: number; hp: number; hr: number; face: Face };
// aR/aL: [abre para o lado, gira para frente, dobra o cotovelo para a frente]
const POSE0: Pose = { x: 0, y: 0, rot: 0, lean: 0, tilt: 0, aR: [0.12, 0, 0.1], aL: [0.12, 0, 0.1], legR: 0, legL: 0, s: 1, hy: 0, hp: 0, hr: 0, face: FACE.neutro };
const mixArm = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [lerp(a[0], b[0], clamp01(k)), lerp(a[1], b[1], clamp01(k)), lerp(a[2], b[2], clamp01(k))];
const Arm: React.FC<{ a: [number, number, number]; mat: THREE.Material }> = ({ a, mat }) => (
  <group rotation-z={a[0]}><group rotation-x={-a[1]}>
    <mesh material={mat} position-y={-0.16} castShadow><capsuleGeometry args={[0.055, 0.22, 6, 10]} /></mesh>
    <group position-y={-0.32} rotation-x={-a[2]}>
      <mesh material={mat} position-y={-0.14} castShadow><capsuleGeometry args={[0.05, 0.2, 6, 10]} /></mesh>
      <mesh material={mat} position-y={-0.29}><sphereGeometry args={[0.06, 12, 10]} /></mesh>
    </group>
  </group></group>
);
const Figure: React.FC<{ p: Pose; mat: THREE.Material; FM: any; blush: THREE.MeshBasicMaterial }> = ({ p, mat, FM, blush }) => (
  <group position={[p.x, p.y, 0]} rotation-y={p.rot} scale={p.s}>
    {[1, -1].map((sd) => (
      <group key={sd} position={[0.1 * sd, 0.78, 0]} rotation-x={sd > 0 ? p.legR : p.legL}>
        <mesh material={mat} position-y={-0.38} castShadow><capsuleGeometry args={[0.07, 0.62, 6, 10]} /></mesh>
      </group>
    ))}
    <group position-y={0.78} rotation-x={p.lean} rotation-z={p.tilt}>
      <mesh material={mat} position-y={0.33} castShadow><capsuleGeometry args={[0.15, 0.36, 8, 14]} /></mesh>
      <group position-y={0.66}><group rotation-y={p.hy}><group rotation-x={p.hp} rotation-z={p.hr}>
        <mesh material={mat} position-y={0.19} castShadow><sphereGeometry args={[0.19, 28, 20]} /></mesh>
        <group position-y={0.19} scale={0.95}><FaceMesh f={p.face} FM={FM} blush={blush} /></group>
      </group></group></group>
      <group position={[0.2, 0.6, 0]}><Arm a={p.aR} mat={mat} /></group>
      <group position={[-0.2, 0.6, 0]} scale={[-1, 1, 1]}><Arm a={p.aL} mat={mat} /></group>
    </group>
  </group>
);

FACE.curioso = { brow: -0.3, browUp: 0.014, smile: 0.15, open: 0, eye: 1.12, lid: 0, look: 0.35, blush: 0 };
FACE.determinado = { brow: 0.55, browUp: -0.004, smile: 0.45, open: 0, eye: 1, lid: 0.35, look: 0.2, blush: 0.25 };
FACE.triste = { brow: -0.9, browUp: 0.012, smile: -0.8, open: 0, eye: 0.95, lid: 0.5, look: -0.6, blush: 0 };

// ------------------------------------------------------------------ tempos das cenas (índices das palavras)
const CY = -0.45;
const FY = -1.95;
const SC = [0, ws(14), ws(20), ws(40), ws(51), ws(58), ws(68), ws(77), ws(91), ws(97), CARD_T];
const scene = (t: number) => { let k = 0; SC.forEach((a, i) => { if (t >= a) k = i; }); return k; }; // 0..9
const T_END = wE(126);
// contador "rotas recalculadas"
const D_S3 = [[ws(20) + 0.16, ws(24) + 0.2], [ws(25) + 0.2, ws(29) - 0.13], [ws(30) - 0.1, ws(33)], [ws(34) - 0.05, ws(39)]];
const DRIVE = [ws(110) + 0.1, T_END - 0.1];
const COUNT = [ws(17), D_S3[0][1], D_S3[1][1], D_S3[2][1], ws(55), ws(65), ws(74), ws(88), lerp(DRIVE[0], DRIVE[1], 0.32), lerp(DRIVE[0], DRIVE[1], 0.62), lerp(DRIVE[0], DRIVE[1], 0.9)];

// ------------------------------------------------------------------ texturas extras
const labelTex = (text: string, bg: string, fg: string, w = 512, h = 160, size = 76) => canvasTex(w, h, (x) => {
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.strokeStyle = fg; x.lineWidth = 10; x.strokeRect(10, 10, w - 20, h - 20);
  x.font = `800 ${size}px Inter, DejaVu Sans, sans-serif`; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = fg; x.fillText(text, w / 2, h / 2 + 4);
});
const windowsTex = (seed: number) => canvasTex(128, 256, (x) => {
  x.fillStyle = "#000"; x.fillRect(0, 0, 128, 256);
  for (let r = 0; r < 16; r++) for (let c = 0; c < 5; c++) {
    const on = hash(seed * 31 + r * 7 + c, 2);
    if (on > 0.62) { x.fillStyle = on > 0.9 ? "#ffd58a" : "#c98a3a"; x.fillRect(10 + c * 23, 8 + r * 15.5, 12, 8); }
  }
}, true);
const stripeTex = () => canvasTex(256, 64, (x) => {
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#f2efe8" : "#d8362b"; x.beginPath(); x.moveTo(i * 40 - 20, 64); x.lineTo(i * 40 + 20, 0); x.lineTo(i * 40 + 60, 0); x.lineTo(i * 40 + 20, 64); x.fill(); }
});
const awningTex = () => canvasTex(256, 64, (x) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#f2efe8" : "#e3a640"; x.fillRect(i * 32, 0, 32, 64); } });
// mapa do celular: x∈[-0.675,0.675], y∈[-1.2,1.2]
const PH_W = 1.35, PH_H = 2.4;
const phoneMapTex = () => canvasTex(512, 910, (x) => {
  x.fillStyle = "#0c0f16"; x.fillRect(0, 0, 512, 910);
  const px = (v: number) => ((v + PH_W / 2) / PH_W) * 512, py = (v: number) => ((PH_H / 2 - v) / PH_H) * 910;
  x.strokeStyle = "#2a3140"; x.lineCap = "round";
  [-0.45, 0, 0.45].forEach((v) => { x.lineWidth = 22; x.beginPath(); x.moveTo(px(v), 0); x.lineTo(px(v), 910); x.stroke(); });
  [-0.95, -0.55, -0.2, 0.25, 0.85].forEach((v) => { x.lineWidth = 22; x.beginPath(); x.moveTo(0, py(v)); x.lineTo(512, py(v)); x.stroke(); });
  for (let i = 0; i < 60; i++) { x.fillStyle = "rgba(60,70,90,.35)"; x.fillRect(hash(i, 1) * 512, hash(i, 2) * 910, 10 + hash(i, 3) * 30, 10 + hash(i, 4) * 30); }
});
// mapa da cidade (cena 3): x∈[-1.4,1.4], z∈[-1.6,1.6]
const MX = [-1.05, -0.35, 0.35, 1.05], MZ = [-1.35, -0.68, 0, 0.68, 1.35];
const cityMapTex = () => canvasTex(560, 640, (x) => {
  x.fillStyle = "#0b0d12"; x.fillRect(0, 0, 560, 640);
  const px = (v: number) => ((v + 1.4) / 2.8) * 560, pz = (v: number) => ((v + 1.6) / 3.2) * 640;
  x.strokeStyle = "#262b36"; x.lineWidth = 26;
  MX.forEach((v) => { x.beginPath(); x.moveTo(px(v), 0); x.lineTo(px(v), 640); x.stroke(); });
  MZ.forEach((v) => { x.beginPath(); x.moveTo(0, pz(v)); x.lineTo(560, pz(v)); x.stroke(); });
  x.strokeStyle = "rgba(232,176,75,.25)"; x.lineWidth = 2; x.setLineDash([8, 10]);
  MX.forEach((v) => { x.beginPath(); x.moveTo(px(v), 0); x.lineTo(px(v), 640); x.stroke(); });
  MZ.forEach((v) => { x.beginPath(); x.moveTo(0, pz(v)); x.lineTo(560, pz(v)); x.stroke(); });
});

const roadTex = () => { const tx = canvasTex(128, 256, (x) => {
  x.fillStyle = "#1c1d22"; x.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 500; i++) { const v = 30 + hash(i, 1) * 25; x.fillStyle = `rgb(${v},${v},${v + 4})`; x.fillRect(hash(i, 2) * 128, hash(i, 3) * 256, 2, 2); }
  x.fillStyle = "#d9d4c8"; x.fillRect(6, 0, 7, 256); x.fillRect(115, 0, 7, 256);
  x.fillStyle = "#f2bb56"; x.fillRect(59, 20, 10, 110);
}); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; return tx; };
// fita de estrada que segue pontos, deitada sobre a superfície (normais dadas)
const ribbonGeo = (pts: THREE.Vector3[], nrm: THREE.Vector3[], w: number) => {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let len = 0;
  for (let i = 0; i < pts.length; i++) {
    if (i) len += pts[i].distanceTo(pts[i - 1]);
    const tg = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize();
    const side = new THREE.Vector3().crossVectors(tg, nrm[i]).normalize().multiplyScalar(w / 2);
    const a = pts[i].clone().add(side), b = pts[i].clone().sub(side);
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z); uv.push(0, len / (w * 2), 1, len / (w * 2));
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
};

// ------------------------------------------------------------------ caminhos
type P2 = [number, number];
const polyLen = (p: P2[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
// ponto, direção e trecho já percorrido de uma linha poligonal
const polyAt = (p: P2[], k: number) => {
  const tot = polyLen(p); let d = clamp01(k) * tot; const done: P2[] = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1], b = p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l || i === p.length - 1) {
      const u = l > 0 ? Math.min(1, d / l) : 0;
      const pt: P2 = [lerp(a[0], b[0], u), lerp(a[1], b[1], u)];
      done.push(pt);
      return { pt, dir: [b[0] - a[0], b[1] - a[1]] as P2, done };
    }
    d -= l; done.push(b);
  }
  return { pt: p[p.length - 1], dir: [1, 0] as P2, done };
};
const pathCurve = (pts: THREE.Vector3[]) => {
  const cp = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 1; i < pts.length; i++) if (pts[i].distanceTo(pts[i - 1]) > 1e-4) cp.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
  if (!cp.curves.length) cp.add(new THREE.LineCurve3(pts[0], pts[0].clone().add(new THREE.Vector3(0.001, 0, 0))));
  return cp;
};

// ------------------------------------------------------------------ carrinho (frente = +x)
const extrudeSide = (pts: [number, number][], depth: number, bevel: number) => {
  const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach(([x, y]) => sh.lineTo(x, y));
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12 });
  g.translate(0, 0, -depth / 2); g.computeVertexNormals(); return g;
};
// perfil lateral arredondado (curvas feitas com pontos)
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as [number, number]; });
const CAR_G = (() => {
  const body: [number, number][] = [[-0.5, 0.12], [0.44, 0.12], ...arc(0.44, 0.24, 0.12, -Math.PI / 2, 0), [0.56, 0.3], ...arc(0.48, 0.3, 0.08, 0, Math.PI / 2, 5), [0.18, 0.38], [-0.38, 0.4], ...arc(-0.42, 0.32, 0.08, Math.PI / 2, Math.PI, 5), [-0.52, 0.2], ...arc(-0.44, 0.2, 0.08, Math.PI, Math.PI * 1.5, 5)];
  const cabin: [number, number][] = [[-0.36, 0.38], [0.2, 0.38], [0.06, 0.6], [-0.26, 0.6]];
  const win: [number, number][] = [[-0.33, 0.41], [0.16, 0.41], [0.045, 0.575], [-0.245, 0.575]];
  return {
    body: extrudeSide(body, 0.46, 0.035),
    cabin: extrudeSide(cabin, 0.4, 0.03),
    win: extrudeSide(win, 0.45, 0.012),
    tire: new THREE.TorusGeometry(0.1, 0.05, 12, 24),
    rim: new THREE.CylinderGeometry(0.075, 0.075, 0.07, 20),
    lamp: new THREE.BoxGeometry(0.03, 0.05, 0.1),
  };
})();
const Car: React.FC<{ pos: [number, number, number]; ry?: number; quat?: THREE.Quaternion; s: number; spin: number; M: any; S: any; lights?: number }> = ({ pos, ry = 0, quat, s, spin, M, S, lights = 1 }) => (
  <group position={pos} rotation-y={quat ? 0 : ry} quaternion={quat} scale={s}>
    <mesh geometry={CAR_G.body} material={M.gold} castShadow />
    <mesh geometry={CAR_G.cabin} material={M.gold} castShadow />
    <mesh geometry={CAR_G.win} material={M.glass} />
    {[[0.32, 0.25], [0.32, -0.25], [-0.32, 0.25], [-0.32, -0.25]].map(([x, z], i) => (
      <group key={i} position={[x, 0.15, z]} rotation-z={-spin}>
        <mesh geometry={CAR_G.tire} material={M.tire} />
        <mesh geometry={CAR_G.rim} material={M.hub} rotation-x={Math.PI / 2} />
      </group>
    ))}
    {[0.15, -0.15].map((z) => <mesh key={`h${z}`} geometry={CAR_G.lamp} material={M.headLamp} position={[0.585, 0.29, z]} />)}
    {[0.16, -0.16].map((z) => <mesh key={`t${z}`} geometry={CAR_G.lamp} material={M.tailLamp} position={[-0.555, 0.27, z]} />)}
    {lights > 0 && <sprite material={S.soft} position={[0.75, 0.28, 0]} scale={[0.55 * lights, 0.3 * lights, 1]} />}
  </group>
);
const Flag: React.FC<{ pos: [number, number, number]; s: number; t: number; M: any; S: any }> = ({ pos, s, t, M, S }) => (
  <group position={pos} scale={s}>
    <mesh material={M.pole} position-y={0.4}><cylinderGeometry args={[0.025, 0.025, 0.8, 8]} /></mesh>
    <mesh material={M.goldFlag} position={[0.19, 0.68 + 0.01 * Math.sin(t * 6), 0]} rotation-y={0.15 * Math.sin(t * 5)}><boxGeometry args={[0.34, 0.22, 0.01]} /></mesh>
    <sprite material={S.glow} position-y={0.55} scale={[1.1, 1.1, 1]} />
  </group>
);
const RedX: React.FC<{ pos: [number, number, number]; s: number; M: any; S: any; rx?: number }> = ({ pos, s, M, S, rx = 0 }) => s <= 0.01 ? null : (
  <group position={pos} scale={s} rotation-x={rx}>
    <mesh material={M.red} rotation-z={Math.PI / 4}><boxGeometry args={[0.5, 0.09, 0.05]} /></mesh>
    <mesh material={M.red} rotation-z={-Math.PI / 4}><boxGeometry args={[0.5, 0.09, 0.05]} /></mesh>
    <sprite material={S.red} scale={[1, 1, 1]} />
  </group>
);
const Check: React.FC<{ pos: [number, number, number]; s: number; M: any; S: any }> = ({ pos, s, M, S }) => s <= 0.01 ? null : (
  <group position={pos} scale={s}>
    <mesh material={M.ring} position={[-0.075, -0.035, 0]} rotation-z={-Math.PI / 4}><boxGeometry args={[0.2, 0.07, 0.05]} /></mesh>
    <mesh material={M.ring} position={[0.1, 0.07, 0]} rotation-z={Math.PI / 3}><boxGeometry args={[0.42, 0.07, 0.05]} /></mesh>
    <sprite material={S.glow} scale={[1.1, 1.1, 1]} />
  </group>
);
// pulinho entre dois pontos
const hop = (t: number, t0: number, d: number) => clamp01((t - t0) / d);

// ------------------------------------------------------------------ câmera
const FOV = 34;
const makeCam = (t: number) => {
  const cam = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 100);
  const a = SC[scene(t)];
  const push = 0.35 * clamp01((t - a) / 4);
  cam.position.set(0, 0.15, 9.2 - push);
  cam.lookAt(0, CY, 0);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return cam;
};
const toScreen = (cam: THREE.PerspectiveCamera, x: number, y: number, z = 0) => {
  const v = new THREE.Vector3(x, y, z).project(cam);
  return [(v.x + 1) * 540, (1 - v.y) * 960] as [number, number];
};

// ------------------------------------------------------------------ mundo
const World: React.FC<{ t: number }> = ({ t }) => {
  const { camera, scene: sc, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    sc.background = new THREE.Color(BG);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const glow = glowTex();
    const sprite = (color: string, op: number) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
    const phys = (o: any) => new THREE.MeshPhysicalMaterial(o);
    const lab = (txt: string, bg: string, fg: string, size = 76) => new THREE.MeshStandardMaterial({ map: labelTex(txt, bg, fg, 512, 160, size), roughness: 0.5, emissive: "#ffffff", emissiveMap: labelTex(txt, bg, fg, 512, 160, size), emissiveIntensity: 0.35 });
    const M = {
      gold: phys({ color: "#f2bb56", metalness: 0.8, roughness: 0.25, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.14 }),
      goldFlag: new THREE.MeshStandardMaterial({ color: "#ffc865", emissive: "#ff9a2a", emissiveIntensity: 0.8 }),
      pole: new THREE.MeshStandardMaterial({ color: "#d9d2c4", metalness: 0.6, roughness: 0.3 }),
      glass: phys({ color: "#141a24", metalness: 0.3, roughness: 0.08, clearcoat: 1 }),
      tire: new THREE.MeshStandardMaterial({ color: "#141414", roughness: 0.8 }),
      hub: new THREE.MeshStandardMaterial({ color: "#c9c2b4", metalness: 0.9, roughness: 0.3 }),
      headLamp: new THREE.MeshBasicMaterial({ color: "#fff4d6", toneMapped: false }),
      tailLamp: new THREE.MeshBasicMaterial({ color: "#ff3a2a", toneMapped: false }),
      red: new THREE.MeshStandardMaterial({ color: RED, emissive: "#ff2a1a", emissiveIntensity: 1.1, roughness: 0.5 }),
      redLine: new THREE.MeshBasicMaterial({ color: "#ff4a3a", toneMapped: false, transparent: true, opacity: 0.85 }),
      ring: new THREE.MeshBasicMaterial({ color: "#ffc865", toneMapped: false }),
      white: new THREE.MeshBasicMaterial({ color: "#e9e4da", toneMapped: false, transparent: true, opacity: 1 }),
      road: new THREE.MeshStandardMaterial({ color: "#17181c", roughness: 0.9 }),
      roadEdge: new THREE.MeshStandardMaterial({ color: "#2b2d33", roughness: 0.8 }),
      floor: new THREE.MeshStandardMaterial({ color: "#1a1612", roughness: 0.9, metalness: 0.1, transparent: true, alphaMap: canvasTex(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, "#fff"); g.addColorStop(0.55, "#999"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }, false) }),
      phone: phys({ color: "#101218", metalness: 0.7, roughness: 0.25, clearcoat: 1 }),
      phoneScreen: new THREE.MeshBasicMaterial({ map: phoneMapTex(), toneMapped: false }),
      cityMap: new THREE.MeshStandardMaterial({ map: cityMapTex(), roughness: 0.9, emissive: "#ffffff", emissiveMap: cityMapTex(), emissiveIntensity: 0.25 }),
      block: new THREE.MeshStandardMaterial({ color: "#1d1f26", roughness: 0.7 }),
      blockTop: new THREE.MeshStandardMaterial({ color: "#1f1c18", roughness: 0.6, emissive: "#e8b04b", emissiveIntensity: 0.05 }),
      stripes: new THREE.MeshStandardMaterial({ map: stripeTex(), roughness: 0.5, emissive: "#ff3a2a", emissiveIntensity: 0.2 }),
      shop: new THREE.MeshStandardMaterial({ color: "#23252c", roughness: 0.7 }),
      awning: new THREE.MeshStandardMaterial({ map: awningTex(), roughness: 0.6 }),
      door: new THREE.MeshStandardMaterial({ color: "#0d0e12", roughness: 0.4, emissive: "#ffb24a", emissiveIntensity: 0.05 }),
      board: new THREE.MeshStandardMaterial({ color: "#121318", roughness: 0.5, transparent: true, opacity: 0.95 }),
      boardEdge: new THREE.MeshBasicMaterial({ color: "#5d636f" }),
      coin: phys({ color: "#e3a640", metalness: 0.9, roughness: 0.3, emissive: "#ff8a1a", emissiveIntensity: 0.1 }),
      rock: new THREE.MeshLambertMaterial({ color: "#2a2621", emissive: "#e8b04b", emissiveIntensity: 0.04, side: THREE.DoubleSide }),
      rockEdge: new THREE.MeshBasicMaterial({ color: "#6a5430", wireframe: true, transparent: true, opacity: 0.35 }),
      roadMtn: new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.85, emissive: "#ffffff", emissiveMap: roadTex(), emissiveIntensity: 0.22, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }),
      roadStr: new THREE.MeshStandardMaterial({ map: roadTex(), roughness: 0.85, emissive: "#ffffff", emissiveMap: roadTex(), emissiveIntensity: 0.22, side: THREE.DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: -4 }),
      step: phys({ color: "#2a2b31", metalness: 0.3, roughness: 0.5, clearcoat: 0.5 }),
      bulb: new THREE.MeshStandardMaterial({ color: "#fff2c8", emissive: "#ffc865", emissiveIntensity: 2.2 }),
      book: phys({ color: "#e8b04b", metalness: 0.6, roughness: 0.3, emissive: "#ff8a1a", emissiveIntensity: 0.15 }),
      page: new THREE.MeshStandardMaterial({ color: "#f2ead8", roughness: 0.8 }),
      dust: new THREE.PointsMaterial({ map: glow, color: "#c9a26a", size: 0.06, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }),
      L_vire: lab("VIRE À DIREITA ➜", "#11141b", "#f2efe8", 58),
      L_desistir: lab("DESISTIR", "#2a0c0a", "#ff5a4a", 92),
      L_loja: lab("MINHA LOJA", "#15171d", "#f2bb56", 82),
      L_plano: lab("PLANO", "#121318", "#f2efe8", 90),
      L_bloq: lab("BLOQUEADA", "#2a0c0a", "#ff5a4a", 88),
      L_A: lab("A", "#e3a640", "#3a2208", 120), L_B: lab("B", "#e3a640", "#3a2208", 120), L_C: lab("C", "#e3a640", "#3a2208", 120), L_D: lab("D", "#e3a640", "#3a2208", 120),
      L_1: lab("1º", "#2a2b31", "#f2efe8", 110), L_2: lab("2º", "#2a2b31", "#f2efe8", 110), L_3: lab("3º", "#2a2b31", "#f2efe8", 110), L_4: lab("4º", "#2a2b31", "#ffc865", 110),
    };
    const WIN = [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: "#121318", roughness: 0.6, emissive: "#ffffff", emissiveMap: windowsTex(i + 1), emissiveIntensity: 0.55 }));
    const WINF = [0, 1, 2, 3, 4, 5].map((i) => new THREE.MeshStandardMaterial({ color: "#0b0c10", roughness: 0.8, emissive: "#ffffff", emissiveMap: windowsTex(i + 11), emissiveIntensity: 0.16 }));
    const FM = {
      white: new THREE.MeshStandardMaterial({ color: "#fbf6ea", roughness: 0.3, emissive: "#3a3328", emissiveIntensity: 0.45 }),
      eye: new THREE.MeshStandardMaterial({ color: "#1a1008", roughness: 0.4 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshStandardMaterial({ color: "#2a0d0d", roughness: 0.6 }),
    };
    const BL = new THREE.MeshBasicMaterial({ color: "#ff5a4a", transparent: true, opacity: 0, depthWrite: false });
    const S = { glow: sprite("#ffb24a", 0.6), red: sprite("#ff3a2a", 0.7), soft: sprite("#fff0d0", 0.8), spark: sprite("#ffd27a", 0.9) };
    // cidade do fundo
    const sky = Array.from({ length: 18 }, (_, i) => ({ x: -5 + i * 0.6 + (hash(i, 1) - 0.5) * 0.3, h: 1.2 + hash(i, 2) * 1.6, w: 0.45 + hash(i, 3) * 0.35, z: -5 - hash(i, 4) * 2, m: i % 6 }));
    // quarteirões do mapa
    const blocks: { x: number; z: number; h: number; w: number; d: number }[] = [];
    for (let i = 0; i < MX.length - 1; i++) for (let j = 0; j < MZ.length - 1; j++) {
      const cx = (MX[i] + MX[i + 1]) / 2, cz = (MZ[j] + MZ[j + 1]) / 2;
      blocks.push({ x: cx, z: cz, h: 0.08 + hash(i * 7 + j, 5) * 0.28, w: MX[i + 1] - MX[i] - 0.22, d: MZ[j + 1] - MZ[j] - 0.22 });
    }
    // estrada em curvas na montanha (cone: raio MR na base, altura MH)
    const MR = 1.25, MH = 2.0, MZc = -0.3;
    const coneN = (p: THREE.Vector3) => { const dx = p.x, dz = p.z - MZc, rho = Math.hypot(dx, dz) || 1; return p.y < FY + 0.05 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(dx / rho, MR / MH, dz / rho).normalize(); };
    const onCone = (x: number, h: number, off: number) => { const r = MR * (1 - h / MH); const p = new THREE.Vector3(x, FY + h, MZc + Math.sqrt(Math.max(0, r * r - x * x))); return p.add(coneN(p).multiplyScalar(off)); };
    const zz: THREE.Vector3[] = [new THREE.Vector3(-1.3, FY + 0.012, MZc + 1.15), new THREE.Vector3(-0.95, FY + 0.012, MZc + 1.05)];
    const N = 6, NS = 420;
    for (let j = 0; j <= NS; j++) {
      const sv = (j / NS) * N;
      const h = 0.04 + (sv / N) * (MH - 0.3);
      const r = MR * (1 - h / MH);
      const xs = -Math.cos(Math.PI * sv) * r * 0.62 * (1 - Math.pow(sv / N, 6));
      zz.push(onCone(xs, h, 0.012));
    }
    const serp = new THREE.CatmullRomCurve3(zz, false, "centripetal");
    const serpPts = serp.getSpacedPoints(600);
    const serpN = serpPts.map((p) => coneN(p));
    const strPts = [new THREE.Vector3(0, FY + 0.02, MZc + MR + 0.45), ...Array.from({ length: 80 }, (_, i) => onCone(0, (i / 79) * (MH - 0.12), 0.022))];
    const strN = strPts.map((p) => coneN(p));
    const G = {
      dust: (() => { const n = 220, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(hash(i, 1) - 0.5) * 9, (hash(i, 2) - 0.5) * 12, -2 - hash(i, 3) * 6], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); return g; })(),
      board: roundRect(1.8, 1.25, 0.1), boardEdge: roundRect(1.86, 1.31, 0.12),
      phoneBody: (() => { const g = new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); const w = PH_W + 0.14, h = PH_H + 0.22, r = 0.16; s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); return s; })(), { depth: 0.1, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3 }); g.translate(0, 0, -0.12); return g; })(),
      mtn: new THREE.ConeGeometry(MR, MH, 64, 1, true).toNonIndexed(), mtnS: new THREE.ConeGeometry(0.8, 1.2, 40, 1, true).toNonIndexed(), mtnL: new THREE.ConeGeometry(0.9, 1.5, 40, 1, true).toNonIndexed(),
      serp, serpN, serpRoad: ribbonGeo(serpPts, serpN, 0.17), strRoad: ribbonGeo(strPts, strN, 0.2), MR, MH, MZc, coneN,
    };
    return { M, WIN, WINF, FM, BL, S, sky, blocks, G };
  }, [gl, sc]);
  const { M, WIN, WINF, FM, BL, S, sky, blocks, G } = R;

  const cam = makeCam(t);
  camera.position.copy(cam.position); camera.quaternion.copy(cam.quaternion);
  const n = scene(t);
  const nodes: React.ReactNode[] = [];
  const add = (x: React.ReactNode) => nodes.push(x);
  const fig = (key: string, p: Pose) => add(<Figure key={key} p={p} mat={M.gold} FM={FM} blush={BL} />);
  const floor = () => add(<mesh key="floor" material={M.floor} rotation-x={-Math.PI / 2} position={[0, FY, 0]} receiveShadow><planeGeometry args={[6, 4]} /></mesh>);
  const tube = (key: string, pts: THREE.Vector3[], r: number, mat: THREE.Material) => { if (pts.length < 2) return; const c = pathCurve(pts); if (c.getLength() < 0.01) return; add(<mesh key={key} material={mat}><tubeGeometry args={[c, Math.max(8, pts.length * 12), r, 6, false]} /></mesh>); };
  const breathe = (seed: number) => 0.012 * Math.sin(t * 2.4 + seed);
  const walk = (k: number) => Math.sin(k * Math.PI * 2) * 0.45;

  // ---------- cena 0: rua, o carro passa direto da curva
  if (n === 0) {
    add(<mesh key="road" material={M.road} position={[0, -1.62, 0]} receiveShadow><boxGeometry args={[8, 0.06, 1.4]} /></mesh>);
    add(<mesh key="side" material={M.road} position={[0.2, -1.62, -1.6]} receiveShadow><boxGeometry args={[1.0, 0.06, 2.0]} /></mesh>);
    for (let i = 0; i < 12; i++) add(<mesh key={`d${i}`} material={M.ring} position={[-3.6 + i * 0.65, -1.585, 0]}><boxGeometry args={[0.3, 0.01, 0.04]} /></mesh>);
    [[-1.9, -1.6], [-0.9, -2.2], [1.0, -2.0], [2.0, -1.7]].forEach(([x, z], i) => {
      const h = 1.0 + hash(i, 9) * 1.2;
      add(<mesh key={`b${i}`} material={WIN[i % 6]} position={[x, -1.6 + h / 2, z]}><boxGeometry args={[0.8, h, 0.7]} /></mesh>);
    });
    // placa
    const sk = backOut((t - 0.3) / 0.4);
    add(<group key="sign" position={[-1.05, -1.6, 0.85]} scale={sk * 1.15}>
      <mesh material={M.pole} position-y={0.45}><cylinderGeometry args={[0.02, 0.02, 0.9, 8]} /></mesh>
      <mesh material={M.L_vire} position={[0.25, 0.92, 0]}><boxGeometry args={[0.85, 0.27, 0.03]} /></mesh>
    </group>);
    const k = er(t, 0, ws(7) + 1.4);
    const cx = lerp(-2.6, 0.55, k);
    add(<Car key="car" pos={[cx, -1.59, 0.05]} ry={0} s={0.7} spin={cx * 6} M={M} S={S} />);
    // passou da curva: X vermelho
    add(<RedX key="x" pos={[-0.5, -1.05, -0.9]} s={vis(t, ws(5) + 0.1, ws(14), 0.35) * 0.8} M={M} S={S} />);
    // placa "DESISTIR" riscada
    const dk = vis(t, ws(11), ws(14) + 0.2, 0.35);
    if (dk > 0) {
      const cut = er(t, ws(13) + 0.1, ws(13) + 0.4), fall = er(t, ws(13) + 0.5, ws(14));
      add(<group key="des" position={[0.45, -0.4 - fall * 0.8, 0.3]} rotation-z={fall * 0.6} scale={dk}>
        <mesh material={M.L_desistir}><boxGeometry args={[1.0, 0.31, 0.04]} /></mesh>
        <sprite material={S.red} scale={[1.6, 0.8, 1]} />
        {cut > 0 && <mesh material={M.ring} rotation-z={0.3} position-z={0.04} scale={[cut, 1, 1]}><boxGeometry args={[1.2, 0.06, 0.02]} /></mesh>}
      </group>);
    }
  }
  // ---------- cena 1: GPS recalculando
  if (n === 1) {
    const a = SC[1];
    const k = backOut((t - a) / 0.45);
    const tox = (x: number, y: number) => new THREE.Vector3(x, y, 0.02);
    const oldR: P2[] = [[-0.45, -0.95], [-0.45, -0.2], [0, -0.2], [0, 0.25]];
    const newR: P2[] = [[-0.45, -0.95], [-0.45, -0.55], [0.45, -0.55], [0.45, 0.85]];
    const kOld = er(t, a + 0.1, a + 1.0), dead = 1 - er(t, ws(17) + 0.6, ws(17) + 1.0);
    const kNew = er(t, ws(17) + 0.5, wE(19) + 0.3);
    const scn: React.ReactNode[] = [];
    const sub = (x: React.ReactNode) => scn.push(x);
    const po = polyAt(oldR, kOld);
    if (dead > 0.02) { const c = pathCurve(po.done.map(([x, y]) => tox(x, y))); if (c.getLength() > 0.01) sub(<mesh key="old" material={M.redLine} scale={[1, 1, dead]}><tubeGeometry args={[c, 40, 0.035, 6, false]} /></mesh>); }
    if (kOld >= 1) sub(<RedX key="ox" pos={[0, 0.25, 0.06]} s={vis(t, a + 1.0, ws(17) + 1.0, 0.3) * 0.55} M={M} S={S} />);
    const pn = polyAt(newR, kNew);
    if (kNew > 0) { const c = pathCurve(pn.done.map(([x, y]) => tox(x, y))); if (c.getLength() > 0.01) sub(<mesh key="new" material={M.ring}><tubeGeometry args={[c, 60, 0.04, 6, false]} /></mesh>); }
    const cur = kNew > 0 ? pn : po;
    const ang = Math.atan2(cur.dir[1], cur.dir[0]) - Math.PI / 2;
    sub(<group key="me" position={[cur.pt[0], cur.pt[1], 0.08]} rotation-z={ang}>
      <mesh material={M.gold}><coneGeometry args={[0.09, 0.2, 3]} /></mesh>
      <sprite material={S.glow} scale={[0.6, 0.6, 1]} />
    </group>);
    sub(<Flag key="fl" pos={[0.45, 0.85, 0.05]} s={0.55} t={t} M={M} S={S} />);
    // ícone girando "recalculando"
    const rk = vis(t, ws(17) - 0.05, wE(19) + 0.4, 0.3);
    if (rk > 0) sub(<mesh key="spin" material={M.ring} position={[0, 0, 0.1]} rotation-z={-t * 8} scale={rk}><torusGeometry args={[0.22, 0.03, 8, 40, Math.PI * 1.4]} /></mesh>);
    add(<group key="phone" position={[0, CY - 0.42, 0]} rotation-y={0.12 * Math.sin(t * 0.8)} rotation-x={-0.05} scale={k * 0.9}>
      <mesh geometry={G.phoneBody} material={M.phone} />
      <mesh material={M.phoneScreen} position-z={0.005}><planeGeometry args={[PH_W, PH_H]} /></mesh>
      {scn}
    </group>);
    add(<sprite key="pg" material={S.glow} position={[0, CY - 0.25, -1]} scale={[4, 5, 1]} />);
  }
  // ---------- cena 2: mapa da cidade, becos sem saída
  if (n === 2) {
    const a = SC[2];
    const k = backOut((t - a) / 0.5);
    const legs: P2[][] = [
      [[-1.05, 1.35], [-1.05, 0], [-0.35, 0], [-0.35, -0.45]],
      [[-0.35, -0.45], [-0.35, 0], [0.35, 0], [0.35, 0.5]],
      [[0.35, 0.5], [0.35, -0.68], [0.75, -0.68]],
      [[0.75, -0.68], [0.35, -0.68], [0.35, -1.35], [1.05, -1.35]],
    ];
    const bars: [number, number, number][] = [[-0.35, -0.53, 0], [0.35, 0.58, 0], [0.83, -0.68, Math.PI / 2]];
    const m: React.ReactNode[] = [];
    const sub = (x: React.ReactNode) => m.push(x);
    sub(<mesh key="map" material={M.cityMap} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[2.8, 3.2]} /></mesh>);
    blocks.forEach((b, i) => sub(<group key={`bl${i}`} position={[b.x, b.h / 2, b.z]}>
      <mesh material={M.block} castShadow><boxGeometry args={[b.w, b.h, b.d]} /></mesh>
      <mesh material={M.blockTop} position-y={b.h / 2 + 0.001} rotation-x={-Math.PI / 2}><planeGeometry args={[b.w * 0.9, b.d * 0.9]} /></mesh>
    </group>));
    const v3 = (p: P2, y = 0.03) => new THREE.Vector3(p[0], y, p[1]);
    let carP: P2 = legs[0][0], carD: P2 = [0, -1];
    D_S3.forEach(([t0, t1], i) => {
      const kk = er(t, t0, t1);
      if (t < t0) return;
      const pa = polyAt(legs[i], kk);
      const failed = i < 3 && t >= t1;
      const c = pathCurve(pa.done.map((p) => v3(p)));
      if (c.getLength() > 0.01) sub(<mesh key={`leg${i}`} material={failed ? M.redLine : M.ring}><tubeGeometry args={[c, 40, failed ? 0.018 : 0.028, 6, false]} /></mesh>);
      carP = pa.pt; carD = pa.dir;
      if (i < 3) {
        const bk = backOut((t - t1 + 0.15) / 0.3);
        const [bx, bz, br] = bars[i];
        if (bk > 0) {
          sub(<mesh key={`bar${i}`} material={M.stripes} position={[bx, 0.07, bz]} rotation-y={br} scale={bk}><boxGeometry args={[0.32, 0.1, 0.04]} /></mesh>);
          sub(<RedX key={`bx${i}`} pos={[bx, 0.35, bz]} rx={0} s={vis(t, t1, D_S3[i + 1][0] + 0.2, 0.25) * 0.4} M={M} S={S} />);
        }
      }
    });
    const ry = Math.atan2(-carD[1], carD[0]);
    sub(<Car key="car" pos={[carP[0], 0.0, carP[1]]} ry={ry} s={0.27} spin={t * 12} M={M} S={S} lights={0.6} />);
    const arrive = er(t, D_S3[3][1], D_S3[3][1] + 0.4);
    sub(<Flag key="fl" pos={[1.05, 0, -1.35]} s={0.5 * (1 + arrive * 0.3)} t={t} M={M} S={S} />);
    if (arrive > 0) sub(<sprite key="burst" material={S.spark} position={[1.05, 0.35, -1.35]} scale={[1.4 * arrive, 1.4 * arrive, 1]} />);
    add(<group key="city" position={[0, CY - 0.72, 0]} rotation-x={0.95} scale={k}>{m}</group>);
  }
  // ---------- cena 3: e na sua vida? (boneco curioso)
  if (n === 3) {
    floor();
    const a = SC[3];
    const k = backOut((t - a) / 0.45);
    const point = er(t, ws(42) - 0.1, ws(42) + 0.25) * (1 - er(t, ws(48), ws(48) + 0.3));
    const chin = 1 - point;
    const f = blinkAt(t, point > 0.5 ? FACE.determinado : FACE.curioso, 1);
    fig("f", { ...POSE0, y: FY + breathe(1), s: 1.05 * k, hr: 0.18 * chin, hp: -0.05, hy: 0.1 * Math.sin(t * 0.9),
      aR: mixArm([0.5, 1.1, 2.2], [-0.1, 1.85, 0.05], point), aL: [0.08, 0.05, 0.25], face: f });
    // alfinete de GPS atrás
    add(<group key="pin" position={[0.85, CY + 0.35, -0.8]} scale={k * 0.6 * (1 + 0.04 * Math.sin(t * 3))}>
      <mesh material={M.gold} position-y={0.3}><torusGeometry args={[0.32, 0.12, 16, 40]} /></mesh>
      <mesh material={M.gold} position-y={-0.2} rotation-x={Math.PI}><coneGeometry args={[0.36, 0.6, 32]} /></mesh>
      <sprite material={S.glow} scale={[2.4, 2.4, 1]} />
    </group>);
  }
  // ---------- cena 4: o negócio deu errado → recalcule
  if (n === 4) {
    floor();
    const a = SC[4];
    const k = backOut((t - a) / 0.45);
    const fail = er(t, ws(54) - 0.1, ws(54) + 0.3);
    const up = er(t, ws(55) - 0.1, ws(55) + 0.4);
    add(<group key="shop" position={[0.55, FY, -0.1]} scale={k}>
      <mesh material={M.shop} position-y={0.55} castShadow><boxGeometry args={[1.0, 1.1, 0.6]} /></mesh>
      <mesh material={M.awning} position={[0, 1.02, 0.38]} rotation-x={0.5}><boxGeometry args={[1.08, 0.04, 0.32]} /></mesh>
      <mesh material={M.L_loja} position={[0, 1.2, 0.31]}><boxGeometry args={[0.9, 0.24, 0.02]} /></mesh>
      <mesh material={M.door} position={[0, 0.36, 0.305]}><boxGeometry args={[0.38, 0.72, 0.02]} /></mesh>
    </group>);
    add(<RedX key="x" pos={[0.55, FY + 0.5, 0.35]} s={fail * k * 0.95 * (1 - up * 0.4)} M={M} S={S} />);
    const f = blinkAt(t, up > 0.5 ? FACE.determinado : mixFace(FACE.neutro, FACE.triste, fail), 2);
    fig("f", { ...POSE0, x: -0.6, y: FY + breathe(2), s: 0.95 * k, rot: lerp(0.55, 0.1, up), lean: 0.12 * fail * (1 - up), hp: 0.25 * fail * (1 - up) - 0.1 * up,
      aR: mixArm([0.1, 0.05, 0.25], [0.15, 0.3, 0.4], up), aL: mixArm([0.1, 0.05, 0.25], [-0.15, 2.9, 0.05], up), face: f });
    if (up > 0) {
      add(<mesh key="bulb" material={M.bulb} position={[-0.6, FY + 2.05, 0]} scale={backOut((t - ws(55)) / 0.35) * 0.12}><sphereGeometry args={[1, 20, 16]} /></mesh>);
      add(<sprite key="bg" material={S.spark} position={[-0.6, FY + 2.05, 0]} scale={[0.9 * up, 0.9 * up, 1]} />);
      const pts: THREE.Vector3[] = [];
      const kk = er(t, ws(55) + 0.2, wE(57) + 0.2);
      for (let i = 0; i <= 20 * kk; i++) { const u = i / 20; pts.push(new THREE.Vector3(lerp(-0.35, 1.05, u), FY + 0.02 + Math.sin(u * Math.PI) * 0.0, lerp(0.5, 0.9, u) - Math.sin(u * Math.PI) * 0.6)); }
      tube("np", pts, 0.035, M.ring);
      add(<Flag key="fl" pos={[1.05, FY, 0.9]} s={0.7 * backOut((t - wE(57)) / 0.35)} t={t} M={M} S={S} />);
    }
  }
  // ---------- cena 5: perdeu dinheiro → aprenda → gráfico sobe
  if (n === 5) {
    floor();
    const a = SC[5];
    const k = backOut((t - a) / 0.45);
    const learn = er(t, ws(60) - 0.1, ws(60) + 0.4);
    const rise = er(t, ws(65) - 0.1, wE(67) + 0.2);
    add(<group key="board" position={[0.35, CY + 0.15, -0.6]} scale={k}>
      <mesh geometry={G.boardEdge} material={M.boardEdge} position-z={-0.01} />
      <mesh geometry={G.board} material={M.board} />
    </group>);
    const down: P2[] = [[-0.75, 0.4], [-0.45, 0.2], [-0.2, 0.32], [0.1, -0.05], [0.3, -0.25]];
    const pd = polyAt(down, er(t, a + 0.2, wE(59)));
    if (k > 0.5) tube("dn", pd.done.map(([x, y]) => new THREE.Vector3(0.35 + x, CY + 0.15 + y, -0.55)), 0.025, M.redLine);
    const upL: P2[] = [[0.3, -0.25], [0.48, 0.05], [0.62, 0.0], [0.8, 0.45]];
    if (rise > 0) { const pu = polyAt(upL, rise); tube("up", pu.done.map(([x, y]) => new THREE.Vector3(0.35 + x, CY + 0.15 + y, -0.55)), 0.03, M.ring);
      if (rise > 0.98) add(<mesh key="ar" material={M.ring} position={[0.35 + 0.8, CY + 0.15 + 0.47, -0.55]} rotation-z={-0.45}><coneGeometry args={[0.07, 0.15, 12]} /></mesh>); }
    // moedas caindo
    for (let i = 0; i < 7; i++) {
      const t0 = a + 0.1 + i * 0.12, u = clamp01((t - t0) / 0.7);
      if (u <= 0) continue;
      const x = -0.2 + (hash(i, 3) - 0.5) * 1.3, y0 = 0.9;
      const y = lerp(y0, FY + 0.02 + i * 0.0, Math.min(1, u * u * 1.3)) + (u > 0.77 ? hopYc((u - 0.77) / 0.23, 0.12) : 0);
      add(<mesh key={`c${i}`} material={M.coin} position={[x, y + 0.04, 0.35 + hash(i, 4) * 0.4]} rotation={[u < 0.77 ? t * 6 + i : Math.PI / 2, 0, u < 0.77 ? t * 3 : 0.3 * i]} scale={1 - er(t, ws(60), ws(60) + 0.4)}><cylinderGeometry args={[0.09, 0.09, 0.025, 20]} /></mesh>);
    }
    const f = blinkAt(t, learn > 0.5 ? (rise > 0.3 ? FACE.feliz : FACE.determinado) : FACE.frustrado, 3);
    fig("f", { ...POSE0, x: -0.78, y: FY + breathe(3), s: 0.92 * k, rot: 0.35,
      aR: mixArm([0.05, 2.2, 1.7], [-0.1, 0.4, 1.65], learn), aL: mixArm([0.05, 2.2, 1.7], [-0.1, 0.4, 1.65], learn), hp: 0.2 * (1 - learn), face: f });
    if (learn > 0) {
      const o = er(t, ws(60) + 0.2, ws(60) + 0.7);
      add(<group key="book" position={[-0.66, FY + 1.14, 0.4]} rotation-y={0.35} rotation-x={-0.6} scale={learn * 0.9}>
        <group rotation-y={-o * 1.1}><mesh material={M.book} position-x={-0.13}><boxGeometry args={[0.26, 0.34, 0.03]} /></mesh></group>
        <group rotation-y={o * 1.1}><mesh material={M.book} position-x={0.13}><boxGeometry args={[0.26, 0.34, 0.03]} /></mesh>
          <mesh material={M.page} position={[0.13, 0, 0.02]}><boxGeometry args={[0.22, 0.3, 0.01]} /></mesh></group>
        <sprite material={S.glow} position-z={0.1} scale={[0.9 * o, 0.9 * o, 1]} />
      </group>);
    }
  }
  // ---------- cena 6: o plano não funcionou → mude a estratégia
  if (n === 6) {
    floor();
    const a = SC[6];
    const k = backOut((t - a) / 0.45);
    const bad = er(t, ws(72), ws(73) + 0.2);
    const alt = er(t, ws(74) - 0.1, wE(76) + 0.2);
    const BX = 0.32, BY = CY + 0.25;
    const N3 = { A: [-0.6, 0.05], B: [0, 0.05], C: [0.6, 0.05], D: [0, -0.38] } as Record<string, P2>;
    const b: React.ReactNode[] = [];
    const sub = (x: React.ReactNode) => b.push(x);
    sub(<mesh key="be" geometry={G.boardEdge} material={M.boardEdge} position-z={-0.01} />);
    sub(<mesh key="bd" geometry={G.board} material={M.board} />);
    sub(<mesh key="pl" material={M.L_plano} position={[0, 0.48, 0.02]}><boxGeometry args={[0.6, 0.19, 0.01]} /></mesh>);
    const ln = (key: string, p: P2, q: P2, kk: number, mat: THREE.Material, r = 0.02) => { if (kk <= 0) return; const e: P2 = [lerp(p[0], q[0], kk), lerp(p[1], q[1], kk)]; const c = pathCurve([new THREE.Vector3(p[0], p[1], 0.03), new THREE.Vector3(e[0], e[1], 0.03)]); if (c.getLength() > 0.01) sub(<mesh key={key} material={mat}><tubeGeometry args={[c, 8, r, 6, false]} /></mesh>); };
    const l1 = er(t, a + 0.2, a + 0.7), l2 = er(t, a + 0.6, a + 1.1);
    ln("ab", N3.A, N3.B, l1, bad > 0.5 ? M.redLine : M.white);
    ln("bc", N3.B, N3.C, l2, bad > 0.5 ? M.redLine : M.white);
    ln("ad", N3.A, N3.D, er(t, ws(74), ws(74) + 0.4), M.ring, 0.028);
    ln("dc", N3.D, N3.C, er(t, ws(74) + 0.35, ws(74) + 0.75), M.ring, 0.028);
    (["A", "B", "C"] as const).forEach((nm, i) => sub(<mesh key={nm} material={(M as any)[`L_${nm}`]} position={[N3[nm][0], N3[nm][1], 0.06]} scale={backOut((t - a - 0.15 - i * 0.2) / 0.35) * (nm === "B" ? 1 - bad * 0.15 : 1)}><boxGeometry args={[0.2, 0.2, 0.04]} /></mesh>));
    if (alt > 0) sub(<mesh key="D" material={M.L_D} position={[N3.D[0], N3.D[1], 0.06]} scale={backOut((t - ws(74)) / 0.35)}><boxGeometry args={[0.2, 0.2, 0.04]} /></mesh>);
    sub(<RedX key="bx" pos={[0, 0.05, 0.12]} s={bad * 0.6} M={M} S={S} />);
    sub(<Check key="ck" pos={[0.6, 0.3, 0.12]} s={backOut((t - wE(76)) / 0.35) * 0.55} M={M} S={S} />);
    add(<group key="board" position={[BX, BY, -0.3]} scale={k}>{b}</group>);
    const f = blinkAt(t, alt > 0.3 ? FACE.determinado : bad > 0.4 ? FACE.preocupado : FACE.neutro, 4);
    fig("f", { ...POSE0, x: -0.92, y: FY + breathe(4), s: 0.82 * k, rot: 0.6, hp: -0.1,
      aR: mixArm([0.1, 0.05, 0.25], [0.55, 1.6, 0.05], alt), aL: mixArm([0.1, 0.05, 0.25], [0.5, 1.2, 2.2], clamp01(bad * 2) * (1 - alt)), face: f });
  }
  // ---------- cena 7: estrada bloqueada → desvio
  if (n === 7) {
    const a = SC[7];
    const k = backOut((t - a) / 0.5);
    const m: React.ReactNode[] = [];
    const sub = (x: React.ReactNode) => m.push(x);
    sub(<mesh key="rd" material={M.road} position={[0, 0, -0.1]} receiveShadow><boxGeometry args={[0.6, 0.04, 3.2]} /></mesh>);
    for (let i = 0; i < 9; i++) sub(<mesh key={`dl${i}`} material={M.ring} position={[0, 0.025, 1.3 - i * 0.36]}><boxGeometry args={[0.03, 0.01, 0.16]} /></mesh>);
    sub(<group key="bar" position={[0, 0, -0.25]}>
      <mesh material={M.stripes} position-y={0.16}><boxGeometry args={[0.72, 0.12, 0.05]} /></mesh>
      <mesh material={M.pole} position={[-0.32, 0.08, 0]}><boxGeometry args={[0.04, 0.16, 0.04]} /></mesh>
      <mesh material={M.pole} position={[0.32, 0.08, 0]}><boxGeometry args={[0.04, 0.16, 0.04]} /></mesh>
      <mesh material={M.L_bloq} position={[0, 0.36, 0]} scale={backOut((t - a - 0.4) / 0.35)}><boxGeometry args={[0.62, 0.19, 0.02]} /></mesh>
      <sprite material={S.red} position-y={0.2} scale={[1.2, 0.6, 1]} />
    </group>);
    // desvio
    const det: P2[] = [[0, 0.12], [0.35, 0.02], [0.68, -0.3], [0.68, -0.75], [0.35, -1.05], [0, -1.15], [0, -1.4]];
    const dk = er(t, ws(86), ws(88) + 0.2);
    if (dk > 0) { const pd = polyAt(det, dk); const c = new THREE.CatmullRomCurve3(pd.done.map(([x, z]) => new THREE.Vector3(x, 0.02, z)), false, "catmullrom", 0.4);
      if (pd.done.length > 1 && c.getLength() > 0.02) { sub(<mesh key="dt" material={M.road} scale={[1, 0.12, 1]}><tubeGeometry args={[c, 60, 0.22, 8, false]} /></mesh>); sub(<mesh key="dtl" material={M.ring} position-y={0.03}><tubeGeometry args={[c, 60, 0.018, 6, false]} /></mesh>); } }
    // carro
    let cp: P2 = [0, lerp(1.4, 0.12, er(t, a + 0.1, ws(80)))], cd: P2 = [0, -1];
    if (t > ws(88)) { const pc = polyAt(det, er(t, ws(88), wE(90) + 0.5)); cp = pc.pt; cd = pc.dir; }
    const stopped = t > ws(80) && t < ws(88);
    sub(<Car key="car" pos={[cp[0], 0.02, cp[1]]} ry={Math.atan2(-cd[1], cd[0])} s={0.38} spin={t > ws(80) && !stopped ? t * 14 : 0} M={M} S={S} lights={1} />);
    const arrive = er(t, wE(90) + 0.4, wE(90) + 0.8);
    sub(<Flag key="fl" pos={[0, 0, -1.5]} s={0.75 * (1 + arrive * 0.3)} t={t} M={M} S={S} />);
    if (arrive > 0) sub(<sprite key="burst" material={S.spark} position={[0, 0.5, -1.5]} scale={[1.6 * arrive, 1.6 * arrive, 1]} />);
    add(<group key="road" position={[0, CY - 0.75, 0]} rotation-x={0.55} scale={k}>{m}</group>);
  }
  // ---------- cena 8: errar faz parte (degraus)
  if (n === 8) {
    floor();
    const a = SC[8];
    const k = backOut((t - a) / 0.45);
    const SX = [-0.9, -0.3, 0.3, 0.9], SH = [0.3, 0.6, 0.9, 1.2];
    const HOPS = [a + 0.45, a + 0.9, a + 1.35, a + 1.8];
    SX.forEach((x, i) => {
      add(<mesh key={`st${i}`} material={M.step} position={[x, FY + SH[i] / 2, 0]} scale={[1, k, 1]} castShadow receiveShadow><boxGeometry args={[0.56, SH[i], 0.6]} /></mesh>);
      add(<mesh key={`lb${i}`} material={(M as any)[`L_${i + 1}`]} position={[x, FY + SH[i] - 0.14, 0.305]} scale={k}><boxGeometry args={[0.3, 0.15, 0.005]} /></mesh>);
      const on = er(t, HOPS[i] + 0.3, HOPS[i] + 0.5);
      if (i < 3) add(<RedX key={`sx${i}`} pos={[x, FY + SH[i] / 2 - 0.05, 0.34]} s={on * 0.45} M={M} S={S} />);
      else add(<Check key="sk" pos={[x, FY + SH[i] / 2 - 0.05, 0.34]} s={on * 0.55} M={M} S={S} />);
    });
    let fx = -1.35, fy = FY, air = 0, step = -1;
    HOPS.forEach((h0, i) => { const u = hop(t, h0, 0.35); if (u > 0) { const px = i === 0 ? -1.35 : SX[i - 1], py = i === 0 ? FY : FY + SH[i - 1]; fx = lerp(px, SX[i], u); fy = lerp(py, FY + SH[i], u) + hopYc(u, 0.25); air = u < 1 ? 1 : 0; step = i; } });
    const win = er(t, HOPS[3] + 0.4, HOPS[3] + 0.7);
    const f = blinkAt(t, win > 0.5 ? FACE.feliz : step >= 0 && air === 0 ? FACE.determinado : FACE.esforco, 5);
    fig("f", { ...POSE0, x: fx, y: fy, s: 0.6 * k, rot: lerp(0.9, 0.2, win), lean: air * 0.2,
      aR: win > 0 ? mixArm([0.15, 0.2, 0.3], [2.5, 0.25, 0.15], win) : [0.2, 0.2 + air * 0.9, 0.5], aL: win > 0 ? mixArm([0.15, 0.2, 0.3], [2.5, 0.25, 0.15], win) : [0.2, 0.2 - air * 0.5, 0.5], legR: air * 0.6, legL: -air * 0.3, face: f });
  }
  // ---------- cena 9: montanha, linha reta x estrada em curvas
  if (n === 9) {
    const a = SC[9];
    const k = backOut((t - a) / 0.55);
    add(<group key="mt" scale={k} position={[0, (1 - k) * -0.5, 0]}>
      <mesh geometry={G.mtn} material={M.rock} position={[0, FY + G.MH / 2, G.MZc]} />
      <mesh geometry={G.mtnS} material={M.rock} position={[-1.35, FY + 0.6, -1.2]} />
      <mesh geometry={G.mtnL} material={M.rock} position={[1.4, FY + 0.75, -1.4]} />
    </group>);
    const top: [number, number, number] = [0, FY + G.MH - 0.02, G.MZc];
    add(<Flag key="fl" pos={top} s={0.6 * backOut((t - ws(103)) / 0.4) * (1 + 0.3 * er(t, T_END, T_END + 0.4))} t={t} M={M} S={S} />);
    // estrada reta (fica vermelha e some em "reta")
    const sl = er(t, ws(100), ws(103));
    const gone = er(t, wE(109) + 0.1, wE(109) + 0.6);
    if (sl > 0 && gone < 1) {
      const red = er(t, ws(107), ws(109));
      const mat = M.roadStr as THREE.MeshStandardMaterial;
      mat.color.setRGB(1, lerp(1, 0.35, red), lerp(1, 0.3, red)); mat.emissive.setRGB(1, lerp(1, 0.3, red), lerp(1, 0.25, red)); mat.opacity = 1 - gone;
      const g = G.strRoad as THREE.BufferGeometry; g.setDrawRange(0, Math.floor((g.index!.count / 6) * sl) * 6);
      add(<mesh key="sr" geometry={g} material={mat} />);
      add(<RedX key="slx" pos={[0, FY + 0.9, G.MZc + 0.8]} s={red * (1 - gone) * 0.5} M={M} S={S} />);
    }
    // estrada em curvas
    const rk = er(t, ws(107), ws(110) + 0.2);
    if (rk > 0) { const g = G.serpRoad as THREE.BufferGeometry; g.setDrawRange(0, Math.floor((g.index!.count / 6) * rk) * 6); add(<mesh key="serp" geometry={g} material={M.roadMtn} />); }
    const u = er(t, DRIVE[0], DRIVE[1]) * 0.985;
    const pp = G.serp.getPointAt(u), tg = G.serp.getTangentAt(u), nn = G.coneN(pp);
    const X = tg.clone().normalize(), Z = new THREE.Vector3().crossVectors(X, nn).normalize(), Y = new THREE.Vector3().crossVectors(Z, X);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
    if (t > ws(108)) add(<Car key="car" pos={[pp.x, pp.y, pp.z]} quat={q} s={0.17} spin={t * 14} M={M} S={S} lights={0.5} />);
    const arrive = er(t, T_END, T_END + 0.4);
    if (arrive > 0) add(<sprite key="burst" material={S.spark} position={[top[0], top[1] + 0.4, top[2]]} scale={[2.4 * arrive, 2.4 * arrive, 1]} />);
  }

  return (
    <>
      <ambientLight intensity={0.2} />
      <directionalLight position={[2.5, 4, 5]} intensity={1.6} color="#ffe2b0" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0006} shadow-normalBias={0.02} />
      <pointLight position={[-2.5, 1.5, 2]} intensity={1.4} distance={8} color="#ffb24a" />
      <pointLight position={[2.5, -1, -2]} intensity={1.2} distance={8} color="#8fa6ff" />
      {sky.map((b, i) => <mesh key={`sky${i}`} material={WINF[b.m]} position={[b.x, -2.6 + b.h / 2, b.z]}><boxGeometry args={[b.w, b.h, 0.4]} /></mesh>)}
      <points geometry={G.dust} material={M.dust} position-y={(t * 0.05) % 1} />
      {nodes}
    </>
  );
};

// ------------------------------------------------------------------ legenda
const GROUPS: [number, number][] = [[0, 7], [8, 13], [14, 19], [20, 28], [29, 34], [35, 39], [40, 50], [51, 57], [58, 63], [64, 67], [68, 73], [74, 76], [77, 83], [84, 90], [91, 96], [97, 103], [104, 109], [110, 116], [117, 121], [122, 126]];
const SHOW: Record<number, string> = {};
const GOLD_IDX = new Set([17, 18, 19, 39, 55, 56, 57, 65, 66, 67, 74, 75, 76, 121, 126]);
const KEY_W = /^(desistir|errada|errado|dinheiro|erro|abandonar|objetivos|sucesso|errar|reta|destino|caminho)$/i;
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  let gi = -1;
  GROUPS.forEach(([s], i) => { if (t >= ws(s) - 0.12) gi = i; });
  if (gi < 0 || t > CARD_T) return null;
  const [s, e] = GROUPS[gi];
  const words = Array.from({ length: e - s + 1 }, (_, k) => ({ i: s + k, txt: SHOW[s + k] ?? W[s + k].w })).filter((w) => w.txt);
  const lines: (typeof words)[] = [[]];
  let len = 0;
  for (const w of words) {
    if (len + w.txt.length > 26 && lines[lines.length - 1].length) { lines.push([]); len = 0; }
    lines[lines.length - 1].push(w); len += w.txt.length + 1;
  }
  const gin = er(t, ws(s) - 0.12, ws(s) + 0.1);
  return (
    <div style={{ position: "absolute", top: 330, left: 120, width: 840, textAlign: "center", opacity: gin }}>
      {lines.map((ln, li) => (
        <div key={li} style={{ fontFamily: INTER, fontSize: 52, lineHeight: 1.24, color: WHITE, textShadow: "0 3px 14px rgba(0,0,0,0.85)" }}>
          {ln.map((w) => {
            const on = er(t, W[w.i].s - 0.08, W[w.i].s + 0.06);
            const bare = w.txt.replace(/[.,!?:]/g, "");
            const g = GOLD_IDX.has(w.i), k = KEY_W.test(bare);
            return <span key={w.i} style={{ display: "inline-block", marginRight: 13, opacity: 0.14 + 0.86 * on, transform: `translateY(${(1 - on) * 10}px)`, fontWeight: g || k ? 800 : 600, color: g ? GOLD : WHITE }}>{w.txt}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

// contador "rotas recalculadas"
const Contador: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, ws(14) - 0.2, ws(14) + 0.2) * (1 - er(t, CARD_T - 0.3, CARD_T));
  if (k <= 0) return null;
  let c = 0, last = -9; COUNT.forEach((a) => { if (t >= a) { c++; last = a; } });
  const pop = 1 + 0.35 * (1 - clamp01((t - last) / 0.35)) * (t - last < 0.35 ? 1 : 0);
  return (
    <div style={{ position: "absolute", top: 492, left: 0, width: 1080, textAlign: "center", opacity: k }}>
      <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 26, letterSpacing: 4, color: "rgba(244,241,234,.75)" }}>ROTAS RECALCULADAS</div>
      <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 58, lineHeight: 1, color: GOLD, transform: `scale(${pop})`, textShadow: "0 0 24px rgba(232,176,75,.7)" }}>{c}</div>
    </div>
  );
};

const Rotulo: React.FC<{ x: number; y: number; k: number; text: string; color: string; size?: number }> = ({ x, y, k, text, color, size = 34 }) => {
  if (k <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.7 + 0.3 * k})`, opacity: clamp01(k), fontFamily: BARLOW, fontWeight: 700, fontSize: size, color, letterSpacing: 1, padding: "4px 14px", borderRadius: 10, background: "rgba(10,10,14,.7)", border: `2px solid ${color}` }}>{text}</div>;
};

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
      new FontFace(BARLOW, `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};

export const RecalcularRota: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const cam = makeCam(t);
  const fadeIn = 1 - er(t, 0, 0.4);
  let dip = 0; SC.slice(1, -1).forEach((b) => { dip = Math.max(dip, 1 - Math.abs(t - b) / 0.16); });
  const [rX, rY] = toScreen(cam, 0, CY - 1.85, 0.3);
  const [mX, mY] = toScreen(cam, 0.35 + 0.3, CY + 0.15 - 0.5, -0.55);
  const [sX, sY] = toScreen(cam, 0.6, FY + 1.75, -0.3);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <ThreeCanvas width={width} height={height} camera={{ fov: FOV, position: [0, 0, 9] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <World t={t} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 58%, rgba(0,0,0,0) 40%, rgba(0,0,0,.65) 100%)" }} />
      <Rotulo x={rX} y={rY + 30} k={vis(t, ws(17) - 0.05, ws(20), 0.3)} text="RECALCULANDO..." color={GOLD} />
      <Rotulo x={mX} y={mY} k={vis(t, ws(59), ws(65), 0.3)} text="− R$ 2.177" color={RED} />
      <Rotulo x={sX} y={sY} k={vis(t, ws(103), CARD_T, 0.35)} text="SUCESSO" color={GOLD} />
      <Legenda t={t} />
      <Contador t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 500, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, clamp01(dip) * 0.85) }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
    </AbsoluteFill>
  );
};
