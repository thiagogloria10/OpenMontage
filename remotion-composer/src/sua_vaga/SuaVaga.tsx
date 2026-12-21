import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Animação 3D — "Sua vaga": tela dividida (VOCÊ no celular × ALGUÉM estudando), relógio girando,
// depois a vaga: ALGUÉM é contratado e VOCÊ chega tarde. Só música. Frase no fim, águia em cima, cartão final.
export const FPS = 30;
const D = "sua_vaga";
const INTER = "InterSV";
const SERIF = "PlayfairSV";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BG = "#06070b";

export const T_SPLIT = 9.6;   // fim da tela dividida
const T_TXT = 14.3;           // frase final
const CARD_T = 17.9;
export const TOTAL = CARD_T + CARTAO_DUR;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const bell = (t: number, a: number, b: number, f = 0.25) => er(t, a, a + f) * (1 - er(t, b - f, b));
type V3 = [number, number, number];
const mixV = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const fs = [
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
      new FontFace(SERIF, `url(${staticFile(`${D}/playfair-display-latin-700-italic.woff2`)})`, { weight: "700", style: "italic" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; })
      .then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

// ------------------------------------------------------------------ rosto e boneco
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
// roupas: moletom (com capuz, cordões, bolso canguru, punhos e barra canelados), jeans com barra dobrada e tênis;
// camisa social com manga dobrada, botões e cinto; terno com lapela, botões, lenço no bolso, punho da camisa e abotoadura.
type Outfit = { kind: "hoodie" | "shirt" | "suit"; top: THREE.Material; pants: THREE.Material; shoes: THREE.Material; tie?: THREE.Material; vest?: THREE.Material; lapel?: THREE.Material; square?: THREE.Material; pin?: boolean };
const Figure: React.FC<{ p: Pose; pos: V3; yaw: number; rz?: number; mat: THREE.Material; M: any; G: any; blush?: THREE.Material; extra?: React.ReactNode; o?: Outfit }> = ({ p, pos, yaw, rz = 0, mat, M, G, blush, extra, o }) => {
  const top = o?.top ?? mat, pants = o?.pants ?? mat, shoes = o?.shoes ?? mat;
  const kind = o?.kind;
  const cl = Math.cos(p.lean), sl = Math.sin(p.lean);
  const C = new THREE.Vector3(0, 0.55 * cl, 0.55 * sl);
  const T0 = new THREE.Vector3(0, 0.12 * cl, 0.12 * sl), T1 = new THREE.Vector3(0, 0.48 * cl, 0.48 * sl);
  const H = new THREE.Vector3(0, 0.86 * cl, 0.86 * sl);
  const limbs: React.ReactNode[] = [];
  const at = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k);
  [0, 1].forEach((i) => {
    const sx = i === 0 ? 1 : -1;
    // braço
    const S = C.clone().add(new THREE.Vector3(sx * 0.17, -0.03 * cl, -0.03 * sl));
    const poleA = p.pole ? vec(p.pole[i]) : new THREE.Vector3(sx * 0.7, -1, -0.5);
    const a = ik(S, vec(p.hands[i]), UA, FA, poleA);
    const T = a.T, E = a.E;
    if (!o) {
      limbs.push(<mesh key={`s${i}`} geometry={G.ball} material={mat} position={S} scale={[0.065, 0.065, 0.065]} />);
      limbs.push(<Bone key={`u${i}`} a={S} b={E} r={0.06} mat={mat} G={G} />);
      limbs.push(<Bone key={`f${i}`} a={E} b={T} r={0.055} mat={mat} G={G} />);
    } else {
      limbs.push(<mesh key={`s${i}`} geometry={G.ball} material={top} position={S} scale={kind === "suit" ? [0.082, 0.07, 0.08] : [0.074, 0.072, 0.074]} />);
      limbs.push(<Bone key={`u${i}`} a={S} b={E} r={kind === "hoodie" ? 0.072 : 0.066} mat={top} G={G} />);
      if (kind === "hoodie") {
        limbs.push(<Bone key={`f${i}`} a={E} b={at(T, E, 0.2)} r={0.068} mat={top} G={G} />);
        limbs.push(<Bone key={`c${i}`} a={at(T, E, 0.21)} b={at(T, E, 0.1)} r={0.062} mat={M.rib} G={G} />);
        limbs.push(<Bone key={`w${i}`} a={at(T, E, 0.11)} b={T} r={0.044} mat={mat} G={G} />);
      } else if (kind === "shirt") {
        // manga dobrada até o meio do antebraço
        limbs.push(<Bone key={`f${i}`} a={E} b={at(T, E, 0.55)} r={0.064} mat={top} G={G} />);
        limbs.push(<Bone key={`c${i}`} a={at(T, E, 0.62)} b={at(T, E, 0.48)} r={0.072} mat={top} G={G} />);
        limbs.push(<Bone key={`w${i}`} a={at(T, E, 0.5)} b={T} r={0.05} mat={mat} G={G} />);
      } else {
        limbs.push(<Bone key={`f${i}`} a={E} b={at(T, E, 0.2)} r={0.064} mat={top} G={G} />);
        limbs.push(<Bone key={`c${i}`} a={at(T, E, 0.21)} b={at(T, E, 0.11)} r={0.055} mat={M.collar} G={G} />);
        const cuff = at(T, E, 0.15);
        limbs.push(<mesh key={`g${i}`} geometry={G.ball} material={M.goldTrim} position={[cuff.x + sx * 0.05, cuff.y, cuff.z]} scale={[0.012, 0.012, 0.012]} />);
        [0.25, 0.29, 0.33].forEach((k, j) => { const b = at(T, E, k); limbs.push(<mesh key={`sb${i}${j}`} geometry={G.ball} material={M.buttonDark} position={[b.x + sx * 0.062, b.y, b.z]} scale={[0.009, 0.009, 0.009]} />); });
        limbs.push(<Bone key={`w${i}`} a={at(T, E, 0.12)} b={T} r={0.045} mat={mat} G={G} />);
      }
    }
    limbs.push(<mesh key={`h${i}`} geometry={G.ball} material={mat} position={T} scale={[0.068, 0.068, 0.068]} />);
    // perna
    const Hj = new THREE.Vector3(sx * 0.09, 0.02, 0);
    const l = ik(Hj, vec(p.feet[i]), TH, SH, new THREE.Vector3(sx * 0.15, 0.2, 1));
    limbs.push(<mesh key={`p${i}`} geometry={G.ball} material={pants} position={Hj} scale={o ? [0.088, 0.088, 0.088] : [0.08, 0.08, 0.08]} />);
    limbs.push(<Bone key={`t${i}`} a={Hj} b={l.E} r={o ? 0.084 : 0.075} mat={pants} G={G} />);
    limbs.push(<Bone key={`k${i}`} a={l.E} b={l.T} r={o ? (kind === "hoodie" ? 0.08 : 0.076) : 0.07} mat={pants} G={G} />);
    const F: V3 = [l.T.x, l.T.y - 0.035, l.T.z + 0.06];
    if (!o) {
      limbs.push(<mesh key={`o${i}`} geometry={G.ball} material={mat} position={F} scale={[0.075, 0.06, 0.13]} />);
    } else if (kind === "hoodie") {
      // barra dobrada do jeans e tênis com sola, faixa e cadarço
      limbs.push(<Bone key={`j${i}`} a={at(l.T, l.E, 0.03)} b={at(l.T, l.E, 0.14)} r={0.09} mat={M.denimLight} G={G} />);
      limbs.push(<mesh key={`o${i}`} geometry={G.ball} material={shoes} position={F} scale={[0.08, 0.062, 0.14]} />);
      limbs.push(<mesh key={`ol${i}`} geometry={G.ball} material={M.sole} position={[F[0], F[1] - 0.035, F[2]]} scale={[0.083, 0.03, 0.145]} />);
      limbs.push(<mesh key={`os${i}`} geometry={G.ball} material={M.stripe} position={[F[0] + sx * 0.012, F[1] - 0.004, F[2] - 0.01]} scale={[0.074, 0.018, 0.1]} />);
      limbs.push(<mesh key={`oc${i}`} geometry={G.box} material={M.lace} position={[F[0], F[1] + 0.045, F[2] + 0.04]} rotation-x={0.45} scale={[0.05, 0.012, 0.075]} />);
    } else {
      // sapato social: bico, sola e salto
      limbs.push(<mesh key={`o${i}`} geometry={G.ball} material={shoes} position={[F[0], F[1], F[2] + 0.01]} scale={[0.072, 0.055, 0.145]} />);
      limbs.push(<mesh key={`ol${i}`} geometry={G.box} material={M.sole} position={[F[0], F[1] - 0.038, F[2] + 0.02]} scale={[0.13, 0.016, 0.27]} />);
      limbs.push(<mesh key={`oh${i}`} geometry={G.box} material={M.sole} position={[F[0], F[1] - 0.03, F[2] - 0.085]} scale={[0.12, 0.03, 0.07]} />);
    }
  });
  const tie = o?.tie ?? M.tie; const pin = o?.pin;
  return (
    <group position={pos} rotation={[0, yaw, rz]}>
      <mesh geometry={G.ball} material={o ? pants : mat} position={T0} scale={o ? [0.158, 0.158, 0.158] : [0.15, 0.15, 0.15]} />
      <Bone a={T0} b={T1} r={o ? 0.16 : 0.15} mat={top} G={G} />
      {o && <mesh geometry={G.ball} material={top} position={T1} scale={[0.16, 0.1, 0.16]} />}
      {o && <mesh geometry={G.cyl} material={mat} position={[0, 0.7 * cl, 0.7 * sl]} rotation-x={p.lean} scale={[0.06, 0.12, 0.06]} />}
      {o && (
        <group rotation-x={p.lean}>
          {kind === "hoodie" && <>
            {/* barra canelada, bolso canguru com costura, capuz e cordões */}
            <mesh geometry={G.cyl} material={M.rib} position={[0, 0.1, 0]} scale={[0.166, 0.07, 0.166]} />
            <mesh geometry={G.rbox} material={top} position={[0, 0.22, 0.152]} scale={[0.22, 0.12, 0.03]} />
            <mesh geometry={G.box} material={M.seam} position={[0.1, 0.22, 0.168]} rotation-z={0.35} scale={[0.008, 0.11, 0.006]} />
            <mesh geometry={G.box} material={M.seam} position={[-0.1, 0.22, 0.168]} rotation-z={-0.35} scale={[0.008, 0.11, 0.006]} />
            <mesh geometry={G.box} material={M.seam} position={[0, 0.282, 0.167]} scale={[0.16, 0.006, 0.006]} />
            <mesh geometry={G.torus} material={M.hood} position={[0, 0.6, -0.01]} rotation-x={Math.PI / 2 - 0.35} scale={[1, 1, 1]} />
            <mesh geometry={G.ball} material={M.hood} position={[0, 0.66, -0.13]} scale={[0.17, 0.14, 0.1]} />
            {[1, -1].map((k) => (
              <group key={k}>
                <mesh geometry={G.cyl} material={M.lace2} position={[k * 0.045, 0.49, 0.162]} rotation-z={k * 0.08} scale={[0.006, 0.17, 0.006]} />
                <mesh geometry={G.cyl} material={M.metalTip} position={[k * 0.052, 0.4, 0.164]} scale={[0.009, 0.025, 0.009]} />
              </group>
            ))}
            <mesh geometry={G.rbox} material={M.patch} position={[0.075, 0.44, 0.158]} scale={[0.05, 0.05, 0.01]} />
          </>}
          {kind === "shirt" && <>
            {/* gola, vista com botões, bolso e cinto */}
            <mesh geometry={G.box} material={M.collar} position={[0.055, 0.6, 0.12]} rotation={[0.3, 0, -0.5]} scale={[0.075, 0.05, 0.06]} />
            <mesh geometry={G.box} material={M.collar} position={[-0.055, 0.6, 0.12]} rotation={[0.3, 0, 0.5]} scale={[0.075, 0.05, 0.06]} />
            <mesh geometry={G.box} material={M.placket} position={[0, 0.33, 0.16]} scale={[0.03, 0.34, 0.006]} />
            {[0.46, 0.38, 0.3, 0.22].map((y) => <mesh key={y} geometry={G.ball} material={M.button} position={[0, y, 0.165]} scale={[0.009, 0.009, 0.005]} />)}
            <mesh geometry={G.box} material={M.seam} position={[0.08, 0.43, 0.162]} scale={[0.06, 0.004, 0.004]} />
            <mesh geometry={G.cyl} material={M.belt} position={[0, 0.13, 0]} scale={[0.164, 0.035, 0.164]} />
            <mesh geometry={G.box} material={M.goldTrim} position={[0, 0.13, 0.166]} scale={[0.04, 0.03, 0.008]} />
          </>}
          {kind === "suit" && <>
            {/* barra do paletó e gola nas costas */}
            <mesh geometry={G.cylFlare} material={top} position={[0, 0.06, 0]} />
            <mesh geometry={G.backCollar} material={top} position={[0, 0.6, -0.02]} rotation={[Math.PI / 2 - 0.3, 0, Math.PI]} />
            {/* colete (chefe), camisa em V e gola com pontas */}
            {o?.vest && <mesh geometry={G.vestV} material={o.vest} position={[0, 0, 0.152]} />}
            {o?.vest && [0.33, 0.39].map((y) => <mesh key={y} geometry={G.btn} material={M.button} position={[0, y, 0.163]} rotation-x={Math.PI / 2} />)}
            <mesh geometry={G.shirtV} material={M.collar} position={[0, 0, o?.vest ? 0.156 : 0.153]} />
            {[1, -1].map((k) => (
              <group key={`c${k}`} position={[k * 0.006, 0.61, 0.16]} rotation-x={0.28} scale={[k, 1, 1]}>
                <mesh geometry={G.collarPt} material={M.collarD} />
              </group>
            ))}
            {/* gravata: nó, corpo com ponta e prendedor */}
            <mesh geometry={G.tieKnot} material={tie} position={[0, 0.588, o?.vest ? 0.156 : 0.153]} />
            <mesh geometry={G.tieBody} material={tie} position={[0, 0.552, o?.vest ? 0.155 : 0.152]} />
            <mesh geometry={G.box} material={M.goldTrim} position={[0, 0.465, o?.vest ? 0.169 : 0.166]} scale={[0.036, 0.006, 0.003]} />
            {/* lapelas com recorte, casa de botão e broche */}
            {[1, -1].map((k) => (
              <group key={`l${k}`} rotation-y={k * 0.36} scale={[k, 1, 1]}>
                <mesh geometry={G.lapel} material={o?.lapel ?? M.lapel} position={[0, 0, 0.157]} />
              </group>
            ))}
            {pin && <mesh geometry={G.ball} material={M.goldTrim} position={[0.078, 0.49, 0.162]} scale={[0.013, 0.013, 0.008]} />}
            <mesh geometry={G.box} material={M.seam} position={[-0.078, 0.475, 0.161]} rotation-z={0.45} scale={[0.022, 0.004, 0.004]} />
            {/* botões do paletó */}
            {[0.265, 0.18].map((y) => <mesh key={y} geometry={G.btn} material={M.buttonDark} position={[0.012, y, 0.164]} rotation-x={Math.PI / 2} />)}
            {/* bolso do peito com lenço e bolsos com aba */}
            <group position={[-0.163 * Math.sin(0.55), 0.43, 0.163 * Math.cos(0.55)]} rotation-y={-0.55}>
              <mesh geometry={G.box} material={top} position={[0, 0, 0.004]} scale={[0.07, 0.012, 0.008]} />
              <mesh geometry={G.square} material={o?.square ?? M.collar} position={[0, 0.006, 0.001]} />
            </group>
            {[1, -1].map((k) => (
              <group key={`p${k}`} position={[k * 0.165 * Math.sin(0.62), 0.165, 0.165 * Math.cos(0.62)]} rotation-y={k * 0.62}>
                <mesh geometry={G.rbox} material={top} position={[0, 0, 0.004]} scale={[0.085, 0.03, 0.012]} />
                <mesh geometry={G.box} material={M.seam} position={[0, 0.016, 0.006]} scale={[0.082, 0.003, 0.006]} />
              </group>
            ))}
            {/* abertura do paletó abaixo do botão */}
            {[1, -1].map((k) => <mesh key={`a${k}`} geometry={G.box} material={M.seam} position={[k * 0.03, 0.1, 0.164]} rotation-z={k * 0.45} scale={[0.004, 0.17, 0.006]} />)}
          </>}
        </group>
      )}
      {limbs}
      <group position={H} rotation={[p.tilt, p.turn, p.roll, "YXZ"]}>
        <mesh geometry={G.head} material={mat} />
        <FaceMesh f={p.face} M={M} G={G} blush={blush} />
      </group>
      {extra}
    </group>
  );
};

