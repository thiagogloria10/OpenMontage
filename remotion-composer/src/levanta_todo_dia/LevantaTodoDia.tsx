import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Animação 3D — beliche com três bonecos (TALENTO, MOTIVAÇÃO, DISCIPLINA). O despertador toca para os três todo dia;
// só a Disciplina levanta sempre. Só música + bipe do despertador. Frase em cima, calendário, águia, cartão final.
export const FPS = 30;
const D = "levanta_todo_dia";
const INTER = "InterLT";
const SERIF = "PlayfairLT";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BG = "#06070b";

export const CARD_T = 36.0;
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
type Outfit = { kind: "hoodie" | "shirt" | "suit"; top: THREE.Material; pants: THREE.Material; shoes: THREE.Material; tie?: THREE.Material; vest?: THREE.Material; lapel?: THREE.Material; square?: THREE.Material; pin?: boolean; btn?: THREE.Material };
const Figure: React.FC<{ p: Pose; pos: V3; yaw: number; rz?: number; mat: THREE.Material; M: any; G: any; blush?: THREE.Material; extra?: React.ReactNode; o?: Outfit; hair?: THREE.Material }> = ({ p, pos, yaw, rz = 0, mat, M, G, blush, extra, o, hair }) => {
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
      limbs.push(<mesh key={`s${i}`} geometry={G.ball} material={top} position={S} scale={kind === "suit" ? [0.09, 0.078, 0.088] : [0.074, 0.072, 0.074]} />);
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
            {/* paletó comprido (cobre o quadril) e gola nas costas */}
            <mesh geometry={G.skirt} material={top} position={[0, 0.03, 0]} />
            <mesh geometry={G.backCollar} material={top} position={[0, 0.6, -0.02]} rotation={[Math.PI / 2 - 0.3, 0, Math.PI]} />
            {/* camisa: V, gola em pé em volta do pescoço e pontas da gola */}
            <mesh geometry={G.shirtV} material={M.collar} />
            <mesh geometry={G.collarBand} material={M.collarD} position={[0, 0.645, 0.012]} rotation-x={-0.12} />
            {[1, -1].map((k) => <mesh key={`c${k}`} geometry={G.collarPt} material={M.collarD} scale={[k, 1, 1]} />)}
            {/* gravata lisa: nó e corpo, rentes ao peito */}
            <mesh geometry={G.tieKnot} material={tie} />
            <mesh geometry={G.tieBody} material={tie} />
            {/* lapelas largas com recorte, moldadas no peito */}
            {[1, -1].map((k) => <mesh key={`l${k}`} geometry={G.lapel} material={o?.lapel ?? top} scale={[k, 1, 1]} />)}
            {/* bolso do peito e bolsos com aba */}
            <mesh geometry={G.welt} material={top} />
            {[1, -1].map((k) => <mesh key={`p${k}`} geometry={G.flap} material={top} scale={[k, 1, 1]} />)}
            {/* dois botões com furos e a abertura curva do paletó */}
            {[0.24, 0.14].map((y) => (
              <group key={y} position={[0, y, 0.168]} rotation-x={Math.PI / 2}>
                <mesh geometry={G.btn} material={o?.btn ?? top} />
                {[[0.0035, 0.0035], [-0.0035, 0.0035], [0.0035, -0.0035], [-0.0035, -0.0035]].map(([a, b], j) => <mesh key={j} geometry={G.ball} material={M.seam} position={[a, -0.004, b]} scale={[0.0017, 0.0017, 0.0017]} />)}
              </group>
            ))}
            {[1, -1].map((k) => <mesh key={`a${k}`} geometry={G.opening} material={M.seam} scale={[k, 1, 1]} />)}
          </>}
        </group>
      )}
      {limbs}
      <group position={[0, 0.835 * cl, 0.835 * sl]} rotation={[p.tilt, p.turn, p.roll, "YXZ"]} scale={0.84}>
        <mesh geometry={G.head} material={mat} />
        <FaceMesh f={p.face} M={M} G={G} blush={blush} />
        {hair && <>
          <mesh geometry={G.hairCap} material={hair} rotation-x={-0.5} />
          <mesh geometry={G.ball} material={hair} position={[0.03, 0.15, 0.1]} rotation={[0.5, 0, -0.35]} scale={[0.15, 0.06, 0.09]} />
          <mesh geometry={G.ball} material={hair} position={[-0.07, 0.14, 0.09]} rotation={[0.5, 0, 0.5]} scale={[0.1, 0.05, 0.08]} />
          {[1, -1].map((k) => <mesh key={k} geometry={G.ball} material={hair} position={[k * 0.185, 0.02, -0.04]} scale={[0.035, 0.09, 0.07]} />)}
          {[1, -1].map((k) => <mesh key={`e${k}`} geometry={G.ball} material={mat} position={[k * 0.2, -0.01, -0.01]} scale={[0.03, 0.05, 0.04]} />)}
        </>}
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
// molda uma forma (x = comprimento do arco) na superfície do tronco, raio R
const wrap = (pts: number[][], depth: number, Rr: number, bevel = 0.002) => {
  const g = ext(pts, depth, bevel);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Rr + z, a = x / Rr;
    p.setXYZ(i, r * Math.sin(a), y, r * Math.cos(a));
  }
  p.needsUpdate = true; g.computeVertexNormals();
  return g;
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
      suit: new THREE.MeshPhysicalMaterial({ color: "#22305a", roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color("#7a8cc8"), sheenRoughness: 0.5, envMapIntensity: 0.55, side: THREE.DoubleSide }),
      suitPants: new THREE.MeshPhysicalMaterial({ color: "#1f2b52", roughness: 0.58, sheen: 0.5, sheenColor: new THREE.Color("#7a8cc8"), envMapIntensity: 0.5 }),
      lapel: new THREE.MeshPhysicalMaterial({ color: "#18223d", roughness: 0.36, sheen: 0.9, sheenColor: new THREE.Color("#7a8ac0"), envMapIntensity: 0.6, side: THREE.DoubleSide }),
      suitBoss: new THREE.MeshPhysicalMaterial({ color: "#33363f", roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color("#9a9eb0"), sheenRoughness: 0.5, envMapIntensity: 0.55, side: THREE.DoubleSide }),
      suitBossPants: new THREE.MeshPhysicalMaterial({ color: "#30333c", roughness: 0.58, sheen: 0.5, sheenColor: new THREE.Color("#9a9eb0"), envMapIntensity: 0.5 }),
      tieBoss: new THREE.MeshPhysicalMaterial({ color: "#3b5fa0", roughness: 0.4, sheen: 1, sheenColor: new THREE.Color("#a8c0f0"), envMapIntensity: 0.7, side: THREE.DoubleSide }),
      tieRed: new THREE.MeshPhysicalMaterial({ color: "#b32430", roughness: 0.4, sheen: 1, sheenColor: new THREE.Color("#ff9a9a"), envMapIntensity: 0.7, side: THREE.DoubleSide }),
      collarD: new THREE.MeshStandardMaterial({ color: "#f6f4ee", roughness: 0.6, side: THREE.DoubleSide }),
      buttonDark: std("#14151b", 0.3, 0.3),
      vest: new THREE.MeshPhysicalMaterial({ color: "#575b68", roughness: 0.6, sheen: 0.6, sheenColor: new THREE.Color("#9aa0b4"), envMapIntensity: 0.5 }),
      squareBlue: new THREE.MeshStandardMaterial({ color: "#5a7ec0", roughness: 0.5, side: THREE.DoubleSide }),
      lapelBoss: new THREE.MeshPhysicalMaterial({ color: "#24262f", roughness: 0.38, sheen: 0.8, sheenColor: new THREE.Color("#8a8ea0"), envMapIntensity: 0.6, side: THREE.DoubleSide }), hair: std("#e9e8ee", 0.7), bag: new THREE.MeshPhysicalMaterial({ color: "#3a2a1c", roughness: 0.35, clearcoat: 0.6 }),
      collar: new THREE.MeshStandardMaterial({ color: "#f4f2ec", roughness: 0.65, envMapIntensity: 0.4, side: THREE.DoubleSide }),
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
      tieBody: wrap([[-0.017, 0.555], [0.017, 0.555], [0.03, 0.33], [0, 0.29], [-0.03, 0.33]], 0.004, 0.158, 0.0015),
      tieKnot: wrap([[-0.026, 0.612], [0.026, 0.612], [0.017, 0.562], [-0.017, 0.562]], 0.01, 0.158, 0.003),
      shirtV: wrap([[0, 0.24], [0.075, 0.6], [-0.075, 0.6]], 0.003, 0.155, 0.001),
      collarPt: wrap([[0.004, 0.635], [0.078, 0.628], [0.05, 0.52]], 0.006, 0.16, 0.0025),
      collarBand: new THREE.CylinderGeometry(0.074, 0.08, 0.075, 24, 1, true),
      lapel: wrap([[0.004, 0.26], [0.066, 0.6], [0.094, 0.612], [0.112, 0.57], [0.1, 0.548], [0.152, 0.535], [0.12, 0.43], [0.058, 0.31], [0.016, 0.252]], 0.011, 0.161, 0.004),
      welt: wrap([[-0.125, 0.425], [-0.062, 0.43], [-0.062, 0.445], [-0.125, 0.44]], 0.007, 0.161, 0.0025),
      flap: wrap([[0.06, 0.075], [0.15, 0.075], [0.15, 0.115], [0.06, 0.115]], 0.008, 0.172, 0.004),
      opening: wrap([[0.002, 0.13], [0.006, 0.13], [0.03, 0.02], [0.07, -0.07], [0.066, -0.072], [0.026, 0.02]], 0.004, 0.176, 0.001),
      skirt: new THREE.CylinderGeometry(0.162, 0.184, 0.3, 32),
      btn: new THREE.CylinderGeometry(0.012, 0.012, 0.006, 20),
      backCollar: new THREE.TorusGeometry(0.1, 0.028, 10, 20, Math.PI),
      hairCap: new THREE.SphereGeometry(0.213, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), cylFlare: new THREE.CylinderGeometry(0.16, 0.178, 0.16, 24),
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


