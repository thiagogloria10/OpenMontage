import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// "Cinco leis": Plano explicado em 3D. Cinco esferas douradas numeradas; cada lei ganha
// uma cena (boneco dourado, moeda, papel, cérebro de partículas, engrenagens, relógio, conversa).
export const FPS = 30;
const D = "cinco_leis";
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

export const CARD_T = 57.8;
export const TOTAL = CARD_T + CARTAO_DUR;

// ------------------------------------------------------------------ tempos (índices das palavras)
const L = [ws(18), ws(49), ws(82), ws(114), ws(138)];      // "Um", "Dois"...
const LBODY = [ws(21), ws(52), ws(85), ws(117), ws(141)];  // começa a cena da lei
const T_BRAIN0 = ws(10);
const T_END = ws(164) + 0.5;
const CY = -0.45;   // centro vertical do conteúdo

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
// aR/aL: [abre para o lado, gira para frente, dobra o cotovelo]
const POSE0: Pose = { x: 0, y: 0, rot: 0, lean: 0, tilt: 0, aR: [0.12, 0, 0.1], aL: [0.12, 0, 0.1], legR: 0, legL: 0, s: 1, hy: 0, hp: 0, hr: 0, face: FACE.neutro };
const mixArm = (a: [number, number, number], b: [number, number, number], k: number): [number, number, number] => [lerp(a[0], b[0], clamp01(k)), lerp(a[1], b[1], clamp01(k)), lerp(a[2], b[2], clamp01(k))];
const Arm: React.FC<{ a: [number, number, number]; mat: THREE.Material }> = ({ a, mat }) => (
  <group rotation-z={a[0]}><group rotation-x={-a[1]}>
    <mesh material={mat} position-y={-0.16} castShadow><capsuleGeometry args={[0.055, 0.22, 6, 10]} /></mesh>
    <group position-y={-0.32} rotation-z={a[2]}>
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

// ------------------------------------------------------------------ câmera
const FOV = 34;
const makeCam = (t: number) => {
  const cam = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 100);
  // aproxima devagar dentro de cada bloco
  const marks = [0, T_BRAIN0, ...L, ...LBODY, T_END].sort((a, b) => a - b);
  let a = 0; marks.forEach((m) => { if (t >= m) a = m; });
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
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const glow = glowTex();
    const sprite = (color: string, op: number) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending });
    const phys = (o: any) => new THREE.MeshPhysicalMaterial(o);
    const M = {
      gold: phys({ color: "#f2bb56", metalness: 0.8, roughness: 0.25, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.14 }),
      grey: phys({ color: "#9aa3b2", metalness: 0.5, roughness: 0.4, clearcoat: 0.6 }),
      greyMetal: phys({ color: "#8d939c", metalness: 0.9, roughness: 0.35 }),
      gearMat: phys({ color: "#8d939c", metalness: 0.9, roughness: 0.3, emissive: "#ff8a1a", emissiveIntensity: 0 }),
      gear2: phys({ color: "#f2bb56", metalness: 0.9, roughness: 0.25, emissive: "#ff8a1a", emissiveIntensity: 0.15 }),
      red: new THREE.MeshStandardMaterial({ color: RED, emissive: "#ff2a1a", emissiveIntensity: 1.1, roughness: 0.5 }),
      floor: new THREE.MeshStandardMaterial({ color: "#1a1612", roughness: 0.9, metalness: 0.1, transparent: true, alphaMap: canvasTex(256, 256, (x) => { const g = x.createRadialGradient(128, 128, 10, 128, 128, 128); g.addColorStop(0, "#fff"); g.addColorStop(0.55, "#999"); g.addColorStop(1, "#000"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); }, false) }),
      wood: new THREE.MeshStandardMaterial({ color: "#3a2a1d", roughness: 0.75 }),
      mug: new THREE.MeshPhysicalMaterial({ color: "#f2efe8", roughness: 0.2, clearcoat: 1 }),
      coffee: new THREE.MeshStandardMaterial({ color: "#2a160b", roughness: 0.3 }),
      paper: new THREE.MeshStandardMaterial({ map: paperTex(), roughness: 0.95, side: THREE.DoubleSide }),
      ink: new THREE.MeshStandardMaterial({ color: "#2a2b33", roughness: 0.6 }),
      clockFace: new THREE.MeshStandardMaterial({ color: "#121318", roughness: 0.5, emissive: "#ff2a1a", emissiveIntensity: 0 }),
      card: new THREE.MeshPhysicalMaterial({ map: qTex(), metalness: 0.4, roughness: 0.35, clearcoat: 1 }),
      bubble: new THREE.MeshStandardMaterial({ color: "#15171d", roughness: 0.4, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
      bubbleEdge: new THREE.MeshBasicMaterial({ color: "#7d838f", side: THREE.DoubleSide }),
      textGold: new THREE.MeshBasicMaterial({ color: "#ffd27a" }),
      ring: new THREE.MeshBasicMaterial({ color: "#ffc865", toneMapped: false }),
      ringBg: new THREE.MeshBasicMaterial({ color: "#3a3428", transparent: true, opacity: 0.7 }),
      line: new THREE.MeshBasicMaterial({ color: RED, toneMapped: false }),
      brain: new THREE.PointsMaterial({ map: glow, color: "#d9d2ff", size: 0.05, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }),
      dust: new THREE.PointsMaterial({ map: glow, color: "#c9a26a", size: 0.06, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }),
    };
    const FM = {
      white: new THREE.MeshStandardMaterial({ color: "#fbf6ea", roughness: 0.3, emissive: "#3a3328", emissiveIntensity: 0.45 }),
      eye: new THREE.MeshStandardMaterial({ color: "#1a1008", roughness: 0.4 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshStandardMaterial({ color: "#2a0d0d", roughness: 0.6 }),
    };
    const BL = [0, 1].map(() => new THREE.MeshBasicMaterial({ color: "#ff5a4a", transparent: true, opacity: 0, depthWrite: false }));
    const NUM = [1, 2, 3, 4, 5].map((n) => phys({ map: numTex(n), metalness: 0.75, roughness: 0.28, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.12 }));
    const ct = coinTex(); ct.center.set(0.5, 0.5); ct.rotation = Math.PI / 2;
    const coinM = [phys({ color: "#d9a040", metalness: 0.9, roughness: 0.3 }), phys({ map: ct, metalness: 0.8, roughness: 0.3 }), phys({ map: ct, metalness: 0.8, roughness: 0.3 })];
    const S = { glow: sprite("#ffb24a", 0.6), red: sprite("#ff3a2a", 0.7), soft: sprite("#fff0d0", 0.7), spark: sprite("#ffd27a", 0.9) };
    const G = {
      knots: [0, 1, 2, 3, 4, 5].map((k) => new THREE.TubeGeometry(knotCurve(k * 7 + 3, 0.22), 120, 0.018, 6, true)),
      knotBig: new THREE.TubeGeometry(knotCurve(41, 0.42), 160, 0.03, 8, true),
      gear: gearGeo(12, 0.62, 0.52, 0.18, 0.18), gearS: gearGeo(9, 0.36, 0.28, 0.1, 0.16), gearXS: gearGeo(8, 0.24, 0.18, 0.07, 0.14),
      bubble: roundRect(0.95, 0.62, 0.14), bubbleEdge: roundRect(1.0, 0.67, 0.16),
      brain: brainPoints(5200),
      dust: (() => { const n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(hash(i, 1) - 0.5) * 9, (hash(i, 2) - 0.5) * 12, -2 - hash(i, 3) * 6], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); return g; })(),
    };
    return { M, NUM, coinM, S, G, FM, BL };
  }, [gl, scene]);
  const { M, NUM, coinM, S, G, FM, BL } = R;

  const cam = makeCam(t);
  camera.position.copy(cam.position); camera.quaternion.copy(cam.quaternion);

  const nodes: React.ReactNode[] = [];
  const add = (n: React.ReactNode) => nodes.push(n);

  // ---------- abertura: 5 esferas + nós vermelhos (problemas)
  const pent = (i: number, r = 0.95): [number, number, number] => [Math.sin((i / 5) * Math.PI * 2) * r, CY + Math.cos((i / 5) * Math.PI * 2) * r, 0];
  {
    const k0 = vis(t, 0, T_BRAIN0 + 0.9);
    if (k0 > 0) {
      const toBrain = er(t, T_BRAIN0, T_BRAIN0 + 0.9);
      for (let i = 0; i < 5; i++) {
        const app = backOut((t - 0.1 - i * 0.12) / 0.45);
        const p = pent(i);
        const tgt: [number, number, number] = [(hash(i, 9) - 0.5) * 1.6, CY + (hash(i, 8) - 0.4) * 0.9, 0.3];
        const q = p.map((v, j) => lerp(v, tgt[j], toBrain)) as [number, number, number];
        const sc = 0.3 * app * lerp(1, 0.25, toBrain) * k0;
        add(<mesh key={`s${i}`} material={NUM[i]} position={q} scale={sc} rotation-y={0.25 * Math.sin(t * 1.3 + i)}><sphereGeometry args={[1, 40, 28]} /></mesh>);
        add(<sprite key={`g${i}`} material={S.glow} position={q} scale={[sc * 3.2, sc * 3.2, 1]} />);
      }
      // nós vermelhos sugados para o centro
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2 + t * 0.7;
        const suck = er(t, ws(4), ws(9));
        const r = lerp(1.55, 0.0, suck);
        const sc = (1 - er(t, ws(8), ws(9) + 0.2)) * backOut((t - 0.4) / 0.5);
        if (sc > 0.01) add(<mesh key={`k${k}`} geometry={G.knots[k]} material={M.red} position={[Math.cos(a) * r, CY + Math.sin(a) * r * 1.1, 0.3]} rotation={[t * 1.2 + k, t + k, 0]} scale={sc} />);
      }
      const burst = 1 - er(t, ws(9), ws(9) + 0.6);
      if (t > ws(8)) add(<sprite key="burst" material={S.spark} position={[0, CY, 0.4]} scale={[2.6 * (1 - burst) + 0.3, 2.6 * (1 - burst) + 0.3, 1]} />);
    }
  }
  // ---------- cérebro de partículas (abertura e em cada lei)
  const brainWin: [number, number, string][] = [[T_BRAIN0, L[0], "ini"], [ws(72), L[2], "amig"], [ws(103), L[3], "gosto"], [ws(131), L[4], "pior"]];
  brainWin.forEach(([a, b, kind]) => {
    const k = vis(t, a, b, 0.6, 0.35);
    if (k <= 0) return;
    (M.brain as THREE.PointsMaterial).opacity = 0.85 * clamp01(k);
    add(<points key={`br${a}`} geometry={G.brain} material={M.brain} position={[0, CY + 0.05, 0]} rotation-y={0.35 * Math.sin(t * 0.5)} scale={0.75 + 0.25 * clamp01(k)} />);
    if (kind === "ini") {
      for (let i = 0; i < 5; i++) {
        const p: [number, number, number] = [(hash(i, 9) - 0.5) * 1.6, CY + (hash(i, 8) - 0.4) * 0.9, 0.3];
        add(<sprite key={`bn${i}`} material={S.glow} position={p} scale={[0.4 + 0.15 * Math.sin(t * 4 + i), 0.4 + 0.15 * Math.sin(t * 4 + i), 1]} />);
      }
    }
    if (kind === "amig") {
      const calm = er(t, ws(76), ws(76) + 0.8);
      const pulse = 1 + (1 - calm) * 0.35 * Math.sin(t * 14) + calm * 0.1 * Math.sin(t * 3);
      add(<sprite key="am" material={calm < 0.5 ? S.red : S.soft} position={[-0.35, CY - 0.25, 0.4]} scale={[0.75 * pulse, 0.75 * pulse, 1]} />);
    }
    if (kind === "gosto") {
      const off = er(t, ws(106), ws(108) + 0.3);
      (M.gearMat as any).color.set(new THREE.Color("#f2bb56").lerp(new THREE.Color("#5f646c"), off));
      (M.gearMat as any).emissiveIntensity = 0.25 * (1 - off);
      add(<mesh key="bg" geometry={G.gearS} material={M.gearMat} position={[0, CY, 0.2]} rotation-z={t * lerp(1.6, 0.2, off)} />);
      add(<sprite key="bgg" material={S.glow} position={[0, CY, 0.3]} scale={[1.6 * (1 - off) + 0.01, 1.6 * (1 - off) + 0.01, 1]} />);
    }
    if (kind === "pior") {
      for (let i = 0; i < 5; i++) {
        const on = Math.sin(t * 9 + i * 2.1) > 0.3 ? 1 : 0.2;
        add(<sprite key={`rp${i}`} material={S.red} position={[(hash(i, 4) - 0.5) * 1.5, CY + (hash(i, 5) - 0.5) * 0.8, 0.3]} scale={[0.45 * on, 0.45 * on, 1]} />);
      }
      add(<sprite key="sp" material={S.glow} position={[-0.9, CY + 0.25, 0.3]} scale={[0.7, 0.7, 1]} />);
    }
  });
  // ---------- esfera grande do número de cada lei
  L.forEach((a, i) => {
    const k = vis(t, a, LBODY[i], 0.45, 0.3);
    if (k <= 0) return;
    add(<mesh key={`big${i}`} material={NUM[i]} position={[0, CY + 0.1, 0]} scale={0.62 * k} rotation-y={0.35 * Math.sin((t - a) * 2.2)}><sphereGeometry args={[1, 48, 32]} /></mesh>);
    add(<sprite key={`bigg${i}`} material={S.glow} position={[0, CY + 0.1, -0.2]} scale={[2.6 * k, 2.6 * k, 1]} />);
  });

  // chão (cenas com boneco)
  const FY = -1.95;
  const floorK = Math.max(vis(t, LBODY[0], ws(32)), vis(t, LBODY[2], ws(103)), vis(t, LBODY[4], T_END));
  if (floorK > 0) add(<mesh key="floor" material={M.floor} rotation-x={-Math.PI / 2} position={[0, FY, -1]} receiveShadow><planeGeometry args={[6, 4]} /></mesh>);

  // ---------- Lei 1a: boneco, mesa, caneca cai
  {
    const k = vis(t, LBODY[0], ws(32));
    if (k > 0) {
      const tFall = ws(26), tHead = ws(29);
      const fx = 0.45;
      const see = er(t, tFall - 0.55, tFall - 0.25);         // vê a caneca escorregando
      const reach = er(t, tFall - 0.4, tFall - 0.05) * (1 - er(t, tFall + 0.1, tFall + 0.3));
      const shock = er(t, tFall + 0.02, tFall + 0.18) * (1 - er(t, tHead - 0.1, tHead + 0.2));
      const head = er(t, tHead, tHead + 0.35);
      const breath = Math.sin(t * 2.4);
      let face = mixFace(FACE.neutro, FACE.preocupado, see);
      face = mixFace(face, FACE.susto, shock);
      face = mixFace(face, FACE.frustrado, head);
      const jump = shock > 0 && t < tFall + 0.45 ? hopYc((t - tFall) / 0.45, 0.09) : 0;
      let aR: [number, number, number] = [0.18 + 0.03 * breath, 0.05, 0.15];
      let aL: [number, number, number] = [0.18 + 0.03 * breath, 0.05, 0.15];
      aL = mixArm(aL, [1.15, 0.75, 0.2], reach);                       // tenta pegar a caneca
      aR = mixArm(aR, [1.5, 0.3, 1.2], shock); aL = mixArm(aL, [1.5, 0.3, 1.2], shock);   // susto
      aR = mixArm(aR, [2.75, 0, 1.55], head); aL = mixArm(aL, [2.75, 0, 1.55], head);     // mãos na cabeça
      const p: Pose = { ...POSE0, x: fx - 0.06 * reach, y: FY + 0.012 * breath + jump - 0.04 * head, s: 0.95 * k, rot: -0.25 - 0.25 * see * (1 - head),
        aR, aL, lean: 0.12 * reach - 0.12 * shock + 0.18 * head, tilt: 0.08 * reach,
        hy: -0.75 * see * (1 - head) + head * 0.3 * Math.sin((t - tHead) * 5.5), hp: 0.35 * see * (1 - shock) + 0.25 * shock - 0.1 * head, hr: 0.06 * breath * (1 - see),
        face: blinkAt(t, face, 1) };
      add(<Figure key="f1" p={p} mat={M.gold} FM={FM} blush={BL[0]} />);
      // mesa
      add(<group key="tab" position={[-0.45, FY, 0]} scale={k}>
        <mesh material={M.wood} position-y={0.9} castShadow receiveShadow><boxGeometry args={[1.2, 0.06, 0.6]} /></mesh>
        {[[-0.52, -0.22], [0.52, -0.22], [-0.52, 0.22], [0.52, 0.22]].map(([x, z], i) => <mesh key={i} material={M.wood} position={[x, 0.45, z]} castShadow><boxGeometry args={[0.05, 0.9, 0.05]} /></mesh>)}
      </group>);
      // caneca: escorrega da borda e cai, quebra
      const slide = er(t, tFall - 0.5, tFall);
      const fall = clamp01((t - tFall) / 0.42);
      const mx = lerp(-0.55, 0.05, slide) + fall * 0.18;
      const my = FY + 0.93 + 0.13 - 4.9 * Math.pow(fall * 0.42, 2) * 2.6;
      if (fall < 1) {
        add(<group key="mug" position={[mx, Math.max(my, FY + 0.13), 0.05]} rotation-z={-fall * 2.2} scale={k}>
          <mesh material={M.mug} castShadow><cylinderGeometry args={[0.1, 0.09, 0.24, 24]} /></mesh>
          <mesh material={M.coffee} position-y={0.1}><cylinderGeometry args={[0.085, 0.085, 0.02, 20]} /></mesh>
          <mesh material={M.mug} position={[0.12, 0, 0]}><torusGeometry args={[0.06, 0.018, 8, 16]} /></mesh>
        </group>);
      } else {
        const tb = t - tFall - 0.42;
        for (let i = 0; i < 7; i++) {
          const a = hash(i, 3) * Math.PI * 2, sp = 0.6 + hash(i, 4) * 0.9;
          const tt = Math.min(tb, 0.45);
          const x = 0.23 + Math.cos(a) * sp * tt, z = 0.05 + Math.sin(a) * sp * tt * 0.6;
          const y = FY + 0.03 + Math.max(0, 1.6 * tt - 4.9 * tt * tt * 1.4);
          add(<mesh key={`sh${i}`} material={M.mug} position={[x, y, z]} rotation={[i, i * 2, i * 3]} scale={k}><tetrahedronGeometry args={[0.04 + hash(i, 5) * 0.03, 0]} /></mesh>);
        }
        add(<mesh key="spill" material={M.coffee} rotation-x={-Math.PI / 2} position={[0.23, FY + 0.005, 0.05]} scale={[0.35 * er(t, tFall + 0.42, tFall + 1.2) + 0.01, 0.2 * er(t, tFall + 0.42, tFall + 1.2) + 0.01, 1]}><circleGeometry args={[1, 24]} /></mesh>);
        if (tb < 0.5) add(<sprite key="crash" material={S.soft} position={[0.23, FY + 0.15, 0.1]} scale={[0.9 * (1 - tb * 2), 0.9 * (1 - tb * 2), 1]} />);
      }
    }
  }
  // ---------- Lei 1b: moeda girando no pé (dúvida) e caindo (golpe) + batimento
  {
    const a = ws(32), b = L[1];
    const k = vis(t, a, b);
    if (k > 0) {
      const tg = ws(45);
      const down = er(t, tg - 0.05, tg + 0.25);
      const wob = (1 - down) * (0.18 * Math.sin(t * 7));
      const spin = (1 - down) * t * 6;
      const tilt = lerp(wob, -Math.PI / 2 + 0.02, down);
      const cy = lerp(CY + 0.05, -1.45, down);
      add(<group key="coin" position={[0, cy, 0.2]} scale={k} rotation-y={spin}>
        <group rotation-z={0} rotation-x={Math.PI / 2 + tilt}>
          <mesh material={coinM as any} castShadow><cylinderGeometry args={[0.62, 0.62, 0.09, 64]} /></mesh>
        </group>
      </group>);
      add(<sprite key="coing" material={S.glow} position={[0, cy, 0]} scale={[2.6 * k, 2.6 * k, 1]} />);
      if (t > tg && t < tg + 0.5) add(<sprite key="impact" material={S.spark} position={[0, -1.5, 0.4]} scale={[2.4 * (t - tg) * 2, 0.8 * (t - tg) * 2, 1]} />);
      // batimento
      const calm = er(t, tg + 0.1, tg + 0.9);
      (M.line as any).color.set(new THREE.Color("#ff3a2a").lerp(new THREE.Color("#ffc865"), calm));
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 120; i++) {
        const x = -1.25 + (i / 120) * 2.5;
        const ph = (x * 1.2 - t * lerp(2.6, 1.2, calm));
        const f = ph - Math.floor(ph);
        const amp = lerp(0.32, 0.18, calm) * (f > 0.45 && f < 0.5 ? Math.sin((f - 0.45) / 0.05 * Math.PI) * 2 - (f > 0.48 ? 2.6 : 0) : 0) + (1 - calm) * 0.03 * Math.sin(x * 40 + t * 30);
        pts.push(new THREE.Vector3(x, -2.05 + amp * 0.5, 0.4));
      }
      add(<mesh key="ecg" material={M.line} scale={[k, 1, 1]}><tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 240, 0.012, 5, false]} /></mesh>);
    }
  }
  // ---------- Lei 2a: papel com nó, caneta escreve, 50%
  {
    const a = LBODY[1], b = ws(63);
    const k = vis(t, a, b);
    if (k > 0) {
      const write = er(t, ws(52) + 0.2, ws(62) + 0.2);
      const half = er(t, ws(58), ws(62) + 0.3);
      add(<group key="paper" position={[0, CY - 0.05, 0]} rotation-z={0.04} scale={k}>
        <mesh material={M.paper} castShadow receiveShadow><planeGeometry args={[1.7, 2.15]} /></mesh>
        <mesh geometry={G.knotBig} material={M.red} position={[0, 0.5, 0.04]} scale={[lerp(1, 0.72, half), lerp(1, 0.6, half), 0.25]} rotation-z={t * 0.3} />
        {[0, 1, 2, 3, 4].map((i) => {
          const w = clamp01(write * 5 - i);
          if (w <= 0) return null;
          return <mesh key={i} material={M.ink} position={[-0.6 + 0.6 * w, -0.05 - i * 0.17, 0.02]}><boxGeometry args={[1.2 * w, 0.025, 0.01]} /></mesh>;
        })}
      </group>);
      // caneta dourada
      const li = Math.min(4, Math.floor(write * 5)), lw = write * 5 - li;
      if (write > 0 && write < 1) add(<group key="pen" position={[-0.6 + 1.2 * lw + 0.05, CY - 0.05 - 0.05 - li * 0.17 + 0.25, 0.25]} rotation-z={-0.6}>
        <mesh material={M.gold} position-y={0.25}><cylinderGeometry args={[0.035, 0.035, 0.5, 14]} /></mesh>
        <mesh material={M.gold} position-y={-0.03}><coneGeometry args={[0.035, 0.08, 14]} /></mesh>
      </group>);
      // anel de 50%
      if (half > 0) {
        add(<mesh key="rbg" material={M.ringBg} position={[0, CY + 0.45, 0.12]} scale={k}><torusGeometry args={[0.5, 0.03, 8, 64]} /></mesh>);
        add(<mesh key="ring" material={M.ring} position={[0, CY + 0.45, 0.14]} rotation-z={Math.PI / 2} scale={[-k, k, k]}><torusGeometry args={[0.5, 0.04, 8, 64, Math.PI * half + 0.001]} /></mesh>);
      }
    }
  }
  // ---------- Lei 2b: nuvem embaçada que entra em foco
  {
    const a = ws(63), b = ws(72);
    const k = vis(t, a, b);
    if (k > 0) {
      const focus = er(t, ws(71) - 0.1, ws(71) + 0.6);
      for (let i = 0; i < 26; i++) {
        const an = (i / 26) * Math.PI * 2;
        const jit = (1 - focus) * (0.35 + 0.25 * hash(i, 2));
        const x = Math.cos(an) * 0.62 + Math.sin(t * 2 + i) * jit, y = CY + Math.sin(an) * 0.42 + Math.cos(t * 1.7 + i * 2) * jit;
        add(<sprite key={`bl${i}`} material={S.red} position={[x, y, 0.2]} scale={[lerp(1.0, 0.3, focus) * k, lerp(1.0, 0.3, focus) * k, 1]} />);
      }
      if (focus > 0) add(<mesh key="crisp" material={M.red} position={[0, CY, 0.25]} rotation-x={0.35} scale={[k * 1.0, k, k]}><torusGeometry args={[0.62, 0.07 * focus, 16, 64]} /></mesh>);
    }
  }
  // ---------- Lei 3a: boneco empurra engrenagem que vira ouro; moedas
  {
    const a = LBODY[2], b = ws(96);
    const k = vis(t, a, b);
    if (k > 0) {
      const goldK = er(t, ws(88), ws(88) + 0.5);
      (M.gearMat as any).color.set(new THREE.Color("#8d939c").lerp(new THREE.Color("#f2bb56"), goldK));
      (M.gearMat as any).emissiveIntensity = 0.18 * goldK;
      const done = er(t, ws(88) + 0.25, ws(88) + 0.6);     // engrenagem virou ouro: para de empurrar
      const nod = t > ws(91) && t < ws(91) + 0.6 ? Math.sin(((t - ws(91)) / 0.6) * Math.PI * 2) * 0.25 : 0;
      const yay = er(t, ws(93) + 0.1, ws(93) + 0.4);
      const st = t * 4.2;
      const pushK = 1 - done;
      let face = mixFace(FACE.esforco, FACE.orgulho, done);
      face = mixFace(face, FACE.feliz, yay);
      const jump = yay > 0 && t < ws(93) + 0.75 ? hopYc((t - ws(93) - 0.25) / 0.45, 0.1) : 0;
      let aR: [number, number, number] = [0.1, 1.45 + 0.12 * Math.sin(st) * pushK, 0.15];
      let aL: [number, number, number] = [0.1, 1.45 - 0.12 * Math.sin(st) * pushK, 0.15];
      aR = mixArm(aR, [0.25, 0.15, 0.2], done); aL = mixArm(aL, [0.25, 0.15, 0.2], done);
      aR = mixArm(aR, [2.4, 0.3, 0.5], yay); aL = mixArm(aL, [2.4, 0.3, 0.5], yay);
      const p: Pose = { ...POSE0, x: -0.75 - 0.18 * done + 0.04 * Math.sin(st) * pushK, y: FY + jump, rot: lerp(Math.PI / 2 - 0.35, 0.35, done), s: 0.9 * k,
        lean: lerp(0.42 + 0.06 * Math.sin(st * 2), -0.06, done), aR, aL,
        legR: pushK * (0.45 * Math.sin(st) + 0.1), legL: pushK * (-0.45 * Math.sin(st) + 0.1),
        hy: lerp(-0.8, 0.25, done) + 0.35 * yay, hp: lerp(-0.25, -0.3, done) + nod + 0.25 * yay, hr: 0.05 * Math.sin(st) * pushK,
        face: blinkAt(t, face, 2) };
      add(<Figure key="f3" p={p} mat={M.gold} FM={FM} blush={BL[0]} />);
      add(<mesh key="gearA" geometry={G.gear} material={M.gearMat} position={[0.35, CY - 0.55, 0]} rotation-z={-t * 0.9} scale={k} castShadow />);
      const k2 = backOut((t - ws(91)) / 0.4);
      if (k2 > 0) add(<mesh key="gearB" geometry={G.gearS} material={M.gear2} position={[0.65, CY + 0.42, 0]} rotation-z={t * 1.55 + 0.2} scale={k2 * k} castShadow />);
      if (goldK > 0) add(<sprite key="gg" material={S.glow} position={[0.35, CY - 0.55, -0.2]} scale={[2.6 * goldK * k, 2.6 * goldK * k, 1]} />);
      // moedas caem e empilham
      for (let i = 0; i < 5; i++) {
        const tc = ws(93) + i * 0.13;
        if (t < tc) continue;
        const fk = clamp01((t - tc) / 0.35);
        const y = lerp(0.9, FY + 0.03 + i * 0.065, fk * fk);
        add(<mesh key={`c${i}`} material={coinM as any} position={[0.95 + (hash(i, 1) - 0.5) * 0.04, y, 0.45]} rotation-y={0.3} scale={k} castShadow><cylinderGeometry args={[0.16, 0.16, 0.055, 32]} /></mesh>);
      }
    }
  }
  // ---------- Lei 3b: correndo atrás da moeda
  {
    const a = ws(96), b = ws(103);
    const k = vis(t, a, b, 0.3, 0.3);
    if (k > 0) {
      const u = t - a;
      const coinX = -0.2 + u * 0.75;
      const fx = -1.35 + u * 0.7;
      const run = t * 12;
      const bob = Math.abs(Math.sin(run)) * 0.06;
      const face = mixFace(FACE.desesperado, { ...FACE.desesperado, open: 0.45 }, 0.5 + 0.5 * Math.sin(run * 0.5));
      const p: Pose = { ...POSE0, x: Math.min(fx, coinX - 0.75), y: FY + bob, rot: Math.PI / 2, lean: 0.38, s: 0.9 * k,
        aR: [0.15, 1.55 + 0.08 * Math.sin(run * 2), 0.05], aL: [0.12, -1.2 * Math.sin(run), 1.1], legR: 0.85 * Math.sin(run), legL: -0.85 * Math.sin(run),
        hy: -0.85, hp: -0.12, hr: 0.05 * Math.sin(run), face: blinkAt(t, face, 3) };
      add(<Figure key="f3b" p={p} mat={M.gold} FM={FM} blush={BL[0]} />);
      add(<group key="rc" position={[coinX, FY + 0.32 + Math.abs(Math.sin(u * 6)) * 0.08, 0.1]} scale={k}>
        <group rotation-z={-u * 6}><mesh material={coinM as any} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.3, 0.3, 0.06, 48]} /></mesh></group>
      </group>);
      add(<sprite key="rcg" material={S.glow} position={[coinX, FY + 0.32, 0]} scale={[1.2 * k, 1.2 * k, 1]} />);
    }
  }
  // ---------- Lei 4: relógio e a decisão "?"
  {
    const a = LBODY[3], b = ws(131);
    const k = vis(t, a, b);
    if (k > 0) {
      const rush = er(t, ws(125), ws(125) + 0.8);
      const anx = er(t, ws(130) - 0.2, ws(130) + 0.4);
      (M.clockFace as any).emissiveIntensity = 0.55 * anx;
      // ângulos integrados (velocidade cresce)
      const tm = t - a;
      const tr = Math.max(0, t - ws(125));
      const minA = tm * 0.5 + tr * tr * 2.2;
      const hourA = 0.9 + tm * 0.05 + tr * tr * 0.35;
      const shake = anx * 0.05 * Math.sin(t * 40);
      add(<group key="clock" position={[shake, CY + 0.2, 0]} scale={k}>
        <mesh material={M.clockFace}><circleGeometry args={[0.85, 64]} /></mesh>
        <mesh material={M.greyMetal}><torusGeometry args={[0.87, 0.06, 16, 64]} /></mesh>
        {Array.from({ length: 12 }, (_, i) => { const an = (i / 12) * Math.PI * 2; return <mesh key={i} material={M.gold} position={[Math.sin(an) * 0.7, Math.cos(an) * 0.7, 0.02]} rotation-z={-an}><boxGeometry args={[0.025, i % 3 ? 0.07 : 0.12, 0.02]} /></mesh>; })}
        <group rotation-z={-hourA}><mesh material={M.gold} position={[0, 0.2, 0.05]}><boxGeometry args={[0.05, 0.4, 0.02]} /></mesh></group>
        <group rotation-z={-minA}><mesh material={M.gold} position={[0, 0.3, 0.07]}><boxGeometry args={[0.035, 0.6, 0.02]} /></mesh></group>
        <mesh material={M.gold} position-z={0.09}><sphereGeometry args={[0.05, 16, 12]} /></mesh>
      </group>);
      if (anx > 0) add(<sprite key="cr" material={S.red} position={[0, CY + 0.2, -0.3]} scale={[3 * anx, 3 * anx, 1]} />);
      // cartão "?" pendurado, balança devagar; treme na ansiedade
      const sw = 0.12 * Math.sin(t * 1.6) + anx * 0.12 * Math.sin(t * 31);
      add(<group key="q" position={[0.6, CY - 0.55, 0.35]} rotation-z={sw - 0.15} scale={backOut((t - ws(119)) / 0.4) * k}>
        <mesh material={M.card} castShadow><boxGeometry args={[0.42, 0.52, 0.05]} /></mesh>
      </group>);
    }
  }
  // ---------- Lei 5: dois bonecos, balões, tensão; falar resolve
  {
    const a = LBODY[4], b = T_END + 0.2;
    const k = vis(t, a, b);
    if (k > 0) {
      const tension = er(t, ws(144), ws(144) + 0.5);
      const grow = er(t, ws(152), ws(158));
      const talk = er(t, ws(160), ws(160) + 0.6);
      const redK = grow * (1 - talk);
      (M.red as any).emissiveIntensity = 1.1;
      const tint = new THREE.Color("#f2bb56").lerp(new THREE.Color("#ff7a4a"), redK * 0.8);
      const tint2 = new THREE.Color("#9aa3b2").lerp(new THREE.Color("#d98a8a"), redK * 0.8);
      (M.gold as any).color.set(tint); (M.grey as any).color.set(tint2);
      const away = er(t, ws(144), ws(144) + 0.5) * (1 - er(t, ws(152), ws(152) + 0.5));   // incomodados, olham para longe
      const mad = grow * (1 - talk);                                                        // bravos, se encaram
      const turnIn = Math.max(mad, talk);
      const breath = Math.sin(t * 2.4);
      const tremble = mad * 0.02 * Math.sin(t * 38);
      let fA = mixFace(FACE.neutro, FACE.incomodado, away); fA = mixFace(fA, FACE.bravo, mad); fA = mixFace(fA, FACE.alivio, talk);
      let fB = mixFace(FACE.neutro, FACE.incomodado, away); fB = mixFace(fB, FACE.bravo, mad); fB = mixFace(fB, FACE.feliz, talk);
      if (talk > 0.3) fA = { ...fA, open: 0.15 + 0.3 * Math.abs(Math.sin((t - ws(160)) * 9)) * (t < ws(164) + 0.4 ? 1 : 0) };
      const akimbo: [number, number, number] = [0.65, 0.1, -1.9];
      const gest = talk * (0.5 + 0.5 * Math.sin((t - ws(160)) * 5));
      const shake = er(t, ws(163), ws(163) + 0.5);                       // aperto de mão no fim
      let aA: [number, number, number] = mixArm([0.18 + 0.03 * breath, 0.05, 0.15], akimbo, Math.max(away * 0.6, mad));
      let aA2: [number, number, number] = mixArm([0.18 + 0.03 * breath, 0.05, 0.15], akimbo, mad);
      aA = mixArm(aA, [0.35, 0.9 + 0.35 * gest, 0.5 - 0.3 * gest], talk * (1 - shake));
      aA = mixArm(aA, [0.15, 1.2, 0.05], shake); aA2 = mixArm(aA2, [0.15, 0.05, 0.1], talk);
      let aB: [number, number, number] = mixArm([0.18 + 0.03 * breath, 0.05, 0.15], akimbo, Math.max(away, mad));
      let aB2: [number, number, number] = mixArm([0.18 + 0.03 * breath, 0.05, 0.15], akimbo, Math.max(away, mad));
      aB = mixArm(aB, [0.15, 0.05, 0.1], talk); aB2 = mixArm(aB2, [0.15, 0.05, 0.1], talk);
      aB2 = mixArm(aB2, [0.15, 1.2, 0.05], shake);
      const nodB = talk > 0.5 && shake < 0.5 ? 0.18 * Math.sin((t - ws(160)) * 7) : 0;
      const pA: Pose = { ...POSE0, x: -0.62 + tremble + 0.12 * mad + 0.1 * shake, y: FY + 0.01 * breath, s: 0.95 * k, rot: 0.6 * turnIn - 0.2 * away,
        aR: aA, aL: aA2, lean: 0.14 * mad - 0.05 * away, tilt: 0.06 * away,
        hy: -0.7 * away + 0.15 * mad, hp: -0.15 * mad + 0.12 * away, hr: 0.1 * away, face: blinkAt(t, fA, 1) };
      const pB: Pose = { ...POSE0, x: 0.62 - tremble - 0.12 * mad - 0.1 * shake, y: FY + 0.01 * Math.sin(t * 2.4 + 1), s: 0.95 * k, rot: -0.6 * turnIn + 0.2 * away,
        aR: aB, aL: aB2, lean: 0.14 * mad - 0.05 * away, tilt: -0.06 * away,
        hy: 0.7 * away - 0.15 * mad, hp: -0.15 * mad + 0.12 * away + nodB, hr: -0.1 * away, face: blinkAt(t, fB, 2) };
      add(<Figure key="fa" p={pA} mat={M.gold} FM={FM} blush={BL[0]} />);
      add(<Figure key="fb" p={pB} mat={M.grey} FM={FM} blush={BL[1]} />);
      // raio de tensão
      const zz = (1 - talk) * tension;
      if (zz > 0.01) {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 8; i++) pts.push(new THREE.Vector3((i % 2 ? 0.12 : -0.12) * (1 + grow * 0.8) + Math.sin(t * 20 + i) * 0.02 * grow, FY + 0.4 + i * 0.16 * (1 + grow * 0.25), 0.2));
        (M.line as any).color.set("#ff3a2a");
        add(<mesh key="zz" material={M.line} scale={[zz, zz, 1]} position={[0, (1 - zz) * -1, 0]}><tubeGeometry args={[new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.05), 80, 0.025 + grow * 0.02, 5, false]} /></mesh>);
        if (grow > 0) add(<sprite key="zzg" material={S.red} position={[0, FY + 1.0, 0]} scale={[1.5 * grow, 2.6 * grow, 1]} />);
      }
      // balões
      [-1, 1].map((sd) => {
        const bx = sd * 0.62, by = FY + 2.3;
        const bk = backOut((t - ws(141) - (sd > 0 ? 0.15 : 0)) / 0.4) * k;
        if (bk <= 0) return;
        const shk = grow * (1 - talk) * 0.03 * Math.sin(t * 35 + sd);
        add(<group key={`bub${sd}`} position={[bx + shk, by, 0.3]} scale={bk}>
          <mesh geometry={G.bubbleEdge} material={talk > 0.5 ? M.textGold : M.bubbleEdge} position-z={-0.01} />
          <mesh geometry={G.bubble} material={M.bubble} />
          <mesh material={M.bubble} position={[-sd * 0.12, -0.36, 0]} rotation-z={Math.PI + sd * 0.3}><coneGeometry args={[0.06, 0.13, 3]} /></mesh>
          {talk < 1 && t > ws(148) && <mesh geometry={G.knots[sd > 0 ? 2 : 4]} material={M.red} position-z={0.05} scale={backOut((t - ws(148)) / 0.4) * (1 - talk) * (1 + grow * 0.25)} rotation={[t, t * 1.3, 0]} />}
          {talk > 0 && [0, 1, 2].map((i) => <mesh key={i} material={M.textGold} position={[-0.3 + 0.3 * clamp01(talk * 3 - i) , 0.14 - i * 0.14, 0.03]}><boxGeometry args={[0.6 * clamp01(talk * 3 - i) + 0.001, 0.045, 0.01]} /></mesh>)}
        </group>);
      });
      if (talk > 0) add(<sprite key="tg" material={S.glow} position={[0, FY + 1.3, -0.4]} scale={[3.5 * talk, 3.5 * talk, 1]} />);
    } else {
      (M.gold as any).color.set("#f2bb56"); (M.grey as any).color.set("#9aa3b2");
    }
  }
  // ---------- fechamento: pentágono de esferas ligadas
  {
    const k = vis(t, T_END, CARD_T + 0.2, 0.5, 0.3);
    if (k > 0) {
      for (let i = 0; i < 5; i++) {
        const p = pent(i, 0.95);
        const ap = backOut((t - T_END - i * 0.08) / 0.4) * k;
        add(<mesh key={`e${i}`} material={NUM[i]} position={p} scale={0.3 * ap}><sphereGeometry args={[1, 40, 28]} /></mesh>);
        add(<sprite key={`eg${i}`} material={S.glow} position={p} scale={[1.1 * ap, 1.1 * ap, 1]} />);
        const q = pent((i + 1) % 5, 0.95);
        const lk = er(t, T_END + 0.4 + i * 0.08, T_END + 0.7 + i * 0.08);
        if (lk > 0) {
          const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q);
          const dir = B.clone().sub(A); const len = dir.length() * lk;
          const c = A.clone().add(dir.clone().multiplyScalar(lk / 2));
          add(<mesh key={`el${i}`} material={M.ring} position={[c.x, c.y, -0.05]} rotation-z={Math.atan2(dir.y, dir.x) - Math.PI / 2}><cylinderGeometry args={[0.014, 0.014, len, 6]} /></mesh>);
        }
      }
    }
  }

  return (
    <>
      <ambientLight intensity={0.18} />
      <directionalLight position={[2.5, 4, 5]} intensity={1.6} color="#ffe2b0" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} />
      <pointLight position={[-2.5, 1.5, 2]} intensity={1.4} distance={8} color="#ffb24a" />
      <pointLight position={[2.5, -1, -2]} intensity={1.2} distance={8} color="#8fa6ff" />
      <points geometry={G.dust} material={M.dust} position-y={(t * 0.05) % 1} />
      {nodes}
    </>
  );
};