FACE.sono = { brow: -0.15, browUp: 0.002, smile: -0.05, open: 0, eye: 1, lid: 1, look: -0.4, blush: 0 };
FACE.boceja = { brow: -0.5, browUp: 0.014, smile: 0, open: 1, eye: 1, lid: 0.85, look: 0, blush: 0 };
FACE.tela = { brow: -0.1, browUp: 0.004, smile: 0.05, open: 0, eye: 1.05, lid: 0.35, look: 0.5, blush: 0 };
FACE.foco = { brow: 0.4, browUp: -0.004, smile: 0.08, open: 0, eye: 1, lid: 0.4, look: -0.7, blush: 0 };
FACE.orgulho = { brow: -0.15, browUp: 0.012, smile: 1, open: 0, eye: 1, lid: 0.3, look: 0.1, blush: 0.7 };

const STAND_HIP = 0.79;
const standFeet: [V3, V3] = [[0.1, -0.755, 0.02], [-0.1, -0.755, 0.02]];
const hang: [V3, V3] = [[0.23, -0.04, 0.06], [-0.23, -0.04, 0.06]];
// passo: fase em ciclos
const walk = (ph: number, amp = 1) => {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  const feet: [V3, V3] = [
    [0.1, -0.755 + Math.max(0, c) * 0.09 * amp, s * 0.22 * amp],
    [-0.1, -0.755 + Math.max(0, -c) * 0.09 * amp, -s * 0.22 * amp],
  ];
  const hands: [V3, V3] = [[0.23, -0.02, 0.06 - s * 0.2 * amp], [-0.23, -0.02, 0.06 + s * 0.2 * amp]];
  const bob = Math.abs(c) * 0.03 * amp;
  return { feet, hands, bob };
};
const blink = (f: Face, t: number, seed: number) => (blinkAt(t, seed) ? { ...f, lid: 1 } : f);

