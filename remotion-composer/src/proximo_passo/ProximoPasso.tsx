import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// "Próximo passo": boneco dourado chega na beira do abismo, hesita, e a cada passo
// um piso de luz aparece embaixo do pé. Do outro lado, uma porta de luz. Frase no fim.
export const FPS = 30;
const D = "proximo_passo";
const BG = "#050608";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BARLOW = "'Barlow Condensed', sans-serif";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ cenário
const GAP_A = -2.0, GAP_B = 2.6;           // beiras do abismo
const TW = 0.575;                           // largura do piso
const TH = 0.1;                             // espessura
const DOOR_X = 4.45;

// interpolação monótona (PCHIP): para exatamente nos pontos repetidos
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
// ------------------------------------------------------------------ coreografia por passos
// Cada passo move UM pé do lugar onde está até onde pousa; o outro fica parado no chão.
// O quadril fica no meio dos dois pés. Os pisos acendem no instante em que o pé pousa.
type St = { t0: number; t1: number; f: number; from: number; to: number };
const STEPS: St[] = [];
const SNAP = (x: number) => GAP_A + (Math.round((x - GAP_A) / TW - 0.5) + 0.5) * TW;   // centro do piso mais perto
const START = SNAP(-7.4);
const FEET = [START, START];          // pé 0 atrás, pé 1 na frente (z +0.1 / -0.1)
let nxt = 0;                           // próximo pé a andar
const stepTo = (t0: number, dur: number, toRaw: number, f = nxt) => { const to = SNAP(toRaw); if (Math.abs(to - FEET[f]) < 0.01) { nxt = 1 - f; return t0; } STEPS.push({ t0, t1: t0 + dur, f, from: FEET[f], to }); FEET[f] = to; nxt = 1 - f; return t0 + dur; };
const stepBy = (t0: number, dur: number, len: number) => stepTo(t0, dur, FEET[1 - nxt] + len);
const EDGE_F = -2.13;                  // ponta do pé na beira
let T = 0.9;
// 1) passos tímidos: um pé vai pro próximo piso, o outro junta; paradas
T = stepTo(T, 0.55, START + TW, 1) + 0.6;
T = stepTo(T, 0.5, START + TW, 0) + 0.55;
T = stepTo(T, 0.55, START + 2 * TW, 1) + 0.35;
T = stepTo(T, 0.5, START + 2 * TW, 0) + 0.2;
T = stepTo(T, 0.5, START + 3 * TW, 1);
T = stepTo(T, 0.45, START + 4 * TW, 0);
// 2) confiante até a beira
const T_CONF1 = T;
while (FEET[1 - nxt] + 0.62 < EDGE_F - 0.05) T = stepBy(T, 0.42, 0.62);
T = stepTo(T, 0.42, EDGE_F);
T = stepTo(T, 0.4, EDGE_F - 0.15);     // fecha os pés na beira
const T_EDGE = T;
// 3) medo: olha, recua um passo, respira, volta
const fFront = FEET[0] > FEET[1] ? 0 : 1;
T = stepTo(T + 0.75, 0.42, FEET[1 - fFront] - 0.3, fFront);
T = stepTo(T + 0.15, 0.38, FEET[fFront] + 0.14, 1 - fFront);
const T_BREATH = T + 0.9;
T = stepTo(T + 2.0, 0.5, EDGE_F, 1 - fFront);
T = stepTo(T + 0.1, 0.45, EDGE_F - 0.14, fFront);
// 4) primeiros passos no abismo, com medo (pisa no meio do piso)
const TC = (i: number) => GAP_A + (i + 0.5) * TW;
const T_GAP = T + 0.6;
T = stepTo(T_GAP, 0.65, TC(0) + 0.05, 1 - fFront) + 0.55;
T = stepTo(T, 0.55, TC(0) - 0.09, fFront) + 0.45;
T = stepTo(T, 0.6, TC(1) + 0.02, 1 - fFront) + 0.25;
T = stepTo(T, 0.5, TC(1) - 0.12, fFront) + 0.15;
// 5) confiante até a porta
const T_CONF2 = T;
const STOP = DOOR_X - 0.95;
nxt = 1 - fFront;
T = stepBy(T, 0.46, 0.5);
while (FEET[1 - nxt] + 0.62 < STOP - 0.05) T = stepBy(T, 0.42, 0.62);
T = stepTo(T, 0.45, STOP);
T = stepTo(T, 0.42, STOP - 0.14);
const T_DOOR = T;
export const TOTAL = Math.ceil(T_DOOR + 5.0);

