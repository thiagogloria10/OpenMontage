import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// "A subida": a Disciplina (dourada) sobe uma escada sem fim; a Distração vai na frente jogando
// tentações no caminho (festa, próximo episódio, celular, redes sociais, fast food, Medo e Dúvida,
// apostas, bebida, cama). Ela derruba uma por uma, derruba a Distração e chega no topo iluminado.
export const FPS = 30;
const D = "subida_disciplina";
const BG = "#07090f";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BARLOW = "'Barlow Condensed', sans-serif";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const spring = (t: number, a: number, dur = 0.5) => { const x = (t - a) / dur; if (x <= 0) return 0; if (x >= 1) return 1; return 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
const bump = (t: number, a: number, up: number, down: number) => (t < a - up || t > a + down ? 0 : t < a ? ease((t - (a - up)) / up) : 1 - ease((t - a) / down));

// ------------------------------------------------------------------ escada
const RUN = 0.36, RISE = 0.24;
let TOP = 999;                                    // primeiro degrau da plataforma do topo (definido no roteiro)
const stairX = (i: number) => (i + 0.5) * RUN;
const stairY = (i: number) => Math.min(i, TOP) * RISE;

// ------------------------------------------------------------------ andar por passos (pé sempre num degrau)
type WS = { t0: number; t1: number; f: number; from: number; to: number };
class Walker {
  feet: number[]; start: number[]; steps: WS[] = []; nxt = 0;
  constructor(a: number, b: number) { this.feet = [a, b]; this.start = [a, b]; }
  step(t0: number, dur: number, to: number, f = this.nxt) {
    if (to === this.feet[f]) { this.nxt = 1 - f; return t0; }
    this.steps.push({ t0, t1: t0 + dur, f, from: this.feet[f], to }); this.feet[f] = to; this.nxt = 1 - f; return t0 + dur;
  }
  front() { return Math.max(...this.feet); }
  back() { return this.feet[0] <= this.feet[1] ? 0 : 1; }
  climb(t0: number, n: number, dur: number) { let t = t0; for (let i = 0; i < n; i++) t = this.step(t, dur, this.front() + 1, this.back()); return t; }
  close(t0: number, dur: number) { return this.step(t0, dur, this.front(), this.back()); }
  foot(f: number, t: number) {
    let a = this.start[f], b = a, u = 1;
    for (const s of this.steps) {
      if (s.f !== f) continue;
      if (t >= s.t1) { a = b = s.to; continue; }
      if (t > s.t0) { a = s.from; b = s.to; u = (t - s.t0) / (s.t1 - s.t0); }
      break;
    }
    const k = u * u * (3 - 2 * u);
    const up = b >= a;
    return {
      x: lerp(stairX(a), stairX(b), k),
      y: lerp(stairY(a), stairY(b), up ? ease(Math.min(1, u * 1.7)) : ease(Math.max(0, u * 1.7 - 0.7))) + Math.sin(Math.PI * u) * 0.09 * (a !== b ? 1 : 0),
      moving: u < 1 && a !== b,
    };
  }
}

// ------------------------------------------------------------------ roteiro
const DW = new Walker(2, 2);
const EV: Record<string, number> = {};      // momento do empurrão
const AT: Record<string, number> = {};      // degrau onde fica o objeto
const SP: Record<string, number> = {};      // quando o objeto aparece
let T = 0.5;
const obstacle = (name: string, n: number, spawnLead = 1.3) => {
  const t0 = T;
  T = DW.climb(T, n, 0.4); T = DW.close(T, 0.3);
  AT[name] = DW.front() + 2; EV[name] = T + 0.25; SP[name] = Math.max(0.2, Math.min(EV[name] - spawnLead, t0 + 0.2)); T += 0.75;
};
obstacle("festa", 4);
obstacle("tv", 4);
obstacle("celular", 4, 1.4);
// redes sociais: sobe devagar afastando os ícones
const SOC_T = T; T = DW.climb(T, 3, 0.55);
const SWATS = [SOC_T + 0.35, SOC_T + 0.95, SOC_T + 1.5];
T = DW.climb(T, 2, 0.4);
// Medo (na frente) e Dúvida (atrás) agarram; ele empurra os dois
T = DW.climb(T, 3, 0.4); T = DW.close(T, 0.3);
const F_FEAR = DW.front();
const FEAR_T = T - 0.2, GRAB_T = T + 1.5, MEDO_KO = T + 3.0, DUV_KO = T + 3.8;
T += 4.3;
// final: a Distração vira e bloqueia; ele empurra e ela rola escada abaixo
T = DW.climb(T, 6, 0.4); T = DW.close(T, 0.3);
const F_FINAL = DW.front();
const FINAL_KO = T + 0.55;
T += 1.0;
TOP = F_FINAL + 6;
T = DW.climb(T, TOP - DW.front() - 1, 0.4);
T = DW.climb(T, 3, 0.42); T = DW.close(T, 0.35);
const T_TOP = T;
const TXT1 = T_TOP + 0.9, TXT2 = T_TOP + 2.0;
export const TOTAL = Math.ceil(TXT2 + 3.5);

// Distração: anda sempre 7 degraus na frente; no fim vira e espera
const XW = new Walker(9, 9);
const X_STOP = FINAL_KO - 2.7;
for (const s of DW.steps) if (s.t0 < X_STOP - 0.5) XW.step(s.t0 + 0.1, s.t1 - s.t0, Math.min(s.to + 7, F_FINAL + 7), s.f);
const X_TURN = X_STOP;
{ let t = X_TURN + 0.35; while (XW.front() > F_FINAL + 2) { const f = XW.feet[0] >= XW.feet[1] ? 0 : 1; t = XW.step(t, 0.36, Math.max(F_FINAL + 2, Math.min(...XW.feet) - 1), f); } XW.step(t, 0.3, F_FINAL + 2, XW.feet[0] > XW.feet[1] ? 0 : 1); }
const THROWS = ["festa", "tv", "celular"].map((k) => SP[k] - 0.15).concat([SOC_T - 0.2, FEAR_T - 0.3]);

// ------------------------------------------------------------------ texturas
const glowTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.5)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};
const stoneTex = (seed: number, base: string, n = 2200) => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) {
    const v = Math.floor(hash(i, seed) * 60) - 30;
    x.fillStyle = `rgba(${128 + v},${124 + v},${120 + v},${0.08 + hash(i, seed + 1) * 0.12})`;
    x.beginPath(); x.arc(hash(i, seed + 3) * 256, hash(i, seed + 4) * 256, 1 + hash(i, seed + 2) * 5, 0, Math.PI * 2); x.fill();
  }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};