// ------------------------------------------------------------------ texturas em canvas
const mkCanvas = (w: number, h: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return { c, x: c.getContext("2d")!, tx }; };
const glowTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.3, "rgba(255,255,255,.4)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};
const drawJanela = (x: CanvasRenderingContext2D, moon: number) => {
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#0b1430"); g.addColorStop(1, "#1a2650");
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,255,255,${0.35 + hash(i, 9) * 0.6})`; x.fillRect(hash(i, 1) * 256, hash(i, 2) * 200, 2.2, 2.2); }
  const mx = lerp(40, 210, moon), my = 70 + Math.sin(moon * Math.PI) * -28;
  const mg = x.createRadialGradient(mx, my, 0, mx, my, 60); mg.addColorStop(0, "rgba(255,250,220,.5)"); mg.addColorStop(1, "rgba(255,250,220,0)");
  x.fillStyle = mg; x.fillRect(0, 0, 256, 256);
  x.fillStyle = "#fbf6e0"; x.beginPath(); x.arc(mx, my, 20, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#2b3a66"; x.fillRect(124, 0, 8, 256); x.fillRect(0, 124, 256, 8);
};
const drawDiploma = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#f3e7c8"; x.fillRect(0, 0, 256, 180);
  x.strokeStyle = "#b8892e"; x.lineWidth = 8; x.strokeRect(8, 8, 240, 164);
  x.strokeStyle = "#d8bd7c"; x.lineWidth = 2; x.strokeRect(20, 20, 216, 140);
  x.fillStyle = "#6b5530"; x.fillRect(60, 42, 136, 10);
  x.fillStyle = "#a99470"; for (let i = 0; i < 3; i++) x.fillRect(46, 72 + i * 18, 164 - i * 30, 6);
  x.fillStyle = "#c9302c"; x.beginPath(); x.arc(196, 136, 18, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#e8b04b"; x.beginPath(); x.arc(196, 136, 9, 0, Math.PI * 2); x.fill();
};
const drawPoster = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#2a1c2a"; x.fillRect(0, 0, 128, 160); x.strokeStyle = "#9c2a34"; x.lineWidth = 8; x.strokeRect(4, 4, 120, 152);
  x.fillStyle = "#c9393f"; x.beginPath(); x.moveTo(64, 40); x.lineTo(100, 118); x.lineTo(28, 118); x.closePath(); x.fill();
};
const drawCidade = (x: CanvasRenderingContext2D) => {
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#070b1c"); g.addColorStop(1, "#1b2547");
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + hash(i, 4) * 0.5})`; x.fillRect(hash(i, 5) * 1024, hash(i, 6) * 180, 2, 2); }
  let px = -10; let k = 0;
  while (px < 1030) {
    const w = 50 + hash(k, 1) * 70, h = 140 + hash(k, 2) * 260;
    x.fillStyle = k % 2 ? "#141b33" : "#18203b"; x.fillRect(px, 512 - h, w, h);
    for (let wy = 512 - h + 14; wy < 500; wy += 22) for (let wx = px + 8; wx < px + w - 10; wx += 16) {
      if (hash(wx * 0.37 + wy, k) > 0.42) { x.fillStyle = hash(wx, wy) > 0.25 ? "#f2c66d" : "#ffe9b0"; x.globalAlpha = 0.55 + hash(wy, wx) * 0.45; x.fillRect(wx, wy, 8, 10); x.globalAlpha = 1; }
    }
    px += w + 4 + hash(k, 3) * 10; k++;
  }
};

const ext = (pts: number[][], depth: number, bevel = 0.002) => {
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 4 });
};
const fabricTex = () => {
  const mk = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, rx: number, ry: number, srgb = false) => {
    const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const knit = mk(128, 128, (x) => { for (let i = 0; i < 128; i++) for (let j = 0; j < 128; j++) { const v = 128 + (hash(i, j) - 0.5) * 60 + Math.sin(i * 0.8) * 25; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, 1, 1); } }, 3, 3);
  const rib = mk(64, 64, (x) => { for (let i = 0; i < 64; i++) { const v = 128 + Math.sin(i * 0.8) * 110; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, 0, 1, 64); } }, 4, 1);
  const weave = mk(64, 64, (x) => { for (let i = 0; i < 64; i++) for (let j = 0; j < 64; j++) { const v = 128 + ((i + j) % 2 ? 18 : -18) + (hash(i, j) - 0.5) * 20; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(i, j, 1, 1); } }, 6, 6);
  const denimDraw = (base: [number, number, number]) => (x: CanvasRenderingContext2D) => {
    for (let i = 0; i < 128; i++) for (let j = 0; j < 128; j++) {
      const tw = ((i + j * 2) % 6) < 3 ? 1 : -1; const n = (hash(i, j) - 0.5) * 22 + tw * 10;
      x.fillStyle = `rgb(${base[0] + n},${base[1] + n},${base[2] + n * 1.2})`; x.fillRect(i, j, 1, 1);
    }
  };
  const denim = mk(128, 128, denimDraw([42, 56, 92]), 2, 3, true);
  const denimL = mk(128, 128, denimDraw([78, 98, 140]), 2, 1, true);
  const pinDraw = (base: string, line: string) => (x: CanvasRenderingContext2D) => {
    x.fillStyle = base; x.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i++) for (let j = 0; j < 128; j += 2) { x.fillStyle = `rgba(255,255,255,${hash(i, j) * 0.05})`; x.fillRect(i, j, 1, 1); }
    x.fillStyle = line; for (let k = 0; k < 128; k += 16) x.fillRect(k, 0, 1, 128);
  };
  const pin = mk(128, 128, pinDraw("#1f2b4a", "rgba(170,185,220,.2)"), 4, 1, true);
  const pinB = mk(128, 128, pinDraw("#2d2f39", "rgba(200,200,210,.16)"), 4, 1, true);
  const tieStripe = mk(128, 128, (x) => {
    x.fillStyle = "#7d1420"; x.fillRect(0, 0, 128, 128);
    x.save(); x.translate(64, 64); x.rotate(-Math.PI / 4); x.translate(-128, -128);
    for (let k = 0; k < 256; k += 32) { x.fillStyle = "#e8b04b"; x.fillRect(0, k, 256, 4); x.fillStyle = "#a82a36"; x.fillRect(0, k + 9, 256, 9); }
    x.restore();
  }, 14, 14, true);
  const tieDots = mk(64, 64, (x) => {
    x.fillStyle = "#1e3560"; x.fillRect(0, 0, 64, 64); x.fillStyle = "#c9d3ea";
    for (const [a, b] of [[16, 16], [48, 48]]) { x.beginPath(); x.arc(a, b, 3.5, 0, Math.PI * 2); x.fill(); }
  }, 16, 16, true);
  return { knit, rib, weave, denim, denimL, pin, pinB, tieStripe, tieDots };
};

