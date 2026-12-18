import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// Plano explicado — "A plateia" em 3D: sala de cinema, boneco dourado com rosto e emoções,
// plateia cinza, narração Voz 2, legenda palavra a palavra embaixo, águia em cima, cartão final.
export const FPS = 30;
const D = "plateia";
const INTER = "InterPlt";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const MUTED = "#7d8496";
const BG = "#06070b";

const W: { w: string; s: number; e: number }[] = (PAL as any).words;
const ws = (i: number) => W[i].s;
const CARD_T = W[W.length - 1].e + 1.2;
export const TOTAL = CARD_T + CARTAO_DUR;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
type V3 = [number, number, number];
const mixV = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const addV = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// tempos das cenas (palavras da narração)
const T_PLAT = ws(14), T_WIDE2 = ws(23), T_FICHA = ws(34), T_PLANO = ws(39), T_MEDO = ws(47), T_LEVANTA = ws(54), T_CAL = ws(58);
const T_UP = ws(19) - 0.3;          // plateia levanta e grita
const T_SUSTO = ws(36);             // cai a ficha
const T_REACH = ws(47) + 0.05, T_RECUA = ws(50);
const T_TOQUE = ws(59) - 0.05;

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const fs = [
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; })
      .then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

// ------------------------------------------------------------------ rosto
type Face = { brow: number; browUp: number; smile: number; open: number; eye: number; lid: number; look: number; blush: number };
const FACE: Record<string, Face> = {
  neutro: { brow: 0, browUp: 0, smile: 0.12, open: 0, eye: 1, lid: 0.2, look: 0.1, blush: 0 },
  cansado: { brow: -0.35, browUp: 0.004, smile: -0.35, open: 0, eye: 0.9, lid: 0.6, look: -0.6, blush: 0 },
  grita: { brow: 0.55, browUp: -0.002, smile: 0.1, open: 0.85, eye: 1.12, lid: 0, look: 0.3, blush: 0 },
  susto: { brow: -0.4, browUp: 0.026, smile: 0, open: 1, eye: 1.3, lid: 0, look: 0, blush: 0 },
  pensa: { brow: 0.2, browUp: 0.006, smile: -0.1, open: 0, eye: 1.05, lid: 0.15, look: -0.3, blush: 0 },
  firme: { brow: 0.45, browUp: -0.006, smile: 0.15, open: 0, eye: 0.95, lid: 0.3, look: 0.1, blush: 0 },
  medo: { brow: -0.85, browUp: 0.02, smile: -0.7, open: 0.3, eye: 1.2, lid: 0, look: 0.2, blush: 0 },
  feliz: { brow: -0.18, browUp: 0.014, smile: 1, open: 0, eye: 1, lid: 0.25, look: 0.1, blush: 0.8 },
  curioso: { brow: -0.2, browUp: 0.02, smile: 0.2, open: 0, eye: 1.15, lid: 0, look: 0.2, blush: 0 },
};
const mixFace = (a: Face, b: Face, k: number): Face => { const o: any = {}; (Object.keys(a) as (keyof Face)[]).forEach((n) => (o[n] = lerp(a[n], b[n], k))); return o; };
const blinkAt = (t: number, seed: number) => { const p = (t + seed * 1.37) % 3.4; return p < 0.12; };

const On: React.FC<{ yaw: number; elev: number; r?: number; children: React.ReactNode }> = ({ yaw, elev, r = 0.2, children }) => (
  <group rotation-y={yaw}><group rotation-z={elev}><group position={[r, 0, 0]}>{children}</group></group></group>
);
const FaceMesh: React.FC<{ f: Face; M: any; G: any; blush?: THREE.Material }> = ({ f, M, G, blush }) => {
  const arc = 2.1, sm = Math.abs(f.smile);
  const eyeH = 1.12 * f.eye;
  return (
    <group rotation-y={-Math.PI / 2}>
      {[1, -1].map((side) => {
        const vis = Math.max(0.08, 1 - f.lid * 0.75);
        const h = eyeH * vis, cy = -eyeH * 0.05 * (1 - vis);
        return (
          <group key={side}>
            <On yaw={0.37 * side} elev={0.1}>
              <mesh material={M.white} position={[0, cy, 0]} scale={[0.32, h, 0.82]} geometry={G.eyeW} />
              {vis > 0.15 && <mesh material={M.pupil} position={[0.012, cy + f.look * 0.012 * vis, -0.004 * side]} scale={[0.35, Math.min(1, h * 1.2), 1]} geometry={G.eyeP} />}
              {vis > 0.3 && <mesh material={M.shine} position={[0.022, cy + 0.01 + f.look * 0.012 * vis, 0.008 * side]} geometry={G.eyeS} />}
            </On>
            <On yaw={0.37 * side} elev={0.4 + f.browUp * 6}>
              <group rotation-x={f.brow * 0.85 * side}><mesh material={M.pupil} geometry={G.brow} position={[0.004, 0, 0]} /></group>
            </On>
            {blush && f.blush > 0.02 && (
              <On yaw={0.62 * side} elev={-0.12} r={0.199}><mesh material={blush} scale={[0.2, 0.6, 1]} renderOrder={2} geometry={G.blush} /></On>
            )}
          </group>
        );
      })}
      <On yaw={0} elev={-0.52 + (f.smile > 0 ? 0.03 : -0.02) * sm}>
        <group rotation-y={Math.PI / 2}>
          {f.open > 0.12 ? (
            <mesh material={M.mouth} position={[0, -0.01 * f.open, 0.004]} scale={[1 + sm * 0.4 - f.open * 0.25, f.open * 1.05, 0.35]} geometry={G.mouthO} />
          ) : (
            <mesh material={M.pupil} rotation-z={f.smile >= 0 ? -Math.PI / 2 - arc / 2 : Math.PI / 2 - arc / 2} scale={[1, Math.max(0.22, sm), 1]} geometry={G.mouthL} />
          )}
        </group>
      </On>
    </group>
  );
};