const swingK = (u: number) => u * u * (3 - 2 * u);
const footAt = (f: number, t: number) => {
  let x = START, lift = 0;
  for (const st of STEPS) {
    if (st.f !== f) continue;
    if (t >= st.t1) { x = st.to; continue; }
    if (t > st.t0) { const u = (t - st.t0) / (st.t1 - st.t0); x = lerp(st.from, st.to, swingK(u)); lift = Math.sin(Math.PI * u); }
    break;
  }
  return { x, lift };
};
const hipAt = (t: number) => (footAt(0, t).x + footAt(1, t).x) / 2;
const speedAt = (t: number) => Math.abs(hipAt(t + 0.03) - hipAt(t - 0.03)) / 0.06;

// coragem: 0 = medo, 1 = confiante
const conf = pchip([[0, 0], [0.9, 0], [3.0, 0.25], [T_CONF1 - 0.4, 0.5], [T_CONF1 + 0.4, 1], [T_EDGE - 0.1, 1], [T_EDGE + 0.25, 0], [T_BREATH, 0], [T_BREATH + 0.8, 0.35], [T_GAP, 0.3], [T_CONF2 - 0.4, 0.5], [T_CONF2 + 0.5, 1], [99, 1]]);
// olhar para baixo
const lookK = pchip([[0, 0.5], [0.8, 0.6], [1.6, 0.2], [2.4, 0.6], [3.1, 0.2], [T_CONF1 - 0.5, 0.4], [T_CONF1 + 0.3, 0], [T_EDGE - 0.1, 0], [T_EDGE + 0.4, 1], [T_EDGE + 1.3, 0.8], [T_EDGE + 1.8, 0.2], [T_BREATH - 0.3, 0.9], [T_BREATH + 0.2, 0.4], [T_BREATH + 0.8, -0.1], [T_GAP - 0.2, 0.9], [T_GAP + 0.9, 0.6], [T_CONF2 - 0.3, 0.5], [T_CONF2 + 0.5, 0], [T_DOOR, 0], [T_DOOR + 0.7, -0.35], [99, -0.35]]);

// pisos: acendem no instante em que um pé pousa em cima
const GAP_TILES = Array.from({ length: Math.round((GAP_B - GAP_A) / TW) }, (_, i) => GAP_A + (i + 0.5) * TW);
const LEFT_TILES = Array.from({ length: 16 }, (_, i) => GAP_A - (i + 0.5) * TW);
const RIGHT_TILES = Array.from({ length: Math.ceil((DOOR_X + 0.3 - GAP_B) / TW) }, (_, i) => GAP_B + (i + 0.5) * TW);
const litTime = (cx: number) => {
  let best = Math.abs(cx - START) < 0.01 ? 0 : 99;            // o piso onde ele começa já está aceso
  for (const st of STEPS) if (Math.abs(st.to - cx) < 0.01) best = Math.min(best, st.t1);
  return best;
};
const LEFT_SPAWN = LEFT_TILES.map(litTime), GAP_SPAWN = GAP_TILES.map(litTime), RIGHT_SPAWN = RIGHT_TILES.map(litTime);
const DOOR_T = T_CONF2 + 1.6;
const DARK_T = new THREE.Color("#3b3128"), WHITE_T = new THREE.Color("#ffffff");
const TXT1 = T_DOOR + 0.3, TXT2 = T_DOOR + 1.4;