const canvasTex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  return tx;
};
const labelTex = (s: string, color: string) => canvasTex(512, 128, (x) => {
  x.font = `700 84px ${BARLOW}`; x.textAlign = "center"; x.textBaseline = "middle";
  x.shadowColor = "rgba(0,0,0,.85)"; x.shadowBlur = 16; x.fillStyle = color; x.fillText(s, 256, 66);
});

// ------------------------------------------------------------------ boneco (IK até o pé)
const L1 = 0.37, L2 = 0.37, ANK = 0.065;
type Arm = { sw: number; fore: number };
// rosto: brow > 0 = sobrancelha em V (bravo/malvado), < 0 = preocupado; smile -1..1; open 0..1 (boca aberta); eye 0..1 (olho aberto)
type Face = { brow: number; browUp: number; smile: number; open: number; eye: number; evil?: boolean };
const FACE = {
  firme: { brow: 0.25, browUp: 0, smile: 0.15, open: 0, eye: 1 },
  forca: { brow: 0.55, browUp: -0.008, smile: -0.2, open: 0.55, eye: 0.75 },
  aperto: { brow: -0.45, browUp: 0.01, smile: -0.5, open: 0.6, eye: 0.85 },
  bravo: { brow: 0.5, browUp: -0.005, smile: -0.7, open: 0, eye: 0.9 },
  feliz: { brow: -0.15, browUp: 0.012, smile: 1, open: 0.35, eye: 0.55 },
  sonso: { brow: -0.1, browUp: 0.012, smile: 0.75, open: 0, eye: 0.8 },
  susto: { brow: -0.5, browUp: 0.02, smile: 0, open: 0.9, eye: 1.25 },
  malvado: { brow: 0.75, browUp: -0.01, smile: 1, open: 0.25, eye: 0.7, evil: true },
} as const;
const mixFace = (a: Face, b: Face, k: number): Face => ({ brow: lerp(a.brow, b.brow, k), browUp: lerp(a.browUp, b.browUp, k), smile: lerp(a.smile, b.smile, k), open: lerp(a.open, b.open, k), eye: lerp(a.eye, b.eye, k), evil: k < 0.5 ? a.evil : b.evil });
type Body = { hip: [number, number]; feet: { x: number; y: number }[]; facing: number; lean: number; look: number; arms: [Arm, Arm]; turn?: number; face: Face };
const FaceMesh: React.FC<{ f: Face; side: number; M: any }> = ({ f, side, M }) => {
  const eyeM = f.evil ? M.eyeEvil : M.eye;
  const arc = 2.2;
  const sm = Math.abs(f.smile);
  return (
    <group rotation-y={-0.85 * side}>
      {[1, -1].map((z) => (
        <group key={z}>
          <mesh material={eyeM} position={[0.182, 0.035, 0.068 * z]} scale={[0.4, Math.max(0.12, f.eye) * (f.evil ? 1.35 : 1), f.evil ? 1.35 : 1]}><sphereGeometry args={[0.03, 16, 10]} /></mesh>
          <mesh material={M.eye} position={[0.19, 0.098 + f.browUp, 0.07 * z]} rotation-x={-f.brow * z}><boxGeometry args={[0.012, 0.016, 0.062]} /></mesh>
        </group>
      ))}
      <group position={[0.178, -0.075 + (f.smile > 0 ? 0.012 : -0.01) * sm, 0]} rotation-y={Math.PI / 2}>
        {f.open > 0.08 ? (
          <mesh material={M.mouth} scale={[1 + sm * 0.5, f.open, 0.35]}><sphereGeometry args={[0.04, 16, 10]} /></mesh>
        ) : (
          <mesh material={M.eye} rotation-z={f.smile >= 0 ? -Math.PI / 2 - arc / 2 : Math.PI / 2 - arc / 2} scale={[1, Math.max(0.25, sm), 1]}><torusGeometry args={[0.05, 0.009, 6, 20, arc]} /></mesh>
        )}
      </group>
    </group>
  );
};
const pose = (w: Walker, t: number, facing = 1): Body => {
  const feet = [w.foot(0, t), w.foot(1, t)];
  const hx = (feet[0].x + feet[1].x) / 2 + 0.02 * facing;
  let hy = 99;
  for (const f of feet) { const dx = Math.min(0.7, Math.abs(f.x - hx)); hy = Math.min(hy, f.y + ANK + Math.sqrt((L1 + L2 - 0.03) ** 2 - dx * dx)); }
  return { hip: [hx, hy], feet, facing, lean: 0, look: 0, arms: [{ sw: 0, fore: 0.3 }, { sw: 0, fore: 0.3 }], face: { ...FACE.firme } };
};
const walkArms = (b: Body, k: number) => {
  b.arms = [0, 1].map((s) => ({ sw: -k * ((b.feet[s].x - b.hip[0]) * b.facing) / 0.3, fore: 0.3 + 0.15 * k })) as [Arm, Arm];
};
const Figure: React.FC<{ b: Body; mat: THREE.Material; G: any; M: any }> = ({ b, mat, G, M }) => {
  const [hx, hy] = b.hip;
  const legs = b.feet.map((f, i) => {
    const dx = (f.x - hx) * b.facing, dy = f.y + ANK - hy;
    const d = Math.min(L1 + L2 - 0.001, Math.hypot(dx, dy));
    const th = Math.atan2(dx, -dy);
    const al = Math.acos(Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    return { a: th + al, b: 2 * al, fx: dx, fy: dy, z: i === 0 ? 0.1 : -0.1 };
  });
  return (
    <group position={[hx, hy, 0.1]} rotation-y={b.turn ?? (b.facing > 0 ? 0 : Math.PI)}>
      {legs.map((l, i) => (
        <group key={i}>
          <group position={[0, 0, l.z]} rotation-z={l.a}>
            <mesh geometry={G.limb} material={mat} position={[0, -0.19, 0]} castShadow />
            <group position={[0, -L1, 0]} rotation-z={-l.b}>
              <mesh geometry={G.limb} material={mat} position={[0, -0.19, 0]} castShadow />
            </group>
          </group>
          <mesh geometry={G.foot} material={mat} position={[l.fx + 0.05, l.fy, l.z]} castShadow />
        </group>
      ))}
      <group rotation-z={-b.lean}>
        <mesh geometry={G.torso} material={mat} position={[0, 0.3, 0]} castShadow />
        {b.arms.map((a, side) => (
          <group key={side} position={[0, 0.55, side ? -0.15 : 0.15]} rotation-z={a.sw}>
            <mesh geometry={G.arm} material={mat} position={[0, -0.16, 0]} castShadow />
            <group position={[0, -0.31, 0]} rotation-z={a.fore}>
              <mesh geometry={G.arm} material={mat} position={[0, -0.14, 0]} castShadow />
            </group>
          </group>
        ))}
        <group position={[0.02 + b.look * 0.08, 0.86 - Math.max(0, b.look) * 0.04, 0]} rotation-z={-b.look * 0.35}>
          <mesh geometry={G.head} material={mat} castShadow />
          <FaceMesh f={b.face} side={b.facing} M={M} />
        </group>
      </group>
    </group>
  );
};
// empurrado: voa para frente da escada e cai girando
const knock = (t: number, t0: number, v: [number, number, number], spin: number) => {
  const s = Math.max(0, t - t0);
  return { dx: v[0] * s, dy: v[1] * s - 4.9 * s * s, dz: v[2] * s, rot: spin * s, op: 1 - clamp01((s - 0.9) / 0.6), on: t >= t0 };
};
const Knocked: React.FC<{ k: ReturnType<typeof knock>; pivot: [number, number, number]; tip?: boolean; side?: boolean; children: React.ReactNode }> = ({ k, pivot, tip, side, children }) => (
  k.op <= 0.01 ? null : (
    <group position={[pivot[0] + k.dx, pivot[1] + k.dy, pivot[2] + k.dz]} rotation={side ? [k.rot, 0, 0] : tip ? [0, 0, k.rot] : [k.rot * 0.4, k.rot * 0.2, k.rot]}>
      <group position={[-pivot[0], -pivot[1], -pivot[2]]}>{children}</group>
    </group>
  )
);

// ------------------------------------------------------------------ mundo
const World: React.FC<{ t: number }> = ({ t }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 12, 26);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const st = stoneTex(2, "#5c5652"), tr = stoneTex(5, "#b9b0a6", 1200), wl = stoneTex(9, "#1b1d26", 3000);
    st.repeat.set(0.5, 4); wl.repeat.set(8, 6);
    const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
    const M = {
      stair: new THREE.MeshStandardMaterial({ map: st, roughness: 0.95, color: "#8a8178", envMapIntensity: 0.2 }),
      tread: new THREE.MeshStandardMaterial({ map: tr, roughness: 0.75, color: "#d8cfc4", envMapIntensity: 0.35 }),
      wall: new THREE.MeshStandardMaterial({ map: wl, roughness: 1, color: "#3a3d4c" }),
      gold: phys({ color: "#f2bb56", metalness: 0.75, roughness: 0.28, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.16, envMapIntensity: 1.0 }),
      cold: phys({ color: "#5f6b82", metalness: 0.2, roughness: 0.45, clearcoat: 0.6, emissive: "#1d2a4a", emissiveIntensity: 0.35, envMapIntensity: 0.8 }),
      wood: new THREE.MeshStandardMaterial({ color: "#6b4329", roughness: 0.7 }),
      dark: phys({ color: "#16181f", roughness: 0.35, metalness: 0.4, clearcoat: 1 }),
      red: phys({ color: "#c41e2e", roughness: 0.3, metalness: 0.2, clearcoat: 1 }),
      chrome: phys({ color: "#d9dde4", metalness: 1, roughness: 0.15 }),
      white: new THREE.MeshStandardMaterial({ color: "#eeeae4", roughness: 0.8 }),
      blue: new THREE.MeshStandardMaterial({ color: "#2f4f8f", roughness: 0.85 }),
      bun: new THREE.MeshStandardMaterial({ color: "#d39445", roughness: 0.6 }),
      patty: new THREE.MeshStandardMaterial({ color: "#4a2a1a", roughness: 0.8 }),
      lettuce: new THREE.MeshStandardMaterial({ color: "#5aa83a", roughness: 0.7 }),
      cheese: new THREE.MeshStandardMaterial({ color: "#f2c230", roughness: 0.5 }),
      glassG: phys({ color: "#2f7a3a", roughness: 0.1, metalness: 0, transmission: 0.3, clearcoat: 1 }),
      glassB: phys({ color: "#7a4a1e", roughness: 0.1, metalness: 0, transmission: 0.3, clearcoat: 1 }),
      party: new THREE.MeshBasicMaterial({ color: "#a34dff", transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
      eye: new THREE.MeshStandardMaterial({ color: "#1a1008", roughness: 0.4 }),
      eyeEvil: new THREE.MeshStandardMaterial({ color: "#ff2a2a", emissive: "#ff1a1a", emissiveIntensity: 2.2 }),
      mouth: new THREE.MeshStandardMaterial({ color: "#2a0d0d", roughness: 0.6 }),
      silh: new THREE.MeshBasicMaterial({ color: "#120a1c" }),
      platform: new THREE.MeshStandardMaterial({ map: tr, roughness: 0.6, color: "#efe6da", emissive: "#ffd58a", emissiveIntensity: 0 }),
      beam: new THREE.MeshBasicMaterial({ color: "#ffe2a8", transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }),
    };
    const tvScreen = canvasTex(512, 300, (x) => {
      const g = x.createLinearGradient(0, 0, 512, 300); g.addColorStop(0, "#1c2340"); g.addColorStop(1, "#3b2a5a");
      x.fillStyle = g; x.fillRect(0, 0, 512, 300);
      x.font = `700 58px ${BARLOW}`; x.fillStyle = "#fff"; x.textAlign = "center"; x.fillText("PRÓXIMO EPISÓDIO", 256, 110);
      x.beginPath(); x.arc(256, 195, 46, 0, Math.PI * 2); x.fillStyle = "rgba(255,255,255,.9)"; x.fill();
      x.beginPath(); x.moveTo(240, 172); x.lineTo(240, 218); x.lineTo(280, 195); x.closePath(); x.fillStyle = "#2a2a3a"; x.fill();
      x.fillStyle = "#e33"; x.fillRect(30, 270, 330, 10); x.fillStyle = "rgba(255,255,255,.3)"; x.fillRect(360, 270, 122, 10);
    });
    const phoneScreen = canvasTex(256, 512, (x) => {
      const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#5b2bd6"); g.addColorStop(1, "#d6336c");
      x.fillStyle = g; x.fillRect(0, 0, 256, 512);
      const cols = ["#ff4d6d", "#ffd23f", "#3ec1ff", "#7cff6b", "#ff8c42", "#c77dff", "#ffffff", "#ff006e"];
      for (let i = 0; i < 16; i++) { x.fillStyle = cols[i % 8]; const cx = 34 + (i % 4) * 56, cy = 70 + Math.floor(i / 4) * 70; x.beginPath(); x.roundRect(cx, cy, 44, 44, 11); x.fill(); }
      x.fillStyle = "#ff3355"; x.beginPath(); x.arc(205, 75, 14, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#fff"; x.font = "700 18px sans-serif"; x.textAlign = "center"; x.fillText("99", 205, 81);
    });
    const slotScreen = canvasTex(256, 128, (x) => {
      x.fillStyle = "#fff6d6"; x.fillRect(0, 0, 256, 128);
      x.font = `700 92px ${BARLOW}`; x.fillStyle = "#d1121f"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("7 7 7", 128, 68);
    });
    const icon = (draw: (x: CanvasRenderingContext2D) => void) => canvasTex(128, 128, draw);
    const ICONS = [
      icon((x) => { x.fillStyle = "#ff2e55"; x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(64, 96); x.bezierCurveTo(20, 66, 30, 30, 64, 48); x.bezierCurveTo(98, 30, 108, 66, 64, 96); x.fill(); }),
      icon((x) => { x.fillStyle = "#ff2e55"; x.beginPath(); x.roundRect(8, 24, 112, 80, 30); x.fill(); x.fillStyle = "#fff"; x.font = "700 52px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("+99", 64, 66); }),
      icon((x) => { x.fillStyle = "#3e8bff"; x.beginPath(); x.arc(64, 64, 58, 0, Math.PI * 2); x.fill(); x.fillStyle = "#fff"; x.beginPath(); x.moveTo(40, 82); x.quadraticCurveTo(44, 36, 64, 34); x.quadraticCurveTo(84, 36, 88, 82); x.closePath(); x.fill(); x.beginPath(); x.arc(64, 90, 8, 0, Math.PI * 2); x.fill(); }),
      icon((x) => { x.fillStyle = "#b14dff"; x.beginPath(); x.roundRect(10, 10, 108, 108, 30); x.fill(); x.strokeStyle = "#fff"; x.lineWidth = 9; x.beginPath(); x.roundRect(34, 34, 60, 60, 18); x.stroke(); x.beginPath(); x.arc(64, 64, 15, 0, Math.PI * 2); x.stroke(); }),
    ];
    const LB = {
      dis: labelTex("DISCIPLINA", "#f6d690"), dst: labelTex("DISTRAÇÃO", "#c9d2e6"), medo: labelTex("MEDO", "#c9d2e6"), duv: labelTex("DÚVIDA", "#c9d2e6"),
    };
    const glow = glowTex();
    const sp = (color: string, op = 1, map: THREE.Texture = glow, add = true) => new THREE.SpriteMaterial({ map, color, transparent: true, opacity: op, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false });
    const S = {
      gold: sp("#ff9a2a", 0.28), puff: sp("#8a93a8", 0.5, glow, false), spark: sp("#ffd27a", 1), party: [sp("#ff3df2", 0.9), sp("#3de1ff", 0.9), sp("#ffe83d", 0.9)],
      phone: sp("#c060ff", 0.5), slot: sp("#ff4040", 0.4), top: sp("#ffd58a", 0.9), dust: sp("#c8b8a0", 0.5),
      icons: ICONS.map((m) => sp("#ffffff", 1, m, false)),
      lb: Object.fromEntries(Object.entries(LB).map(([k, m]) => [k, new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false, depthTest: false })])) as Record<string, THREE.SpriteMaterial>,
    };
    const G = {
      limb: new THREE.CapsuleGeometry(0.075, 0.26, 6, 12), arm: new THREE.CapsuleGeometry(0.06, 0.2, 6, 12),
      foot: new THREE.CapsuleGeometry(0.06, 0.1, 6, 12).rotateZ(Math.PI / 2), torso: new THREE.CapsuleGeometry(0.15, 0.36, 8, 16),
      head: new THREE.SphereGeometry(0.2, 32, 20),
      stair: new THREE.BoxGeometry(RUN, 9, 2.4), tread: new THREE.BoxGeometry(RUN + 0.02, 0.035, 2.42),
    };
    const partyRoom = canvasTex(256, 512, (x) => {
      const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#1a0630"); g.addColorStop(0.6, "#3a0b55"); g.addColorStop(1, "#ff3df2");
      x.fillStyle = g; x.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 26; i++) { x.fillStyle = ["#ff3df2", "#3de1ff", "#ffe83d", "#ffffff"][i % 4]; x.globalAlpha = 0.7; x.beginPath(); x.arc(hash(i, 1) * 256, hash(i, 2) * 300, 2 + hash(i, 3) * 4, 0, Math.PI * 2); x.fill(); }
      x.globalAlpha = 1; x.fillStyle = "#0b0412";
      for (let i = 0; i < 7; i++) { const cx = 18 + i * 37, h = 120 + hash(i, 5) * 50; x.beginPath(); x.arc(cx, 512 - h - 14, 15, 0, Math.PI * 2); x.fill(); x.fillRect(cx - 14, 512 - h, 28, h); x.save(); x.translate(cx, 512 - h + 10); x.rotate(-0.6 - hash(i, 6)); x.fillRect(-4, -60, 8, 60); x.restore(); }
    });
    const MT = { party: new THREE.MeshBasicMaterial({ map: partyRoom }), tv: new THREE.MeshBasicMaterial({ map: tvScreen }), phone: new THREE.MeshBasicMaterial({ map: phoneScreen }), slot: new THREE.MeshBasicMaterial({ map: slotScreen }) };
    const tgt = new THREE.Object3D(); scene.add(tgt);
    return { M, S, G, MT, tgt };
  }, []);
  const { M, S, G, MT, tgt } = R;

  // ----- Disciplina
  const db = pose(DW, t, 1);
  const dMove = DW.foot(0, t).moving || DW.foot(1, t).moving ? 1 : 0;
  walkArms(db, 0.45 * dMove);
  db.lean = 0.1 + 0.05 * dMove;
  let pushK = 0;
  for (const k of Object.keys(EV)) pushK = Math.max(pushK, bump(t, EV[k], 0.28, 0.45));
  pushK = Math.max(pushK, bump(t, FINAL_KO, 0.3, 0.5), bump(t, MEDO_KO, 0.28, 0.45));
  const swK = Math.max(...SWATS.map((s) => bump(t, s, 0.15, 0.25)));
  const swSide = SWATS.reduce((a, s, i) => (Math.abs(t - s) < 0.3 ? i % 2 : a), 0);
  const grab = t > GRAB_T && t < MEDO_KO ? er(t, GRAB_T, GRAB_T + 0.3) : 0;
  const elbow = bump(t, DUV_KO, 0.25, 0.4);
  const win = er(t, T_TOP + 0.1, T_TOP + 0.6);
  db.arms = db.arms.map((a, i) => ({
    sw: lerp(lerp(lerp(lerp(a.sw, 1.45, pushK), i === swSide ? 2.2 : a.sw, swK), 1.1, grab * (1 - pushK)) - elbow * 1.2, 2.75 + Math.sin(t * 6 + i) * 0.08, win),
    fore: lerp(lerp(lerp(a.fore, 0.1, pushK), 0.4, swK) + grab * 0.5 + elbow * 1.6, 0.25, win),
  })) as [Arm, Arm];
  const struggle = grab * Math.sin(t * 9) * 0.06;
  db.lean += pushK * 0.18 + struggle - elbow * 0.12 - win * 0.14;
  db.hip = [db.hip[0] + struggle * 0.4, db.hip[1] + win * Math.abs(Math.sin((t - T_TOP) * 5)) * 0.05 * (t < T_TOP + 1.8 ? 1 : 0)];
  // rosto da Disciplina
  {
    let f: Face = { ...FACE.firme };
    const proud = Math.max(...[...Object.values(EV), MEDO_KO, DUV_KO, FINAL_KO].map((e) => bump(t, e + 0.75, 0.2, 0.5)));
    f = mixFace(f, { brow: 0.1, browUp: 0.004, smile: 0.75, open: 0, eye: 0.9 }, proud);
    f = mixFace(f, FACE.bravo, er(t, SOC_T - 0.3, SOC_T) * (1 - er(t, SWATS[2] + 0.2, SWATS[2] + 0.5)));
    f = mixFace(f, FACE.susto, er(t, FEAR_T + 0.1, FEAR_T + 0.35) * (1 - er(t, GRAB_T, GRAB_T + 0.2)));
    f = mixFace(f, FACE.aperto, grab * (1 - pushK));
    f = mixFace(f, FACE.forca, Math.max(pushK, elbow, swK * 0.7));
    f = mixFace(f, FACE.feliz, er(t, T_TOP - 0.6, T_TOP));
    db.face = f;
  }

  // ----- Distração
  const xturn = er(t, X_TURN, X_TURN + 0.35);
  const xb = pose(XW, t, xturn > 0.5 ? -1 : 1);
  xb.turn = xturn * Math.PI;
  { const back = 0.16 * er(t, X_TURN, X_TURN + 1.2); xb.feet = xb.feet.map((f) => ({ ...f, x: f.x + back })); xb.hip = [xb.hip[0] + back, xb.hip[1]]; }
  const xMove = XW.foot(0, t).moving || XW.foot(1, t).moving ? 1 : 0;
  walkArms(xb, 0.4 * xMove);
  let throwK = 0; for (const s of THROWS) throwK = Math.max(throwK, bump(t, s, 0.25, 0.4));
  xb.arms[0] = { sw: lerp(xb.arms[0].sw, 2.6, throwK), fore: lerp(xb.arms[0].fore, 0.2, throwK) };
  // raiva depois de cada tentação que falha: braços duros pra baixo, pisa forte
  const fails = [...Object.values(EV), MEDO_KO, DUV_KO];
  const mad = Math.max(...fails.map((e) => bump(t, e + 0.55, 0.2, 0.9)));
  xb.arms = xb.arms.map((a) => ({ sw: lerp(a.sw, -0.35, mad), fore: lerp(a.fore, 0.15, mad) })) as [Arm, Arm];
  xb.hip = [xb.hip[0], xb.hip[1] - mad * Math.abs(Math.sin(t * 11)) * 0.035];
  const block = er(t, X_TURN + 0.6, X_TURN + 1.0);
  const scared = er(t, FINAL_KO - 0.45, FINAL_KO - 0.2);
  xb.arms = xb.arms.map((a, i) => ({ sw: lerp(lerp(a.sw, 0.45 + i * 0.15, block), -0.9 - i * 0.2, scared), fore: lerp(lerp(a.fore, 1.1, block), 0.3, scared) })) as [Arm, Arm];
  xb.lean = 0.06 - block * 0.04 - scared * 0.3 + throwK * -0.08 + mad * 0.12;
  {
    let f: Face = { ...FACE.sonso };
    f = mixFace(f, { brow: 0.35, browUp: 0, smile: 1, open: 0.3, eye: 0.7 }, throwK);
    f = mixFace(f, FACE.bravo, Math.max(mad, block));
    f = mixFace(f, FACE.susto, scared);
    xb.face = f;
  }
  const xk = knock(t, FINAL_KO, [1.2, 3.0, -3.0], -4);

  // ----- Medo e Dúvida
  const fearIn = spring(t, FEAR_T, 0.5);
  const medoX = stairX(F_FEAR + 1), duvX = stairX(F_FEAR - 1);
  const flat = (x: number, y: number, facing: number, spread = 0.12): Body => {
    const feet = [{ x: x - spread * facing, y }, { x: x + spread * facing * 0.6, y }];
    const hx = (feet[0].x + feet[1].x) / 2;
    return { hip: [hx, y + ANK + 0.68], feet, facing, lean: 0.15, look: 0, arms: [{ sw: 1.4, fore: 0.5 }, { sw: 1.3, fore: 0.6 }], face: { ...FACE.malvado } };
  };
  const medo = flat(medoX, stairY(F_FEAR + 1), -1);
  const duv = flat(duvX, stairY(F_FEAR - 1), 1);
  const lunge = er(t, GRAB_T - 0.35, GRAB_T);
  medo.hip = [medo.hip[0] + 0.12 * lunge + Math.sin(t * 9 + 1) * 0.02 * grab, medo.hip[1]];
  duv.hip = [duv.hip[0] - 0.08 * lunge, duv.hip[1]];
  medo.lean = duv.lean = 0.25 * lunge;
  // antes de agarrar: garras pra cima e risada malvada; depois: agarram
  const claw = 1 - lunge;
  const laugh = Math.abs(Math.sin(t * 13));
  for (const b of [medo, duv]) {
    b.arms = b.arms.map((a, i) => ({ sw: lerp(a.sw, 0.75 + i * 0.25 + Math.sin(t * 7 + i) * 0.12, claw), fore: lerp(a.fore, 1.5, claw) })) as [Arm, Arm];
    b.hip = [b.hip[0], b.hip[1] + claw * laugh * 0.03];
    b.face = { ...FACE.malvado, open: 0.2 + 0.3 * laugh * (0.4 + 0.6 * claw) };
  }
  if (t > MEDO_KO) medo.face = mixFace(medo.face, FACE.susto, er(t, MEDO_KO, MEDO_KO + 0.1));
  if (t > DUV_KO) duv.face = mixFace(duv.face, FACE.susto, er(t, DUV_KO, DUV_KO + 0.1));
  const mk = knock(t, MEDO_KO, [0.8, 2.6, 2.4], -8), dk = knock(t, DUV_KO, [-2.0, 1.4, 1.8], 10);

  // ----- câmera
  const cx = db.hip[0] + 0.9, cy = db.hip[1] + 1.05;
  tgt.position.set(cx, cy, 0); tgt.updateMatrixWorld();
  const cam = camera as THREE.PerspectiveCamera;
  const zoom = er(t, T_TOP - 1.5, TOTAL) * 1.2;
  cam.fov = 34; cam.near = 0.1; cam.far = 80;
  cam.position.set(cx + Math.sin(t * 0.3) * 0.12, cy + 0.7, 12.6 - zoom);
  cam.lookAt(cx, cy, 0);
  cam.updateProjectionMatrix();

  // ----- escada (só os degraus perto)
  const k0 = Math.max(0, Math.floor(db.hip[0] / RUN) - 16), k1 = Math.min(TOP - 1, k0 + 36);
  const stairs: React.ReactNode[] = [];
  for (let i = k0; i <= k1; i++) {
    stairs.push(<mesh key={`s${i}`} geometry={G.stair} material={M.stair} position={[stairX(i), stairY(i) - 4.5, 0]} receiveShadow />);
    stairs.push(<mesh key={`t${i}`} geometry={G.tread} material={M.tread} position={[stairX(i), stairY(i) - 0.017, 0]} receiveShadow />);
  }
  M.platform.emissiveIntensity = 0.15 + er(t, T_TOP - 2, T_TOP) * 0.35;
  S.top.opacity = 0.5 + er(t, T_TOP - 2.5, T_TOP) * 0.5;

  // ----- objetos
  const pop = (name: string) => spring(t, SP[name], 0.5);
  const drop = (name: string) => (1 - er(t, SP[name], SP[name] + 0.35)) * 2.2;
  const OFF: Record<string, number> = { festa: 0.42, tv: 0.3 };
  const HW: Record<string, number> = { festa: 0.45, tv: 0.4, celular: 0.25 };
  const base = (name: string): [number, number, number] => [stairX(AT[name]) - 0.12 + (OFF[name] ?? 0), stairY(AT[name]), 0.15];
  const obj = (name: string, v: [number, number, number], spin: number, node: React.ReactNode) => {
    if (t < SP[name]) return null;
    const p = base(name);
    const kk = knock(t, EV[name], v, spin);
    const s = pop(name);
    return (
      <Knocked key={name} k={kk} side pivot={[p[0], p[1], p[2] + 0.2]}>
        <group position={[p[0], p[1] + drop(name), p[2]]} scale={[s, s, s]}>{node}</group>
      </Knocked>
    );
  };
  const partyCol = ["#ff3df2", "#3de1ff", "#ffe83d", "#a34dff"][Math.floor(t * 6) % 4];
  M.party.color.set(partyCol);
  const festa = obj("festa", [0.2, 2.6, 5.2], 4.5, (
    <group scale={[1.3, 1.3, 1.3]}>
      {/* sala da festa (fundo pintado) + luzes coloridas */}
      <mesh material={MT.party} position={[0, 0.6, -0.03]}><planeGeometry args={[0.52, 1.16]} /></mesh>
      <mesh material={M.party} position={[0, 0.6, -0.025]}><planeGeometry args={[0.52, 1.16]} /></mesh>
      {/* globo espelhado girando */}
      <mesh material={M.chrome} position={[0, 1.02, 0.02]} rotation-y={t * 3}><icosahedronGeometry args={[0.07, 1]} /></mesh>
      {/* gente dançando (silhuetas) */}
      {[-0.15, 0.02, 0.17].map((dx, i) => {
        const b = Math.abs(Math.sin(t * 8 + i * 1.7));
        return (
          <group key={i} position={[dx, 0.12 + b * 0.05, 0.0]}>
            <mesh material={M.silh} position={[0, 0.22, 0]}><capsuleGeometry args={[0.045, 0.2, 4, 8]} /></mesh>
            <mesh material={M.silh} position={[0, 0.42, 0]}><sphereGeometry args={[0.05, 12, 8]} /></mesh>
            <mesh material={M.silh} position={[-0.05, 0.4, 0]} rotation-z={0.6 + b * 0.5}><capsuleGeometry args={[0.018, 0.14, 4, 6]} /></mesh>
            <mesh material={M.silh} position={[0.05, 0.4, 0]} rotation-z={-0.6 - b * 0.5}><capsuleGeometry args={[0.018, 0.14, 4, 6]} /></mesh>
          </group>
        );
      })}
      {S.party.map((m, i) => <sprite key={i} material={m} position={[Math.sin(t * 3 + i * 2) * 0.16, 0.65 + Math.cos(t * 2.4 + i) * 0.3, 0.03]} scale={[0.28, 0.28, 1]} />)}
      {/* batente */}
      <mesh material={M.wood} position={[-0.3, 0.6, 0]} castShadow><boxGeometry args={[0.08, 1.2, 0.12]} /></mesh>
      <mesh material={M.wood} position={[0.3, 0.6, 0]} castShadow><boxGeometry args={[0.08, 1.2, 0.12]} /></mesh>
      <mesh material={M.wood} position={[0, 1.22, 0]} castShadow><boxGeometry args={[0.68, 0.08, 0.14]} /></mesh>
      {/* porta escancarada */}
      <group position={[-0.26, 0, -0.06]} rotation-y={1.75}><mesh material={M.wood} position={[0.26, 0.6, 0]}><boxGeometry args={[0.52, 1.16, 0.04]} /></mesh>
        <mesh material={M.chrome} position={[0.46, 0.58, 0.03]}><sphereGeometry args={[0.025, 10, 8]} /></mesh></group>
      {/* luz da festa saindo pelo chão */}
      <sprite material={S.party[Math.floor(t * 6) % 3]} position={[0.2, 0.05, 0.35]} scale={[0.75, 0.3, 1]} />
    </group>
  ));
  const tv = obj("tv", [0.2, 2.6, 5.2], 5, (
    <group>
      <mesh material={M.wood} position={[0, 0.17, 0]} castShadow><boxGeometry args={[0.62, 0.34, 0.34]} /></mesh>
      <mesh material={M.dark} position={[0, 0.66, 0]} castShadow><boxGeometry args={[0.78, 0.48, 0.05]} /></mesh>
      <mesh material={MT.tv} position={[0, 0.66, 0.03]}><planeGeometry args={[0.72, 0.42]} /></mesh>
    </group>
  ));
  // celular: escorrega escada abaixo até ele
  const slide = er(t, SP.celular + 0.3, EV.celular - 0.35);
  const celular = t < SP.celular ? null : (() => {
    const kk = knock(t, EV.celular, [0.2, 2.6, 5.2], 5);
    const s = pop("celular");
    const xs = lerp(stairX(AT.celular + 3) + 0.25, stairX(AT.celular) + 0.13, slide), ys = lerp(stairY(AT.celular + 3), stairY(AT.celular), slide);
    return (
      <Knocked k={kk} side pivot={[xs, ys, 0.2]}>
        <group position={[xs, ys + Math.abs(Math.sin(slide * Math.PI * 3)) * 0.1 + drop("celular"), 0.15]} rotation-z={0.08} scale={[s, s, s]}>
          <mesh material={M.dark} position={[0, 0.48, 0]} castShadow><boxGeometry args={[0.46, 0.92, 0.06]} /></mesh>
          <mesh material={MT.phone} position={[0, 0.48, 0.035]}><planeGeometry args={[0.41, 0.84]} /></mesh>
          <sprite material={S.phone} position={[0, 0.5, 0.1]} scale={[1.3, 1.6, 1]} />
        </group>
      </Knocked>
    );
  })();
  // redes sociais: ícones girando em volta dele, estouram nos tapas
  const icons = t < SOC_T - 0.2 || t > SWATS[2] + 0.6 ? null : Array.from({ length: 9 }, (_, i) => {
    const sw = SWATS[i % 3];
    const appear = spring(t, SOC_T - 0.2 + i * 0.07, 0.4);
    const burst = clamp01((t - sw) / 0.25);
    if (burst >= 1) return null;
    const a = t * 2.2 + i * 0.7;
    const cx = Math.cos(a), ox = Math.sign(cx || 1) * (0.5 + 0.35 * Math.abs(cx));
    const s = appear * (0.26 + burst * 0.3);
    const m = S.icons[i % 4].clone(); m.opacity = 1 - burst;
    return <sprite key={`i${i}`} material={m} position={[db.hip[0] + ox, db.hip[1] + 0.5 + Math.sin(a * 1.3) * 0.55, 0.6 + Math.sin(a) * 0.12]} scale={[s, s, 1]} />;
  });
  // fumaça quando algo aparece
  const puffs = [...Object.keys(SP).map((k) => [SP[k], base(k)] as const), [FEAR_T, [medoX, stairY(F_FEAR + 1), 0.15]] as const, [FEAR_T + 0.1, [duvX, stairY(F_FEAR - 1), 0.15]] as const]
    .map(([s0, p], i) => { const k = (t - s0) / 0.8; if (k < 0 || k > 1) return null; const m = S.puff.clone(); m.opacity = 0.5 * (1 - k); return <sprite key={`p${i}`} material={m} position={[p[0], p[1] + 0.4, p[2] + 0.2]} scale={[0.6 + k * 1.2, 0.6 + k * 1.0, 1]} />; });
  // faíscas nos empurrões
  const sparks = [...Object.values(EV), MEDO_KO, DUV_KO, FINAL_KO].map((e, j) => {
    const k = (t - e) / 0.35; if (k < 0 || k > 1) return null;
    const m = S.spark.clone(); m.opacity = 1 - k;
    return <sprite key={`k${j}`} material={m} position={[db.hip[0] + (e === DUV_KO ? -0.35 : 0.5), db.hip[1] + 0.4, 0.4]} scale={[0.3 + k * 0.9, 0.3 + k * 0.9, 1]} />;
  });
  // poeira no ar
  const dust = Array.from({ length: 40 }, (_, i) => {
    const sp = 0.05 + hash(i, 1) * 0.1;
    const x = cx - 3 + ((hash(i, 2) * 6 + t * sp) % 6), y = cy - 4 + ((hash(i, 3) * 8 + t * sp * 0.6) % 8);
    const s = 0.03 + hash(i, 4) * 0.04;
    return <sprite key={`d${i}`} material={S.dust} position={[x, y, -0.5 + hash(i, 5) * 2]} scale={[s, s, 1]} />;
  });
  const label = (m: THREE.SpriteMaterial, b: Body, op = 1, dy = 0) => { m.opacity = op; return <sprite material={m} position={[b.hip[0], b.hip[1] + 1.32 + dy, 0.3]} scale={[0.95, 0.24, 1]} renderOrder={10} />; };
  const topX = stairX(TOP) - RUN / 2;

  return (
    <>
      <ambientLight intensity={0.12} color="#9aa6c8" />
      <hemisphereLight args={["#8a96c0", "#120d08", 0.35]} />
      <directionalLight position={[cx - 3, cy + 7, 6]} intensity={1.5} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} target={tgt} />
      <pointLight position={[db.hip[0], db.hip[1] + 0.6, 1.0]} intensity={4} distance={4} decay={1.6} color="#ffb04a" />
      <pointLight position={[topX + 1.5, stairY(TOP) + 3, 1]} intensity={20 * er(t, T_TOP - 4, T_TOP)} distance={8} decay={1.4} color="#ffd690" />
      {/* parede do fundo */}
      <mesh position={[cx, cy, -5]} material={M.wall}><planeGeometry args={[40, 30]} /></mesh>
      {/* fachos de luz de cima */}
      {[0, 1, 2].map((i) => <mesh key={`b${i}`} material={M.beam} position={[cx - 2 + i * 2.2 + Math.sin(t * 0.4 + i) * 0.4, cy + 4, -2]} rotation-z={0.25 - i * 0.12}><planeGeometry args={[0.9, 12]} /></mesh>)}
      {stairs}
      {/* plataforma do topo */}
      <mesh material={M.stair} position={[topX + 6, stairY(TOP) - 4.5, 0]} receiveShadow><boxGeometry args={[12, 9, 2.4]} /></mesh>
      <mesh material={M.platform} position={[topX + 6, stairY(TOP) - 0.017, 0]} receiveShadow><boxGeometry args={[12, 0.035, 2.42]} /></mesh>
      <sprite material={S.top} position={[topX + 1.8, stairY(TOP) + 1.6, -1]} scale={[5, 6, 1]} />
      <mesh material={M.beam} position={[topX + 1.6, stairY(TOP) + 5, -0.5]} scale={[1 + er(t, T_TOP - 3, T_TOP) * 1.5, 1, 1]}><planeGeometry args={[1.6, 10]} /></mesh>
      {festa}{tv}{celular}{icons}
      {puffs}{sparks}{dust}
      {/* Disciplina */}
      <Figure b={db} mat={M.gold} G={G} M={M} />
      <sprite material={S.gold} position={[db.hip[0], db.hip[1] + 0.35, 0.3]} scale={[1.6, 2.2, 1]} />
      {label(S.lb.dis, db)}
      {/* Distração */}
      <Knocked k={xk} tip pivot={[xb.hip[0], xb.hip[1], 0.1]}>
        <Figure b={xb} mat={M.cold} G={G} M={M} />
        {!xk.on && label(S.lb.dst, xb)}
      </Knocked>
      {/* Medo e Dúvida */}
      {t > FEAR_T && (
        <>
          <Knocked k={mk} pivot={[medo.hip[0], medo.hip[1], 0.1]}>
            <group scale={[1, fearIn, 1]} position={[0, (1 - fearIn) * stairY(F_FEAR + 1), 0]}><Figure b={medo} mat={M.cold} G={G} M={M} /></group>
            {!mk.on && label(S.lb.medo, medo, fearIn, 0.12)}
          </Knocked>
          <Knocked k={dk} pivot={[duv.hip[0], duv.hip[1], 0.1]}>
            <group scale={[1, fearIn, 1]} position={[0, (1 - fearIn) * stairY(F_FEAR - 1), 0]}><Figure b={duv} mat={M.cold} G={G} M={M} /></group>
            {!dk.on && label(S.lb.duv, duv, fearIn, -0.12)}
          </Knocked>
        </>
      )}
    </>
  );
};