// ------------------------------------------------------------------ boneco (cinemática inversa simples)
// coordenadas locais: origem no quadril, frente = +z, +x = lado 0.
type Pose = { lean: number; turn: number; tilt: number; roll: number; hands: [V3, V3]; feet: [V3, V3]; face: Face; pole?: [V3, V3] };
const UA = 0.31, FA = 0.29, TH = 0.38, SH = 0.38;
const UP = new THREE.Vector3(0, 1, 0);
const vec = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const ik = (S: THREE.Vector3, T: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) => {
  const d0 = T.clone().sub(S); let d = d0.length();
  const dir = d0.clone().normalize();
  if (d > l1 + l2 - 0.002) { d = l1 + l2 - 0.002; T = S.clone().add(dir.clone().multiplyScalar(d)); }
  if (d < 0.05) d = 0.05;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (p.lengthSq() < 1e-6) p.set(0, 0, 1);
  p.normalize();
  const E = S.clone().add(dir.multiplyScalar(a)).add(p.multiplyScalar(h));
  return { E, T };
};
const Bone: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; mat: THREE.Material; G: any }> = ({ a, b, r, mat, G }) => {
  const d = b.clone().sub(a); const L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const m = a.clone().add(b).multiplyScalar(0.5);
  return (
    <>
      <mesh geometry={G.cyl} material={mat} position={m} quaternion={q} scale={[r, L, r]} />
      <mesh geometry={G.ball} material={mat} position={b} scale={[r, r, r]} />
    </>
  );
};
const Figure: React.FC<{ p: Pose; pos: V3; yaw: number; rz?: number; mat: THREE.Material; M: any; G: any; blush?: THREE.Material; extra?: React.ReactNode }> = ({ p, pos, yaw, rz = 0, mat, M, G, blush, extra }) => {
  const cl = Math.cos(p.lean), sl = Math.sin(p.lean);
  const C = new THREE.Vector3(0, 0.55 * cl, 0.55 * sl);
  const T0 = new THREE.Vector3(0, 0.12 * cl, 0.12 * sl), T1 = new THREE.Vector3(0, 0.48 * cl, 0.48 * sl);
  const H = new THREE.Vector3(0, 0.86 * cl, 0.86 * sl);
  const limbs: React.ReactNode[] = [];
  [0, 1].forEach((i) => {
    const sx = i === 0 ? 1 : -1;
    // braço
    const S = C.clone().add(new THREE.Vector3(sx * 0.17, -0.03 * cl, -0.03 * sl));
    const poleA = p.pole ? vec(p.pole[i]) : new THREE.Vector3(sx * 0.7, -1, -0.5);
    const a = ik(S, vec(p.hands[i]), UA, FA, poleA);
    limbs.push(<mesh key={`s${i}`} geometry={G.ball} material={mat} position={S} scale={[0.065, 0.065, 0.065]} />);
    limbs.push(<Bone key={`u${i}`} a={S} b={a.E} r={0.06} mat={mat} G={G} />);
    limbs.push(<Bone key={`f${i}`} a={a.E} b={a.T} r={0.055} mat={mat} G={G} />);
    limbs.push(<mesh key={`h${i}`} geometry={G.ball} material={mat} position={a.T} scale={[0.068, 0.068, 0.068]} />);
    // perna
    const Hj = new THREE.Vector3(sx * 0.09, 0.02, 0);
    const l = ik(Hj, vec(p.feet[i]), TH, SH, new THREE.Vector3(sx * 0.15, 0.2, 1));
    limbs.push(<mesh key={`p${i}`} geometry={G.ball} material={mat} position={Hj} scale={[0.08, 0.08, 0.08]} />);
    limbs.push(<Bone key={`t${i}`} a={Hj} b={l.E} r={0.075} mat={mat} G={G} />);
    limbs.push(<Bone key={`k${i}`} a={l.E} b={l.T} r={0.07} mat={mat} G={G} />);
    limbs.push(<mesh key={`o${i}`} geometry={G.ball} material={mat} position={[l.T.x, l.T.y - 0.035, l.T.z + 0.06]} scale={[0.075, 0.06, 0.13]} />);
  });
  return (
    <group position={pos} rotation={[0, yaw, rz]}>
      <mesh geometry={G.ball} material={mat} position={T0} scale={[0.15, 0.15, 0.15]} />
      <Bone a={T0} b={T1} r={0.15} mat={mat} G={G} />
      {limbs}
      <group position={H} rotation={[p.tilt, p.turn, p.roll, "YXZ"]}>
        <mesh geometry={G.head} material={mat} />
        <FaceMesh f={p.face} M={M} G={G} blush={blush} />
      </group>
      {extra}
    </group>
  );
};

// ------------------------------------------------------------------ sala
const ROW_Z = [0, 1.25, 2.5], ROW_Y = [0, 0.42, 0.84];
const NCOL = 6;
const colX = (c: number) => (c - 2.5) * 0.74;
const HERO = { r: 1, c: 3 };
const EMPTY = new Set(["0-5", "2-0", "0-3"]);
const hipSeat = (r: number, c: number): V3 => [colX(c), ROW_Y[r] + 0.5, ROW_Z[r] + 0.02];
const HW = hipSeat(HERO.r, HERO.c);
// local (frente = -z do mundo) -> mundo, para quem está virado para a tela
const toWorld = (hip: V3, l: V3): V3 => [hip[0] - l[0], hip[1] + l[1], hip[2] - l[2]];
const toLocal = (hip: V3, w: V3): V3 => [hip[0] - w[0], w[1] - hip[1], hip[2] - w[2]];

const SEAT_FEET: [V3, V3] = [[0.12, -0.41, 0.42], [-0.12, -0.41, 0.42]];
const STAND_OFF: V3 = [0, 0.3, 0.3];
const standFeet = (k: number): [V3, V3] => SEAT_FEET.map((f) => [f[0], f[1] - STAND_OFF[1] * k, f[2] - STAND_OFF[2] * k]) as [V3, V3];

// ------------------------------------------------------------------ plateia
type Who = { r: number; c: number; i: number };
const PEOPLE: Who[] = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < NCOL; c++) {
  if (r === HERO.r && c === HERO.c) continue;
  if (EMPTY.has(`${r}-${c}`)) continue;
  PEOPLE.push({ r, c, i: PEOPLE.length });
}
const isNeighbor = (w: Who) => (w.r === HERO.r && Math.abs(w.c - HERO.c) === 1) || (w.r === HERO.r - 1 && w.c === HERO.c);
const SHOUT = [{ x: 250, y: 560, txt: "VAI!", d: 0.05 }, { x: 540, y: 330, txt: "LARGA ESSE CELULAR!", d: 0.35 }, { x: 830, y: 520, txt: "COMEÇA!", d: 0.6 }, { x: 290, y: 820, txt: "LEVANTA DAÍ!", d: 0.85 }];

const personPose = (w: Who, t: number) => {
  const hip = hipSeat(w.r, w.c);
  const ph = hash(w.i, 3) * 6;
  const up = er(t, T_UP + hash(w.i, 1) * 0.15, T_UP + 0.35 + hash(w.i, 1) * 0.15) * (1 - er(t, T_WIDE2 - 0.25, T_WIDE2 + 0.35));
  const lean = 0.06 + Math.sin(Math.PI * clamp01(up)) * 0.35 * (up < 1 ? 1 : 0);
  const off: V3 = [0, STAND_OFF[1] * up, STAND_OFF[2] * up];
  const breathe = Math.sin(t * 2.2 + ph) * 0.006;
  const seatH: [V3, V3] = [[0.14, 0.12, 0.3], [-0.14, 0.12, 0.3]];
  // gritando: um punho para cima, o outro apontando para a tela
  const pump = Math.sin(t * 9 + ph) * 0.06;
  const sideA = w.i % 2 === 0 ? 0 : 1;
  const shoutH: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
  shoutH[sideA] = [sideA === 0 ? 0.32 : -0.32, 1.12 + pump, 0.18];
  shoutH[1 - sideA] = [sideA === 0 ? -0.16 : 0.16, 0.72 + pump * 0.4, 0.55];
  const hands = [0, 1].map((i) => mixV(seatH[i], shoutH[i], up)) as [V3, V3];
  let face = mixFace(FACE.neutro, FACE.grita, er(t, T_UP + 0.1, T_UP + 0.35) * (1 - er(t, T_WIDE2 - 0.3, T_WIDE2)));
  face = { ...face, open: face.open > 0.3 ? face.open * (0.8 + 0.2 * Math.sin(t * 11 + ph)) : face.open };
  let turn = 0, tilt = -0.12 + breathe * 2;
  // vizinhos viram para ele quando cai a ficha, e olham para cima quando ele levanta
  if (isNeighbor(w)) {
    const dx = HW[0] - hip[0];
    const look = er(t, T_SUSTO + 0.25, T_SUSTO + 0.55) * (1 - er(t, T_PLANO - 0.2, T_PLANO)) + er(t, T_LEVANTA + 0.25, T_LEVANTA + 0.6);
    turn = clamp01(look) * (w.r === HERO.r ? -Math.sign(dx) * 0.95 : Math.PI * 0.9 * -1);
    if (w.r !== HERO.r) turn = clamp01(look) * -0.9; // da fileira da frente: vira o rosto para trás/lado
    tilt = lerp(tilt, w.r === HERO.r ? -0.15 : -0.1, clamp01(look)) - 0.3 * er(t, T_LEVANTA + 0.3, T_LEVANTA + 0.8);
    face = mixFace(face, FACE.curioso, clamp01(look));
  }
  const pose: Pose = {
    lean, turn, tilt, roll: 0, hands, feet: standFeet(up), face: blinkAt(t, w.i) ? { ...face, lid: 1 } : face,
    pole: [[0.8, -0.6, -0.6], [-0.8, -0.6, -0.6]],
  };
  return { pose, pos: addV(toWorld(hip, [0, 0, 0]), [0, off[1] + breathe, -off[2]]) as V3, up };
};

