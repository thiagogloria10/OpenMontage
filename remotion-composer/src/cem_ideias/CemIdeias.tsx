import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// "Cem ideias": Animação 3D sem narração. Boneco dourado escrevendo na escrivaninha, joga 99 bolinhas
// de papel (contador "IDEIAS RUINS"), cansa, tem a ideia: as folhas voam e montam um foguete na parede,
// ele encaixa a 100ª e o desenho acende em dourado.
export const FPS = 30;
const D = "cem_ideias";
const BG = "#07080b";
const GOLD = "#e8b04b";
const RED = "#e0483a";
const WHITE = "#f4f1ea";
const INTER = "InterOT";
const BARLOW = "BarlowOT";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const backOut = (x: number) => { x = clamp01(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
// aparece em a, some em b
const hopYc = (k: number, h: number) => (k <= 0 || k >= 1 ? 0 : 4 * h * k * (1 - k));
const vis = (t: number, a: number, b: number, fin = 0.4, fout = 0.3) => backOut((t - a) / fin) * (1 - er(t, b - fout, b));

export const CARD_T = 16.6;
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
type A4 = [number, number, number, number];
type Pose = { x: number; y: number; rot: number; lean: number; tilt: number; aR: A4; aL: A4; legR: number; legL: number; s: number; hy: number; hp: number; hr: number; face: Face };
// aR/aL: [abre para o lado, gira para frente, dobra o cotovelo para a frente]
const POSE0: Pose = { x: 0, y: 0, rot: 0, lean: 0, tilt: 0, aR: [0.12, 0, 0.1, 0], aL: [0.12, 0, 0.1, 0], legR: 0, legL: 0, s: 1, hy: 0, hp: 0, hr: 0, face: FACE.neutro };
const mixArm = (a: A4, b: A4, k: number): A4 => [lerp(a[0], b[0], clamp01(k)), lerp(a[1], b[1], clamp01(k)), lerp(a[2], b[2], clamp01(k)), lerp(a[3], b[3], clamp01(k))];
const Arm: React.FC<{ a: A4; mat: THREE.Material }> = ({ a, mat }) => (
  <group rotation-y={-a[3]}><group rotation-z={a[0]}><group rotation-x={-a[1]}>
    <mesh material={mat} position-y={-0.16} castShadow><capsuleGeometry args={[0.055, 0.22, 6, 10]} /></mesh>
    <group position-y={-0.32} rotation-x={-a[2]}>
      <mesh material={mat} position-y={-0.14} castShadow><capsuleGeometry args={[0.05, 0.2, 6, 10]} /></mesh>
      <mesh material={mat} position-y={-0.29}><sphereGeometry args={[0.06, 12, 10]} /></mesh>
    </group>
  </group></group></group>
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

FACE.focado = { brow: 0.35, browUp: -0.002, smile: 0.05, open: 0, eye: 0.95, lid: 0.35, look: -0.7, blush: 0 };
FACE.cansado = { brow: -0.6, browUp: 0.01, smile: -0.55, open: 0, eye: 0.9, lid: 0.75, look: -0.6, blush: 0 };
FACE.triste = { brow: -0.9, browUp: 0.012, smile: -0.8, open: 0, eye: 0.95, lid: 0.5, look: -0.6, blush: 0 };

// ------------------------------------------------------------------ roteiro (segundos)
const FY = -1.95;
const N = 99;
// 3 primeiros arremessos devagar, depois acelera até 99
const THROW = Array.from({ length: N }, (_, i) => (i < 3 ? [0.9, 1.75, 2.5][i] : 3.0 + 4.3 * Math.pow((i - 3) / 95, 0.62)));
const FLY = 0.55;
const T_TIRED = 7.7, T_IDEA = 9.3, T_FLY0 = 9.9, T_STAND = 10.2, T_TURN = 11.6, T_LAST = 12.5, T_LIT = 13.15, T_TXT = 13.7;
const tileOrder = Array.from({ length: 100 }, (_, i) => i);
const GAP = 3 * 10 + 7; // linha 3, coluna 7
const TILES = tileOrder.filter((i) => i !== GAP).sort((a, b) => hash(a, 7) - hash(b, 7));
const WALL = { x: 0, y: 0.985, z: -1.0, w: 2.6, h: 2.77 };
const tilePos = (k: number): [number, number, number] => { const r = Math.floor(k / 10), c = k % 10; return [WALL.x - WALL.w / 2 + (c + 0.5) * (WALL.w / 10), WALL.y + WALL.h / 2 - (r + 0.5) * (WALL.h / 10), WALL.z]; };
// onde cada bolinha cai (lixo primeiro, depois o monte cresce)
const pileSlot = (i: number): [number, number, number] => {
  if (i < 10) return [-0.55 + (hash(i, 1) - 0.5) * 0.18, FY + 0.06 + i * 0.035, 0.5 + (hash(i, 2) - 0.5) * 0.16];
  const k = (i - 10) / 89, R = 0.28 + 0.38 * Math.sqrt(k);
  const a = hash(i, 3) * Math.PI * 2, rr = Math.sqrt(hash(i, 4)) * R;
  const x = -0.6 + Math.cos(a) * rr * 1.1, z = 0.55 + Math.sin(a) * rr * 0.6;
  const h = 0.5 * Math.pow(k, 0.7) * (1 - (rr / R) ** 2) + 0.04;
  return [Math.max(-1.18, x), FY + h, z];
};
const countAt = (t: number) => THROW.filter((a) => t >= a + FLY * 0.8).length;

// ------------------------------------------------------------------ desenho do foguete (papel e versão dourada)
const drawRocket = (x: CanvasRenderingContext2D, W: number, H: number, gold: boolean) => {
  const s = W / 920;
  x.save(); x.scale(s, s); x.translate(-80, 0);
  x.lineCap = "round"; x.lineJoin = "round";
  x.strokeStyle = gold ? "#ffc865" : "rgba(40,38,36,.75)"; x.lineWidth = gold ? 7 : 5;
  if (gold) { x.shadowColor = "#ffb24a"; x.shadowBlur = 28; }
  // foguete
  x.beginPath(); x.moveTo(500, 210); x.bezierCurveTo(600, 300, 620, 470, 590, 650); x.lineTo(410, 650); x.bezierCurveTo(380, 470, 400, 300, 500, 210); x.stroke();
  x.beginPath(); x.arc(500, 420, 48, 0, Math.PI * 2); x.stroke(); x.beginPath(); x.arc(500, 420, 30, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.moveTo(415, 560); x.lineTo(330, 690); x.lineTo(410, 650); x.stroke();
  x.beginPath(); x.moveTo(585, 560); x.lineTo(670, 690); x.lineTo(590, 650); x.stroke();
  x.beginPath(); x.moveTo(500, 600); x.lineTo(500, 690); x.stroke();
  // chama
  x.beginPath(); x.moveTo(440, 660); x.quadraticCurveTo(470, 760, 500, 820); x.quadraticCurveTo(530, 760, 560, 660); x.stroke();
  x.beginPath(); x.moveTo(470, 665); x.quadraticCurveTo(488, 730, 500, 760); x.quadraticCurveTo(512, 730, 530, 665); x.stroke();
  // planeta com anel
  x.beginPath(); x.arc(170, 220, 52, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.ellipse(170, 220, 100, 26, -0.35, 0, Math.PI * 2); x.stroke();
  // lua
  x.beginPath(); x.arc(760, 150, 62, 0.6, Math.PI * 2 - 0.6); x.arc(795, 140, 50, Math.PI * 2 - 0.9, 0.9, true); x.stroke();
  // estrelas
  for (let i = 0; i < 46; i++) { const sx = 40 + hash(i, 11) * 840, sy = 40 + hash(i, 12) * 760; if (Math.hypot(sx - 500, sy - 470) < 230) continue; const r = 5 + hash(i, 13) * 7; x.beginPath(); x.moveTo(sx - r, sy); x.lineTo(sx + r, sy); x.moveTo(sx, sy - r); x.lineTo(sx, sy + r); x.stroke(); }
  // nuvens
  for (let i = 0; i < 7; i++) { const cx = 70 + i * 130; x.beginPath(); x.arc(cx, 900, 55, Math.PI, 0); x.stroke(); x.beginPath(); x.arc(cx + 60, 910, 40, Math.PI, 0); x.stroke(); }
  x.restore();
};
const wallPaperTex = () => canvasTex(920, 980, (x) => {
  x.fillStyle = "#d8d2c6"; x.fillRect(0, 0, 920, 980);
  for (let i = 0; i < 9000; i++) { const v = 190 + hash(i, 3) * 50; x.fillStyle = `rgba(${v},${v - 6},${v - 16},${0.1 + hash(i, 4) * 0.2})`; x.fillRect(hash(i, 5) * 920, hash(i, 6) * 980, 2 + hash(i, 7) * 5, 2 + hash(i, 8) * 5); }
  x.strokeStyle = "rgba(120,110,95,.25)"; x.lineWidth = 2;
  for (let i = 0; i < 260; i++) { const sx = hash(i, 21) * 920, sy = hash(i, 22) * 980, a = hash(i, 23) * Math.PI, l = 20 + hash(i, 24) * 50; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); x.stroke(); }
  drawRocket(x, 920, 980, false);
});
const goldLinesTex = () => canvasTex(920, 980, (x) => { x.clearRect(0, 0, 920, 980); drawRocket(x, 920, 980, true); });
// bolinha amassada
const crumpleGeo = () => { const g = new THREE.IcosahedronGeometry(0.062, 2); const p = g.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 0.78 + 0.4 * hash(Math.round(v.x * 900 + v.y * 300), Math.round(v.z * 700)); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
// placa de cada folha com o pedaço certo do desenho
const tileGeo = (k: number) => {
  const r = Math.floor(k / 10), c = k % 10;
  const g = new THREE.PlaneGeometry((WALL.w / 10) * 0.97, (WALL.h / 10) * 0.97);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (c + uv.getX(i)) / 10, 1 - (r + 1 - uv.getY(i)) / 10);
  return g;
};

// ------------------------------------------------------------------ posição da mão (mesma montagem do boneco)
const handPos = (p: Pose, side: 1 | -1) => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.rot, 0)), new THREE.Vector3(p.s, p.s, p.s));
  m.multiply(new THREE.Matrix4().makeTranslation(0, 0.78, 0)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.lean, 0, p.tilt)));
  m.multiply(new THREE.Matrix4().makeTranslation(0.2 * side, 0.6, 0)).multiply(new THREE.Matrix4().makeScale(side, 1, 1));
  const a = side > 0 ? p.aR : p.aL;
  m.multiply(new THREE.Matrix4().makeRotationY(-a[3])).multiply(new THREE.Matrix4().makeRotationZ(a[0])).multiply(new THREE.Matrix4().makeRotationX(-a[1])).multiply(new THREE.Matrix4().makeTranslation(0, -0.32, 0));
  m.multiply(new THREE.Matrix4().makeRotationX(-a[2])).multiply(new THREE.Matrix4().makeTranslation(0, -0.29, 0));
  return new THREE.Vector3().setFromMatrixPosition(m);
};