// ------------------------------------------------------------------ legenda
const GROUPS: [number, number][] = [[0, 9], [10, 17], [18, 20], [21, 28], [29, 31], [32, 45], [46, 48], [49, 51], [52, 62], [63, 67], [68, 71], [72, 78], [79, 81], [82, 84], [85, 91], [92, 95], [96, 102], [103, 113], [114, 116], [117, 124], [125, 130], [131, 137], [138, 140], [141, 151], [152, 158], [160, 164]];
const SHOW: Record<number, string> = { 5: "90%", 6: "", 18: "Um:", 19: "Lei de", 49: "Dois:", 50: "Lei de", 51: "Kidlin.", 75: "", 76: "acalma", 77: "a sua", 78: "amígdala,", 82: "Três:", 83: "Lei de", 114: "Quatro:", 115: "Lei de", 138: "Cinco:", 139: "Lei de", 159: "" };
const GOLD_IDX = new Set([5, 12, 20, 51, 84, 116, 140, 160, 161, 162, 163, 164]);
const KEY_W = /^(problemas|errado|dúvida|golpe|clareza|metade|embaçado|palavras|valor|inteligência|dinheiro|valioso|esperar|ansiedade|pior|ninguém|tensão)$/i;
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

// bolinhas de progresso das 5 leis
const Progresso: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, L[0] - 0.2, L[0] + 0.3) * (1 - er(t, T_END - 0.2, T_END + 0.2));
  if (k <= 0) return null;
  let cur = -1; L.forEach((a, i) => { if (t >= a) cur = i; });
  const x0 = 380, dx = 80;
  return (
    <div style={{ position: "absolute", top: 540, left: 0, width: 1080, height: 30, opacity: k }}>
      <div style={{ position: "absolute", left: x0, top: 13, width: dx * 4, height: 3, background: "rgba(244,241,234,.18)" }} />
      <div style={{ position: "absolute", left: x0, top: 13, width: dx * Math.max(0, cur + er(t, L[Math.max(cur, 0)], L[Math.max(cur, 0)] + 0.5) - 1) + 0.001, height: 3, background: GOLD }} />
      {L.map((a, i) => {
        const on = i <= cur, now = i === cur;
        const sz = now ? 20 : 12;
        return <div key={i} style={{ position: "absolute", left: x0 + dx * i - sz / 2, top: 15 - sz / 2, width: sz, height: sz, borderRadius: sz, background: on ? GOLD : "rgba(244,241,234,.35)", boxShadow: now ? "0 0 18px rgba(232,176,75,.9)" : "none" }} />;
      })}
    </div>
  );
};