// ------------------------------------------------------------------ herói
const BUCKET: V3 = [0, 0.2, 0.32];
const PAD_L: V3 = [0, 0.5, 0.42];
const CAL6_L: V3 = [0.46, 0.64, 0.6];
const CAL8_L: V3 = [0.36, 0.42, 0.45];
const CW = 0.62, CH = 0.53;
// posição do dia 17 no calendário (novembro começa no domingo)
const DAY17 = (() => { const k = 16; const col = k % 7, row = Math.floor(k / 7); const px = 34 + col * 64.5 + 32, py = 120 + row * 62 + 31; return { x: (px / 512 - 0.5) * CW, y: (0.5 - py / 440) * CH }; })();

const heroPose = (t: number) => {
  const stand = er(t, T_LEVANTA + 0.05, T_LEVANTA + 0.65);
  const off: V3 = [0, STAND_OFF[1] * stand, STAND_OFF[2] * stand];
  let lean = 0.08 + Math.sin(Math.PI * stand) * 0.38;
  let turn = 0, tilt = -0.12, roll = 0;
  let face = { ...FACE.cansado, lid: 0.35, look: 0.1 };
  // segurando o balde, comendo de vez em quando
  const bk: [V3, V3] = [[0.15, 0.22, 0.32], [-0.15, 0.22, 0.32]];
  let hands: [V3, V3] = [bk[0], bk[1]];
  const eat = [6.0, 8.3, 9.6].reduce((a, t0) => Math.max(a, er(t, t0, t0 + 0.3) * (1 - er(t, t0 + 0.55, t0 + 0.85))), 0);
  hands[0] = mixV(bk[0], [0.04, 0.72, 0.28], eat);
  face = mixFace(face, FACE.neutro, er(t, T_WIDE2, T_WIDE2 + 1.0));
  face = mixFace(face, FACE.pensa, er(t, T_WIDE2 + 1.3, T_FICHA));
  // cai a ficha: susto, mãos para cima
  const su = er(t, T_SUSTO - 0.05, T_SUSTO + 0.15);
  const calm = er(t, T_SUSTO + 0.8, T_PLANO - 0.1);
  hands = [0, 1].map((i) => mixV(hands[i], [i === 0 ? 0.3 : -0.3, 0.98, 0.16], su * (1 - calm))) as [V3, V3];
  hands = [0, 1].map((i) => mixV(hands[i], [i === 0 ? 0.08 : -0.08, 0.5, 0.26], su * calm)) as [V3, V3];
  lean -= 0.12 * su * (1 - calm);
  tilt -= 0.08 * su * (1 - calm);
  face = mixFace(face, FACE.susto, su);
  face = mixFace(face, FACE.curioso, su * calm);
  // plano: segura o bloco, olha para ele e confirma a cada item
  const pl = er(t, T_PLANO - 0.15, T_PLANO + 0.2) * (1 - er(t, T_MEDO - 0.15, T_MEDO + 0.1));
  const padH: [V3, V3] = [[0.21, 0.34, 0.4], [-0.21, 0.34, 0.4]];
  hands = [0, 1].map((i) => mixV(hands[i], padH[i], pl)) as [V3, V3];
  const nod = [ws(41), ws(43), ws(45)].reduce((a, t0) => a + Math.sin(Math.PI * clamp01((t - t0 - 0.15) / 0.35)) * 0.12, 0);
  tilt = lerp(tilt, 0.22 + nod, pl);
  face = mixFace(face, { ...FACE.pensa, brow: 0.02, browUp: 0.01, smile: 0.05, look: -0.9, lid: 0.3 }, pl);
  // medo: estica a mão para o calendário e recua
  const md = er(t, T_MEDO - 0.15, T_MEDO + 0.1) * (1 - er(t, T_LEVANTA - 0.15, T_LEVANTA + 0.1));
  const reach = er(t, T_REACH, T_REACH + 0.3) * (1 - er(t, T_RECUA, T_RECUA + 0.2));
  const recua = er(t, T_RECUA, T_RECUA + 0.22);
  const shake = Math.sin(t * 38) * 0.008 * recua;
  const calT: V3 = [CAL6_L[0] - 0.05, CAL6_L[1] - 0.05, CAL6_L[2] - 0.06];
  const rest6: [V3, V3] = [[0.14, 0.14, 0.3], [-0.14, 0.14, 0.3]];
  const chest: [V3, V3] = [[0.05 + shake, 0.55, 0.24], [-0.08, 0.5 + shake, 0.24]];
  let h6 = [0, 1].map((i) => mixV(rest6[i], chest[i], recua)) as [V3, V3];
  h6[0] = mixV(h6[0], calT, reach);
  hands = [0, 1].map((i) => mixV(hands[i], h6[i], md)) as [V3, V3];
  lean = lerp(lean, 0.08 + 0.1 * reach - 0.16 * recua, md);
  tilt = lerp(tilt, -0.05 - 0.05 * recua, md);
  turn = lerp(turn, -0.25 * (1 - recua * 0.5), md);
  roll += shake * 2 * md;
  face = mixFace(face, mixFace({ ...FACE.curioso, look: 0.4 }, FACE.medo, recua), md);
  // levanta
  const st = er(t, T_LEVANTA - 0.1, T_LEVANTA + 0.2);
  const side: [V3, V3] = [[0.24, 0.06 + off[1] * 0, 0.06], [-0.24, 0.06, 0.06]];
  const sideS = side.map((h) => [h[0], h[1] + off[1], h[2] + off[2]]) as [V3, V3];
  hands = [0, 1].map((i) => mixV(hands[i], mixV([i ? -0.15 : 0.15, 0.2, 0.3], sideS[i], stand), st)) as [V3, V3];
  lean = lerp(lean, 0.08 + Math.sin(Math.PI * stand) * 0.38, st);
  tilt = lerp(tilt, -0.08, st); turn = lerp(turn, 0, st);
  face = mixFace(face, FACE.firme, er(t, T_LEVANTA + 0.2, T_LEVANTA + 0.6));
  // você também: toca o dia no calendário e sorri
  const tq = er(t, T_TOQUE, T_TOQUE + 0.3) * (1 - er(t, CARD_T - 0.8, CARD_T - 0.3));
  const calW = toWorld(HW, addV(CAL8_L, off));
  const dayW: V3 = [calW[0] - DAY17.x, calW[1] + DAY17.y, calW[2] + 0.03];
  const dayL = toLocal(addV(HW, [0, off[1], -off[2]]) as V3, dayW);
  hands[0] = mixV(hands[0], [dayL[0], dayL[1] + off[1], dayL[2] + off[2]], tq);
  face = mixFace(face, FACE.feliz, er(t, T_TOQUE + 0.3, T_TOQUE + 0.7));
  tilt = lerp(tilt, -0.02, tq);
  const breathe = Math.sin(t * 2.3) * 0.007;
  // mãos e pés vêm no referencial do quadril parado (sentado); passam para o quadril atual
  const hl = hands.map((h) => [h[0], h[1] - off[1], h[2] - off[2]]) as [V3, V3];
  const pose: Pose = {
    lean, turn, tilt, roll, hands: hl, feet: standFeet(stand),
    face: blinkAt(t, 0.4) && su < 0.1 ? { ...face, lid: 1 } : face,
    pole: [[0.8, -0.7, -0.5], [-0.8, -0.7, -0.5]],
  };
  const pos: V3 = [HW[0], HW[1] + off[1] + breathe, HW[2] - off[2]];
  return { pose, pos, stand, off, su, pl, md, reach, recua, tq };
};