const SIT_FEET: [V3, V3] = [[0.13, -0.5, 0.4], [-0.13, -0.5, 0.4]];
const WALK_YAW = Math.PI / 2 - 0.3;
const blendPose = (a: Pose, b: Pose, k: number): Pose => ({
  lean: lerp(a.lean, b.lean, k), turn: lerp(a.turn, b.turn, k), tilt: lerp(a.tilt, b.tilt, k), roll: lerp(a.roll, b.roll, k), face: mixFace(a.face, b.face, k),
  hands: [mixV(a.hands[0], b.hands[0], k), mixV(a.hands[1], b.hands[1], k)], feet: [mixV(a.feet[0], b.feet[0], k), mixV(a.feet[1], b.feet[1], k)],
});
const drawParede = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#1c1d24"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 32) { x.fillStyle = "#22232b"; x.fillRect(i, 0, 14, 256); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(i + 14, 0, 2, 256); }
};
const drawPiso = (x: CanvasRenderingContext2D) => {
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#26201c" : "#2b241f"; x.fillRect(0, i * 32, 256, 32); x.fillStyle = "rgba(0,0,0,.4)"; x.fillRect(0, i * 32, 256, 2); }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,220,180,${hash(i, 3) * 0.05})`; x.fillRect(hash(i, 1) * 256, hash(i, 2) * 256, 30, 1); }
};


// boneco palito: linhas finas, juntas redondas, cabeça com rosto
const StickFigure: React.FC<{ p: Pose; pos: V3; yaw: number; rz?: number; mat: THREE.Material; M: any; G: any; blush?: THREE.Material }> = ({ p, pos, yaw, rz = 0, mat, M, G, blush }) => {
  const cl = Math.cos(p.lean), sl = Math.sin(p.lean);
  const N = new THREE.Vector3(0, 0.6 * cl, 0.6 * sl);       // pescoço
  const Hp = new THREE.Vector3(0, 0.0, 0);                  // quadril
  const r = 0.03;
  const parts: React.ReactNode[] = [];
  [0, 1].forEach((i) => {
    const sx = i === 0 ? 1 : -1;
    const S = N.clone().add(new THREE.Vector3(sx * 0.03, -0.04 * cl, -0.04 * sl));
    const a = ik(S, vec(p.hands[i]), UA, FA, p.pole ? vec(p.pole[i]) : new THREE.Vector3(sx * 0.7, -1, -0.5));
    parts.push(<Bone key={`u${i}`} a={S} b={a.E} r={r} mat={mat} G={G} />);
    parts.push(<mesh key={`e${i}`} geometry={G.ball} material={mat} position={a.E} scale={[r, r, r]} />);
    parts.push(<Bone key={`f${i}`} a={a.E} b={a.T} r={r} mat={mat} G={G} />);
    parts.push(<mesh key={`h${i}`} geometry={G.ball} material={mat} position={a.T} scale={[0.045, 0.045, 0.045]} />);
    const Hj = new THREE.Vector3(sx * 0.04, 0.0, 0);
    const l = ik(Hj, vec(p.feet[i]), TH, SH, new THREE.Vector3(sx * 0.15, 0.2, 1));
    parts.push(<Bone key={`t${i}`} a={Hj} b={l.E} r={r} mat={mat} G={G} />);
    parts.push(<mesh key={`k${i}`} geometry={G.ball} material={mat} position={l.E} scale={[r, r, r]} />);
    parts.push(<Bone key={`s${i}`} a={l.E} b={l.T} r={r} mat={mat} G={G} />);
    parts.push(<mesh key={`p${i}`} geometry={G.ball} material={mat} position={[l.T.x, l.T.y - 0.02, l.T.z + 0.05]} scale={[0.04, 0.03, 0.08]} />);
  });
  return (
    <group position={pos} rotation={[0, yaw, rz]}>
      <Bone a={Hp} b={N} r={0.034} mat={mat} G={G} />
      <mesh geometry={G.ball} material={mat} position={Hp} scale={[0.04, 0.04, 0.04]} />
      {parts}
      <group position={[0, 0.76 * cl, 0.76 * sl]} rotation={[p.tilt, p.turn, p.roll, "YXZ"]} scale={0.8}>
        <mesh geometry={G.head} material={mat} />
        <FaceMesh f={p.face} M={M} G={G} blush={blush} />
      </group>
    </group>
  );
};