// ------------------------------------------------------------------ kit (materiais e formas)
const useKit = () => {
  const { scene, gl } = useThree();
  return useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const add = (color: string, op: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const std = (color: string, rough = 0.85, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.35 });
    const tex = fabricTex();
    const jan = mkCanvas(256, 256), dip = mkCanvas(256, 180), pos = mkCanvas(128, 160), cid = mkCanvas(1024, 512);
    drawDiploma(dip.x); dip.tx.needsUpdate = true; drawPoster(pos.x); pos.tx.needsUpdate = true; drawCidade(cid.x); cid.tx.needsUpdate = true;
    const shadowC = document.createElement("canvas"); shadowC.width = shadowC.height = 64;
    { const x = shadowC.getContext("2d")!; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,.75)"); g.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }
    const M = {
      guy: new THREE.MeshPhysicalMaterial({ color: "#f2bb56", metalness: 0.75, roughness: 0.28, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.12, envMapIntensity: 1.0 }),
      you: new THREE.MeshStandardMaterial({ color: "#8c94a8", roughness: 0.5, metalness: 0.25, envMapIntensity: 0.6 }),
      boss: new THREE.MeshStandardMaterial({ color: "#6c7286", roughness: 0.5, metalness: 0.3, envMapIntensity: 0.6 }),
      pupil: new THREE.MeshStandardMaterial({ color: "#1a1008", roughness: 0.4 }),
      white: new THREE.MeshStandardMaterial({ color: "#fbf6ea", roughness: 0.3, emissive: "#3a3328", emissiveIntensity: 0.45 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: new THREE.MeshStandardMaterial({ color: "#2a0d0d", roughness: 0.6 }),
      blush: new THREE.MeshBasicMaterial({ color: "#ff6a5a", transparent: true, opacity: 0, depthWrite: false }),
      wallBlue: std("#1c2645"), wallWarm: std("#3b2c33"), floorA: std("#191726", 0.95), floorB: std("#241a16", 0.95), side: std("#121827"), sideW: std("#2a2026"),
      bed: std("#4a3324"), mattress: std("#5d4aa0", 0.8), sheet: std("#e7e3f0", 0.8),
      desk: std("#6a4328", 0.7), deskDark: std("#4a2e1c", 0.8), chair: std("#3a2a22", 0.8), paper: std("#f2eee2", 0.9),
      shade: new THREE.MeshStandardMaterial({ color: "#ffe2a8", emissive: "#ffb24a", emissiveIntensity: 1.7, roughness: 0.6, side: THREE.DoubleSide }),
      metal: std("#3c3f4c", 0.4, 0.7), frame: std("#2b3a66", 0.6),
      phone: new THREE.MeshStandardMaterial({ color: "#0d0f18", roughness: 0.3, metalness: 0.4 }),
      phoneScr: new THREE.MeshBasicMaterial({ color: "#9fc4ff", toneMapped: false }),
      tie: std("#9a1f28", 0.5),
      hoodie: new THREE.MeshPhysicalMaterial({ color: "#2f62c8", roughness: 0.92, sheen: 1, sheenColor: new THREE.Color("#9ab8ff"), sheenRoughness: 0.5, bumpMap: tex.knit, bumpScale: 1.2, envMapIntensity: 0.35 }),
      hood: new THREE.MeshPhysicalMaterial({ color: "#2a58b4", roughness: 0.92, sheen: 1, sheenColor: new THREE.Color("#9ab8ff"), bumpMap: tex.knit, bumpScale: 1.2, envMapIntensity: 0.35 }),
      rib: new THREE.MeshPhysicalMaterial({ color: "#244c9c", roughness: 0.95, sheen: 0.8, sheenColor: new THREE.Color("#8fb0ff"), bumpMap: tex.rib, bumpScale: 2, envMapIntensity: 0.3 }),
      seam: std("#16192a", 0.9), lace2: std("#f2f2ee", 0.8), metalTip: std("#c9ccd6", 0.25, 0.9), patch: std("#e8b04b", 0.5, 0.4),
      jeans: new THREE.MeshStandardMaterial({ map: tex.denim, color: "#ffffff", roughness: 0.92, bumpMap: tex.denim, bumpScale: 0.8, envMapIntensity: 0.3 }),
      denimLight: new THREE.MeshStandardMaterial({ map: tex.denimL, color: "#ffffff", roughness: 0.92, envMapIntensity: 0.3 }),
      sneaker: std("#f4f4f1", 0.55), sole: std("#2a2b30", 0.7), stripe: std("#2f62c8", 0.5), lace: std("#d9dadf", 0.8),
      shirt: new THREE.MeshPhysicalMaterial({ color: "#f1eee6", roughness: 0.72, sheen: 0.6, sheenColor: new THREE.Color("#ffffff"), bumpMap: tex.weave, bumpScale: 0.5, envMapIntensity: 0.4 }),
      placket: std("#e6e2d8", 0.75), button: std("#d8d2c4", 0.35, 0.2), belt: std("#3a2618", 0.45, 0.1), goldTrim: std("#e8b04b", 0.25, 0.9),
      slacks: new THREE.MeshStandardMaterial({ color: "#3a3f52", roughness: 0.8, bumpMap: tex.weave, bumpScale: 0.4, envMapIntensity: 0.35 }),
      shoeBrown: new THREE.MeshPhysicalMaterial({ color: "#5a3420", roughness: 0.3, clearcoat: 0.8, envMapIntensity: 0.8 }),
      shoeBlack: new THREE.MeshPhysicalMaterial({ color: "#101116", roughness: 0.22, clearcoat: 1, envMapIntensity: 1.0 }),
      suit: new THREE.MeshPhysicalMaterial({ map: tex.pin, color: "#ffffff", roughness: 0.62, sheen: 0.6, sheenColor: new THREE.Color("#6a7aaa"), envMapIntensity: 0.5 }),
      suitPants: new THREE.MeshPhysicalMaterial({ map: tex.pin, color: "#ffffff", roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color("#6a7aaa"), envMapIntensity: 0.5 }),
      lapel: new THREE.MeshPhysicalMaterial({ color: "#18223d", roughness: 0.36, sheen: 0.9, sheenColor: new THREE.Color("#7a8ac0"), envMapIntensity: 0.6, side: THREE.DoubleSide }),
      suitBoss: new THREE.MeshPhysicalMaterial({ map: tex.pinB, color: "#ffffff", roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color("#80849a"), envMapIntensity: 0.5 }),
      suitBossPants: new THREE.MeshPhysicalMaterial({ map: tex.pinB, color: "#ffffff", roughness: 0.62, sheen: 0.5, sheenColor: new THREE.Color("#80849a"), envMapIntensity: 0.5 }),
      tieBoss: new THREE.MeshPhysicalMaterial({ map: tex.tieDots, color: "#ffffff", roughness: 0.35, sheen: 1, sheenColor: new THREE.Color("#9fb4e0"), envMapIntensity: 0.7 }),
      tieRed: new THREE.MeshPhysicalMaterial({ map: tex.tieStripe, color: "#ffffff", roughness: 0.32, sheen: 1, sheenColor: new THREE.Color("#ff9a9a"), envMapIntensity: 0.7 }),
      collarD: new THREE.MeshStandardMaterial({ color: "#f6f4ee", roughness: 0.6, side: THREE.DoubleSide }),
      buttonDark: std("#14151b", 0.3, 0.3),
      vest: new THREE.MeshPhysicalMaterial({ color: "#575b68", roughness: 0.6, sheen: 0.6, sheenColor: new THREE.Color("#9aa0b4"), envMapIntensity: 0.5 }),
      squareBlue: new THREE.MeshStandardMaterial({ color: "#5a7ec0", roughness: 0.5, side: THREE.DoubleSide }),
      lapelBoss: new THREE.MeshPhysicalMaterial({ color: "#24262f", roughness: 0.38, sheen: 0.8, sheenColor: new THREE.Color("#8a8ea0"), envMapIntensity: 0.6, side: THREE.DoubleSide }), hair: std("#e9e8ee", 0.7), bag: new THREE.MeshPhysicalMaterial({ color: "#3a2a1c", roughness: 0.35, clearcoat: 0.6 }),
      collar: std("#f4f2ec", 0.7),
      jan: new THREE.MeshBasicMaterial({ map: jan.tx, toneMapped: false }),
      dip: new THREE.MeshStandardMaterial({ map: dip.tx, roughness: 0.8, emissive: "#ffffff", emissiveMap: dip.tx, emissiveIntensity: 0.25 }),
      poster: new THREE.MeshStandardMaterial({ map: pos.tx, roughness: 0.8 }),
      cidade: new THREE.MeshBasicMaterial({ map: cid.tx, toneMapped: false, color: "#c8cce0" }),
      office: std("#141a2a", 0.95), officeFloor: new THREE.MeshStandardMaterial({ color: "#0b0c13", roughness: 0.55, metalness: 0.1, envMapIntensity: 0.12 }), pillar: std("#0c0f18", 0.9),
      beam: add("#dfe6ff", 0.05), pool: new THREE.MeshBasicMaterial({ map: glowTex(), color: "#dfe6ff", transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false }), goldGlow: add("#ffb64a", 0.5),
      shadow: new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowC), transparent: true, depthWrite: false }),
      books: ["#c0392b", "#2e86c1", "#27ae60", "#e8b04b", "#8e44ad", "#d35400", "#16a085", "#f4f1ea"].map((c) => std(c, 0.7)),
      wrap: [std("#f08a24", 0.5), std("#f4c430", 0.5), std("#e74c3c", 0.5)],
    };
    const G = {
      cyl: new THREE.CylinderGeometry(1, 1, 1, 14), ball: new THREE.SphereGeometry(1, 18, 12), head: new THREE.SphereGeometry(0.2, 32, 22),
      eyeW: new THREE.SphereGeometry(0.05, 20, 14), eyeP: new THREE.SphereGeometry(0.03, 16, 12), eyeS: new THREE.SphereGeometry(0.008, 8, 6),
      brow: new THREE.CapsuleGeometry(0.012, 0.056, 4, 8).rotateX(Math.PI / 2), blush: new THREE.SphereGeometry(0.045, 14, 10),
      mouthO: new THREE.SphereGeometry(0.045, 18, 12), mouthL: new THREE.TorusGeometry(0.058, 0.012, 8, 24, 2.1),
      box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1),
      rbox: new RoundedBoxGeometry(1, 1, 1, 3, 0.08), cone: new THREE.ConeGeometry(1, 1, 32, 1, true),
      shade: new THREE.ConeGeometry(0.16, 0.18, 24, 1, true),
      torus: new THREE.TorusGeometry(0.115, 0.045, 12, 28),
      tieBody: ext([[-0.019, 0], [0.019, 0], [0.036, -0.215], [0, -0.255], [-0.036, -0.215]], 0.005, 0.0015),
      tieKnot: ext([[-0.03, 0.024], [0.03, 0.024], [0.019, -0.024], [-0.019, -0.024]], 0.008, 0.002),
      shirtV: ext([[0, 0.245], [0.07, 0.6], [-0.07, 0.6]], 0.004, 0.001),
      vestV: ext([[0, 0.27], [0.1, 0.52], [0.075, 0.58], [-0.075, 0.58], [-0.1, 0.52]], 0.006, 0.002),
      collarPt: ext([[0, 0], [0.07, 0.012], [0.032, -0.085]], 0.006, 0.002),
      lapel: ext([[0.005, 0.27], [0.036, 0.3], [0.1, 0.5], [0.07, 0.52], [0.082, 0.552], [0.062, 0.585], [0.028, 0.5]].map(([x, y]) => [x - 0.058, y]), 0.007, 0.003),
      square: ext([[-0.025, 0], [0.025, 0], [0.012, 0.03], [-0.004, 0.022], [-0.018, 0.034]], 0.004, 0.001),
      btn: new THREE.CylinderGeometry(0.011, 0.011, 0.006, 16),
      backCollar: new THREE.TorusGeometry(0.1, 0.028, 10, 20, Math.PI), cylFlare: new THREE.CylinderGeometry(0.16, 0.178, 0.16, 24),
    };
    const glow = glowTex();
    const sp = (color: string, op: number) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    const S = { phone: sp("#7fa8ff", 0.55), lamp: sp("#ffb24a", 0.55), gold: sp("#ffb64a", 0.4), moon: sp("#cfd8ff", 0.25) };
    return { M, G, S, jan };
  }, []);
};
type Kit = ReturnType<typeof useKit>;