// ------------------------------------------------------------------ boneco ao longo do tempo
// poses calculadas por cinemática inversa (cotovelo para frente, giro no ombro)
const ESCREVE: A4 = [0.6, 0.15, 1.7, 0.7];
const SEGURA: A4 = [0.15, 0.15, 1.8, 0.4];
const AMASSA: A4 = [0.6, 0.4, 2.0, 0.6];
const AMASSA_B: A4 = [0.5, 0.35, 1.95, 0.5];
const LEVANTA: A4 = [1.7, -0.65, 1.9, 0];
const ARMA: A4 = [2.4, -0.8, 1.05, 0];
const SOLTA: A4 = [1.75, -0.45, 1.25, 0];
const SEGUE: A4 = [0.85, -0.05, 1.9, 0];
const BORDA: A4 = [0.15, -0.25, 2.0, 0.2];
const QUEIXO: A4 = [0.6, 1.0, 2.5, 0.5];
const QUEIXO2: A4 = [0.75, 1.2, 2.5, 0.2];
const EUREKA: A4 = [-0.15, 2.95, 0.15, 0];
const SOLTO: A4 = [0.15, 0.1, 0.3, 0];
const ALTO: A4 = [-0.05, 2.65, 0.25, 0];
const VIVA: A4 = [0.6, 0.15, 0.3, 0];
const seq = (t: number, keys: [number, A4][]): A4 => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return mixArm(keys[i - 1][1], keys[i][1], ease((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
  return keys[keys.length - 1][1];
};
const FAST0 = THROW[3] - 0.35;            // a partir daqui ele joga em ritmo (frenético)
const REL_END = THROW[N - 1] + 0.12;
const T_SIGH = REL_END + 0.15, T_DOWN = T_SIGH + 0.55, T_REST = T_DOWN + 0.6;

const poseAt = (t: number): Pose => {
  const stand = er(t, T_STAND, T_STAND + 0.7);
  const turn = er(t, T_TURN - 0.6, T_TURN) * (1 - er(t, T_LIT + 0.3, T_LIT + 0.9));
  const sit = 1 - stand;
  const frus = er(t, 4.0, 5.0) * (1 - er(t, REL_END - 0.1, REL_END + 0.3));
  let aR: A4, aL: A4;
  let lean = 0.18, hp = 0.25, hr = 0, hy = 0, tilt = 0;
  // 1) escreve, amassa e joga (os 3 primeiros com o gesto completo)
  const scrib = Math.sin(t * 23) * 0.05, scrib2 = Math.cos(t * 17) * 0.04;
  aR = [ESCREVE[0] + scrib, ESCREVE[1] + scrib2, ESCREVE[2] - scrib, ESCREVE[3]];
  aL = SEGURA;
  if (t < FAST0) {
    for (let i = 0; i < 3; i++) {
      const r = THROW[i], st = r - 0.62;
      if (t < st || t > r + 0.45) continue;
      const sq = Math.sin((t - st) * 40) * 0.08 * (t < r - 0.3 ? 1 : 0);
      aR = seq(t, [[st, aR], [st + 0.12, AMASSA], [r - 0.3, [AMASSA[0], AMASSA[1], AMASSA[2] + sq, AMASSA[3]]], [r - 0.12, SEGURA], [r + 0.45, aR]]);
      const amL: A4 = [AMASSA[0], AMASSA[1], AMASSA[2] + sq, AMASSA[3]];
      aL = seq(t, [[st, SEGURA], [st + 0.12, AMASSA], [r - 0.3, amL], [r - 0.2, LEVANTA], [r - 0.07, ARMA], [r, SOLTA], [r + 0.2, SEGUE], [r + 0.45, SEGURA]]);
      const k = er(t, r - 0.2, r - 0.05) * (1 - er(t, r + 0.05, r + 0.4));
      hy = -0.35 * k; tilt = 0.06 * k; lean = 0.18 - 0.08 * k; hp = 0.25 - 0.25 * k; // olha o lixo
    }
  } else if (t < REL_END + 0.2) {
    // ritmo: amassa com a direita, joga com a esquerda, cada vez mais rápido
    const w = er(t, FAST0, FAST0 + 0.3) * (1 - er(t, REL_END - 0.05, REL_END + 0.2));
    const per = lerp(0.42, 0.26, clamp01((t - 3) / 4));
    const ph = ((t - FAST0) / per) % 1;
    const cyc: [number, A4][] = [[0, SEGUE], [0.18, LEVANTA], [0.5, ARMA], [0.68, SOLTA], [1, SEGUE]];
    const fl = seq(ph, cyc);
    aL = mixArm(SEGURA, fl, w);
    const sq = Math.sin(t * 38) * 0.1;
    aR = mixArm(aR, [AMASSA_B[0], AMASSA_B[1] + sq * 0.5, AMASSA_B[2] + sq, AMASSA_B[3]], w);
    const thr = Math.sin(ph * Math.PI * 2);
    hy = -0.25 * w + 0.08 * thr * w; tilt = 0.05 * thr * w;
    lean = 0.18 + 0.06 * frus * Math.sin(t * 9); hp = 0.15 + 0.1 * frus;
    hr = 0.12 * frus * Math.sin(t * 6.5);
  }
  // 2) desânimo: suspira, apoia o queixo nas mãos e afunda
  const sigh = er(t, REL_END, T_SIGH + 0.15), down = er(t, T_DOWN, T_REST), wake = er(t, T_IDEA, T_IDEA + 0.25);
  if (t >= REL_END && t < T_IDEA + 0.6) {
    const breath = Math.sin((t - T_SIGH) * 3.2);
    const sink = er(t, T_REST, T_IDEA);
    const up = er(t, T_SIGH - 0.1, T_SIGH + 0.25) * (1 - er(t, T_SIGH + 0.25, T_DOWN)); // ombros sobem no suspiro
    const rest = mixArm(QUEIXO, QUEIXO2, sink);
    const r2: A4 = [rest[0], rest[1], rest[2], rest[3] + 0.04 * breath];
    aR = mixArm(mixArm(aR, BORDA, sigh), r2, down);
    aL = mixArm(mixArm(aL, BORDA, sigh), r2, down);
    lean = lerp(lerp(lean, 0.03 - 0.06 * up, sigh), lerp(0.42, 0.5, sink) + 0.015 * breath, down);
    hp = lerp(lerp(hp, -0.2 - 0.15 * up, sigh), lerp(-0.22, -0.12, sink), down);
    hr = lerp(lerp(hr, 0, sigh), 0.14 + 0.04 * Math.sin((t - T_DOWN) * 1.6), down);
    hy = lerp(hy, 0, sigh); tilt = lerp(tilt, 0, sigh);
    // a ideia: levanta a cabeça e ergue o braço
    aR = mixArm(aR, EUREKA, wake); aL = mixArm(aL, BORDA, wake);
    lean = lerp(lean, 0.02, wake); hp = lerp(hp, -0.18, wake); hr = lerp(hr, 0, wake);
  } else if (t >= T_IDEA + 0.6) {
    aR = EUREKA; aL = BORDA; lean = 0.02; hp = -0.18;
  }
  // 3) em pé: braços soltos, ergue a última folha, comemora
  const upA = er(t, T_LAST - 0.35, T_LAST + 0.1) * (1 - er(t, T_LIT - 0.1, T_LIT + 0.3));
  const sw = Math.sin(t * 5) * 0.08 * stand;
  aR = mixArm(aR, [SOLTO[0], SOLTO[1] + sw, SOLTO[2], 0], stand); aL = mixArm(aL, [SOLTO[0], SOLTO[1] - sw, SOLTO[2], 0], stand);
  aR = mixArm(aR, ALTO, upA);
  const cheer = er(t, T_LIT + 0.5, T_LIT + 1.0), bounce = Math.sin(t * 9) * 0.12 * cheer;
  aR = mixArm(aR, [VIVA[0] + bounce, VIVA[1], VIVA[2], 0], cheer); aL = mixArm(aL, [VIVA[0] - bounce, VIVA[1], VIVA[2], 0], cheer);
  lean = lerp(lean, 0, stand); hp = lerp(hp, 0.05 - 0.15 * cheer, stand);
  // rosto
  let face = FACE.focado;
  face = mixFace(face, FACE.frustrado, frus);
  face = mixFace(face, FACE.cansado, sigh);
  face = mixFace(face, FACE.triste, down);
  if (t > T_IDEA && t < T_STAND + 0.5) face = mixFace(FACE.susto, FACE.feliz, er(t, T_IDEA + 0.5, T_STAND + 0.5));
  else if (t >= T_STAND + 0.5) face = t > T_LIT + 0.4 ? FACE.orgulho : FACE.determinado;
  // suspiro com olhos fechados
  const eyesShut = er(t, T_SIGH - 0.1, T_SIGH + 0.1) * (1 - er(t, T_SIGH + 0.45, T_SIGH + 0.65));
  face = { ...face, lid: Math.max(face.lid, 0.95 * eyesShut) };
  return {
    ...POSE0, x: 0.42, y: lerp(FY - 0.3, FY, stand) + 0.01 * Math.sin(t * 2.4) * (1 - down), s: 1, rot: Math.PI * turn,
    lean: lean * sit + lean * 0 , tilt: tilt * sit, hp, hr: hr * sit, hy: hy * sit,
    aR, aL, legR: 1.45 * sit, legL: 1.45 * sit, face: blinkAt(t, face, 2),
  };
};

// ------------------------------------------------------------------ câmera
const FOV = 34;
const makeCam = (t: number) => {
  const cam = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 100);
  const k = er(t, T_FLY0 - 0.3, T_FLY0 + 1.8);
  const push = 0.25 * clamp01(t / 9);
  cam.position.set(lerp(-0.12, 0, k), lerp(-0.55, 0.9, k), lerp(7.9 - push, 8.0, k));
  cam.lookAt(lerp(-0.12, 0, k), lerp(-1.15, 0.985, k), 0);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return cam;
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
    const paper = wallPaperTex();
    const M = {
      gold: phys({ color: "#f2bb56", metalness: 0.8, roughness: 0.25, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.14 }),
      wood: new THREE.MeshStandardMaterial({ color: "#3a2a1d", roughness: 0.7 }),
      woodDark: new THREE.MeshStandardMaterial({ color: "#241a12", roughness: 0.8 }),
      metal: phys({ color: "#3b3e46", metalness: 0.8, roughness: 0.35 }),
      lampShade: phys({ color: "#2e3138", metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide }),
      bulb: new THREE.MeshBasicMaterial({ color: "#fff1cc", toneMapped: false }),
      ball: new THREE.MeshStandardMaterial({ color: "#bdb7ab", roughness: 0.95, flatShading: true }),
      sheet: new THREE.MeshStandardMaterial({ color: "#efe9dc", roughness: 0.9, side: THREE.DoubleSide }),
      tile: new THREE.MeshStandardMaterial({ map: paper, color: "#a39d92", roughness: 0.95, side: THREE.DoubleSide }),
      goldLines: new THREE.MeshBasicMaterial({ map: goldLinesTex(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
      bin: new THREE.MeshStandardMaterial({ color: "#8d939c", metalness: 0.7, roughness: 0.4, wireframe: true }),
      binIn: new THREE.MeshStandardMaterial({ color: "#121318", roughness: 0.8, side: THREE.DoubleSide }),
      ink: new THREE.MeshBasicMaterial({ color: "#3a3833" }),
      floor: new THREE.MeshStandardMaterial({ color: "#1a1612", roughness: 0.9, metalness: 0.1, transparent: true, alphaMap: canvasTex(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, "#fff"); g.addColorStop(0.55, "#999"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }, false) }),
    };
    const FM = {
      white: new THREE.MeshStandardMaterial({ color: "#fbf6ea", roughness: 0.3, emissive: "#3a3328", emissiveIntensity: 0.45 }),
      eye: new THREE.MeshStandardMaterial({ color: "#1a1008", roughness: 0.4 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshStandardMaterial({ color: "#2a0d0d", roughness: 0.6 }),
    };
    const BL = new THREE.MeshBasicMaterial({ color: "#ff5a4a", transparent: true, opacity: 0, depthWrite: false });
    const S = { glow: sprite("#ffb24a", 0.6), lamp: sprite("#ffd9a0", 0.55), spark: sprite("#ffd27a", 0.9), star: sprite("#ffe3a8", 0.9) };
    const G = { ball: crumpleGeo(), tiles: Array.from({ length: 100 }, (_, k) => tileGeo(k)), sheet: new THREE.PlaneGeometry(0.28, 0.36), stars: Array.from({ length: 40 }, (_, i) => [WALL.x + (hash(i, 31) - 0.5) * WALL.w * 0.95, WALL.y + (hash(i, 32) - 0.5) * WALL.h * 0.95] as [number, number]) };
    return { M, FM, BL, S, G };
  }, [gl, sc]);
  const { M, FM, BL, S, G } = R;

  const cam = makeCam(t);
  camera.position.copy(cam.position); camera.quaternion.copy(cam.quaternion);
  const nodes: React.ReactNode[] = [];
  const add = (x: React.ReactNode) => nodes.push(x);
  const p = poseAt(t);
  const lit = er(t, T_LIT, T_LIT + 0.9);

  add(<mesh key="floor" material={M.floor} rotation-x={-Math.PI / 2} position={[0, FY, 0]} receiveShadow><planeGeometry args={[6, 5]} /></mesh>);
  // escrivaninha, cadeira, luminária
  add(<group key="desk">
    <mesh material={M.wood} position={[0.47, FY + 0.75, 0.45]} castShadow receiveShadow><boxGeometry args={[1.15, 0.05, 0.66]} /></mesh>
    <mesh material={M.woodDark} position={[0.47, FY + 0.37, 0.77]} castShadow><boxGeometry args={[1.15, 0.72, 0.03]} /></mesh>
    <mesh material={M.woodDark} position={[-0.09, FY + 0.37, 0.45]}><boxGeometry args={[0.03, 0.72, 0.64]} /></mesh>
    <mesh material={M.woodDark} position={[1.03, FY + 0.37, 0.45]}><boxGeometry args={[0.03, 0.72, 0.64]} /></mesh>
  </group>);
  const chairZ = lerp(-0.05, -0.32, er(t, T_STAND, T_STAND + 0.6));
  add(<group key="chair" position={[0.42, 0, chairZ]}>
    <mesh material={M.metal} position={[0, FY + 0.45, 0]}><boxGeometry args={[0.46, 0.05, 0.42]} /></mesh>
    <mesh material={M.metal} position={[0, FY + 0.82, -0.23]}><boxGeometry args={[0.46, 0.62, 0.04]} /></mesh>
    {[[-0.2, -0.18], [0.2, -0.18], [-0.2, 0.18], [0.2, 0.18]].map(([x, z], i) => <mesh key={i} material={M.metal} position={[x, FY + 0.22, z]}><cylinderGeometry args={[0.015, 0.015, 0.45, 6]} /></mesh>)}
  </group>);
  const lampOn = 1 - 0.35 * er(t, T_TIRED, T_TIRED + 0.6) * (1 - er(t, T_IDEA, T_IDEA + 0.2));
  add(<group key="lamp" position={[0.86, FY + 0.775, 0.42]}>
    <mesh material={M.metal} position-y={0.015}><cylinderGeometry args={[0.09, 0.1, 0.03, 20]} /></mesh>
    <mesh material={M.metal} position={[0.02, 0.2, 0]} rotation-z={-0.25}><cylinderGeometry args={[0.012, 0.012, 0.4, 8]} /></mesh>
    <mesh material={M.metal} position={[-0.06, 0.45, 0]} rotation-z={0.9}><cylinderGeometry args={[0.012, 0.012, 0.3, 8]} /></mesh>
    <group position={[-0.2, 0.52, 0]} rotation-z={0.9}>
      <mesh material={M.lampShade}><coneGeometry args={[0.1, 0.14, 20, 1, true]} /></mesh>
      <mesh material={M.bulb} position-y={-0.03}><sphereGeometry args={[0.035, 12, 10]} /></mesh>
    </group>
    <sprite material={S.lamp} position={[-0.28, 0.42, 0.05]} scale={[1.3 * lampOn, 1.3 * lampOn, 1]} />
  </group>);
  add(<pointLight key="lampL" position={[0.65, FY + 1.2, 0.45]} intensity={2.2 * lampOn} distance={3} color="#ffd29a" castShadow />);
  // folha na mesa
  if (t < T_STAND + 0.2) add(<mesh key="sheet" material={M.sheet} geometry={G.sheet} position={[0.44, FY + 0.778, 0.52]} rotation-x={-Math.PI / 2} rotation-z={0.1} />);
  // lixeira
  add(<group key="bin" position={[-0.55, FY, 0.5]}>
    <mesh material={M.binIn} position-y={0.21}><cylinderGeometry args={[0.17, 0.14, 0.42, 20, 1, true]} /></mesh>
    <mesh material={M.bin} position-y={0.21}><cylinderGeometry args={[0.175, 0.145, 0.42, 20, 6, true]} /></mesh>
  </group>);
  // boneco
  add(<Figure key="fig" p={p} mat={M.gold} FM={FM} blush={BL} />);

  // bolinhas: voam da mão para o monte; depois do monte para a parede
  const relCache: THREE.Vector3[] = [];
  for (let i = 0; i < N; i++) {
    const t0 = THROW[i];
    if (t < t0) continue;
    const slot = pileSlot(i);
    const k = TILES[i];
    const f0 = T_FLY0 + (k / 100) * 1.6 + hash(i, 9) * 0.2, fu = clamp01((t - f0) / 0.75);
    const u = clamp01((t - t0) / FLY);
    let pos: [number, number, number];
    if (fu <= 0) {
      const rv = relCache[i] ?? (relCache[i] = handPos(poseAt(t0), -1)); const from = [rv.x, rv.y, rv.z];
      pos = [lerp(from[0], slot[0], u), lerp(from[1], slot[1], u) + hopYc(u, 0.45), lerp(from[2], slot[2], u)];
      add(<mesh key={`b${i}`} geometry={G.ball} material={M.ball} position={pos} rotation={[t0 * 3 + u * 6, i, u * 4]} castShadow />);
    } else {
      const tp = tilePos(k);
      const e = ease(fu);
      pos = [lerp(slot[0], tp[0], e), lerp(slot[1], tp[1], e) + hopYc(fu, 0.35), lerp(slot[2], tp[2], e)];
      const unfold = er(fu, 0.35, 0.9);
      if (unfold < 0.5) add(<mesh key={`b${i}`} geometry={G.ball} material={M.ball} position={pos} rotation={[fu * 8, i, 0]} scale={1 - unfold * 1.6} />);
      if (unfold > 0) add(<mesh key={`tl${k}`} geometry={G.tiles[k]} material={M.tile} position={pos} rotation={[(1 - unfold) * (hash(k, 1) - 0.5) * 3, (1 - unfold) * (hash(k, 2) - 0.5) * 3, (1 - unfold) * (hash(k, 3) - 0.5) * 2 + (hash(k, 4) - 0.5) * 0.04]} scale={unfold} />);
    }
  }
  // bolinha na mão antes de cada arremesso
  { const next = THROW.find((r) => r >= t); const prev = [...THROW].reverse().find((r) => r < t) ?? -9;
    if (next !== undefined && next - t < 0.3 && t - prev > 0.05 && t < REL_END) { const h = handPos(p, -1); add(<mesh key="naMao" geometry={G.ball} material={M.ball} position={[h.x, h.y + 0.02, h.z + 0.03]} rotation={[t * 5, 0, 0]} castShadow />); } }
  // a 100ª folha: aparece na mão e vai para o buraco
  if (t > T_TURN - 0.2) {
    const hp = handPos(p, 1);
    const gp = tilePos(GAP);
    const go = er(t, T_LAST, T_LAST + 0.55);
    const ap = backOut((t - T_TURN + 0.2) / 0.4);
    const pos: [number, number, number] = [lerp(hp.x, gp[0], go), lerp(hp.y + 0.05, gp[1], go), lerp(hp.z, gp[2] + 0.002, go)];
    add(<mesh key="last" geometry={G.tiles[GAP]} material={M.tile} position={pos} rotation={[0, (1 - go) * Math.PI, 0]} scale={ap * lerp(0.8, 1, go)} />);
    if (go > 0 && go < 1) add(<sprite key="lastg" material={S.spark} position={pos} scale={[0.6, 0.6, 1]} />);
  }
  // desenho acende
  (M.goldLines as THREE.MeshBasicMaterial).opacity = lit;
  (M.tile as THREE.MeshStandardMaterial).color.set(new THREE.Color("#a39d92").lerp(new THREE.Color("#6e5a40"), lit));
  if (lit > 0) {
    add(<mesh key="gl" material={M.goldLines} position={[WALL.x, WALL.y, WALL.z + 0.01]}><planeGeometry args={[WALL.w, WALL.h]} /></mesh>);
    add(<sprite key="gg" material={S.glow} position={[WALL.x + 0.02, WALL.y + 0.1, WALL.z + 0.05]} scale={[2.6 * lit, 3.0 * lit, 1]} />);
    G.stars.forEach(([x, y], i) => { const tw = 0.5 + 0.5 * Math.sin(t * 5 + i * 1.7); add(<sprite key={`st${i}`} material={S.star} position={[x, y, WALL.z + 0.03]} scale={[0.09 * lit * (0.5 + tw), 0.09 * lit * (0.5 + tw), 1]} />); });
    const flare = er(t, T_LIT, T_LIT + 0.3) * (1 - er(t, T_LIT + 0.3, T_LIT + 1.0));
    add(<sprite key="flare" material={S.spark} position={[WALL.x, WALL.y, WALL.z + 0.1]} scale={[4 * flare, 4 * flare, 1]} />);
  }

  return (
    <>
      <ambientLight intensity={0.12} />
      <directionalLight position={[2.5, 4, 5]} intensity={0.6 + 0.25 * er(t, T_FLY0, T_FLY0 + 1)} color="#ffe2b0" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-bias={-0.0006} shadow-normalBias={0.02} />
      <pointLight position={[-2.5, 1.5, 2]} intensity={0.8} distance={8} color="#ffb24a" />
      <pointLight position={[0, WALL.y, WALL.z + 1.2]} intensity={0.8 * lit} distance={3} color="#ffb24a" />
      {nodes}
    </>
  );
};

// ------------------------------------------------------------------ textos
const Contador: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, 0.2, 0.6) * (1 - er(t, T_TXT - 0.4, T_TXT - 0.1));
  if (k <= 0) return null;
  const c = countAt(t);
  const last = Math.max(...THROW.filter((a) => t >= a + FLY * 0.8).map((a) => a + FLY * 0.8), -9);
  const pop = t - last < 0.25 ? 1 + 0.18 * (1 - (t - last) / 0.25) : 1;
  return (
    <div style={{ position: "absolute", top: 336, left: 0, width: 1080, textAlign: "center", opacity: k }}>
      <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 96, lineHeight: 1, color: WHITE, transform: `scale(${pop})`, textShadow: "0 4px 20px rgba(0,0,0,.8)" }}>{c}</div>
      <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 28, letterSpacing: 6, color: "rgba(244,241,234,.7)", marginTop: 4 }}>IDEIAS RUINS</div>
    </div>
  );
};
const Frase: React.FC<{ t: number }> = ({ t }) => {
  const a = er(t, T_TXT, T_TXT + 0.5), b = er(t, T_TXT + 0.7, T_TXT + 1.2);
  const out = 1 - er(t, CARD_T - 0.3, CARD_T);
  if (a <= 0) return null;
  return (
    <div style={{ position: "absolute", top: 330, left: 120, width: 840, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 60, lineHeight: 1.2, opacity: out, textShadow: "0 4px 18px rgba(0,0,0,.85)" }}>
      <div style={{ color: WHITE, opacity: a, transform: `translateY(${(1 - a) * 14}px)` }}>Os erros não te atrasam.</div>
      <div style={{ color: GOLD, opacity: b, transform: `translateY(${(1 - b) * 14}px)` }}>Eles te constroem.</div>
    </div>
  );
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

export const CemIdeias: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const fadeIn = 1 - er(t, 0, 0.4);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <ThreeCanvas width={width} height={height} camera={{ fov: FOV, position: [0, 0, 9] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <World t={t} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 60%, rgba(0,0,0,0) 38%, rgba(0,0,0,.7) 100%)" }} />
      <Contador t={t} />
      <Frase t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 500, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: fadeIn }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
    </AbsoluteFill>
  );
};