// ------------------------------------------------------------------ texturas
const glowTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.5)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};
const rockTex = (seed: number) => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#3a332c"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const v = Math.floor(30 + hash(i, seed) * 60);
    x.fillStyle = `rgba(${v + 10},${v + 4},${v - 4},${0.25 + hash(i, seed + 1) * 0.35})`;
    const r = 1 + hash(i, seed + 2) * 6;
    x.beginPath(); x.arc(hash(i, seed + 3) * 256, hash(i, seed + 4) * 256, r, 0, Math.PI * 2); x.fill();
  }
  for (let i = 0; i < 40; i++) {
    x.strokeStyle = `rgba(10,8,6,${0.3 + hash(i, seed + 5) * 0.4})`; x.lineWidth = 1 + hash(i, seed + 6) * 2;
    x.beginPath(); let px = hash(i, seed + 7) * 256, py = hash(i, seed + 8) * 256; x.moveTo(px, py);
    for (let k = 0; k < 5; k++) { px += (hash(i * 7 + k, seed) - 0.5) * 50; py += hash(i * 5 + k, seed + 9) * 30; x.lineTo(px, py); }
    x.stroke();
  }
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};
const tileTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, "#f6c867"); g.addColorStop(1, "#c98a2e");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  x.strokeStyle = "rgba(140,80,20,.35)"; x.lineWidth = 1.5;
  for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(hash(i, 3) * 128, 0); x.bezierCurveTo(hash(i, 4) * 128, 50, hash(i, 5) * 128, 80, hash(i, 6) * 128, 128); x.stroke(); }
  x.strokeStyle = "rgba(90,50,10,.8)"; x.lineWidth = 6; x.strokeRect(0, 0, 128, 128);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  return tx;
};