const Box: React.FC<{ K: Kit; p: V3; s: V3; m: THREE.Material; r?: V3; round?: boolean }> = ({ K, p, s, m, r, round }) => (
  <mesh geometry={round ? K.G.rbox : K.G.box} material={m} position={p} scale={s} rotation={r ?? [0, 0, 0]} />
);
const Shadow: React.FC<{ K: Kit; x: number; z: number; w?: number; y?: number }> = ({ K, x, z, w = 0.7, y = 0.004 }) => (
  <mesh geometry={K.G.plane} material={K.M.shadow} position={[x, y, z]} rotation-x={-Math.PI / 2} scale={[w, w * 0.6, 1]} />
);
// rotaciona um ponto local do boneco (yaw) e soma a posição
const W2L = (pos: V3, yaw: number, w: V3): V3 => { const dx = w[0] - pos[0], dz = w[2] - pos[2]; return [dx * Math.cos(yaw) - dz * Math.sin(yaw), w[1] - pos[1], dx * Math.sin(yaw) + dz * Math.cos(yaw)]; };
const L2W = (pos: V3, yaw: number, l: V3): V3 => [pos[0] + l[0] * Math.cos(yaw) + l[2] * Math.sin(yaw), pos[1] + l[1], pos[2] - l[0] * Math.sin(yaw) + l[2] * Math.cos(yaw)];

// ------------------------------------------------------------------ painel: câmera
const panelCam = (t: number, cam: THREE.PerspectiveCamera) => {
  cam.fov = 31; cam.aspect = 540 / 960; cam.near = 0.05; cam.far = 50;
  const z = lerp(6.7, 6.25, er(t, 0, T_SPLIT));
  cam.position.set(0, 1.62, z); cam.lookAt(0, 1.5, -0.5);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
};

// ------------------------------------------------------------------ VOCÊ
const NAPS: [number, number][] = [[2.7, 3.7], [5.5, 6.7], [8.0, 99]];
const WRAPS = [0.9, 2.1, 3.9, 4.7, 6.9, 7.6];
const youPose = (t: number) => {
  let nap = 0; NAPS.forEach(([a, b]) => { nap = Math.max(nap, er(t, a, a + 0.5) * (1 - er(t, b, b + 0.18))); });
  const yawn = bell(t, 1.1, 2.0, 0.25);
  const scroll = Math.sin(t * 9) * 0.012;
  const up: V3 = [0.07, 0.74 + scroll, 0.42];
  const lap: [V3, V3] = [[0.14, 0.12, 0.33], [-0.12, 0.1, 0.33]];
  const h0 = mixV(up, [0.08, 0.16, 0.38], nap);
  const h1 = mixV(lap[1], yawn > 0 ? [-0.05, 0.72, 0.3] : lap[1], yawn);
  let face = blink(FACE.tela, t, 1);
  face = mixFace(face, FACE.boceja, yawn);
  face = mixFace(face, FACE.sono, nap);
  const jerk = [3.7, 6.7].reduce((a, t0) => a + bell(t, t0, t0 + 0.35, 0.12), 0);
  const pose: Pose = {
    lean: 0.02 + nap * 0.12 - jerk * 0.08, turn: 0.05 * (1 - nap), tilt: 0.14 * (1 - nap) + nap * 0.42, roll: nap * 0.22, face: jerk > 0.3 ? FACE.susto : face,
    hands: [h0, h1], feet: [[0.13, -0.525, 0.4], [-0.13, -0.525, 0.42]],
  };
  return { pose, nap, h0 };
};
const PanelYou: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree();
  const K = useKit(); const { M, G, S } = K;
  drawJanela(K.jan.x, clamp01(t / 10)); K.jan.tx.needsUpdate = true;
  panelCam(t, camera as THREE.PerspectiveCamera);
  const pos: V3 = [-0.02, 0.56, -0.02];
  const YY = 0.5;
  const { pose, nap, h0 } = youPose(t);
  const ph = L2W(pos, YY, h0);
  const scr = 1 - nap * 0.6;
  return (
    <>
      <ambientLight intensity={0.25} color="#8090c0" />
      <directionalLight position={[1.5, 3, 2]} intensity={0.35} color="#9fb0e0" />
      <pointLight position={[ph[0] - 0.05, ph[1] + 0.05, ph[2] + 0.12]} intensity={2.6 * scr} distance={2.4} decay={1.4} color="#7fa8ff" />
      {/* quarto */}
      <mesh geometry={G.plane} material={M.wallBlue} position={[0, 2, -1]} scale={[2.6, 4.2, 1]} />
      <mesh geometry={G.plane} material={M.side} position={[-1.3, 2, 0.6]} rotation-y={Math.PI / 2} scale={[3.2, 4.2, 1]} />
      <mesh geometry={G.plane} material={M.side} position={[1.3, 2, 0.6]} rotation-y={-Math.PI / 2} scale={[3.2, 4.2, 1]} />
      <mesh geometry={G.plane} material={M.floorA} position={[0, 0, 0.6]} rotation-x={-Math.PI / 2} scale={[2.6, 3.2, 1]} />
      <mesh geometry={G.plane} material={M.jan} position={[0.5, 2.45, -0.99]} scale={[0.78, 0.78, 1]} />
      <Box K={K} p={[0.5, 2.45, -0.985]} s={[0.84, 0.84, 0.01]} m={M.frame} />
      <mesh geometry={G.plane} material={M.jan} position={[0.5, 2.45, -0.975]} scale={[0.78, 0.78, 1]} />
      <sprite material={S.moon} position={[0.5, 2.5, -0.9]} scale={[1.1, 1.1, 1]} />
      <mesh geometry={G.plane} material={M.poster} position={[-0.6, 2.35, -0.99]} scale={[0.44, 0.55, 1]} />
      {/* cama */}
      <Box K={K} p={[-0.45, 0.2, -0.4]} s={[1.5, 0.3, 0.95]} m={M.bed} round />
      <Box K={K} p={[-0.45, 0.43, -0.4]} s={[1.44, 0.16, 0.9]} m={M.mattress} round />
      <Box K={K} p={[-0.45, 0.52, -0.42]} s={[1.4, 0.04, 0.86]} m={M.sheet} />
      <Box K={K} p={[-1.0, 0.6, -0.45]} s={[0.36, 0.13, 0.6]} m={M.sheet} round />
      <Box K={K} p={[-1.18, 0.55, -0.4]} s={[0.06, 0.6, 0.95]} m={M.bed} />
      {/* embalagens no chão */}
      {WRAPS.map((a, i) => {
        const k = er(t, a, a + 0.25); if (k <= 0) return null;
        const x = 0.15 + (hash(i, 1) - 0.5) * 1.1, z = 0.55 + hash(i, 2) * 0.5;
        return <Box key={i} K={K} p={[x, 0.025, z]} s={[0.16 * k, 0.04 * k, 0.1 * k]} r={[0, hash(i, 3) * 3, 0]} m={M.wrap[i % 3]} />;
      })}
      <Shadow K={K} x={pos[0]} z={0.35} w={0.8} y={0.006} />
      <Figure p={pose} pos={pos} yaw={YY} mat={M.you} M={M} G={G} o={{ kind: "hoodie", top: M.hoodie, pants: M.jeans, shoes: M.sneaker }}
        extra={<><group position={[h0[0] - 0.03, h0[1] + 0.02, h0[2] - 0.02]} rotation={[0.35 - nap * 1.4, Math.PI, 0]}>
          <Box K={K} p={[0, 0, 0]} s={[0.095, 0.17, 0.014]} m={M.phone} />
          <mesh geometry={G.plane} material={M.phoneScr} position={[0, 0, -0.008]} rotation-y={Math.PI} scale={[0.082, 0.152, 1]} />
        </group></>} />
      <sprite material={S.phone} position={[ph[0], ph[1] + 0.05, ph[2] + 0.02]} scale={[0.8 * scr, 0.8 * scr, 1]} />
    </>
  );
};