// ------------------------------------------------------------------ boneco do filme (no sofá, celular)
const SET_Y = 1.0;
const FILM_HIP: V3 = [0.5, SET_Y + 0.64, -12.3];
const filmPose = (t: number): Pose => {
  const thumb = Math.sin(t * 7) * 0.01;
  return {
    lean: 0.12, turn: 0, tilt: 0.12, roll: 0,
    hands: [[0.2, 0.16, 0.14], [-0.12, 0.74 + thumb, 0.4]],
    feet: [[0.03, -0.56, 0.3], [-0.04, -0.6, 0.16]],
    face: blinkAt(t, 2) ? { ...FACE.cansado, lid: 1 } : { ...FACE.cansado, look: -1 },
    pole: [[0.3, 0, 1], [-1, -0.6, 0]],
  };
};

// ------------------------------------------------------------------ câmera
type Cam = { p: V3; q: V3; fov: number };
const C1A: Cam = { p: [0.22, 2.2, -8.85], q: [0.22, 1.8, -12.3], fov: 50 };
const C1B: Cam = { p: [0, 3.0, 8.4], q: [0, 2.85, -9], fov: 50 };
const C2A: Cam = { p: [0.15, 1.7, -5.4], q: [0.15, 1.45, 1.4], fov: 50 };
const C2B: Cam = { p: [0.15, 1.7, -4.9], q: [0.15, 1.45, 1.4], fov: 50 };
const C3: Cam = { p: [HW[0], 1.86, -0.5], q: [HW[0], 1.72, HW[2]], fov: 50 };
const C4A: Cam = { p: [HW[0], 1.85, -1.05], q: [HW[0], 1.66, HW[2]], fov: 50 };
const C4B: Cam = { p: [HW[0], 1.82, -0.8], q: [HW[0], 1.68, HW[2]], fov: 50 };
const C5: Cam = { p: [HW[0] + 0.08, 1.78, -0.55], q: [HW[0], 1.5, HW[2]], fov: 50 };
const C6: Cam = { p: [HW[0] - 0.32, 1.78, -0.95], q: [HW[0] - 0.2, 1.58, 1.0], fov: 50 };
const C7: Cam = { p: [HW[0], 1.9, -2.45], q: [HW[0], 1.62, HW[2]], fov: 50 };
const C8A: Cam = { p: [HW[0] - 0.2, 2.0, -1.7], q: [HW[0] - 0.12, 1.76, 1.0], fov: 50 };
const C8B: Cam = { p: [HW[0] - 0.2, 1.98, -1.35], q: [HW[0] - 0.12, 1.78, 1.0], fov: 50 };
const mixC = (a: Cam, b: Cam, k: number): Cam => ({ p: mixV(a.p, b.p, k), q: mixV(a.q, b.q, k), fov: lerp(a.fov, b.fov, k) });
const camAt = (t: number): Cam => {
  if (t < T_PLAT) {
    // sai de dentro do filme e revela a sala (z em escala logarítmica para o movimento ficar suave)
    const k = er(t, 2.2, 4.5);
    const c = mixC(C1A, C1B, k);
    return { ...c, p: [c.p[0], c.p[1], lerp(C1A.p[2], C1B.p[2], Math.pow(k, 1.15))] };
  }
  if (t < T_WIDE2) return mixC(C2A, C2B, er(t, T_PLAT, T_WIDE2));
  if (t < T_FICHA) return mixC(C2B, C3, er(t, T_WIDE2 + 0.2, T_FICHA - 0.2));
  if (t < T_PLANO) return mixC(C4A, C4B, er(t, T_SUSTO - 0.05, T_SUSTO + 0.5));
  if (t < T_MEDO) return C5;
  if (t < T_LEVANTA) return mixC(C6, { ...C6, p: [C6.p[0], C6.p[1], C6.p[2] + 0.12] }, er(t, T_MEDO, T_LEVANTA));
  if (t < T_CAL) return C7;
  return mixC(C8A, C8B, er(t, T_CAL, CARD_T));
};
const SHIFT = 250; // conteúdo sobe na tela: a legenda fica embaixo
const makeCam = (t: number, cam?: THREE.PerspectiveCamera) => {
  const c = camAt(t);
  const k = cam ?? new THREE.PerspectiveCamera(c.fov, 1080 / 1920, 0.05, 80);
  k.fov = c.fov; k.aspect = 1080 / 1920; k.near = 0.05; k.far = 80;
  const shift = t < T_PLAT ? lerp(60, SHIFT, er(t, 2.2, 4.5)) : SHIFT;
  k.setViewOffset(1080, 1920, 0, shift, 1080, 1920);
  const dr = Math.sin(t * 0.5) * 0.015;
  k.position.set(c.p[0] + dr, c.p[1], c.p[2]);
  k.lookAt(c.q[0], c.q[1], c.q[2]);
  k.updateMatrixWorld(); k.updateProjectionMatrix();
  return k;
};
const toScreen = (cam: THREE.PerspectiveCamera, w: V3) => {
  const v = new THREE.Vector3(w[0], w[1], w[2]).project(cam);
  return [(v.x + 1) * 540, (1 - v.y) * 960, v.z] as [number, number, number];
};