// ------------------------------------------------------------------ boneco
type Pose = { x: number; t: number; c: number; look: number; move: number; startle: number; breath: number; feet: { x: number; lift: number }[] };
const L1 = 0.37, L2 = 0.37, ANK = TH + 0.065;
const Figure: React.FC<{ p: Pose; mat: THREE.Material; G: any }> = ({ p, mat, G }) => {
  const fear = 1 - p.c;
  const spread = Math.max(...p.feet.map((f) => Math.abs(f.x - p.x)));
  const tremble = fear * (1 - p.move) * (Math.sin(p.t * 37) * 0.005 + Math.sin(p.t * 23) * 0.003);
  const breathe = Math.sin(p.t * lerp(5, 2.2, p.c)) * lerp(0.014, 0.009, p.c) + p.breath * 0.03;
  // quadril: o mais alto que as pernas alcançam (pé sempre no chão), um pouco mais baixo com medo
  const reach = Math.sqrt(Math.max(0.01, (L1 + L2 - 0.035) ** 2 - spread * spread));
  const hipY = ANK + reach - fear * 0.04;
  const hx = p.x + tremble;
  const legs = p.feet.map((f, i) => {
    const ay = ANK + f.lift * lerp(0.06, 0.11, p.c);
    const dx = f.x - hx, dy = ay - hipY;
    const d = Math.min(L1 + L2 - 0.001, Math.hypot(dx, dy));
    const th = Math.atan2(dx, -dy);
    const al = Math.acos(Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d)));
    return { a: th + al, b: 2 * al, fx: f.x - hx, fy: ay - hipY, z: i === 0 ? 0.1 : -0.1 };
  });
  const lean = lerp(0.03, 0.08, p.c) * p.move + fear * 0.1 + p.look * 0.1 - p.startle * 0.22;
  return (
    <group position={[hx, 0, 0.1]}>
      <group position={[0, hipY, 0]}>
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
        <group rotation-z={-lean}>
          <mesh geometry={G.torso} material={mat} position={[0, 0.3 + breathe, 0]} castShadow />
          {[0, 1].map((side) => {
            // braço balança ao contrário da perna do mesmo lado
            const legFwd = (p.feet[side].x - p.x) / 0.32;
            const sw = -lerp(0.15, 0.45, p.c) * legFwd * p.move + fear * 0.5 + p.look * 0.1 - p.startle * 0.4;
            const fore = 0.25 + 0.2 * p.move * p.c + fear * 1.45 + p.startle * 0.6;
            return (
              <group key={side} position={[0, 0.55 + breathe, side ? -0.15 : 0.15]} rotation-z={sw}>
                <mesh geometry={G.arm} material={mat} position={[0, -0.16, 0]} castShadow />
                <group position={[0, -0.31, 0]} rotation-z={fore}>
                  <mesh geometry={G.arm} material={mat} position={[0, -0.14, 0]} castShadow />
                </group>
              </group>
            );
          })}
          <mesh geometry={G.head} material={mat} position={[0.02 + p.look * 0.09 + fear * 0.03, 0.86 + breathe - Math.max(0, p.look) * 0.05 - fear * 0.03, 0]} castShadow />
        </group>
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ mundo
const World: React.FC<{ t: number }> = ({ t }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 16, 34);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.0;
    const rk = rockTex(1); rk.repeat.set(3, 3);
    const rk2 = rockTex(4); rk2.repeat.set(6, 4);
    const tt = tileTex();
    const M = {
      rock: new THREE.MeshStandardMaterial({ map: rk, bumpMap: rk, bumpScale: 2.5, roughness: 0.95, metalness: 0, color: "#7a6c5e", envMapIntensity: 0.1 }),
      wall: new THREE.MeshStandardMaterial({ map: rk2, bumpMap: rk2, bumpScale: 3, roughness: 1, color: "#4a4038", envMapIntensity: 0.05 }),
      guy: new THREE.MeshPhysicalMaterial({ color: "#f2bb56", metalness: 0.75, roughness: 0.28, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.16, envMapIntensity: 1.0 }),
      doorFrame: new THREE.MeshStandardMaterial({ map: rk, bumpMap: rk, bumpScale: 1.5, color: "#b9ab98", roughness: 0.8 }),
      doorLeaf: new THREE.MeshStandardMaterial({ color: "#1b1512", roughness: 0.6, metalness: 0.2 }),
      light: new THREE.MeshBasicMaterial({ color: "#fff2cf" }),
      beam: new THREE.MeshBasicMaterial({ color: "#ffdc9a", transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    };
    const mkTile = () => new THREE.MeshStandardMaterial({ map: tt, color: "#ffffff", emissive: "#ff9e30", emissiveMap: tt, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.4, transparent: true });
    const tl = LEFT_TILES.map(mkTile), tg = GAP_TILES.map(mkTile), tr = RIGHT_TILES.map(mkTile);
    const G = {
      limb: new THREE.CapsuleGeometry(0.075, 0.26, 6, 12), arm: new THREE.CapsuleGeometry(0.06, 0.2, 6, 12),
      foot: new THREE.CapsuleGeometry(0.06, 0.1, 6, 12).rotateZ(Math.PI / 2), torso: new THREE.CapsuleGeometry(0.15, 0.36, 8, 16),
      head: new THREE.SphereGeometry(0.2, 32, 20), tile: new THREE.BoxGeometry(TW - 0.025, TH, 0.95),
    };
    const glow = glowTex();
    const sp = (color: string, op = 1) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    const S = { guy: sp("#ff9a2a", 0.32), tile: sp("#ffb648", 0.6), flash: sp("#ffc45e", 1), door: sp("#ffd27a", 0.9), ember: sp("#ffae4a", 1), smoke: new THREE.SpriteMaterial({ map: glow, color: "#2a2622", transparent: true, opacity: 0.35, depthWrite: false }) };
    return { M, G, S, tl, tg, tr };
  }, []);
  const { M, G, S, tl, tg, tr } = R;

  // boneco
  const x = hipAt(t);
  const move = clamp01(speedAt(t) / 0.3);
  const look = lookK(t);
  const startle = t > T_EDGE - 0.1 && t < T_EDGE + 0.6 ? Math.sin(((t - T_EDGE + 0.1) / 0.7) * Math.PI) : 0;
  const breath = t > T_BREATH && t < T_BREATH + 0.9 ? Math.sin(((t - T_BREATH) / 0.9) * Math.PI) : 0;
  const pose: Pose = { x, t, c: conf(t), look, move, startle, breath, feet: [footAt(0, t), footAt(1, t)] };

  // câmera: vista de lado, acompanha o boneco
  const camX = Math.max(-6.4, Math.min(3.55, x + 0.9));
  const cam = camera as THREE.PerspectiveCamera;
  const drift = Math.sin(t * 0.35) * 0.15;
  cam.fov = 34; cam.near = 0.1; cam.far = 80;
  cam.position.set(camX + drift, 2.9 - er(t, T_CONF2 + 2, T_DOOR + 1) * 0.4, 15.5 - er(t, T_CONF2 + 2.5, TOTAL) * 1.4);
  cam.lookAt(camX + drift * 0.5, 0.75, 0);
  cam.updateProjectionMatrix();

  // pisos
  const tileAt = (cx: number, spawn: number, m: THREE.MeshStandardMaterial, key: string, under: boolean) => {
    const k = clamp01((t - spawn + 0.02) / 0.12);
    if (k <= 0) return null;
    const e = ease(k);
    const fl = Math.max(0, 1 - (t - spawn) / 0.6);
    const d = Math.abs(cx - x);
    m.emissiveIntensity = 0.25 + 0.6 * Math.max(0, 1 - d / 3) + fl * 1.2; m.opacity = e;
    return (
      <group key={key}>
        <mesh geometry={G.tile} material={m} position={[cx, TH / 2, 0]} scale={[lerp(0.85, 1, e), 1, lerp(0.85, 1, e)]} castShadow receiveShadow />
        {fl > 0 && spawn > 0 && <sprite material={S.flash} position={[cx, 0.12, 0.6]} scale={[0.9 * fl + 0.3, 0.5 * fl + 0.15, 1]} />}
        {under && <sprite material={S.tile} position={[cx, -0.15, 0.5]} scale={[1.1 * e, 0.7 * e, 1]} />}
      </group>
    );
  };
  S.flash.opacity = 0.75;
  const leftTiles = LEFT_TILES.map((cx, i) => tileAt(cx, LEFT_SPAWN[i], tl[i], `l${i}`, false));
  const gapTiles = GAP_TILES.map((cx, i) => tileAt(cx, GAP_SPAWN[i], tg[i], `g${i}`, true));
  const rightTiles = RIGHT_TILES.map((cx, i) => tileAt(cx, RIGHT_SPAWN[i], tr[i], `r${i}`, false));

  // porta
  const dk = er(t, DOOR_T, DOOR_T + 1.4);
  const open = er(t, DOOR_T + 0.8, DOOR_T + 2.4);
  const doorY = lerp(-2.6, 0, dk);
  S.door.opacity = 0.9 * open;
  M.beam.opacity = 0.18 * open;

  // brasas e fumaça
  const embers = Array.from({ length: 56 }, (_, i) => {
    const sp = 0.15 + hash(i, 1) * 0.25;
    const life = ((t * sp + hash(i, 2) * 6) % 6);
    const ex = -9 + hash(i, 3) * 15 + Math.sin(t * 0.7 + i) * 0.3;
    const ey = -2.5 + life * 1.1;
    const ez = -1.5 + hash(i, 4) * 3;
    const s = 0.05 + hash(i, 5) * 0.06;
    const fade = Math.min(1, life / 0.8) * Math.min(1, (6 - life) / 1.5);
    return fade > 0.02 ? <sprite key={`e${i}`} material={S.ember} position={[ex, ey, ez]} scale={[s * fade, s * fade, 1]} /> : null;
  });
  const smoke = Array.from({ length: 10 }, (_, i) => (
    <sprite key={`s${i}`} material={S.smoke} position={[GAP_A + 0.4 + hash(i, 7) * 3.8 + Math.sin(t * 0.2 + i) * 0.5, -3.5 - hash(i, 8) * 3 + Math.sin(t * 0.3 + i * 2) * 0.3, -1 + hash(i, 9) * 2]} scale={[3 + hash(i, 1) * 2, 2 + hash(i, 2) * 1.5, 1]} />
  ));

  return (
    <>
      <ambientLight intensity={0.06} color="#b8a48c" />
      <hemisphereLight args={["#6a5a4a", "#000000", 0.12]} />
      <directionalLight position={[-3, 8, 6]} intensity={0.35} color="#ffe2c0" castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={6} shadow-camera-bottom={-6} />
      <pointLight position={[x, 1.2, 1.2]} intensity={6} distance={6} decay={1.6} color="#ffb04a" />
      <pointLight position={[x + 0.4, 0.25, 0.9]} intensity={5} distance={3.5} decay={1.6} color="#ffc66a" />
      {open > 0.01 && <pointLight position={[DOOR_X - 0.3, 1.1, 0.6]} intensity={14 * open} distance={7} decay={1.5} color="#ffd690" />}

      {/* parede do fundo da caverna */}
      <mesh position={[0, -2, -6]} material={M.wall} receiveShadow><planeGeometry args={[60, 30]} /></mesh>
      {/* penhascos */}
      <mesh position={[GAP_A - 8, -12, -1.2]} material={M.rock} receiveShadow castShadow><boxGeometry args={[16, 24, 3.8]} /></mesh>
      <mesh position={[GAP_B + 8, -12, -1.2]} material={M.rock} receiveShadow castShadow><boxGeometry args={[16, 24, 3.8]} /></mesh>
      {/* bordas irregulares */}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={`la${i}`} position={[GAP_A - 0.15 - hash(i, 1) * 0.25, -0.6 - i * 0.9, 0.2 - hash(i, 2) * 0.5]} rotation={[hash(i, 3), hash(i, 4), hash(i, 5)]} material={M.rock}><dodecahedronGeometry args={[0.35 + hash(i, 6) * 0.35, 0]} /></mesh>
      ))}
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={`lb${i}`} position={[GAP_B + 0.15 + hash(i, 7) * 0.25, -0.6 - i * 0.9, 0.2 - hash(i, 8) * 0.5]} rotation={[hash(i, 9), hash(i, 10), hash(i, 11)]} material={M.rock}><dodecahedronGeometry args={[0.35 + hash(i, 12) * 0.35, 0]} /></mesh>
      ))}
      {smoke}
      {/* pisos */}
      {leftTiles}
      {gapTiles}
      {rightTiles}
      {/* porta de luz */}
      <group position={[DOOR_X, doorY, -0.1]}>
        <mesh material={M.doorFrame} position={[-0.42, 1.05, 0]} castShadow><boxGeometry args={[0.16, 2.1, 0.3]} /></mesh>
        <mesh material={M.doorFrame} position={[0.42, 1.05, 0]} castShadow><boxGeometry args={[0.16, 2.1, 0.3]} /></mesh>
        <mesh material={M.doorFrame} position={[0, 2.16, 0]} castShadow><boxGeometry args={[1.08, 0.16, 0.34]} /></mesh>
        <mesh position={[0, 1.04, -0.05]} material={M.light} scale={[1, lerp(0.02, 1, open), 1]}><planeGeometry args={[0.68, 2.06]} /></mesh>
        <group position={[-0.34, 0, 0.02]} rotation-y={open * 1.15}>
          <mesh material={M.doorLeaf} position={[0.34, 1.04, 0]}><boxGeometry args={[0.68, 2.06, 0.05]} /></mesh>
        </group>
        <mesh position={[-0.6, 0.02, 0.55]} rotation-x={-Math.PI / 2} material={M.beam}><planeGeometry args={[1.8, 1.0]} /></mesh>
        <sprite material={S.door} position={[0, 1.05, 0.3]} scale={[3.2, 3.6, 1]} />
      </group>
      {/* boneco + brilho */}
      <Figure p={pose} mat={M.guy} G={G} />
      <sprite material={S.guy} position={[x, 1.1, 0.3]} scale={[1.7, 2.3, 1]} />
      {embers}
    </>
  );
};