// ------------------------------------------------------------------ ALGUÉM
const BOOKS = [0.6, 1.5, 2.4, 3.3, 4.2, 5.1, 6.0, 6.9];
const DIPS = [2.6, 4.9, 7.1];
const T_STAND = 8.05, T_GO = 8.55;
const SEAT_POS: V3 = [-0.12, 0.56, -0.2];
const SEAT_YAW = 1.0;
const someonePose = (t: number) => {
  const st = er(t, T_STAND, T_STAND + 0.45);
  const wk = clamp01((t - T_GO) / 1.05);
  let face = blink(FACE.foco, t, 2);
  // a cada diploma, sorri de leve
  const smile = DIPS.reduce((a, d) => Math.max(a, bell(t, d, d + 0.9, 0.2)), 0);
  face = mixFace(face, FACE.orgulho, smile * 0.8);
  face = mixFace(face, FACE.firme, st);
  const write = Math.sin(t * 7) * 0.025;
  const flip = BOOKS.reduce((a, b) => Math.max(a, bell(t, b - 0.35, b + 0.05, 0.12)), 0);
  const sitP: Pose = {
    lean: 0.18, turn: -0.15, tilt: 0.28 - smile * 0.18, roll: 0, face,
    hands: [[0.1 + write, 0.26, 0.44 + write * 0.6], mixV([-0.16, 0.25, 0.4], [-0.3, 0.42, 0.42], flip)],
    feet: [[0.13, -0.525, 0.4], [-0.13, -0.525, 0.4]],
  };
  const w = walk(t * 1.7, er(t, T_GO, T_GO + 0.2));
  const standP: Pose = {
    lean: 0.03, turn: -0.35, tilt: -0.02, roll: 0, face,
    hands: [w.hands[0], [-0.2, -0.02, 0.08]], feet: wk > 0 ? w.feet : standFeet,
  };
  const pose: Pose = st <= 0 ? sitP : {
    lean: lerp(sitP.lean, standP.lean, st), turn: lerp(sitP.turn, standP.turn, st), tilt: lerp(sitP.tilt, standP.tilt, st), roll: 0, face,
    hands: [mixV(sitP.hands[0], standP.hands[0], st), mixV(sitP.hands[1], standP.hands[1], st)],
    feet: [mixV(sitP.feet[0], standP.feet[0], st), mixV(sitP.feet[1], standP.feet[1], st)],
  };
  const yaw = lerp(SEAT_YAW, Math.PI / 2 - 0.35, st);
  const pos: V3 = [SEAT_POS[0] + st * -0.12 + wk * 1.9, lerp(SEAT_POS[1], STAND_HIP, st) + (wk > 0 ? w.bob : 0), lerp(SEAT_POS[2], 0.45, st)];
  return { pose, pos, yaw, st };
};
const PanelSomeone: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree();
  const K = useKit(); const { M, G, S } = K;
  drawJanela(K.jan.x, clamp01(t / 10)); K.jan.tx.needsUpdate = true;
  panelCam(t, camera as THREE.PerspectiveCamera);
  const { pose, pos, yaw, st } = someonePose(t);
  const flick = 1 + 0.03 * Math.sin(t * 11);
  const bag = L2W(pos, yaw, pose.hands[1]);
  return (
    <>
      <ambientLight intensity={0.22} color="#a08890" />
      <directionalLight position={[-1.5, 3, 2]} intensity={0.3} color="#c0b0d0" />
      <pointLight position={[0.72, 1.32, -0.42]} intensity={3.2 * flick} distance={3.2} decay={1.3} color="#ffb24a" />
      <mesh geometry={G.plane} material={M.wallWarm} position={[0, 2, -1]} scale={[2.6, 4.2, 1]} />
      <mesh geometry={G.plane} material={M.sideW} position={[-1.3, 2, 0.6]} rotation-y={Math.PI / 2} scale={[3.2, 4.2, 1]} />
      <mesh geometry={G.plane} material={M.sideW} position={[1.3, 2, 0.6]} rotation-y={-Math.PI / 2} scale={[3.2, 4.2, 1]} />
      <mesh geometry={G.plane} material={M.floorB} position={[0, 0, 0.6]} rotation-x={-Math.PI / 2} scale={[2.6, 3.2, 1]} />
      <Box K={K} p={[-0.6, 2.45, -0.985]} s={[0.84, 0.84, 0.01]} m={M.frame} />
      <mesh geometry={G.plane} material={M.jan} position={[-0.6, 2.45, -0.975]} scale={[0.78, 0.78, 1]} />
      <sprite material={S.moon} position={[-0.6, 2.5, -0.9]} scale={[1.1, 1.1, 1]} />
      {/* diplomas */}
      {DIPS.map((d, i) => {
        const k = er(t, d, d + 0.35); if (k <= 0) return null;
        const p: V3 = [0.12 + i * 0.4, 2.35 + (i === 1 ? 0.06 : 0), -0.985];
        const pop = k < 1 ? k * (1 + 0.25 * Math.sin(k * Math.PI)) : 1;
        return (
          <group key={i} position={p} scale={[pop, pop, 1]}>
            <mesh geometry={G.plane} material={M.dip} scale={[0.36, 0.26, 1]} />
            <sprite material={S.gold} position={[0, 0, 0.05]} scale={[0.8 * bell(t, d, d + 0.9, 0.2), 0.6 * bell(t, d, d + 0.9, 0.2), 1]} />
          </group>
        );
      })}
      {/* mesa, luminária, cadeira */}
      <Box K={K} p={[0.6, 0.78, -0.25]} s={[1.0, 0.06, 0.62]} m={M.desk} />
      {[[0.15, -0.5], [1.05, -0.5], [0.15, 0.0], [1.05, 0.0]].map(([x, z], i) => <Box key={i} K={K} p={[x, 0.38, z]} s={[0.05, 0.76, 0.05]} m={M.deskDark} />)}
      <Box K={K} p={[0.85, 0.55, -0.25]} s={[0.36, 0.4, 0.56]} m={M.deskDark} />
      <Box K={K} p={[0.9, 0.82, -0.42]} s={[0.16, 0.025, 0.12]} m={M.metal} />
      <mesh geometry={G.cyl} material={M.metal} position={[0.9, 1.04, -0.44]} scale={[0.012, 0.42, 0.012]} />
      <mesh geometry={G.shade} material={M.shade} position={[0.82, 1.27, -0.42]} rotation-z={0.5} />
      <sprite material={S.lamp} position={[0.78, 1.2, -0.38]} scale={[0.9 * flick, 0.9 * flick, 1]} />
      <Box K={K} p={[0.32, 0.815, -0.12]} s={[0.3, 0.012, 0.22]} m={M.paper} r={[0, 0.25, 0]} />
      {BOOKS.map((b, i) => {
        const k = er(t, b, b + 0.2); if (k <= 0) return null;
        return <Box key={i} K={K} p={[0.6 + (hash(i, 4) - 0.5) * 0.04, 0.83 + i * 0.062 + (1 - k) * 0.25, -0.4]} s={[0.3, 0.055, 0.2]} r={[0, (hash(i, 5) - 0.5) * 0.3, 0]} m={M.books[i % 8]} />;
      })}
      <group position={[-0.16, 0, -0.22]} rotation-y={SEAT_YAW} visible={st < 0.5}>
        <Box K={K} p={[0, 0.46, 0]} s={[0.46, 0.06, 0.44]} m={M.chair} round />
        <Box K={K} p={[0, 0.8, -0.22]} s={[0.46, 0.6, 0.05]} m={M.chair} round />
        {[[0.19, 0.19], [-0.19, 0.19], [0.19, -0.19], [-0.19, -0.19]].map(([x, z], i) => <Box key={i} K={K} p={[x, 0.22, z]} s={[0.04, 0.44, 0.04]} m={M.chair} />)}
      </group>
      {st >= 0.5 && <group position={[-0.24, 0, -0.35]} rotation-y={SEAT_YAW + 0.5}>
        <Box K={K} p={[0, 0.46, 0]} s={[0.46, 0.06, 0.44]} m={M.chair} round />
        <Box K={K} p={[0, 0.8, -0.22]} s={[0.46, 0.6, 0.05]} m={M.chair} round />
        {[[0.19, 0.19], [-0.19, 0.19], [0.19, -0.19], [-0.19, -0.19]].map(([x, z], i) => <Box key={i} K={K} p={[x, 0.22, z]} s={[0.04, 0.44, 0.04]} m={M.chair} />)}
      </group>}
      <Shadow K={K} x={pos[0] + 0.1} z={pos[2] + 0.15} w={0.75} y={0.006} />
      <Figure p={pose} pos={pos} yaw={yaw} mat={M.guy} M={M} G={G} o={st > 0.3 ? { kind: "suit", top: M.suit, pants: M.suitPants, shoes: M.shoeBlack, tie: M.tieRed, pin: true } : { kind: "shirt", top: M.shirt, pants: M.slacks, shoes: M.shoeBrown }} />
      {st > 0.3 && <Box K={K} p={[bag[0], bag[1] - 0.12, bag[2]]} s={[0.34, 0.24, 0.08]} m={M.bag} round r={[0, yaw, 0]} />}
    </>
  );
};