// ------------------------------------------------------------------ texturas em canvas
const mkCanvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return { c, x: c.getContext("2d")!, tx }; };
const glowTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,255,.4)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};
const roundRect = (x: CanvasRenderingContext2D, a: number, b: number, w: number, h: number, r: number) => { x.beginPath(); x.roundRect(a, b, w, h, r); };
const MESES = ["JUL", "AGO", "SET", "OUT", "NOV"];
const drawMes = (x: CanvasRenderingContext2D, mes: string) => {
  x.clearRect(0, 0, 256, 256);
  x.fillStyle = "#e9e6f0"; roundRect(x, 8, 8, 240, 240, 18); x.fill();
  x.fillStyle = GOLD; roundRect(x, 8, 8, 240, 70, 18); x.fill(); x.fillRect(8, 50, 240, 28);
  x.fillStyle = "#07080d"; x.font = `800 46px ${INTER}`; x.textAlign = "center"; x.fillText(mes, 128, 62);
  x.fillStyle = "#b9b5c6";
  for (let i = 0; i < 20; i++) { roundRect(x, 28 + (i % 5) * 42, 96 + Math.floor(i / 5) * 37, 30, 26, 4); x.fill(); }
};
const drawLegFilme = (x: CanvasRenderingContext2D) => {
  x.clearRect(0, 0, 1024, 256);
  x.fillStyle = WHITE; x.font = `800 84px ${INTER}`; x.textAlign = "center";
  x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 16;
  x.fillText("5 meses parado", 512, 100); x.fillText("no mesmo sofá.", 512, 205);
};
const drawJanela = (x: CanvasRenderingContext2D) => {
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#0b1230"); g.addColorStop(1, "#1a2350");
  x.fillStyle = g; x.fillRect(0, 0, 384, 256);
  for (let i = 0; i < 9; i++) { const h = 70 + hash(i, 2) * 120; x.fillStyle = "#121a3a"; x.fillRect(i * 44 - 4, 256 - h, 40, h);
    for (let j = 0; j < 8; j++) if (hash(i, j + 5) > 0.55) { x.fillStyle = "rgba(255,210,122,.75)"; x.fillRect(i * 44 + 6 + (j % 3) * 10, 256 - h + 12 + Math.floor(j / 3) * 22, 6, 9); } }
  x.fillStyle = "#e9e6f0"; x.beginPath(); x.arc(300, 50, 18, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "#2b3050"; x.lineWidth = 10; x.strokeRect(0, 0, 384, 256); x.beginPath(); x.moveTo(192, 0); x.lineTo(192, 256); x.stroke();
};
const ITENS = [{ txt: "Treinar", a: ws(41) }, { txt: "Estudar inglês", a: ws(43) }, { txt: "Ler", a: ws(45) }];
const drawPad = (x: CanvasRenderingContext2D, t: number) => {
  x.clearRect(0, 0, 512, 640);
  x.fillStyle = "#f3efe4"; roundRect(x, 6, 6, 500, 628, 26); x.fill();
  x.fillStyle = GOLD; roundRect(x, 6, 6, 500, 110, 26); x.fill(); x.fillRect(6, 80, 500, 36);
  x.fillStyle = "#07080d"; x.font = `800 66px ${INTER}`; x.textAlign = "center"; x.fillText("PLANO", 256, 86);
  x.strokeStyle = "rgba(120,110,90,.25)"; x.lineWidth = 3;
  for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(40, 250 + i * 110); x.lineTo(472, 250 + i * 110); x.stroke(); }
  ITENS.forEach((it, i) => {
    const k = clamp01((t - it.a) / 0.4); if (k <= 0) return;
    const y = 230 + i * 110;
    x.save(); x.beginPath(); x.rect(100, y - 70, 360 * k + 2, 100); x.clip();
    x.fillStyle = "#15120e"; x.font = `800 54px ${INTER}`; x.textAlign = "left"; x.fillText(it.txt, 104, y);
    x.restore();
    const c = clamp01((t - it.a - 0.35) / 0.2);
    x.strokeStyle = GOLD; x.lineWidth = 5; roundRect(x, 40, y - 44, 44, 44, 8); x.stroke();
    if (c > 0) { x.strokeStyle = "#c48a1c"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(48, y - 22); x.lineTo(60, y - 8); if (c > 0.5) x.lineTo(60 + 22 * (c - 0.5) * 2, y - 8 - 34 * (c - 0.5) * 2); x.stroke(); }
  });
};
const drawCal = (x: CanvasRenderingContext2D, ring: number, h7: number) => {
  x.clearRect(0, 0, 512, 440);
  x.fillStyle = "#f3efe4"; roundRect(x, 4, 4, 504, 432, 26); x.fill();
  x.fillStyle = GOLD; roundRect(x, 4, 4, 504, 96, 26); x.fill(); x.fillRect(4, 70, 504, 30);
  x.fillStyle = "#07080d"; x.font = `800 60px ${INTER}`; x.textAlign = "center"; x.fillText("NOV", 256, 74);
  x.font = `800 28px ${INTER}`;
  for (let d = 0; d < 30; d++) {
    const col = d % 7, row = Math.floor(d / 7);
    const cx = 34 + col * 64.5 + 32, cy = 120 + row * 62 + 31;
    x.fillStyle = "#d9d3c4"; roundRect(x, cx - 26, cy - 24, 52, 48, 8); x.fill();
    x.fillStyle = "#5a5446"; x.fillText(String(d + 1), cx, d === 16 && h7 > 0 ? cy + 10 - 12 * h7 : cy + 10);
  }
  if (ring > 0) {
    const cx = 34 + 2 * 64.5 + 32, cy = 120 + 2 * 62 + 31;
    x.strokeStyle = "#d9971c"; x.lineWidth = 8; x.lineCap = "round";
    x.beginPath(); x.arc(cx, cy, 36, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ring); x.stroke();
  }
  if (h7 > 0) {
    x.globalAlpha = h7; x.fillStyle = "#c48a1c"; x.font = `800 22px ${INTER}`; x.fillText("7h", 34 + 2 * 64.5 + 32, 120 + 2 * 62 + 31 + 22); x.globalAlpha = 1;
  }
};
const drawBalde = (x: CanvasRenderingContext2D) => {
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? "#f3efe4" : GOLD; x.fillRect(i * 22, 0, 22, 128); }
};