// ------------------------------------------------------------------ roteiro dos dias
type Wx = "sol" | "chuva" | "neve" | "noite" | "aurora";
type DayDef = { t0: number; t1: number; n: number; wx: Wx };
const DAYS: DayDef[] = [
  { t0: 0, t1: 8.4, n: 1, wx: "sol" },
  { t0: 8.4, t1: 15.2, n: 2, wx: "chuva" },
  { t0: 15.2, t1: 20.2, n: 3, wx: "neve" },
  { t0: 20.2, t1: 24.4, n: 4, wx: "noite" },
];
const FF0 = 24.4, FF1 = 30.2;
const FFN = [9, 21, 47, 95, 150, 200, 280, 330];
const FFW: Wx[] = ["chuva", "sol", "neve", "noite", "sol", "chuva", "neve", "noite"];
const FFL = (FF1 - FF0) / FFN.length;
const T365 = FF1;
const T_LEVANTA = T365 + 3.7;
type Phase = { kind: "d" | "ff" | "fim"; idx: number; n: number; wx: Wx; u: number; t0: number };
const phaseAt = (t: number): Phase => {
  for (let i = 0; i < DAYS.length; i++) { const d = DAYS[i]; if (t < d.t1) return { kind: "d", idx: i, n: d.n, wx: d.wx, u: t - d.t0, t0: d.t0 }; }
  if (t < FF1) { const i = Math.min(FFN.length - 1, Math.floor((t - FF0) / FFL)); return { kind: "ff", idx: i, n: FFN[i], wx: FFW[i], u: (t - FF0 - i * FFL) / FFL, t0: FF0 + i * FFL }; }
  return { kind: "fim", idx: 0, n: 365, wx: "aurora", u: t - T365, t0: T365 };
};
// despertador (tempo local do dia)
const ALARM = [0.8, 0.5, 0.4, 0.3];
const ALARM_FIM = 0.4;
const ringAt = (p: Phase) => {
  if (p.kind === "d") return bell(p.u, ALARM[p.idx], ALARM[p.idx] + (p.idx === 0 ? 1.7 : 1.3), 0.08);
  if (p.kind === "ff") return bell(p.u, 0.0, 0.22, 0.03);
  return bell(p.u, ALARM_FIM, ALARM_FIM + 1.2, 0.08);
};

// ------------------------------------------------------------------ espaço
const LV = { tal: 2.52, mot: 1.47, dis: 0.42 };   // altura do colchão de cada andar
const BED_X0 = -1.5, BED_X1 = 0.4;
const DOOR_X0 = 0.8, DOOR_X1 = 1.4, DOOR_C = 1.1, WALL_Z = -0.62;
const WIN = { x: 1.1, y: 2.72, w: 0.7, h: 0.68 };
const CLOCK: V3 = [-1.0, 3.2, -0.48];

// ------------------------------------------------------------------ ator
type Act = { pose: Pose; pos: V3; yaw: number; rz: number; vis: boolean; blanket: number; sleep: boolean };
const LIE_HANDS: [V3, V3] = [[0.12, -0.02, 0.12], [-0.12, -0.02, 0.12]];
const lieA = (L: number, face: Face): Act => ({ pose: { lean: 0, turn: 0, tilt: 0, roll: 0, face, hands: LIE_HANDS, feet: standFeet }, pos: [-0.6, L + 0.19, -0.02], yaw: 0, rz: -Math.PI / 2, vis: true, blanket: 0, sleep: face.lid > 0.9 });
const SIT_LEAN = 0.45;
const sitA = (L: number, face: Face, hands?: [V3, V3], sx = -0.6): Act => ({ pose: { lean: SIT_LEAN, turn: 0, tilt: -SIT_LEAN * 0.55, roll: 0, face, hands: hands ?? [[0.17, 0.02, 0.42], [-0.17, 0.02, 0.42]], feet: SIT_FEET }, pos: [sx, L + 0.1, 0.36], yaw: 0, rz: 0, vis: true, blanket: 1, sleep: false });
const standA = (x: number, z: number, yaw: number, face: Face, extra?: Partial<Pose>): Act => ({ pose: { lean: 0.03, turn: 0, tilt: -0.02, roll: 0, face, hands: hang, feet: standFeet, ...extra }, pos: [x, STAND_HIP, z], yaw, rz: 0, vis: true, blanket: 1, sleep: false });
const blendA = (a: Act, b: Act, k: number): Act => ({ pose: blendPose(a.pose, b.pose, k), pos: mixV(a.pos, b.pos, k), yaw: lerp(a.yaw, b.yaw, k), rz: lerp(a.rz, b.rz, k), vis: true, blanket: lerp(a.blanket, b.blanket, k), sleep: false });
const goneA = (): Act => ({ ...lieA(0, FACE.neutro), vis: false, blanket: 1, sleep: false });

// rotina de quem levanta: deita → senta → levanta → anda até a porta → vira → sai
type Rot = { L: number; sit: number; stand: number; w0: number; w1: number; gone: number; z: number; jump?: boolean; stay?: boolean; speed?: number; sx?: number };
const rotina = (u: number, r: Rot, f: { sleep: Face; sit: Face; up: Face; walk: Face }, sitHands?: (u: number) => [V3, V3] | undefined): Act => {
  const sitT = 0.5;
  if (u < r.sit - sitT) return lieA(r.L, f.sleep);
  const sx = r.sx ?? -0.55;
  const S = sitA(r.L, f.sit, sitHands?.(u), sx);
  if (u < r.sit) return blendA(lieA(r.L, f.sleep), S, ease((u - (r.sit - sitT)) / sitT));
  const st0 = r.stand - (r.jump ? 0.55 : 0.45);
  const P0: V3 = [sx + 0.12, STAND_HIP, r.z];
  if (u < st0) return S;
  if (u < r.stand) {
    const k = ease((u - st0) / (r.stand - st0));
    const a = blendA(S, standA(P0[0], P0[2], 0, f.up, r.jump ? { hands: [[0.3, 0.95, 0.15], [-0.3, 0.95, 0.15]] } : undefined), k);
    if (r.jump) a.pos = [a.pos[0], a.pos[1] + Math.sin(k * Math.PI) * 0.28, a.pos[2]];
    return a;
  }
  if (u < r.w0) return standA(P0[0], P0[2], lerp(0, WALK_YAW, er(u, r.stand, r.w0)), f.up);
  const sp = r.speed ?? 1.7;
  if (u < r.w1) {
    const k = (u - r.w0) / (r.w1 - r.w0);
    const w = walk(u * sp);
    const a = standA(lerp(P0[0], DOOR_C, ease(k * 0.9 + 0.1 * k)), P0[2], WALK_YAW, f.walk, { hands: w.hands, feet: w.feet, turn: -0.3 });
    a.pos[1] += w.bob; return a;
  }
  const tTurn = r.w1 + 0.3;
  if (u < tTurn) return standA(DOOR_C, P0[2], lerp(WALK_YAW, Math.PI, ease((u - r.w1) / 0.3)), f.walk);
  const zEnd = r.stay ? -0.42 : -1.4;
  if (u < r.gone) {
    const k = clamp01((u - tTurn) / (r.gone - tTurn));
    const w = walk(u * sp, r.stay ? 1 - er(k, 0.7, 1) : 1);
    const a = standA(DOOR_C, lerp(P0[2], zEnd, r.stay ? ease(k) : k), Math.PI, f.walk, { hands: w.hands, feet: w.feet });
    a.pos[1] += w.bob; return a;
  }
  if (r.stay) return standA(DOOR_C, zEnd, Math.PI, f.walk);
  return goneA();
};