// ------------------------------------------------------------------ escritório (a vaga)
const officeCam = (u: number, cam: THREE.PerspectiveCamera) => {
  cam.fov = 40; cam.aspect = 1080 / 1920; cam.near = 0.05; cam.far = 60;
  const z = lerp(8.7, 7.9, er(u, 0, 4.6));
  cam.position.set(-0.05, 1.75, z); cam.lookAt(-0.05, 1.62, -0.6);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
};
const DESK: V3 = [0.3, 0.76, -0.35];
const CHAIR: V3 = [0.25, 0, -0.95];
const BOSS0: V3 = [1.15, STAND_HIP, -0.6];
const U_IN = 1.5, U_SHAKE = 1.65, U_SIT0 = 2.75, U_SIT1 = 3.55, U_YOU0 = 2.9, U_YOU1 = 4.3;
const officeState = (u: number) => {
  // ALGUÉM: entra andando, aperta a mão do chefe, senta na cadeira atrás da mesa
  const wIn = clamp01(u / U_IN);
  const sit = er(u, U_SIT1 - 0.4, U_SIT1);
  const toChair = er(u, U_SIT0, U_SIT1 - 0.3);
  const shake = bell(u, U_SHAKE, U_SIT0, 0.2);
  const pA: V3 = u < U_SIT0 ? [lerp(-2.4, 0.42, wIn), STAND_HIP, 0.25] : mixV([0.42, STAND_HIP, 0.25], [CHAIR[0], STAND_HIP, CHAIR[2] + 0.05], toChair);
  const wA = walk(u * 1.75, u < U_IN ? 1 : u > U_SIT0 && u < U_SIT1 - 0.3 ? 0.8 : 0);
  pA[1] = lerp(STAND_HIP + wA.bob, 0.55, sit);
  const yawA = u < U_IN ? Math.PI / 2 - 0.25 : u < U_SIT0 ? Math.PI / 2 - 0.35 : lerp(Math.PI / 2 - 0.35, 0, er(u, U_SIT0, U_SIT1 - 0.2));
  const sh = Math.sin(u * 18) * 0.04 * shake;
  let faceA = blink(FACE.firme, u, 3); faceA = mixFace(faceA, FACE.feliz, er(u, U_SHAKE, U_SHAKE + 0.3));
  
  const standA: Pose = { lean: 0.03, turn: -0.2, tilt: -0.03, roll: 0, face: faceA, hands: [[0.22, -0.02, 0.06], [-0.2, -0.02, 0.06]], feet: standFeet };
  let poseA: Pose = u < U_IN || (u > U_SIT0 && u < U_SIT1 - 0.3) ? { ...standA, hands: wA.hands, feet: wA.feet } : standA;
  const meet: V3 = [0.75, STAND_HIP + 0.3 + sh, 0.3];
  if (shake > 0) poseA = { ...poseA, hands: [mixV(poseA.hands[0], W2L(pA, yawA, meet), shake), poseA.hands[1]] };
  if (sit > 0) poseA = { ...poseA, lean: lerp(0.03, 0.12, sit), turn: 0, tilt: lerp(-0.03, -0.08, sit), hands: [mixV(poseA.hands[0], [0.2, 0.23, 0.42], sit), mixV(poseA.hands[1], [-0.2, 0.23, 0.42], sit)], feet: [mixV(poseA.feet[0], [0.13, -0.5, 0.4], sit), mixV(poseA.feet[1], [-0.13, -0.5, 0.4], sit)] };
  // chefe: vira para ALGUÉM, dá a mão, depois põe a mão no ombro
  const bossStep = er(u, U_IN - 0.6, U_IN);
  const pB: V3 = mixV(BOSS0, [1.08, STAND_HIP, 0.22], bossStep);
  const back = er(u, U_SIT0, U_SIT1);
  const pB2: V3 = mixV(pB, [0.98, STAND_HIP, -0.6], back);
  const yawB = lerp(-0.4, -Math.PI / 2 + 0.35, bossStep) + back * 0.75;
  let faceB = blink(FACE.neutro, u, 4); faceB = mixFace(faceB, FACE.feliz, er(u, U_SHAKE, U_SHAKE + 0.3));
  const look = er(u, U_YOU1 - 0.4, U_YOU1);
  const poseB: Pose = { lean: 0.02, turn: lerp(0.15, -0.6, look) * (1 - look * 0) , tilt: -0.04, roll: 0, face: faceB, hands: [mixV([0.22, -0.02, 0.06], W2L(pB, yawB, meet), shake), [-0.22, -0.02, 0.06]], feet: standFeet };
  // VOCÊ: chega atrasado com o celular e fica de boca aberta
  const wY = clamp01((u - U_YOU0) / (U_YOU1 - U_YOU0));
  const pY: V3 = [lerp(-2.8, -0.95, ease(wY)), STAND_HIP, 0.85];
  const walkingY = u > U_YOU0 && u < U_YOU1;
  const wYk = walk(u * 1.6, walkingY ? 1 : 0); pY[1] += walkingY ? wYk.bob : 0;
  const shock = er(u, U_YOU1 - 0.1, U_YOU1 + 0.25);
  let faceY = blink(FACE.tela, u, 5); faceY = mixFace(faceY, FACE.susto, shock);
  const phoneH: V3 = mixV([0.2, 0.42, 0.36], [0.26, 0.3, 0.34], shock);
  const poseY: Pose = { lean: -0.02 - shock * 0.06, turn: lerp(0.3, -0.05, shock), tilt: lerp(0.2, -0.1, shock), roll: 0, face: faceY, hands: [phoneH, walkingY ? wYk.hands[1] : [-0.22, -0.02, 0.06]], feet: walkingY ? wYk.feet : standFeet };
  const yawY = lerp(Math.PI / 2 - 0.3, 0.45, er(u, U_YOU1 - 0.3, U_YOU1 + 0.2));
  return { pA, yawA, poseA, pB: pB2, yawB, poseB, pY, yawY, poseY, phoneH, sit, shock, u };
};
const OfficeWorld: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree();
  const K = useKit(); const { M, G, S } = K;
  const u = t - T_SPLIT;
  officeCam(u, camera as THREE.PerspectiveCamera);
  const s = officeState(u);
  const ph = L2W(s.pY, s.yawY, s.phoneH);
  const showYou = u > U_YOU0;
  return (
    <>
      <ambientLight intensity={0.2} color="#8090c0" />
      <directionalLight position={[-2, 4, 3]} intensity={0.35} color="#b8c4ff" />
      <spotLight position={[0.35, 4.6, 0.2]} angle={0.5} penumbra={0.6} intensity={13} distance={8} decay={1.5} color="#f0f2ff" target-position={[0.35, 0, -0.2]} />
      <pointLight position={[0.6, 2.2, 1.4]} intensity={1.2} distance={5} color="#ffd9a0" />
      {/* parede, janela com a cidade, chão */}
      <mesh geometry={G.plane} material={M.office} position={[0, 2.4, -2]} scale={[9, 5, 1]} />
      <mesh geometry={G.plane} material={M.cidade} position={[0.2, 2.55, -1.98]} scale={[4.8, 2.4, 1]} />
      {[-2.2, -0.6, 1.0, 2.6].map((x, i) => <Box key={i} K={K} p={[x, 2.55, -1.95]} s={[0.07, 2.5, 0.06]} m={M.frame} />)}
      <Box K={K} p={[0.2, 3.78, -1.95]} s={[4.9, 0.08, 0.06]} m={M.frame} />
      <Box K={K} p={[0.2, 1.33, -1.95]} s={[4.9, 0.08, 0.06]} m={M.frame} />
      <mesh geometry={G.plane} material={M.officeFloor} position={[0, 0, 1]} rotation-x={-Math.PI / 2} scale={[9, 7, 1]} />
      <Box K={K} p={[-2.35, 1.2, -1.2]} s={[0.55, 2.4, 0.5]} m={M.pillar} />
      {/* cone de luz sobre a mesa */}
      <mesh geometry={G.cone} material={M.beam} position={[0.35, 2.35, -0.25]} scale={[1.05, 4.7, 1.05]} />
      <mesh geometry={G.plane} material={M.pool} position={[0.35, 0.006, -0.1]} rotation-x={-Math.PI / 2} scale={[3.0, 2.2, 1]} />
      {/* mesa, notebook, cadeira */}
      <Box K={K} p={DESK} s={[1.4, 0.06, 0.62]} m={M.desk} />
      {[[-0.1, -0.6], [1.2, -0.6], [-0.1, -0.1], [1.2, -0.1]].map(([x, z], i) => <Box key={i} K={K} p={[x, 0.37, z]} s={[0.05, 0.74, 0.05]} m={M.deskDark} />)}
      <Box K={K} p={[0.55, 0.38, -0.08]} s={[1.3, 0.62, 0.03]} m={M.deskDark} />
      <Box K={K} p={[0.95, 0.8, -0.4]} s={[0.36, 0.02, 0.25]} m={M.metal} />
      <Box K={K} p={[0.95, 0.92, -0.52]} s={[0.36, 0.24, 0.02]} r={[-0.25, 0, 0]} m={M.metal} />
      <group position={CHAIR} rotation-y={0}>
        <Box K={K} p={[0, 0.46, 0]} s={[0.5, 0.07, 0.46]} m={M.chair} round />
        <Box K={K} p={[0, 0.88, -0.24]} s={[0.5, 0.72, 0.06]} m={M.chair} round />
        <mesh geometry={G.cyl} material={M.metal} position={[0, 0.22, 0]} scale={[0.03, 0.44, 0.03]} />
      </group>
      {/* sombras */}
      <Shadow K={K} x={s.pA[0]} z={s.pA[2] + 0.05} w={0.7} />
      <Shadow K={K} x={s.pB[0]} z={s.pB[2] + 0.05} w={0.7} />
      {showYou && <Shadow K={K} x={s.pY[0]} z={s.pY[2] + 0.05} w={0.7} />}
      {/* ALGUÉM (de gravata) */}
      <Figure p={s.poseA} pos={s.pA} yaw={s.yawA} mat={M.guy} M={M} G={G} o={{ kind: "suit", top: M.suit, pants: M.suitPants, shoes: M.shoeBlack, tie: M.tieRed, pin: true }} />
      <sprite material={S.gold} position={[s.pA[0], s.pA[1] + 0.5, s.pA[2]]} scale={[1.6, 2.2, 1]} />
      {/* chefe: cabelo branco e gravata */}
      <Figure p={s.poseB} pos={s.pB} yaw={s.yawB} mat={M.boss} M={M} G={G} o={{ kind: "suit", top: M.suitBoss, pants: M.suitBossPants, shoes: M.shoeBlack, tie: M.tieBoss, vest: M.vest, lapel: M.lapelBoss, square: M.squareBlue }}
        extra={<>
          
          <group rotation-y={s.poseB.turn}><mesh geometry={G.ball} material={M.hair} position={[0, 0.98, -0.05]} scale={[0.205, 0.13, 0.2]} /></group>
        </>} />
      {/* VOCÊ chegando com o celular */}
      {showYou && <>
        <pointLight position={[ph[0], ph[1] + 0.1, ph[2] + 0.15]} intensity={2.2} distance={2} decay={1.4} color="#7fa8ff" />
        <Figure p={s.poseY} pos={s.pY} yaw={s.yawY} mat={M.you} M={M} G={G} o={{ kind: "hoodie", top: M.hoodie, pants: M.jeans, shoes: M.sneaker }}
          extra={<><group position={[s.phoneH[0] - 0.02, s.phoneH[1] + 0.03, s.phoneH[2] - 0.02]} rotation={[-0.5, -0.4, 0]}>
            <Box K={K} p={[0, 0, 0]} s={[0.075, 0.14, 0.012]} m={M.phone} />
            <mesh geometry={G.plane} material={M.phoneScr} position={[0, 0, -0.007]} rotation-y={Math.PI} scale={[0.065, 0.125, 1]} />
          </group></>} />
        <sprite material={S.phone} position={[ph[0], ph[1] + 0.05, ph[2] + 0.1]} scale={[0.8, 0.8, 1]} />
      </>}
    </>
  );
};