// ------------------------------------------------------------------ fontes e raiz
const useFonts = () => {
  const [ok, setOk] = useState(false);
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    f7.load().then((f) => { document.fonts.add(f); setOk(true); continueRender(h); }).catch(() => { setOk(true); continueRender(h); });
  }, [h]);
  return ok;
};
const Line: React.FC<{ t: number; a: number; text: string; color: string }> = ({ t, a, text, color }) => {
  const k = er(t, a, a + 0.7);
  return <div style={{ color, opacity: k, transform: `translateY(${(1 - k) * 18}px)`, filter: `blur(${(1 - k) * 8}px)` }}>{text}</div>;
};

export const SubidaDisciplina: React.FC = () => {
  const ready = useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const fadeIn = 1 - er(t, 0, 0.6);
  const fadeOut = er(t, TOTAL - 0.7, TOTAL);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      {ready && (
        <ThreeCanvas width={width} height={height} camera={{ fov: 34, position: [0, 3, 13] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <World t={t} />
        </ThreeCanvas>
      )}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 52%, rgba(0,0,0,0) 45%, rgba(0,0,0,.55) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(7,9,15,.8) 0%, rgba(7,9,15,0) 26%, rgba(7,9,15,0) 70%, rgba(7,9,15,.7) 95%)" }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 540 - 40, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <div style={{ position: "absolute", top: 350, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 66, lineHeight: 1.12, letterSpacing: 1, textShadow: "0 4px 18px rgba(0,0,0,.7)" }}>
        <Line t={t} a={TXT1} text="O topo não é sorte." color={WHITE} />
        <Line t={t} a={TXT2} text="É disciplina todo dia." color={GOLD} />
      </div>
      <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, fadeOut) }} />
    </AbsoluteFill>
  );
};