FACE.brava = { brow: 0.7, browUp: -0.008, smile: -0.45, open: 0, eye: 0.9, lid: 0.45, look: 0, blush: 0 };
FACE.triste = { brow: -0.7, browUp: 0.014, smile: -0.6, open: 0, eye: 1.0, lid: 0.3, look: -0.3, blush: 0 };
FACE.animado = { brow: -0.3, browUp: 0.02, smile: 1, open: 0.55, eye: 1.15, lid: 0, look: 0.2, blush: 0.9 };
const SONO = FACE.sono;

const blinkF = (f: Face, t: number, seed: number) => (f.lid > 0.9 ? f : blink(f, t, seed));

// Disciplina (cama de baixo)
const disAt = (p: Phase, t: number): Act => {
  const fx = { sleep: SONO, sit: blinkF(FACE.neutro, t, 1), up: blinkF(FACE.firme, t, 1), walk: blinkF(FACE.firme, t, 1) };
  if (p.kind === "d") {
    const R: Rot[] = [
      { L: LV.dis, sit: 1.5, stand: 3.1, w0: 3.35, w1: 4.8, gone: 5.8, z: 0.72 },
      { L: LV.dis, sit: 1.2, stand: 2.2, w0: 2.5, w1: 3.9, gone: 4.9, z: 0.72 },
      { L: LV.dis, sit: 0.9, stand: 1.7, w0: 1.9, w1: 3.1, gone: 4.0, z: 0.72 },
      { L: LV.dis, sit: 0.8, stand: 1.9, w0: 2.1, w1: 3.1, gone: 3.9, z: 0.72, speed: 1.4 },
    ];
    if (p.idx === 3) {
      // dia 4: levanta cansado, esfrega os olhos, mas vai
      const tired = { sleep: SONO, sit: blinkF(FACE.cansado, t, 2), up: blinkF(mixFace(FACE.cansado, FACE.firme, 0.5), t, 2), walk: blinkF(mixFace(FACE.cansado, FACE.firme, 0.6), t, 2) };
      return rotina(p.u, R[3], tired, (u) => { const k = bell(u, 0.85, 1.55, 0.15); if (k <= 0) return undefined; const rub = Math.sin(u * 22) * 0.025; return [mixV([0.17, 0.02, 0.42], [0.06 + rub, 0.74, 0.52], k), [-0.17, 0.02, 0.42]]; });
    }
    return rotina(p.u, R[p.idx], fx);
  }
  if (p.kind === "ff") {
    const L = FFL;
    return rotina(p.u * L, { L: LV.dis, sit: 0.2 * L + 0.5, stand: 0.42 * L + 0.45, w0: 0.45 * L + 0.45, w1: 0.72 * L + 0.4, gone: 0.97 * L + 0.4, z: 0.72, speed: 2.4 }, fx);
  }
  return rotina(p.u, { L: LV.dis, sit: 1.0, stand: 1.8, w0: 2.0, w1: 3.2, gone: 4.2, z: 0.72, stay: true }, { sleep: SONO, sit: blinkF(FACE.firme, t, 3), up: blinkF(FACE.orgulho, t, 3), walk: blinkF(FACE.firme, t, 3) });
};

// Motivação (cama do meio)
const motAt = (p: Phase, t: number): Act => {
  if (p.kind === "d" && p.idx === 0) {
    const sitH = (u: number): [V3, V3] | undefined => { const k = bell(u, 1.15, 1.85, 0.2); return k > 0 ? [mixV([0.17, 0.02, 0.42], [0.3, 1.0, 0.1], k), mixV([-0.17, 0.02, 0.42], [-0.3, 1.0, 0.1], k)] : undefined; };
    return rotina(p.u, { L: LV.mot, sit: 1.1, stand: 2.45, w0: 2.6, w1: 3.75, gone: 4.75, z: 1.0, jump: true, speed: 2.1, sx: -0.85 }, { sleep: SONO, sit: FACE.animado, up: FACE.animado, walk: blinkF(FACE.feliz, t, 4) }, sitH);
  }
  if (p.kind === "d" && p.idx === 1) {
    // senta, olha a chuva, desanima e deita de novo
    const u = p.u;
    if (u < 0.6) return lieA(LV.mot, SONO);
    const look = er(u, 1.4, 1.8);
    const sad = er(u, 2.0, 2.4);
    const f = mixFace(mixFace(blinkF(FACE.curioso, t, 5), FACE.curioso, look), FACE.triste, sad);
    const S = sitA(LV.mot, f, undefined, -0.85); S.pose.turn = 0.75 * look * (1 - er(u, 2.6, 3.0)); S.pose.tilt += 0.15 * sad;
    S.pose.lean = SIT_LEAN + 0.1 * sad;
    if (u < 1.1) return blendA(lieA(LV.mot, SONO), S, ease((u - 0.6) / 0.5));
    if (u < 3.0) return S;
    if (u < 3.6) { const a = blendA(S, lieA(LV.mot, FACE.triste), ease((u - 3.0) / 0.6)); return a; }
    return lieA(LV.mot, u < 4.4 ? blinkF(FACE.triste, t, 5) : SONO);
  }
  if (p.kind === "d" && p.idx === 2) {
    // nem levanta: abre o olho, faz cara feia, "hoje não"
    const u = p.u;
    const awake = bell(u, 0.6, 2.6, 0.25);
    const f = awake > 0.5 ? FACE.brava : SONO;
    const a = lieA(LV.mot, f);
    a.pose.turn = Math.sin(u * 9) * 0.25 * bell(u, 1.2, 2.0, 0.15);
    a.sleep = awake < 0.5;
    return a;
  }
  return lieA(LV.mot, SONO);
};

// Talento (cama de cima): sempre dormindo; no dia 1 faz careta com o despertador
const talAt = (p: Phase): Act => {
  const a = lieA(LV.tal, SONO);
  if (p.kind === "d" && p.idx === 0) {
    const k = bell(p.u, 1.0, 2.3, 0.2);
    if (k > 0.3) { a.pose.face = { ...FACE.brava, lid: 1 }; a.sleep = false; }
    a.pose.turn = -0.35 * k;
  }
  return a;
};

// porta: abre quando alguém chega
const doorAt = (p: Phase) => {
  if (p.kind === "d") {
    const W: [number, number][] = [[3.6, 6.4], [3.7, 5.5], [2.9, 4.5], [2.9, 4.3]];
    const [a, b] = W[p.idx]; return bell(p.u, a, b, 0.4);
  }
  if (p.kind === "ff") return bell(p.u, 0.62, 1.0, 0.08);
  return er(p.u, 2.9, 3.4);
};