// ------------------------------------------------------------------ mundo
const SCR = { x0: -4, x1: 4, y0: 0.95, y1: 5.45, z: -9 };
const World: React.FC<{ t: number; ok: boolean }> = ({ t, ok }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const add = (color: string, op: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const std = (color: string, rough = 0.9, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.3 });
    const mes = mkCanvas(256, 256), leg = mkCanvas(1024, 256), jan = mkCanvas(384, 256), pad = mkCanvas(512, 640), cal = mkCanvas(512, 440), bal = mkCanvas(264, 128);
    drawJanela(jan.x); jan.tx.needsUpdate = true; drawBalde(bal.x); bal.tx.needsUpdate = true;
    const M = {
      guy: new THREE.MeshPhysicalMaterial({ color: "#f2bb56", metalness: 0.75, roughness: 0.28, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.14, envMapIntensity: 1.0 }),
      gray: [new THREE.MeshStandardMaterial({ color: "#8c94a8", roughness: 0.55, metalness: 0.25, envMapIntensity: 0.6 }), new THREE.MeshStandardMaterial({ color: "#7a8296", roughness: 0.55, metalness: 0.25, envMapIntensity: 0.6 }), new THREE.MeshStandardMaterial({ color: "#9aa1b2", roughness: 0.55, metalness: 0.25, envMapIntensity: 0.6 })],
      pupil: new THREE.MeshStandardMaterial({ color: "#1a1008", roughness: 0.4 }),
      white: new THREE.MeshStandardMaterial({ color: "#fbf6ea", roughness: 0.3, emissive: "#3a3328", emissiveIntensity: 0.45 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshStandardMaterial({ color: "#2a0d0d", roughness: 0.6 }),
      blush: new THREE.MeshBasicMaterial({ color: "#ff6a5a", transparent: true, opacity: 0, depthWrite: false }),
      seat: std("#3a161c", 0.85), seatDark: std("#24101a", 0.9), arm: std("#151622", 0.6, 0.3),
      floor: std("#0e0f16", 1), riser: std("#121320", 0.95), wall: std("#0a0b11", 1), wallSide: std("#11121b", 1),
      setFloor: std("#2a2420", 0.95), setWall: std("#252a3a", 0.95), sofa: std("#39405a", 0.85), sofaDark: std("#2c3247", 0.9), rug: std("#4a3a2c", 1),
      lampShade: new THREE.MeshStandardMaterial({ color: "#ffe2a8", emissive: "#ffb24a", emissiveIntensity: 1.6, roughness: 0.6, side: THREE.DoubleSide }),
      pole: std("#444a5e", 0.4, 0.6),
      phone: new THREE.MeshStandardMaterial({ color: "#0d0f18", roughness: 0.3, metalness: 0.4 }),
      phoneScr: new THREE.MeshBasicMaterial({ color: "#9fc4ff", toneMapped: false }),
      mes: new THREE.MeshBasicMaterial({ map: mes.tx, transparent: true, toneMapped: false, color: "#d8d4cc" }),
      leg: new THREE.MeshBasicMaterial({ map: leg.tx, transparent: true, toneMapped: false, depthWrite: false }),
      jan: new THREE.MeshBasicMaterial({ map: jan.tx, toneMapped: false, color: "#b8bcd0" }),
      pad: new THREE.MeshStandardMaterial({ map: pad.tx, transparent: true, roughness: 0.8, emissive: "#ffffff", emissiveMap: pad.tx, emissiveIntensity: 0.35, side: THREE.DoubleSide }),
      cal: new THREE.MeshBasicMaterial({ map: cal.tx, transparent: true, opacity: 0.9, toneMapped: false, side: THREE.DoubleSide }),
      calGlow: add("#ffb64a", 0.5), bucket: new THREE.MeshStandardMaterial({ map: bal.tx, roughness: 0.6 }),
      corn: std("#fff1c9", 0.7), bar: new THREE.MeshBasicMaterial({ color: "#2c3045" }), barFill: new THREE.MeshBasicMaterial({ color: GOLD, toneMapped: false }),
      sheen: add("#9fb0ff", 0.03), beam: add("#cfd8ff", 0.035), sconce: new THREE.MeshBasicMaterial({ color: "#ffcf7a", toneMapped: false }),
    };
    const G = {
      cyl: new THREE.CylinderGeometry(1, 1, 1, 14), ball: new THREE.SphereGeometry(1, 18, 12), head: new THREE.SphereGeometry(0.2, 32, 22),
      eyeW: new THREE.SphereGeometry(0.05, 20, 14), eyeP: new THREE.SphereGeometry(0.03, 16, 12), eyeS: new THREE.SphereGeometry(0.008, 8, 6),
      brow: new THREE.CapsuleGeometry(0.012, 0.056, 4, 8).rotateX(Math.PI / 2), blush: new THREE.SphereGeometry(0.045, 14, 10),
      mouthO: new THREE.SphereGeometry(0.045, 18, 12), mouthL: new THREE.TorusGeometry(0.058, 0.012, 8, 24, 2.1),
      cush: new RoundedBoxGeometry(0.6, 0.14, 0.52, 3, 0.05), back: new RoundedBoxGeometry(0.6, 0.72, 0.12, 3, 0.05), armr: new RoundedBoxGeometry(0.08, 0.1, 0.5, 2, 0.03),
      sofaSeat: new RoundedBoxGeometry(2.4, 0.3, 0.9, 4, 0.1), sofaBack: new RoundedBoxGeometry(2.4, 0.75, 0.25, 4, 0.1), sofaArm: new RoundedBoxGeometry(0.25, 0.55, 0.95, 4, 0.1),
      pouf: new RoundedBoxGeometry(0.8, 0.35, 0.6, 4, 0.1), corn: new THREE.IcosahedronGeometry(0.026, 0),
      bucket: new THREE.CylinderGeometry(0.13, 0.1, 0.22, 24, 1, true), box: new THREE.BoxGeometry(1, 1, 1),
      beam: new THREE.ConeGeometry(1, 1, 32, 1, true),
    };
    const glow = glowTex();
    const sp = (color: string, op: number) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    const S = { hero: sp("#ff9a2a", 0.25), lamp: sp("#ffb24a", 0.5), phone: sp("#8fb4ff", 0.5), sconce: sp("#ffb24a", 0.45), scr: sp("#8fa4ff", 0.12), card: sp("#ffb64a", 0.35) };
    return { M, G, S, mes, leg, pad, cal };
  }, []);
  const { M, G, S } = R;

  // textos em canvas (desenhados depois que a fonte carregou)
  {
    drawMes(R.mes.x, MESES[Math.min(4, Math.floor(t / 0.85))]); R.mes.tx.needsUpdate = true;
    drawLegFilme(R.leg.x); R.leg.tx.needsUpdate = true; void ok;
    drawPad(R.pad.x, t); R.pad.tx.needsUpdate = true;
    const ring = er(t, T_TOQUE + 0.2, T_TOQUE + 0.55), h7 = er(t, T_TOQUE + 0.45, T_TOQUE + 0.7);
    drawCal(R.cal.x, ring, h7); R.cal.tx.needsUpdate = true;
  }

  makeCam(t, camera as THREE.PerspectiveCamera);
  const hero = heroPose(t);
  const flick = 1 + 0.06 * Math.sin(t * 13) + 0.04 * Math.sin(t * 5.3);
  M.blush.opacity = 0.45 * hero.pose.face.blush;
  const prog = clamp01(0.55 + t * 0.03);

  // pipoca voando quando cai a ficha
  const bucketW = toWorld([hero.pos[0], hero.pos[1], hero.pos[2]], BUCKET);
  const corn = Array.from({ length: 16 }, (_, i) => {
    const age = t - (T_SUSTO + 0.02 + hash(i, 1) * 0.08);
    if (age < 0 || age > 1.2) return null;
    const vx = (hash(i, 2) - 0.5) * 1.4, vy = 1.4 + hash(i, 3) * 1.1, vz = -(0.2 + hash(i, 4) * 0.8);
    return <mesh key={i} geometry={G.corn} material={M.corn} position={[bucketW[0] + vx * age, bucketW[1] + 0.12 + vy * age - 4.9 * age * age, bucketW[2] + vz * age]} rotation={[age * 9 + i, age * 7, i]} />;
  });
  const showBucket = t < T_PLANO;

  // assentos e degraus
  const seats: React.ReactNode[] = [];
  for (let r = 0; r < 3; r++) {
    seats.push(<mesh key={`rs${r}`} geometry={G.box} material={M.riser} position={[0, ROW_Y[r] / 2 - 0.001, ROW_Z[r] + 0.2]} scale={[6, Math.max(0.002, ROW_Y[r]), 1.25]} />);
    for (let c = 0; c < NCOL; c++) {
      const x = colX(c), y = ROW_Y[r], z = ROW_Z[r];
      seats.push(
        <group key={`s${r}${c}`} position={[x, y, z]}>
          <mesh geometry={G.cush} material={M.seat} position={[0, 0.4, 0.02]} />
          <mesh geometry={G.back} material={M.seatDark} position={[0, 0.75, 0.32]} rotation-x={-0.1} />
          <mesh geometry={G.armr} material={M.arm} position={[0.35, 0.6, 0.05]} />
          <mesh geometry={G.box} material={M.arm} position={[0, 0.17, 0.05]} scale={[0.12, 0.34, 0.12]} />
        </group>,
      );
    }
  }
  const people = PEOPLE.map((w) => {
    const pp = personPose(w, t);
    return <Figure key={w.i} p={pp.pose} pos={pp.pos} yaw={Math.PI} mat={M.gray[w.i % 3]} M={M} G={G} />;
  });

  // calendário flutuante (cenas 6 e 8)
  const cal6 = er(t, T_MEDO - 0.05, T_MEDO + 0.3) * (1 - er(t, T_LEVANTA - 0.2, T_LEVANTA)) * (1 - 0.35 * er(t, T_RECUA, T_RECUA + 0.3));
  const cal8 = er(t, T_CAL - 0.05, T_CAL + 0.25);
  const calK = Math.max(cal6, cal8);
  const calPos = cal8 > 0 ? toWorld([HW[0], HW[1] + hero.off[1], HW[2] - hero.off[2]], CAL8_L) : toWorld(HW, CAL6_L);
  const recuaS = 1 - 0.12 * er(t, T_RECUA, T_RECUA + 0.3) * (cal8 > 0 ? 0 : 1);
  const bob = Math.sin(t * 2.1) * 0.01;
  const pad = hero.pl;
  const padW = toWorld([hero.pos[0], hero.pos[1], hero.pos[2]], PAD_L);
  const hy = hero.pos[1];
  return (
    <>
      <ambientLight intensity={0.06} color="#9aa4c8" />
      {/* luz da tela batendo na plateia */}
      <pointLight position={[0, 3.2, -8.4]} intensity={26 * flick} distance={30} decay={1.25} color="#cdd6ff" />
      <pointLight position={[0, 1.8, -3]} intensity={3.5 * flick} distance={9} decay={1.4} color="#c6d0ff" />
      {/* arandelas douradas nas paredes */}
      {[[-5.4, 2.6, 0.5], [5.4, 2.6, 0.5], [-5.4, 2.6, 3.2], [5.4, 2.6, 3.2], [-5.4, 2.6, -4], [5.4, 2.6, -4]].map((p, i) => (
        <group key={i}>
          <pointLight position={[p[0] * 0.95, p[1], p[2]]} intensity={1.6} distance={4} decay={1.6} color="#ffb85a" />
          <mesh geometry={G.box} material={M.sconce} position={p as V3} scale={[0.05, 0.22, 0.12]} />
          <sprite material={S.sconce} position={[p[0] * 0.99, p[1], p[2]]} scale={[1.0, 1.0, 1]} />
        </group>
      ))}
      {/* luz dourada sobre o herói quando ele levanta */}
      <pointLight position={[HW[0], hy + 1.9, HW[2] - 0.6]} intensity={6 * er(t, T_LEVANTA, T_LEVANTA + 0.8)} distance={4} decay={1.5} color="#ffbe62" />
      <pointLight position={[HW[0], hy + 0.9, HW[2] - 0.9]} intensity={1.3} distance={2.2} decay={1.6} color="#ffc66a" />

      {/* sala */}
      <mesh geometry={G.box} material={M.floor} position={[0, -0.05, 0]} scale={[12, 0.1, 30]} />
      <mesh geometry={G.box} material={M.wallSide} position={[-5.6, 4, 0]} scale={[0.1, 8, 30]} />
      <mesh geometry={G.box} material={M.wallSide} position={[5.6, 4, 0]} scale={[0.1, 8, 30]} />
      <mesh geometry={G.box} material={M.wall} position={[0, 4, 9.5]} scale={[12, 8, 0.1]} />
      {seats}
      {/* parede da tela com a abertura */}
      <mesh geometry={G.box} material={M.wall} position={[-5.3, 4, SCR.z]} scale={[2.6, 8, 0.1]} />
      <mesh geometry={G.box} material={M.wall} position={[5.3, 4, SCR.z]} scale={[2.6, 8, 0.1]} />
      <mesh geometry={G.box} material={M.wall} position={[0, (SCR.y1 + 8) / 2, SCR.z]} scale={[8.2, 8 - SCR.y1, 0.1]} />
      <mesh geometry={G.box} material={M.wall} position={[0, SCR.y0 / 2, SCR.z]} scale={[8.2, SCR.y0, 0.1]} />
      <mesh position={[0, (SCR.y0 + SCR.y1) / 2, SCR.z + 0.06]} material={M.sheen}><planeGeometry args={[8, 4.5]} /></mesh>
      <sprite material={S.scr} position={[0, 3.2, SCR.z + 0.2]} scale={[11, 7, 1]} />
      {/* barra de progresso do filme */}
      <mesh position={[0, SCR.y0 + 0.16, SCR.z + 0.08]} material={M.bar}><planeGeometry args={[7.4, 0.05]} /></mesh>
      <mesh position={[-3.7 + 3.7 * prog, SCR.y0 + 0.16, SCR.z + 0.085]} material={M.barFill}><planeGeometry args={[7.4 * prog, 0.05]} /></mesh>
      {/* feixe do projetor */}
      <mesh geometry={G.beam} material={M.beam} position={[0, 3.9, 0.3]} rotation-x={-Math.PI / 2 + 0.07} scale={[4.6, 18.5, 2.8]} />

      {/* o filme: cômodo atrás da tela */}
      <group>
        <mesh geometry={G.box} material={M.setFloor} position={[0, SET_Y - 0.05, -12]} scale={[11, 0.1, 6.5]} />
        <mesh geometry={G.box} material={M.setWall} position={[0, SET_Y + 3, -14.6]} scale={[11, 6, 0.1]} />
        <mesh geometry={G.box} material={M.rug} position={[0, SET_Y + 0.01, -11.7]} scale={[3.2, 0.02, 2.2]} />
        <mesh geometry={G.sofaSeat} material={M.sofa} position={[0, SET_Y + 0.33, -12.35]} />
        <mesh geometry={G.sofaBack} material={M.sofaDark} position={[0, SET_Y + 0.78, -12.85]} rotation-x={-0.12} />
        <mesh geometry={G.sofaArm} material={M.sofaDark} position={[-1.3, SET_Y + 0.4, -12.35]} />
        <mesh geometry={G.sofaArm} material={M.sofaDark} position={[1.3, SET_Y + 0.4, -12.35]} />
        <mesh position={[-1.05, SET_Y + 1.5, -14.53]} material={M.jan}><planeGeometry args={[1.3, 0.87]} /></mesh>
        <mesh position={[1.0, SET_Y + 1.55, -14.53]} material={M.mes}><planeGeometry args={[0.46, 0.46]} /></mesh>
        <mesh position={[0.3, SET_Y + 2.12, -14.5]} material={M.leg}><planeGeometry args={[2.6, 0.65]} /></mesh>
        {/* luminária */}
        <mesh geometry={G.cyl} material={M.pole} position={[1.85, SET_Y + 0.75, -13.4]} scale={[0.025, 1.5, 0.025]} />
        <mesh geometry={G.beam} material={M.lampShade} position={[1.85, SET_Y + 1.6, -13.4]} scale={[0.26, 0.32, 0.26]} />
        <sprite material={S.lamp} position={[1.85, SET_Y + 1.5, -13.3]} scale={[1.4, 1.4, 1]} />
        <pointLight position={[1.85, SET_Y + 1.45, -13.2]} intensity={4} distance={5} decay={1.5} color="#ffb24a" />
        <pointLight position={[0, SET_Y + 2.6, -10.2]} intensity={2.2} distance={6} decay={1.4} color="#aab6e6" />
        <Figure p={filmPose(t)} pos={FILM_HIP} yaw={0} rz={Math.PI / 2} mat={M.guy} M={M} G={G}
          extra={<group position={[-0.13, 0.8, 0.46]} rotation={[0.15, Math.PI - 0.25, 0]}>
            <mesh geometry={G.box} material={M.phone} scale={[0.1, 0.17, 0.012]} />
            <mesh position={[0, 0, 0.007]} material={M.phoneScr}><planeGeometry args={[0.088, 0.155]} /></mesh>
          </group>} />
        <pointLight position={[FILM_HIP[0] - 0.84, FILM_HIP[1] + 0.05, FILM_HIP[2] + 0.4]} intensity={1.6} distance={1.4} decay={1.5} color="#8fb4ff" />
      </group>

      {people}
      {/* herói */}
      <Figure p={hero.pose} pos={hero.pos} yaw={Math.PI} mat={M.guy} M={M} G={G} blush={M.blush}
        extra={<>
          {showBucket && (
            <group position={BUCKET}>
              <mesh geometry={G.bucket} material={M.bucket} />
              {Array.from({ length: 14 }, (_, i) => (t < T_SUSTO || i < 7) && <mesh key={i} geometry={G.corn} material={M.corn} position={[(hash(i, 7) - 0.5) * 0.2, 0.11 + hash(i, 8) * 0.05, (hash(i, 9) - 0.5) * 0.2]} rotation={[i, i * 2, 0]} />)}
            </group>
          )}
          {pad > 0.01 && (
            <group position={PAD_L} rotation-x={-0.5} scale={0.6 + 0.4 * pad}>
              <mesh material={M.pad} rotation-y={0}><planeGeometry args={[0.42, 0.525]} /></mesh>
            </group>
          )}
        </>} />
      {!showBucket && <group position={[HW[0] - 0.42, ROW_Y[HERO.r], HW[2] - 0.12]}><mesh geometry={G.bucket} material={M.bucket} position={[0, 0.11, 0]} /></group>}
      <sprite material={S.hero} position={[hero.pos[0], hero.pos[1] + 0.6, hero.pos[2] + 0.15]} scale={[1.6 + 0.6 * hero.stand, 2.0 + 0.6 * hero.stand, 1]} />
      {corn}
      {calK > 0.01 && (
        <group position={[calPos[0], calPos[1] + bob, calPos[2]]} rotation-y={Math.PI} scale={calK * recuaS}>
          <sprite material={S.card} scale={[1.1, 1.0, 1]} position={[0, 0, -0.05]} />
          <mesh material={M.calGlow} position={[0, 0, -0.006]}><planeGeometry args={[CW + 0.04, CH + 0.04]} /></mesh>
          <mesh material={M.cal}><planeGeometry args={[CW, CH]} /></mesh>
        </group>
      )}
    </>
  );
};