const Rotulo: React.FC<{ x: number; y: number; k: number; text: string; color: string; size?: number }> = ({ x, y, k, text, color, size = 34 }) => {
  if (k <= 0) return null;
  return <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-50%) scale(${0.7 + 0.3 * k})`, opacity: clamp01(k), fontFamily: BARLOW, fontWeight: 700, fontSize: size, color, letterSpacing: 1, padding: size > 60 ? 0 : "4px 14px", borderRadius: 10, background: size > 60 ? "none" : "rgba(10,10,14,.7)", border: size > 60 ? "none" : `2px solid ${color}`, textShadow: size > 60 ? "0 0 30px rgba(232,176,75,.8), 0 4px 16px rgba(0,0,0,.8)" : "none" }}>{text}</div>;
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

export const CincoLeis: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const cam = makeCam(t);
  const fadeIn = 1 - er(t, 0, 0.4);
  const [ecgX, ecgY] = toScreen(cam, -0.95, -1.75, 0.4);
  const [pX, pY] = toScreen(cam, 0.72, CY + 0.95, 0.14);
  const [amX, amY] = toScreen(cam, -0.35, CY - 0.75, 0.4);
  const [cX, cY] = toScreen(cam, 0, CY, 0.3);
  const calm = er(t, ws(45) + 0.1, ws(45) + 0.9);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <ThreeCanvas width={width} height={height} camera={{ fov: FOV, position: [0, 0, 9] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <World t={t} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 58%, rgba(0,0,0,0) 40%, rgba(0,0,0,.65) 100%)" }} />
      <Rotulo x={cX} y={cY} k={vis(t, ws(5), T_BRAIN0, 0.35, 0.3)} text="90%" color={GOLD} size={150} />
      <Rotulo x={ecgX} y={ecgY} k={vis(t, ws(34), L[1])} text={calm > 0.5 ? "calma" : "estresse"} color={calm > 0.5 ? GOLD : RED} />
      <Rotulo x={pX} y={pY} k={vis(t, ws(58) + 0.2, ws(63))} text="50%" color={GOLD} size={64} />
      <Rotulo x={amX} y={amY} k={vis(t, ws(78), L[2])} text="amígdala" color={er(t, ws(76), ws(76) + 0.8) > 0.5 ? GOLD : RED} />
      <Legenda t={t} />
      <Progresso t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 500, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: fadeIn }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
    </AbsoluteFill>
  );
};