// ------------------------------------------------------------------ texturas do quarto
const drawTempo = (x: CanvasRenderingContext2D, wx: Wx, t: number) => {
  const W = 256, H = 256;
  const g = x.createLinearGradient(0, 0, 0, H);
  const sky: Record<Wx, [string, string]> = { sol: ["#4d8fdc", "#bfe0ff"], chuva: ["#3b4454", "#6c7686"], neve: ["#7d8aa0", "#c5cedc"], noite: ["#04060f", "#121b38"], aurora: ["#2a3566", "#f0a45a"] };
  g.addColorStop(0, sky[wx][0]); g.addColorStop(1, sky[wx][1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (wx === "noite") { for (let i = 0; i < 30; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + hash(i, 9) * 0.6})`; x.fillRect(hash(i, 1) * W, hash(i, 2) * 150, 2, 2); } x.fillStyle = "#f4efd8"; x.beginPath(); x.arc(190, 52, 16, 0, Math.PI * 2); x.fill(); }
  if (wx === "sol" || wx === "aurora") {
    const sx = wx === "sol" ? 190 : 128, sy = wx === "sol" ? 58 : 200;
    const sg = x.createRadialGradient(sx, sy, 0, sx, sy, 90); sg.addColorStop(0, wx === "sol" ? "rgba(255,250,220,.9)" : "rgba(255,220,150,.95)"); sg.addColorStop(1, "rgba(255,240,200,0)");
    x.fillStyle = sg; x.fillRect(0, 0, W, H); x.fillStyle = wx === "sol" ? "#fff6d0" : "#ffd27a"; x.beginPath(); x.arc(sx, sy, 22, 0, Math.PI * 2); x.fill();
  }
  if (wx === "sol") { x.fillStyle = "rgba(255,255,255,.85)"; [[50, 70], [80, 60], [110, 72]].forEach(([a, b]) => { x.beginPath(); x.arc(a + (t * 4) % 40, b, 18, 0, Math.PI * 2); x.fill(); }); }
  if (wx === "chuva" || wx === "neve") { x.fillStyle = wx === "chuva" ? "rgba(40,46,58,.85)" : "rgba(150,160,178,.8)"; [[40, 30], [90, 20], [150, 34], [210, 22]].forEach(([a, b]) => { x.beginPath(); x.arc(a, b, 34, 0, Math.PI * 2); x.fill(); }); }
  // prédios
  for (let i = 0; i < 9; i++) { const bw = 22 + hash(i, 4) * 18, bh = 50 + hash(i, 5) * 70, bx = i * 30 - 6; x.fillStyle = wx === "noite" ? "#0a0f22" : wx === "aurora" ? "#3a2a3a" : wx === "sol" ? "#5f7594" : "#4a5263"; x.fillRect(bx, H - bh, bw, bh);
    if (wx === "noite" || wx === "aurora") for (let j = 0; j < 6; j++) if (hash(i, j + 20) > 0.55) { x.fillStyle = "rgba(255,210,120,.8)"; x.fillRect(bx + 4 + (j % 2) * 9, H - bh + 8 + Math.floor(j / 2) * 14, 4, 6); } }
  if (wx === "chuva") { x.strokeStyle = "rgba(200,215,235,.55)"; x.lineWidth = 1.5; for (let i = 0; i < 70; i++) { const px = (hash(i, 1) * W + t * 60) % W, py = (hash(i, 2) * H + t * 420) % H; x.beginPath(); x.moveTo(px, py); x.lineTo(px - 4, py + 14); x.stroke(); } }
  if (wx === "neve") { x.fillStyle = "rgba(255,255,255,.9)"; for (let i = 0; i < 60; i++) { const px = (hash(i, 1) * W + Math.sin(t * 2 + i) * 6) % W, py = (hash(i, 2) * H + t * 40) % H; x.beginPath(); x.arc(px, py, 1.6 + hash(i, 3) * 1.6, 0, Math.PI * 2); x.fill(); } }
  x.fillStyle = "#1a1c24"; x.fillRect(124, 0, 8, H); x.fillRect(0, 124, W, 8);
};
const WXLIGHT: Record<Wx, [string, number]> = { sol: ["#d6e6ff", 1.4], chuva: ["#8ea0bc", 0.7], neve: ["#c9d6ec", 0.9], noite: ["#4a5a8c", 0.35], aurora: ["#ffc27a", 1.3] };

// ------------------------------------------------------------------ câmera fixa
const setCam = (cam: THREE.PerspectiveCamera, t: number, aspect: number) => {
  const push = er(t, T365 + 2.6, T365 + 5.4);
  cam.fov = 40 - push * 3; cam.aspect = aspect; cam.near = 0.05; cam.far = 60;
  cam.position.set(lerp(0.0, 0.7, push), 1.95, 6.9); cam.lookAt(lerp(0.0, 0.7, push), lerp(1.95, 1.85, push), 0);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
};
const project = (t: number, w: V3) => {
  const cam = new THREE.PerspectiveCamera(); setCam(cam, t, 1080 / 1920);
  const p = new THREE.Vector3(...w).project(cam);
  return [(p.x + 1) * 540, (1 - p.y) * 960] as [number, number];
};
const headW = (a: Act): V3 => L2W([a.pos[0], a.pos[1], a.pos[2]], a.yaw, a.rz !== 0 ? [0.835 * Math.cos(a.rz + Math.PI / 2), 0.835 * Math.sin(a.rz + Math.PI / 2), 0] : [0, 0.835 * Math.cos(a.pose.lean), 0.835 * Math.sin(a.pose.lean)]);

// ------------------------------------------------------------------ mundo 3D
const Quarto: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree();
  const K = useKit(); const { M, G } = K;
  const X = useMemo(() => {
    const mk = (w: number, h: number, d: (x: CanvasRenderingContext2D) => void, rx: number, ry: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; d(c.getContext("2d")!); const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(rx, ry); tt.anisotropy = 8; return tt; };
    const std = (color: string, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.35 });
    const knit = (color: string, sheen: string) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, sheen: 1, sheenColor: new THREE.Color(sheen), sheenRoughness: 0.5, bumpMap: (M.hoodie as any).bumpMap, bumpScale: 1.2, envMapIntensity: 0.35 });
    const skin = (c: string) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.52, sheen: 0.6, sheenColor: new THREE.Color("#ffcfb0"), clearcoat: 0.15, envMapIntensity: 0.45 });
    const hair = (c: string, s: string) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, sheen: 1, sheenColor: new THREE.Color(s), envMapIntensity: 0.5 });
    const jan = mkCanvas(256, 256);
    return {
      wall: new THREE.MeshStandardMaterial({ map: mk(256, 256, drawParede, 12, 3), roughness: 0.95, envMapIntensity: 0.2 }),
      floor: new THREE.MeshStandardMaterial({ map: mk(256, 256, drawPiso, 6, 3), roughness: 0.7, envMapIntensity: 0.25 }),
      trim: std("#121319", 0.7), metal: std("#2c2f39", 0.45, 0.6), slat: std("#3a2a20", 0.8),
      mattress: std("#565b70", 0.85), pillow: std("#dcdee6", 0.85), sheet: std("#c9ccd6", 0.85),
      blTal: std("#34507e", 0.9), blMot: std("#8a3b35", 0.9), blDis: std("#3c3e47", 0.9), goldTrim: std("#e8b04b", 0.3, 0.8),
      door: std("#3a3d48", 0.6), knob: std("#c9a24a", 0.3, 0.9), frame: std("#1b1d24", 0.7),
      clockBody: new THREE.MeshPhysicalMaterial({ color: "#b8312f", roughness: 0.35, clearcoat: 0.8, envMapIntensity: 0.8 }), clockFace: std("#f3efe4", 0.5), bell: std("#d8dbe3", 0.25, 0.9), black: std("#111216", 0.5),
      jan, janM: new THREE.MeshBasicMaterial({ map: jan.tx, toneMapped: false }),
      spill: new THREE.MeshBasicMaterial({ map: glowTex(), color: "#ffffff", transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
      doorLight: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
      eyeW: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      stTal: new THREE.MeshStandardMaterial({ color: "#6e7383", roughness: 0.6, emissive: "#1c1e25", emissiveIntensity: 0.3 }),
      stMot: new THREE.MeshStandardMaterial({ color: "#8a8fa0", roughness: 0.6, emissive: "#24262e", emissiveIntensity: 0.3 }),
      stDis: new THREE.MeshStandardMaterial({ color: "#ffe2a0", roughness: 0.35, emissive: "#e8a640", emissiveIntensity: 0.9, toneMapped: false }),
      skinTal: skin("#f0c7a2"), skinMot: skin("#c98e64"), skinDis: skin("#a86b48"),
      hairTal: hair("#3b2416", "#9a6a44"), hairMot: hair("#8a5a2b", "#e0a868"), hairDis: hair("#16100c", "#5a4030"),
      teeMot: new THREE.MeshPhysicalMaterial({ color: "#d4552f", roughness: 0.75, sheen: 0.6, sheenColor: new THREE.Color("#ffb08a"), envMapIntensity: 0.4 }),
      pjMot: std("#5d6273", 0.85),
      hoodDis: knit("#2b2d34", "#8a8fa0"), hoodDis2: knit("#26282f", "#8a8fa0"), ribDis: knit("#1f2127", "#7a7f90"), jog: std("#1c1e25", 0.85),
    };
  }, []);
  setCam(camera as THREE.PerspectiveCamera, t, 1080 / 1920);
  const p = phaseAt(t);
  drawTempo(X.jan.x, p.wx, t); X.jan.tx.needsUpdate = true;
  const tal = talAt(p), mot = motAt(p, t), dis = disAt(p, t);
  const ring = ringAt(p);
  const door = doorAt(p);
  const fim = p.kind === "fim";
  const doorCol = fim ? "#ffc36a" : p.wx === "noite" ? "#9fb4e8" : "#e9eefc";
  (X.doorLight as THREE.MeshBasicMaterial).color.set(doorCol);
  (X.spill as THREE.MeshBasicMaterial).color.set(doorCol);
  (X.spill as THREE.MeshBasicMaterial).opacity = (fim ? 0.55 : 0.3) * door;
  const [wcol, wint] = WXLIGHT[p.wx];
  const Mst = { ...M, white: X.eyeW };
  const bed = (L: number, bl: THREE.Material, a: Act, k: number) => {
    // cobertor: cobre o corpo (0) ou dobrado nos pés (1)
    const b = a.blanket;
    const x0 = BED_X0 + 0.05, x1 = lerp(0.02, -1.05, b);
    return (
      <group key={k}>
        <Box K={K} p={[(BED_X0 + BED_X1) / 2, L - 0.07, -0.06]} s={[BED_X1 - BED_X0 - 0.04, 0.14, 0.86]} m={X.mattress} round />
        <Box K={K} p={[(BED_X0 + BED_X1) / 2, L - 0.18, -0.06]} s={[BED_X1 - BED_X0 + 0.06, 0.07, 0.94]} m={X.metal} />
        <Box K={K} p={[0.27, L + 0.06, -0.08]} s={[0.3, 0.12, 0.56]} m={X.pillow} round />
        <Box K={K} p={[(x0 + x1) / 2, L + lerp(0.19, 0.07, b), -0.02]} s={[x1 - x0, lerp(0.4, 0.14, b), lerp(0.74, 0.8, b)]} m={bl} round />
        {bl === X.blDis && <Box K={K} p={[(x0 + x1) / 2, L + lerp(0.19, 0.07, b), 0.36 + lerp(0, 0.03, b)]} s={[x1 - x0, 0.03, 0.01]} m={X.goldTrim} />}
      </group>
    );
  };
  const fig = (a: Act, mat: THREE.Material, _h: any, _o: any, _M: any, key: string) => a.vis && (
    <StickFigure key={key} p={a.pose} pos={a.pos} yaw={a.yaw} rz={a.rz} mat={mat} M={Mst} G={G} blush={M.blush} />
  );
  return (
    <>
      <ambientLight intensity={0.22} color="#9aa4c8" />
      <directionalLight position={[2, 5, 6]} intensity={0.55} color="#d8dff5" />
      <pointLight position={[WIN.x, WIN.y - 0.2, 0.4]} intensity={wint} distance={4.5} decay={1.3} color={wcol} />
      <pointLight position={[-0.4, 1.6, 2.6]} intensity={0.55} distance={5} decay={1.2} color="#ffe2b8" />
      <pointLight position={[DOOR_C, 1.2, -0.2]} intensity={door * (fim ? 4.5 : 2.4)} distance={5.5} decay={1.1} color={doorCol} />
      {/* parede com vão da porta */}
      <Box K={K} p={[(-3.5 + DOOR_X0) / 2, 2.4, WALL_Z - 0.05]} s={[DOOR_X0 + 3.5, 4.8, 0.1]} m={X.wall} />
      <Box K={K} p={[(DOOR_X1 + 3.5) / 2, 2.4, WALL_Z - 0.05]} s={[3.5 - DOOR_X1, 4.8, 0.1]} m={X.wall} />
      <Box K={K} p={[DOOR_C, 3.4, WALL_Z - 0.05]} s={[DOOR_X1 - DOOR_X0, 2.8, 0.1]} m={X.wall} />
      {/* luz atrás da porta */}
      <mesh geometry={G.plane} material={X.doorLight} position={[DOOR_C, 1.0, -1.9]} scale={[0.9, 2.2, 1]} />
      <Box K={K} p={[DOOR_X0 - 0.02, 1.0, -1.25]} s={[0.04, 2.1, 1.3]} m={X.trim} />
      <Box K={K} p={[DOOR_X1 + 0.02, 1.0, -1.25]} s={[0.04, 2.1, 1.3]} m={X.trim} />
      {/* batente e porta */}
      <Box K={K} p={[DOOR_X0 - 0.03, 1.02, WALL_Z + 0.01]} s={[0.06, 2.06, 0.13]} m={X.frame} />
      <Box K={K} p={[DOOR_X1 + 0.03, 1.02, WALL_Z + 0.01]} s={[0.06, 2.06, 0.13]} m={X.frame} />
      <Box K={K} p={[DOOR_C, 2.06, WALL_Z + 0.01]} s={[DOOR_X1 - DOOR_X0 + 0.12, 0.06, 0.13]} m={X.frame} />
      <group position={[DOOR_X1, 0, WALL_Z - 0.03]} rotation-y={-door * 1.75}>
        <Box K={K} p={[-0.3, 1.0, 0]} s={[0.6, 2.0, 0.05]} m={X.door} />
        <mesh geometry={G.ball} material={X.knob} position={[-0.53, 1.0, 0.045]} scale={[0.028, 0.028, 0.028]} />
      </group>
      <mesh geometry={G.plane} material={X.spill} position={[DOOR_C, 0.006, 0.4]} rotation-x={-Math.PI / 2} scale={[1.6 * (0.3 + door), 2.6 * door + 0.01, 1]} />
      {/* chão e rodapé */}
      <mesh geometry={G.plane} material={X.floor} position={[0, 0, 1.2]} rotation-x={-Math.PI / 2} scale={[8, 3.7, 1]} />
      <Box K={K} p={[-1.35, 0.04, WALL_Z + 0.01]} s={[4.3, 0.08, 0.03]} m={X.trim} />
      <Box K={K} p={[2.45, 0.04, WALL_Z + 0.01]} s={[2.1, 0.08, 0.03]} m={X.trim} />
      {/* janela com o tempo do dia */}
      <Box K={K} p={[WIN.x, WIN.y, WALL_Z]} s={[WIN.w + 0.1, WIN.h + 0.1, 0.06]} m={X.frame} />
      <mesh geometry={G.plane} material={X.janM} position={[WIN.x, WIN.y, WALL_Z + 0.035]} scale={[WIN.w, WIN.h, 1]} />
      <Box K={K} p={[WIN.x, WIN.y - WIN.h / 2 - 0.06, WALL_Z + 0.06]} s={[WIN.w + 0.2, 0.04, 0.12]} m={X.frame} />
      {/* prateleira com o despertador */}
      <Box K={K} p={[CLOCK[0], CLOCK[1] - 0.15, CLOCK[2] - 0.05]} s={[0.6, 0.04, 0.22]} m={X.slat} />
      <group position={CLOCK} rotation-z={Math.sin(t * 70) * 0.14 * ring} >
        <mesh geometry={G.cyl} material={X.clockBody} rotation-x={Math.PI / 2} scale={[0.12, 0.08, 0.12]} />
        <mesh geometry={G.cyl} material={X.clockFace} rotation-x={Math.PI / 2} position={[0, 0, 0.041]} scale={[0.098, 0.004, 0.098]} />
        <mesh geometry={G.box} material={X.black} position={[0, 0.03, 0.046]} rotation-z={-0.4} scale={[0.008, 0.06, 0.004]} />
        <mesh geometry={G.box} material={X.black} position={[0.02, 0, 0.046]} rotation-z={1.3} scale={[0.008, 0.045, 0.004]} />
        {[1, -1].map((k) => <mesh key={k} geometry={G.ball} material={X.bell} position={[k * 0.075, 0.115, 0]} scale={[0.055, 0.04, 0.055]} />)}
        {[1, -1].map((k) => <mesh key={`l${k}`} geometry={G.cyl} material={X.black} position={[k * 0.07, -0.12, 0]} rotation-z={k * 0.4} scale={[0.01, 0.05, 0.01]} />)}
      </group>
      {/* beliche: colunas, escada e grade de cima */}
      {[[BED_X0 - 0.02, -0.5], [BED_X0 - 0.02, 0.37], [BED_X1 + 0.02, -0.5], [BED_X1 + 0.02, 0.37]].map(([x, z], i) => <Box key={`c${i}`} K={K} p={[x, 1.45, z]} s={[0.06, 2.9, 0.06]} m={X.metal} />)}
      {[0.42, 0.64].map((x) => <Box key={`e${x}`} K={K} p={[x + 0.02, 1.35, 0.44]} s={[0.035, 2.7, 0.035]} m={X.metal} />)}
      {[0.35, 0.75, 1.15, 1.55, 1.95, 2.35].map((y) => <Box key={`r${y}`} K={K} p={[0.55, y, 0.44]} s={[0.24, 0.03, 0.03]} m={X.metal} />)}
      <Box K={K} p={[-0.95, LV.tal + 0.3, 0.38]} s={[1.1, 0.04, 0.04]} m={X.metal} />
      {[-1.45, -0.95, -0.42].map((x) => <Box key={`g${x}`} K={K} p={[x, LV.tal + 0.15, 0.38]} s={[0.035, 0.3, 0.035]} m={X.metal} />)}
      {bed(LV.tal, X.blTal, tal, 1)}
      {bed(LV.mot, X.blMot, mot, 2)}
      {bed(LV.dis, X.blDis, dis, 3)}
      {fig(tal, X.stTal, X.hairTal, { kind: "hoodie", top: M.hoodie, pants: M.jeans, shoes: M.sneaker }, M, "tal")}
      {fig(mot, X.stMot, X.hairMot, { kind: "shirt", top: X.teeMot, pants: X.pjMot, shoes: M.sneaker }, M, "mot")}
      {fig(dis, X.stDis, X.hairDis, {}, M, "dis")}
    </>
  );
};

// ------------------------------------------------------------------ camadas em HTML
const Calendario: React.FC<{ t: number; p: Phase }> = ({ t, p }) => {
  const flip = p.kind === "fim" ? 1 - bell(t, T365 - 0.05, T365 + 0.3, 0.17) : 1 - bell(t, p.t0 - 0.05, p.t0 + 0.25, 0.14) * (t > 0.3 ? 1 : 0);
  const gold = p.kind === "fim";
  return (
    <div style={{ position: "absolute", left: 540 - 70, top: 432, width: 140, opacity: er(t, 0.2, 0.7) }}>
      <div style={{ height: 30, borderRadius: "12px 12px 0 0", background: gold ? GOLD : "#b8312f", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 800, fontSize: 18, letterSpacing: 4, color: gold ? "#111" : "#fff" }}>DIA</div>
      <div style={{ height: 78, borderRadius: "0 0 12px 12px", background: "#f4f1ea", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 800, fontSize: 52, color: "#15161c", transform: `scaleY(${Math.max(0.05, flip)})`, transformOrigin: "50% 0%", boxShadow: gold ? `0 0 30px ${GOLD}88` : "0 8px 24px rgba(0,0,0,.5)" }}>{p.n}</div>
      {p.kind === "ff" && <div style={{ position: "absolute", left: 160, top: 40, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: "#d8dbe6", opacity: 0.6 + 0.4 * Math.sin(t * 14), whiteSpace: "nowrap" }}>▶▶</div>}
    </div>
  );
};
const Rotulo: React.FC<{ x: number; y: number; txt: string; gold?: boolean; op: number }> = ({ x, y, txt, gold, op }) => (
  <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%, -100%)", textAlign: "center", opacity: op, whiteSpace: "nowrap" }}>
    <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, letterSpacing: 4, color: gold ? GOLD : "#b9bdca", textShadow: gold ? `0 0 14px ${GOLD}88, 0 2px 6px #000` : "0 2px 6px #000" }}>{txt}</div>
    <div style={{ fontSize: 16, lineHeight: "16px", color: gold ? GOLD : "#8d92a2" }}>▼</div>
  </div>
);
const Balao: React.FC<{ x: number; y: number; txt: string; p: number }> = ({ x, y, txt, p }) => (
  <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -100%) scale(${p})`, transformOrigin: "50% 100%", opacity: Math.min(1, p * 1.5) }}>
    <div style={{ background: "#f4f1ea", color: "#111", fontFamily: INTER, fontWeight: 800, fontSize: 28, padding: "10px 18px", borderRadius: 16, whiteSpace: "nowrap", boxShadow: "0 6px 20px rgba(0,0,0,.45)" }}>{txt}</div>
    <div style={{ position: "absolute", left: "50%", bottom: -10, marginLeft: -10, width: 0, height: 0, borderLeft: "10px solid transparent", borderRight: "10px solid transparent", borderTop: "12px solid #f4f1ea" }} />
  </div>
);
const Zs: React.FC<{ x: number; y: number; t: number; seed: number; op: number }> = ({ x, y, t, seed, op }) => (
  <>{[0, 1, 2].map((i) => { const ph = ((t * 0.55 + seed * 0.37 + i / 3) % 1); return (
    <div key={i} style={{ position: "absolute", left: x + 20 + ph * 50, top: y - 20 - ph * 80, fontFamily: INTER, fontWeight: 800, fontSize: 22 + ph * 16, color: "#c9cfe0", opacity: op * Math.sin(ph * Math.PI) * 0.85 }}>z</div>
  ); })}</>
);

const Hud: React.FC<{ t: number }> = ({ t }) => {
  const p = phaseAt(t);
  const tal = talAt(p), mot = motAt(p, t), dis = disAt(p, t);
  const lab = er(t, 0.6, 1.4) * (1 - er(t, T_LEVANTA - 0.4, T_LEVANTA));
  const items: React.ReactNode[] = [];
  const add = (a: Act, txt: string, gold: boolean, key: string, seed: number) => {
    if (!a.vis) return;
    const h = headW(a);
    const lying = a.rz < -1.2;
    const [x, y] = project(t, lying ? [a.pos[1] > 2 ? -0.5 : -0.95, a.pos[1] + 0.33, 0.2] : [h[0], h[1] + 0.3, h[2]]);
    items.push(<Rotulo key={key} x={Math.max(170, Math.min(910, x))} y={y} txt={txt} gold={gold} op={lab} />);
    if (a.sleep && a.rz !== 0) { const [zx, zy] = project(t, [h[0], h[1] + 0.12, h[2]]); items.push(<Zs key={`z${key}`} x={zx} y={zy} t={t} seed={seed} op={1} />); }
  };
  add(tal, "TALENTO", false, "t", 0); add(mot, "MOTIVAÇÃO", false, "m", 1); add(dis, "DISCIPLINA", true, "d", 2);
  // falas da Motivação
  if (p.kind === "d" && (p.idx === 1 || p.idx === 2)) {
    const [txt, a, b] = p.idx === 1 ? ["Tá chovendo...", 2.0, 3.0] : ["Hoje não.", 1.0, 2.3];
    const k = er(p.u, a, a + 0.15) * (1 - er(p.u, b - 0.2, b));
    if (k > 0) { const h = headW(mot); const [x, y] = project(t, [h[0], h[1] + 0.25, h[2] + 0.3]); items.push(<Balao key="bal" x={Math.min(900, x + 150)} y={y} txt={txt} p={k} />); }
  }
  // despertador tocando
  const ring = ringAt(p);
  const [cx, cy] = project(t, CLOCK);
  return (
    <>
      {items}
      {ring > 0 && <>
        {[0, 1].map((i) => <div key={i} style={{ position: "absolute", left: cx - 60 - i * 26, top: cy - 60 - i * 26, width: 120 + i * 52, height: 120 + i * 52, borderRadius: "50%", border: `3px solid rgba(255,255,255,${0.5 - i * 0.2})`, opacity: ring * (0.5 + 0.5 * Math.sin(t * 30 + i)) }} />)}
        <div style={{ position: "absolute", left: cx + 70, top: cy - 70, fontFamily: INTER, fontWeight: 800, fontSize: 30, color: "#ffffff", opacity: ring, transform: `rotate(${Math.sin(t * 40) * 4}deg)`, textShadow: "0 2px 8px #000" }}>TRRRIM!</div>
      </>}
    </>
  );
};

// ------------------------------------------------------------------ composição
export const LevantaTodoDia: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const p = phaseAt(t);
  const fadeIn = 1 - er(t, 0, 0.6);
  // troca de dia: escurece rápido
  let black = fadeIn;
  DAYS.slice(1).forEach((d) => { black = Math.max(black, bell(t, d.t0 - 0.28, d.t0 + 0.22, 0.2)); });
  black = Math.max(black, bell(t, FF0 - 0.25, FF0 + 0.15, 0.18), bell(t, T365 - 0.3, T365 + 0.25, 0.22));
  if (p.kind === "ff" && p.idx > 0) black = Math.max(black, 0.55 * bell(t, p.t0 - 0.06, p.t0 + 0.06, 0.05));
  black = Math.max(black, er(t, CARD_T - 0.35, CARD_T));
  const t1 = er(t, 0.3, 0.9) * (1 - er(t, T365 - 0.3, T365));
  const t2 = er(t, T365 + 0.2, T365 + 0.8) * (1 - er(t, T_LEVANTA - 0.35, T_LEVANTA));
  const t3 = er(t, T_LEVANTA, T_LEVANTA + 0.5);
  const Titulo: React.FC<{ op: number; children: React.ReactNode; s?: number; color?: string }> = ({ op, children, s = 1, color = WHITE }) => (
    <div style={{ position: "absolute", left: 120, width: 840, top: 300, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 46 * s, lineHeight: 1.18, letterSpacing: 2 * s, color, opacity: op, transform: `translateY(${(1 - op) * 14}px)`, textShadow: color === GOLD ? `0 0 30px ${GOLD}aa` : "0 2px 10px rgba(0,0,0,.6)" }}>{children}</div>
  );
  return (
    <AbsoluteFill style={{ background: BG }}>
      {ok && (
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1.95, 6.9] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Quarto t={t} />
        </ThreeCanvas>
      )}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,7,11,.92) 0%, rgba(6,7,11,.55) 22%, rgba(6,7,11,0) 30%, rgba(6,7,11,0) 82%, rgba(6,7,11,.8) 94%, rgba(6,7,11,1) 100%)" }} />
      {ok && <Hud t={t} />}
      <Titulo op={t1}>O DESPERTADOR TOCOU<br />PARA OS TRÊS.</Titulo>
      <Titulo op={t2}>SÓ UM LEVANTOU<br />TODO DIA.</Titulo>
      <div style={{ position: "absolute", left: 120, width: 840, top: 296, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 96, letterSpacing: 6, color: GOLD, opacity: t3, transform: `scale(${0.92 + 0.08 * t3})`, textShadow: `0 0 40px ${GOLD}aa` }}>LEVANTA.</div>
      {ok && <Calendario t={t} p={p} />}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 226, left: 512, width: 56, opacity: 0.65 }} />
      <AbsoluteFill style={{ background: "#000", opacity: black }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