// ------------------------------------------------------------------ fontes
const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    f7.load().then((f) => { document.fonts.add(f); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

const Line: React.FC<{ t: number; a: number; text: string; color: string }> = ({ t, a, text, color }) => {
  const k = er(t, a, a + 0.7);
  return <div style={{ color, opacity: k, transform: `translateY(${(1 - k) * 18}px)`, filter: `blur(${(1 - k) * 8}px)` }}>{text}</div>;
};

export const ProximoPasso: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const fadeIn = 1 - er(t, 0, 0.8);
  const fadeOut = er(t, TOTAL - 0.8, TOTAL);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <ThreeCanvas width={width} height={height} camera={{ fov: 34, position: [0, 3, 17] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <World t={t} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 40%, rgba(0,0,0,.6) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(5,6,8,.75) 0%, rgba(5,6,8,0) 30%, rgba(5,6,8,0) 62%, rgba(5,6,8,.85) 92%)" }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 540 - 40, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <div style={{ position: "absolute", top: 350, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 64, lineHeight: 1.12, letterSpacing: 1, textShadow: "0 4px 18px rgba(0,0,0,.7)" }}>
        <Line t={t} a={TXT1} text="Você não vê o caminho todo." color={WHITE} />
        <Line t={t} a={TXT2} text="Dê o próximo passo." color={GOLD} />
      </div>
      <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, fadeOut) }} />
    </AbsoluteFill>
  );
};