// ------------------------------------------------------------------ textos
const Balao: React.FC<{ x: number; y: number; txt: string; p: number }> = ({ x, y, txt, p }) => {
  if (p <= 0.01) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,-100%) scale(${p})`, transformOrigin: "50% 100%" }}>
      <div style={{ background: WHITE, color: BG, fontFamily: INTER, fontWeight: 800, fontSize: 40, padding: "14px 26px", borderRadius: 20, whiteSpace: "nowrap", boxShadow: "0 10px 30px rgba(0,0,0,.6)" }}>{txt}</div>
      <div style={{ width: 0, height: 0, margin: "0 auto", borderLeft: "16px solid transparent", borderRight: "16px solid transparent", borderTop: `22px solid ${WHITE}` }} />
    </div>
  );
};
const KEY = /^(filme|assistindo|plateia|gritando|fazer|diferente|vida|ficha|sei|fazendo|medo|comprometer|sabe|também)$/i;
const GROUPS: [number, number][] = (() => {
  const g: [number, number][] = [];
  let s = 0, n = 0;
  for (let i = 0; i < W.length; i++) {
    n++;
    const w = W[i].w;
    if (/[.?!]$/.test(w) || /\.\.\.$/.test(w) || (/,$/.test(w) && n >= 3) || n >= 6 || i === W.length - 1) { g.push([s, i]); s = i + 1; n = 0; }
  }
  return g;
})();
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  let gi = -1;
  GROUPS.forEach(([s], i) => { if (t >= ws(s) - 0.1) gi = i; });
  if (gi < 0 || t > CARD_T - 0.2) return null;
  const [s, e] = GROUPS[gi];
  const words = Array.from({ length: e - s + 1 }, (_, k) => ({ i: s + k, txt: W[s + k].w }));
  const gin = er(t, ws(s) - 0.1, ws(s) + 0.08);
  return (
    <div style={{ position: "absolute", top: 1350, left: 120, width: 840, textAlign: "center", opacity: gin }}>
      <div style={{ fontFamily: INTER, fontSize: 54, lineHeight: 1.25, color: WHITE, textShadow: "0 3px 14px rgba(0,0,0,.85)" }}>
        {words.map((w) => {
          const on = er(t, W[w.i].s - 0.06, W[w.i].s + 0.06);
          const key = KEY.test(w.txt.replace(/[.,!?]/g, ""));
          return <span key={w.i} style={{ display: "inline-block", marginRight: 13, opacity: 0.3 + 0.7 * on, fontWeight: 800, color: key && on > 0.5 ? GOLD : on > 0.5 ? WHITE : MUTED }}>{w.txt}</span>;
        })}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ composição
export const Plateia3D: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const cam = makeCam(t);
  const fadeIn = 1 - er(t, 0, 0.5);
  // balões sobre quem grita
  void cam;
  const baloes = t > T_PLAT && t < T_WIDE2 ? SHOUT.map((s, i) => {
    const { x, y } = s;
    const a = T_UP + 0.2 + s.d;
    const p = clamp01((t - a) / 0.22);
    const pop = p >= 1 ? 1 + 0.06 * Math.sin(clamp01((t - a - 0.22) / 0.25) * Math.PI) : p;
    const out = 1 - er(t, T_WIDE2 - 0.35, T_WIDE2 - 0.05);
    const half = Math.max(110, s.txt.length * 12.5 + 30);
    return <Balao key={i} x={Math.max(120 + half, Math.min(960 - half, x))} y={y} txt={s.txt} p={pop * out} />;
  }) : null;
  return (
    <AbsoluteFill style={{ background: BG }}>
      {ok && (
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 50, position: [0, 2, 8] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <World t={t} ok={ok} />
        </ThreeCanvas>
      )}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 38%, rgba(0,0,0,0) 45%, rgba(0,0,0,.55) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,7,11,.75) 0%, rgba(6,7,11,0) 16%, rgba(6,7,11,0) 62%, rgba(6,7,11,.92) 76%, rgba(6,7,11,.96) 100%)" }} />
      {baloes}
      <Legenda t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 228, left: 508, width: 64, opacity: 0.7, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: fadeIn }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