// projeta um ponto do escritório na tela (para os nomes em cima das cabeças)
const officeScreen = (t: number, w: V3) => {
  const cam = new THREE.PerspectiveCamera(); officeCam(t - T_SPLIT, cam);
  const v = new THREE.Vector3(...w).project(cam);
  return [(v.x + 1) * 540, (1 - v.y) * 960] as [number, number];
};
const panelScreen = (t: number, w: V3) => {
  const cam = new THREE.PerspectiveCamera(); panelCam(t, cam);
  const v = new THREE.Vector3(...w).project(cam);
  return [(v.x + 1) * 270, (1 - v.y) * 480] as [number, number];
};

// ------------------------------------------------------------------ peças em HTML
const Tag: React.FC<{ x: number; y: number; txt: string; op?: number; gold?: boolean }> = ({ x, y, txt, op = 1, gold }) => (
  <div style={{ position: "absolute", left: x - 150, top: y - 20, width: 300, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 30, letterSpacing: 6, color: gold ? GOLD : WHITE, opacity: op, textShadow: "0 2px 10px rgba(0,0,0,.8)" }}>{txt}</div>
);
const Relogio: React.FC<{ t: number }> = ({ t }) => {
  const m = t * 300, h = t * 25 + 200;
  return (
    <svg width={110} height={110} viewBox="-55 -55 110 110" style={{ position: "absolute", left: 540 - 55, top: PANEL_Y - 55 }}>
      <circle r={48} fill="#f4f1ea" stroke="#1b1b22" strokeWidth={6} />
      {Array.from({ length: 12 }, (_, i) => <line key={i} x1={0} y1={-38} x2={0} y2={i % 3 ? -34 : -30} stroke="#2b2b33" strokeWidth={i % 3 ? 2 : 4} transform={`rotate(${i * 30})`} />)}
      <line x1={0} y1={6} x2={0} y2={-22} stroke="#1b1b22" strokeWidth={5} strokeLinecap="round" transform={`rotate(${h})`} />
      <line x1={0} y1={8} x2={0} y2={-34} stroke="#c9302c" strokeWidth={3} strokeLinecap="round" transform={`rotate(${m})`} />
      <circle r={4} fill="#1b1b22" />
    </svg>
  );
};
const PANEL_Y = 500, PANEL_H = 960;
const Zz: React.FC<{ t: number }> = ({ t }) => {
  const on = NAPS.reduce((a, [s, e]) => Math.max(a, er(t, s + 0.4, s + 0.6) * (1 - er(t, e - 0.1, e))), 0);
  if (on <= 0) return null;
  const [hx, hy] = panelScreen(t, [0.15, 1.6, 0.05]);
  return (
    <>
      {[0, 1, 2].map((i) => {
        const p = ((t * 0.7 + i / 3) % 1);
        return <div key={i} style={{ position: "absolute", left: hx + 10 + p * 40, top: PANEL_Y + hy - 20 - p * 90, fontFamily: INTER, fontWeight: 800, fontSize: 22 + p * 18, color: "#cfd8ff", opacity: on * Math.sin(p * Math.PI) }}>z</div>;
      })}
    </>
  );
};

// ------------------------------------------------------------------ composição
export const SuaVaga: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const inSplit = t < T_SPLIT;
  const dip = bell(t, T_SPLIT - 0.35, T_SPLIT + 0.35, 0.35);
  const fadeIn = 1 - er(t, 0, 0.5);
  const tx = er(t, T_TXT, T_TXT + 0.6);
  const tx2 = er(t, T_TXT + 0.7, T_TXT + 1.3);
  const u = t - T_SPLIT;
  let tags: React.ReactNode = null;
  if (!inSplit && t < T_TXT + 0.4) {
    const s = officeState(u);
    const a = officeScreen(t, [s.pA[0], s.pA[1] + 1.32, s.pA[2]]);
    const b = officeScreen(t, [s.pY[0], s.pY[1] + 1.32, s.pY[2]]);
    const fo = 1 - er(t, T_TXT - 0.1, T_TXT + 0.3);
    tags = <>
      <Tag x={a[0]} y={a[1]} txt="ALGUÉM" gold op={er(u, 0.3, 0.7) * fo} />
      {u > U_YOU0 + 0.3 && <Tag x={Math.max(170, b[0])} y={b[1]} txt="VOCÊ" op={er(u, U_YOU0 + 0.3, U_YOU0 + 0.7) * fo} />}
    </>;
  }
  return (
    <AbsoluteFill style={{ background: BG }}>
      {ok && inSplit && (
        <>
          <div style={{ position: "absolute", left: 0, top: PANEL_Y, width: 540, height: PANEL_H, overflow: "hidden" }}>
            <ThreeCanvas width={540} height={PANEL_H} camera={{ fov: 31, position: [0, 1.6, 6.6] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
              <PanelYou t={t} />
            </ThreeCanvas>
          </div>
          <div style={{ position: "absolute", left: 540, top: PANEL_Y, width: 540, height: PANEL_H, overflow: "hidden" }}>
            <ThreeCanvas width={540} height={PANEL_H} camera={{ fov: 31, position: [0, 1.6, 6.6] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
              <PanelSomeone t={t} />
            </ThreeCanvas>
          </div>
          <div style={{ position: "absolute", left: 535, top: PANEL_Y, width: 10, height: PANEL_H, background: "#06070b" }} />
          <div style={{ position: "absolute", left: 0, top: PANEL_Y + PANEL_H - 160, width: 1080, height: 160, background: "linear-gradient(180deg, rgba(6,7,11,0), rgba(6,7,11,1))" }} />
          <Zz t={t} />
          <Relogio t={t} />
          <Tag x={270} y={PANEL_Y - 70} txt="VOCÊ" />
          <Tag x={810} y={PANEL_Y - 70} txt="ALGUÉM" gold />
        </>
      )}
      {ok && !inSplit && (
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1.7, 6] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <OfficeWorld t={t} />
        </ThreeCanvas>
      )}
      {!inSplit && <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 45%, rgba(0,0,0,.6) 100%)" }} />}
      {tags}
      <AbsoluteFill style={{ background: "rgba(4,5,9,.72)", opacity: tx }} />
      <div style={{ position: "absolute", left: 120, width: 840, top: 820, textAlign: "center" }}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 60, color: WHITE, opacity: tx, transform: `translateY(${(1 - tx) * 18}px)`, lineHeight: 1.15 }}>Enquanto você descansa,</div>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 66, color: GOLD, opacity: tx2, transform: `translateY(${(1 - tx2) * 18}px)`, lineHeight: 1.18, marginTop: 14, textShadow: "0 0 30px rgba(232,176,75,.35)" }}>alguém está estudando<br />para a sua vaga.</div>
      </div>
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 228, left: 508, width: 64, opacity: 0.7, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, dip) }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
