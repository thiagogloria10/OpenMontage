import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Animação 3D — "Bateria": um dia na casa, a bateria do boneco cai a cada escolha; o mesmo dia de novo com menos escolhas.
// Só música. Rodapé, frase no fim, águia em cima, cartão final.
export const FPS = 30;
const D = "bateria";
const INTER = "InterBT";
const SERIF = "PlayfairBT";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BG = "#06070b";

export const CARD_T = 35.6;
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

// ------------------------------------------------------------------ roteiro do dia
type Seg = { a: number; b: number; k: "wake" | "walk" | "closet" | "fridge" | "phone" | "desk" | "couch"; x0: number; x1: number };
const XB = 0.15, XC = 2.15, XF = 4.65, XD = 7.85, XS = 11.3;
const DAY1: Seg[] = [
  { a: 0, b: 1.3, k: "wake", x0: XB, x1: XB }, { a: 1.3, b: 2.3, k: "walk", x0: XB, x1: XC },
  { a: 2.3, b: 4.1, k: "closet", x0: XC, x1: XC }, { a: 4.1, b: 5.0, k: "walk", x0: XC, x1: XF },
  { a: 5.0, b: 7.1, k: "fridge", x0: XF, x1: XF }, { a: 7.1, b: 8.1, k: "walk", x0: XF, x1: XD },
  { a: 8.1, b: 11.0, k: "desk", x0: XD, x1: XD }, { a: 11.0, b: 12.0, k: "walk", x0: XD, x1: XS },
  { a: 12.0, b: 99, k: "couch", x0: XS, x1: XS },
];
const DAY2: Seg[] = [
  { a: 0, b: 0.9, k: "wake", x0: XB, x1: XB }, { a: 0.9, b: 1.8, k: "walk", x0: XB, x1: XC },
  { a: 1.8, b: 2.6, k: "closet", x0: XC, x1: XC }, { a: 2.6, b: 3.5, k: "walk", x0: XC, x1: XF },
  { a: 3.5, b: 4.6, k: "fridge", x0: XF, x1: XF }, { a: 4.6, b: 5.4, k: "phone", x0: XF, x1: XF },
  { a: 5.4, b: 6.4, k: "walk", x0: XF, x1: XD }, { a: 6.4, b: 99, k: "desk", x0: XD, x1: XD },
];
type Ev = { u: number; pct: number; txt?: string };
const EV1: Ev[] = [
  { u: 0, pct: 100 }, { u: 2.7, pct: 97, txt: "Qual roupa?" }, { u: 3.3, pct: 94 }, { u: 3.85, pct: 88, txt: "Essa? Ou essa?" },
  { u: 5.3, pct: 85, txt: "O que comer?" }, { u: 5.9, pct: 80 }, { u: 6.3, pct: 73 }, { u: 6.6, pct: 60 }, { u: 6.9, pct: 47 },
  { u: 8.5, pct: 43, txt: "Respondo agora?" }, { u: 9.0, pct: 35, txt: "Aprova isso?" }, { u: 9.5, pct: 28, txt: "Liga de volta!" },
  { u: 10.0, pct: 22, txt: "Almoço onde?" }, { u: 10.45, pct: 14, txt: "URGENTE!" }, { u: 10.85, pct: 7 }, { u: 12.4, pct: 1 },
];
const EV2: Ev[] = [
  { u: 0, pct: 100 }, { u: 2.0, pct: 99, txt: "A mesma de sempre." }, { u: 3.9, pct: 98, txt: "Já está pronta." },
  { u: 4.9, pct: 97, txt: "Celular na gaveta." }, { u: 7.4, pct: 96, txt: "✓ Feito" }, { u: 8.7, pct: 90 },
  { u: 9.6, pct: 81, txt: "✓ Feito" }, { u: 10.6, pct: 70, txt: "✓ Feito" },
];
const CLK1: [number, number][] = [[0, 360], [2.3, 385], [4.1, 415], [5.0, 420], [7.1, 485], [8.1, 545], [11.0, 1200], [12.0, 1225], [13.2, 1230]];
const CLK2: [number, number][] = [[0, 360], [1.8, 365], [3.5, 375], [5.4, 385], [6.4, 545], [10.6, 1200], [13.5, 1345]];
const NOTIF = [{ u: 6.25, txt: "3 mensagens novas", c: "#4cd964" }, { u: 6.55, txt: "E-mail: reunião às 9h", c: "#5aa0ff" }, { u: 6.85, txt: "Grupo da família (27)", c: "#ff9f43" }];
const segAt = (D: Seg[], u: number) => D.find((s) => u >= s.a && u < s.b) ?? D[D.length - 1];
const pctAt = (E: Ev[], u: number) => { let p = 100; E.forEach((e) => { if (u >= e.u) p = e.pct; }); return p; };
const clockAt = (C: [number, number][], u: number) => {
  let m = C[0][1];
  for (let i = 0; i < C.length - 1; i++) if (u >= C[i][0]) m = lerp(C[i][1], C[i + 1][1], clamp01((u - C[i][0]) / (C[i + 1][0] - C[i][0])));
  if (u >= C[C.length - 1][0]) m = C[C.length - 1][1];
  return m;
};
const fmt = (m: number) => { const h = Math.floor(m / 60) % 24, mm = Math.floor(m % 60); return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`; };

// tempos do vídeo
const T_D1 = 13.2, T_RW = 15.0, T_D2 = 28.5, T_SPL = 31.0;
type View = { day: 1 | 2; u: number };
const viewAt = (t: number): View => {
  if (t < T_D1) return { day: 1, u: t };
  if (t < T_RW) return { day: 1, u: T_D1 * (1 - ease((t - T_D1) / (T_RW - T_D1))) };
  return { day: 2, u: t - T_RW };
};

// ------------------------------------------------------------------ poses
const SIT_FEET: [V3, V3] = [[0.13, -0.5, 0.4], [-0.13, -0.5, 0.4]];
const WALK_YAW = Math.PI / 2 - 0.3;
const DESK_YAW = Math.PI / 2 - 0.3;
type Actor = { pose: Pose; pos: V3; yaw: number; hold?: "shirt" | "phone" | "box"; holdHand: number };
const actorAt = (day: 1 | 2, u: number): Actor => {
  const D = day === 1 ? DAY1 : DAY2;
  const s = segAt(D, u); const lt = u - s.a; const dur = s.b - s.a;
  const tired = day === 1 ? 1 - pctAt(EV1, u) / 100 : 0;
  let face = blink(day === 1 ? mixFace(FACE.neutro, FACE.cansado, tired) : FACE.firme, u, day);
  const stand: Pose = { lean: 0.03 + tired * 0.15, turn: -0.2, tilt: -0.02 + tired * 0.15, roll: 0, face, hands: hang, feet: standFeet };
  const fz = 0.1;
  if (s.k === "walk") {
    const k = clamp01(lt / dur);
    const w = walk(u * (day === 1 ? 1.55 - tired * 0.5 : 1.8), 1 - tired * 0.35);
    return { pose: { ...stand, hands: w.hands, feet: w.feet, turn: -0.35 }, pos: [lerp(s.x0, s.x1, ease(k * 0.85 + 0.15 * k)), STAND_HIP + w.bob, fz], yaw: WALK_YAW, holdHand: 0 };
  }
  if (s.k === "wake") {
    const up = er(lt, dur - 0.45, dur);
    const str = bell(lt, 0.15, dur - 0.4, 0.2);
    const sitP: Pose = { lean: 0.05, turn: 0, tilt: -0.05, roll: 0, face: mixFace(face, day === 1 ? FACE.boceja : FACE.feliz, str), hands: [mixV([0.15, 0.12, 0.33], [0.28, 1.05, 0.05], str), mixV([-0.15, 0.12, 0.33], [-0.28, 1.05, 0.05], str)], feet: SIT_FEET };
    const pos: V3 = [s.x0, lerp(0.56, STAND_HIP, up), lerp(0.02, fz, up)];
    return { pose: blendPose(sitP, { ...stand, turn: 0 }, up), pos, yaw: lerp(0.35, WALK_YAW, up), holdHand: 0 };
  }
  if (s.k === "closet") {
    const think = day === 1 ? Math.sin(lt * 5) : 0;
    const f2 = day === 1 ? mixFace(face, FACE.pensa, 0.8) : mixFace(face, FACE.feliz, er(lt, 0.3, 0.6));
    const hands: [V3, V3] = day === 1
      ? [[0.16, 0.4 + 0.05 * Math.max(0, think), 0.38], [-0.16, 0.4 + 0.05 * Math.max(0, -think), 0.38]]
      : [mixV(hang[0], [0.12, 0.42, 0.38], er(lt, 0.1, 0.4)), hang[1]];
    return { pose: { ...stand, face: f2, turn: day === 1 ? think * 0.35 : -0.1, tilt: day === 1 ? 0.05 : -0.05, hands }, pos: [s.x0, STAND_HIP, fz], yaw: WALK_YAW, hold: "shirt", holdHand: 0 };
  }
  if (s.k === "fridge") {
    if (day === 1) {
      const ph = er(lt, 1.05, 1.3);
      const chin: V3 = [-0.05, 0.62, 0.32];
      const hands: [V3, V3] = [mixV([0.2, 0.35, 0.36], [0.07, 0.72, 0.42], ph), mixV(chin, hang[1], ph)];
      const f2 = mixFace(mixFace(face, FACE.pensa, 1 - ph), FACE.tela, ph);
      return { pose: { ...stand, face: f2, hands, tilt: ph ? 0.12 : 0, turn: lerp(-0.1, 0.05, ph) }, pos: [s.x0, STAND_HIP, fz], yaw: lerp(WALK_YAW, 0.6, ph), hold: ph > 0.5 ? "phone" : undefined, holdHand: 0 };
    }
    const grab = er(lt, 0.2, 0.55), back = er(lt, 0.6, 0.95);
    return { pose: { ...stand, face: mixFace(face, FACE.feliz, back), hands: [mixV(mixV(hang[0], [0.2, 0.42, 0.45], grab), [0.12, 0.3, 0.3], back), hang[1]] }, pos: [s.x0, STAND_HIP, fz], yaw: WALK_YAW, hold: grab > 0.6 ? "box" : undefined, holdHand: 0 };
  }
  if (s.k === "phone") {
    const down = er(lt, 0.25, 0.55);
    return { pose: { ...stand, face: mixFace(face, FACE.feliz, er(lt, 0.5, 0.7)), hands: [hang[0], mixV([-0.07, 0.6, 0.38], [-0.3, 0.2, 0.25], down)], turn: 0.3 }, pos: [s.x0, STAND_HIP, fz], yaw: Math.PI / 2 + 0.6, hold: down < 0.85 ? "phone" : undefined, holdHand: 1 };
  }
  if (s.k === "desk") {
    const sit = er(lt, 0, 0.45);
    const w = Math.sin(u * 14) * 0.02;
    let hands: [V3, V3] = [[0.13 + w, 0.25, 0.44], [-0.13 - w, 0.25, 0.44]];
    let f2 = day === 1 ? mixFace(FACE.foco, FACE.cansado, tired) : FACE.foco;
    let lean = 0.15, tilt = 0.2;
    if (day === 1) {
      const panic = [9.5, 10.45].reduce((a, t0) => Math.max(a, bell(u, t0, t0 + 0.45, 0.12)), 0);
      hands = [mixV(hands[0], [0.16, 0.86, 0.05], panic), mixV(hands[1], [-0.16, 0.86, 0.05], panic)];
      f2 = mixFace(f2, FACE.medo, panic);
      const slump = er(u, 10.7, 11.0); lean += slump * 0.25; tilt += slump * 0.2;
    } else {
      const done = EV2.filter((e) => e.txt).reduce((a, e) => Math.max(a, bell(u, e.u, e.u + 0.7, 0.15)), 0);
      f2 = mixFace(f2, FACE.orgulho, done);
      tilt -= done * 0.15;
    }
    f2 = blink(f2, u, 7);
    const sitP: Pose = { lean, turn: -0.1, tilt, roll: 0, face: f2, hands, feet: SIT_FEET };
    const pos: V3 = [lerp(XD - 0.1, XD, sit), lerp(STAND_HIP, 0.56, sit), lerp(fz, -0.25, sit)];
    return { pose: blendPose({ ...stand, face: f2 }, sitP, sit), pos, yaw: DESK_YAW, holdHand: 0 };
  }
  // sofá: senta largado
  const sit = er(lt, 0, 0.5);
  const sitP: Pose = { lean: -0.18, turn: 0.15, tilt: 0.25, roll: 0.12, face: blink(mixFace(FACE.cansado, FACE.sono, er(u, 12.6, 13.1) * 0.7), u, 9), hands: [[0.22, 0.12, 0.25], [-0.22, 0.12, 0.25]], feet: SIT_FEET };
  return { pose: blendPose(stand, sitP, sit), pos: [s.x0, lerp(STAND_HIP, 0.55, sit), lerp(fz, -0.42, sit)], yaw: lerp(WALK_YAW, 0, sit), holdHand: 0 };
};
const blendPose = (a: Pose, b: Pose, k: number): Pose => ({
  lean: lerp(a.lean, b.lean, k), turn: lerp(a.turn, b.turn, k), tilt: lerp(a.tilt, b.tilt, k), roll: lerp(a.roll, b.roll, k), face: mixFace(a.face, b.face, k),
  hands: [mixV(a.hands[0], b.hands[0], k), mixV(a.hands[1], b.hands[1], k)], feet: [mixV(a.feet[0], b.feet[0], k), mixV(a.feet[1], b.feet[1], k)],
});

// ------------------------------------------------------------------ câmera
const camX = (day: 1 | 2, u: number) => { let s = 0; for (let i = 0; i < 6; i++) s += actorAt(day, Math.max(0, u - i * 0.08)).pos[0]; return s / 6 + 0.15; };
const setCam = (cam: THREE.PerspectiveCamera, v: View, aspect: number, zoom = 1) => {
  cam.fov = 40 / zoom; cam.aspect = aspect; cam.near = 0.05; cam.far = 60;
  const x = camX(v.day, v.u);
  cam.position.set(x, 1.55, 6.5); cam.lookAt(x, 1.2, -0.3);
  cam.setViewOffset(aspect * 1920, 1920, 0, 30, aspect * 1920, 1920);
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
};
const project = (v: View, w: V3, aspect: number, W: number, H: number) => {
  const cam = new THREE.PerspectiveCamera(); setCam(cam, v, aspect);
  const p = new THREE.Vector3(...w).project(cam);
  return [(p.x + 1) * W / 2, (1 - p.y) * H / 2] as [number, number];
};

// ------------------------------------------------------------------ texturas da casa
const drawParede = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#1c1d24"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 32) { x.fillStyle = "#22232b"; x.fillRect(i, 0, 14, 256); x.fillStyle = "rgba(0,0,0,.25)"; x.fillRect(i + 14, 0, 2, 256); }
};
const drawPiso = (x: CanvasRenderingContext2D) => {
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#26201c" : "#2b241f"; x.fillRect(0, i * 32, 256, 32); x.fillStyle = "rgba(0,0,0,.4)"; x.fillRect(0, i * 32, 256, 2); }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,220,180,${hash(i, 3) * 0.05})`; x.fillRect(hash(i, 1) * 256, hash(i, 2) * 256, 30, 1); }
};
const SHIRT_C = ["#c0392b", "#2e86c1", "#27ae60", "#e8b04b", "#8e44ad", "#ecf0f1", "#d35400", "#16a085"];

// ------------------------------------------------------------------ mundo 3D
const House: React.FC<{ v: View; aspect: number }> = ({ v, aspect }) => {
  const { camera } = useThree();
  const K = useKit(); const { M, G, S } = K;
  const X = useMemo(() => {
    const mk = (w: number, h: number, d: (x: CanvasRenderingContext2D) => void, rx: number, ry: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; d(c.getContext("2d")!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t; };
    const std = (color: string, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.35 });
    return {
      wall: new THREE.MeshStandardMaterial({ map: mk(256, 256, drawParede, 22, 2), roughness: 0.95, envMapIntensity: 0.2 }),
      floor: new THREE.MeshStandardMaterial({ map: mk(256, 256, drawPiso, 8, 2), roughness: 0.7, envMapIntensity: 0.25 }),
      trim: std("#121319", 0.7), fridge: new THREE.MeshPhysicalMaterial({ color: "#d9dce3", roughness: 0.3, metalness: 0.4, clearcoat: 0.6, envMapIntensity: 0.8 }),
      fridgeIn: new THREE.MeshStandardMaterial({ color: "#e8eef8", emissive: "#cfdcff", emissiveIntensity: 0.25, roughness: 0.5 }),
      wood: std("#4a3324", 0.7), woodD: std("#2e1f17", 0.8), cab: std("#2a2c35", 0.6), top: std("#4a4d58", 0.4, 0.2),
      couch: std("#3d4256", 0.9), couchD: std("#2c3042", 0.9), mattress: std("#4b4f66", 0.85), sheet: std("#d9dbe4", 0.85),
      screen: new THREE.MeshBasicMaterial({ color: "#cfe0ff", toneMapped: false }), clockFace: std("#eeeae0", 0.6), black: std("#111216", 0.5),
      box: new THREE.MeshPhysicalMaterial({ color: "#e8f0ff", roughness: 0.2, transmission: 0.3, transparent: true, opacity: 0.9 }), food: std("#8bc34a", 0.7),
      shirts: SHIRT_C.map((c) => std(c, 0.85)), plant: std("#2f6b3a", 0.8), pot: std("#b5653a", 0.7),
      tv: add2("#7fa8ff"), spot: add2("#ffd9a0"),
      skin: new THREE.MeshPhysicalMaterial({ color: "#e2aa80", roughness: 0.52, sheen: 0.6, sheenColor: new THREE.Color("#ffcfb0"), clearcoat: 0.15, envMapIntensity: 0.45 }),
      hair: new THREE.MeshPhysicalMaterial({ color: "#2e1c12", roughness: 0.45, sheen: 1, sheenColor: new THREE.Color("#8a5a3a"), envMapIntensity: 0.5 }),
    };
  }, []);
  setCam(camera as THREE.PerspectiveCamera, v, aspect);
  drawJanela(K.jan.x, v.day === 1 ? clamp01(v.u / 13) : clamp01(v.u / 13.5)); K.jan.tx.needsUpdate = true;
  const a = actorAt(v.day, v.u);
  const s = segAt(v.day === 1 ? DAY1 : DAY2, v.u); const lt = v.u - s.a;
  const night = er(clockAt(v.day === 1 ? CLK1 : CLK2, v.u), 1080, 1200);
  // geladeira: porta abre
  const door = s.k === "fridge" ? (v.day === 1 ? bell(lt, 0.1, 2.0, 0.3) : bell(lt, 0.05, 1.05, 0.2)) : 0;
  const hp = L2W(a.pos, a.yaw, a.pose.hands[a.holdHand]);
  const deskLamp = v.day === 2 ? 0.4 + night * 1.4 : 0.6 * (1 - night * 0.5);
  const tv = v.day === 1 ? er(v.u, 12.0, 12.4) : 0;
  const mins = clockAt(v.day === 1 ? CLK1 : CLK2, v.u);
  const laptopOn = s.k === "desk" ? 1 : 0.3;
  return (
    <>
      <ambientLight intensity={0.28} color="#9aa4c8" />
      <directionalLight position={[3, 5, 4]} intensity={0.35} color="#c8d0f0" />
      <pointLight position={[a.pos[0] - 0.6, 2.4, 1.6]} intensity={1.1} distance={5} decay={1.2} color="#ffe2b8" />
      {/* paredes e piso */}
      <mesh geometry={G.plane} material={X.wall} position={[5.5, 2.2, -1.2]} scale={[17, 4.4, 1]} />
      <mesh geometry={G.plane} material={X.floor} position={[5.5, 0, 0.6]} rotation-x={-Math.PI / 2} scale={[17, 3.6, 1]} />
      <Box K={K} p={[5.5, 0.06, -1.18]} s={[17, 0.12, 0.04]} m={X.trim} />
      {[1.25, 3.65, 6.75, 9.75].map((x) => <Box key={x} K={K} p={[x, 2.1, -1.1]} s={[0.18, 4.2, 0.2]} m={X.trim} />)}
      {/* quarto: cama, janela, despertador */}
      <Box K={K} p={[-0.45, 0.2, -0.55]} s={[1.6, 0.3, 1.0]} m={X.wood} round />
      <Box K={K} p={[-0.45, 0.42, -0.55]} s={[1.54, 0.16, 0.94]} m={X.mattress} round />
      <Box K={K} p={[-0.2, 0.52, -0.55]} s={[1.1, 0.05, 0.96]} m={X.sheet} round />
      <Box K={K} p={[-1.05, 0.58, -0.6]} s={[0.32, 0.12, 0.6]} m={X.sheet} round />
      <Box K={K} p={[0.75, 0.25, -0.85]} s={[0.36, 0.5, 0.34]} m={X.woodD} />
      <Box K={K} p={[0.75, 0.56, -0.85]} s={[0.14, 0.1, 0.06]} m={X.black} />
      <Box K={K} p={[0.3, 2.15, -1.17]} s={[0.84, 0.84, 0.02]} m={M.frame} />
      <mesh geometry={G.plane} material={M.jan} position={[0.3, 2.15, -1.155]} scale={[0.78, 0.78, 1]} />
      {/* guarda-roupa aberto com camisas */}
      <Box K={K} p={[2.85, 1.05, -0.85]} s={[1.1, 2.1, 0.55]} m={X.woodD} />
      <Box K={K} p={[2.85, 1.05, -0.57]} s={[1.0, 1.95, 0.02]} m={X.cab} />
      <mesh geometry={G.cyl} material={M.metal} position={[2.85, 1.75, -0.7]} rotation-z={Math.PI / 2} scale={[0.012, 0.95, 0.012]} />
      {SHIRT_C.map((c, i) => <Box key={c} K={K} p={[2.45 + i * 0.115, 1.45, -0.7]} s={[0.09, 0.55, 0.22]} m={X.shirts[i]} round />)}
      <Box K={K} p={[2.26, 1.05, -0.35]} s={[0.04, 2.0, 0.55]} r={[0, -0.9, 0]} m={X.woodD} />
      {/* cozinha: balcão, geladeira */}
      <Box K={K} p={[4.05, 0.45, -0.8]} s={[0.95, 0.9, 0.6]} m={X.cab} />
      <Box K={K} p={[4.05, 0.92, -0.8]} s={[1.0, 0.05, 0.64]} m={X.top} />
      <Box K={K} p={[4.05, 0.7, -0.49]} s={[0.8, 0.02, 0.02]} m={M.metal} />
      <Box K={K} p={[5.3, 0.95, -0.82]} s={[0.78, 1.9, 0.7]} m={X.fridge} round />
      <Box K={K} p={[5.3, 0.95, -0.47]} s={[0.7, 1.8, 0.01]} m={door > 0.05 ? X.fridgeIn : X.fridge} />
      {door > 0.05 && [0.55, 0.9, 1.25, 1.6].map((y) => <Box key={y} K={K} p={[5.3, y, -0.44]} s={[0.68, 0.018, 0.05]} m={M.metal} />)}
      {door > 0.05 && v.day === 2 && [0, 1, 2, 3, 4, 5].map((i) => <Box key={i} K={K} p={[5.12 + (i % 3) * 0.18, 0.96 + Math.floor(i / 3) * 0.35, -0.42]} s={[0.15, 0.09, 0.06]} m={X.food} round />)}
      {door > 0.05 && v.day === 1 && [0, 1, 2, 3, 4, 5, 6].map((i) => <Box key={i} K={K} p={[5.05 + hash(i, 1) * 0.5, 0.62 + Math.floor(i / 3) * 0.35, -0.42]} s={[0.08 + hash(i, 2) * 0.08, 0.12 + hash(i, 3) * 0.1, 0.05]} m={X.shirts[i]} />)}
      <group position={[5.69, 0.95, -0.46]} rotation-y={door * 1.85}>
        <Box K={K} p={[-0.39, 0, 0.03]} s={[0.78, 1.88, 0.06]} m={X.fridge} round />
        <Box K={K} p={[-0.72, 0.15, 0.08]} s={[0.025, 0.5, 0.03]} m={M.metal} />
      </group>
      {door > 0.05 && <pointLight position={[5.3, 1.2, -0.2]} intensity={2.5 * door} distance={2.5} decay={1.4} color="#e8f0ff" />}
      {door > 0.05 && <sprite material={S.moon} position={[5.3, 1.1, -0.3]} scale={[1.8 * door, 2.2 * door, 1]} />}
      {/* escritório: estante, relógio, mesa, notebook, luminária, cadeira */}
      <Box K={K} p={[7.5, 1.85, -1.05]} s={[1.0, 0.04, 0.25]} m={X.wood} />
      {Array.from({ length: 11 }, (_, i) => <Box key={i} K={K} p={[7.1 + i * 0.075, 2.0, -1.03]} s={[0.055, 0.22 + hash(i, 4) * 0.1, 0.18]} m={X.shirts[i % 8]} />)}
      <group position={[8.6, 2.55, -1.15]}>
        <mesh geometry={G.cyl} material={X.clockFace} rotation-x={Math.PI / 2} scale={[0.24, 0.04, 0.24]} />
        <mesh geometry={G.torus} material={X.black} scale={[2.1, 2.1, 0.6]} />
        <group position={[0, 0, 0.03]} rotation-z={-(mins / 720) * Math.PI * 2}><Box K={K} p={[0, 0.06, 0]} s={[0.02, 0.13, 0.01]} m={X.black} /></group>
        <group position={[0, 0, 0.035]} rotation-z={-(mins / 60) * Math.PI * 2}><Box K={K} p={[0, 0.09, 0]} s={[0.012, 0.19, 0.01]} m={M.tie} /></group>
      </group>
      <Box K={K} p={[8.75, 0.78, -0.35]} s={[1.0, 0.05, 0.62]} m={X.wood} />
      {[[8.3, -0.6], [9.2, -0.6], [8.3, -0.1], [9.2, -0.1]].map(([x, z], i) => <Box key={i} K={K} p={[x, 0.38, z]} s={[0.05, 0.76, 0.05]} m={X.woodD} />)}
      <Box K={K} p={[8.6, 0.815, -0.3]} s={[0.36, 0.02, 0.26]} m={M.metal} />
      <group position={[8.75, 0.82, -0.3]} rotation-z={-0.25}>
        <Box K={K} p={[0, 0.13, 0]} s={[0.02, 0.26, 0.34]} m={M.metal} />
        <mesh geometry={G.plane} material={X.screen} position={[-0.012, 0.13, 0]} rotation-y={-Math.PI / 2} scale={[0.3, 0.22, 1]} />
      </group>
      <sprite material={S.phone} position={[8.6, 1.0, -0.25]} scale={[0.9 * laptopOn, 0.9 * laptopOn, 1]} />
      <Box K={K} p={[9.1, 0.82, -0.55]} s={[0.14, 0.025, 0.12]} m={M.metal} />
      <mesh geometry={G.cyl} material={M.metal} position={[9.1, 1.03, -0.56]} scale={[0.012, 0.42, 0.012]} />
      <mesh geometry={G.shade} material={M.shade} position={[9.02, 1.26, -0.52]} rotation-z={0.5} />
      <pointLight position={[8.95, 1.2, -0.45]} intensity={2.2 * deskLamp} distance={3} decay={1.3} color="#ffb24a" />
      <sprite material={S.lamp} position={[8.95, 1.15, -0.4]} scale={[1.2 * deskLamp, 1.2 * deskLamp, 1]} />
      <group position={[XD - 0.05, 0, -0.25]} rotation-y={DESK_YAW}>
        <Box K={K} p={[0, 0.46, 0]} s={[0.46, 0.06, 0.44]} m={M.chair} round />
        <Box K={K} p={[0, 0.8, -0.22]} s={[0.46, 0.6, 0.05]} m={M.chair} round />
        <mesh geometry={G.cyl} material={M.metal} position={[0, 0.22, 0]} scale={[0.03, 0.44, 0.03]} />
      </group>
      {/* sala: sofá, planta, luz da TV */}
      <Box K={K} p={[XS, 0.3, -0.55]} s={[1.9, 0.32, 0.85]} m={X.couch} round />
      <Box K={K} p={[XS, 0.7, -0.92]} s={[1.9, 0.6, 0.22]} m={X.couchD} round />
      <Box K={K} p={[XS - 1.0, 0.5, -0.55]} s={[0.22, 0.5, 0.85]} m={X.couchD} round />
      <Box K={K} p={[XS + 1.0, 0.5, -0.55]} s={[0.22, 0.5, 0.85]} m={X.couchD} round />
      <Box K={K} p={[XS + 0.25, 0.5, -0.5]} s={[0.55, 0.08, 0.6]} m={X.couch} round />
      <Box K={K} p={[12.55, 0.25, -0.8]} s={[0.28, 0.5, 0.28]} m={X.pot} />
      <mesh geometry={G.ball} material={X.plant} position={[12.55, 0.75, -0.8]} scale={[0.3, 0.45, 0.3]} />
      {tv > 0 && <pointLight position={[XS, 1.2, 1.5]} intensity={2.4 * tv * (0.85 + 0.15 * Math.sin(v.u * 9))} distance={4} decay={1.2} color="#6f90ff" />}
      <Box K={K} p={[11.3, 2.2, -1.17]} s={[0.84, 0.84, 0.02]} m={M.frame} />
      <mesh geometry={G.plane} material={M.jan} position={[11.3, 2.2, -1.155]} scale={[0.78, 0.78, 1]} />
      {/* boneco */}
      <Shadow K={K} x={a.pos[0]} z={a.pos[2] + 0.1} w={0.8} />
      <Figure p={a.pose} pos={a.pos} yaw={a.yaw} mat={X.skin} hair={X.hair} blush={M.blush} M={M} G={G} o={{ kind: "shirt", top: M.shirt, pants: M.slacks, shoes: M.shoeBrown }} />
      {a.hold === "shirt" && <Box K={K} p={[hp[0] + 0.05, hp[1] - 0.18, hp[2] + 0.12]} s={[0.3, 0.38, 0.03]} r={[0, 0.3, 0]} m={X.shirts[v.day === 1 ? Math.floor(lt * 2.4) % 8 : 1]} round />}
      {a.hold === "box" && <Box K={K} p={[hp[0], hp[1] - 0.02, hp[2]]} s={[0.17, 0.1, 0.17]} r={[0, a.yaw, 0]} m={X.box} round />}
      {a.hold === "phone" && <>
        <Box K={K} p={[hp[0], hp[1] + 0.03, hp[2]]} s={[0.07, 0.13, 0.012]} r={[0, a.yaw + Math.PI, 0]} m={M.phone} />
        <sprite material={S.phone} position={[hp[0], hp[1] + 0.05, hp[2] + 0.05]} scale={[0.6, 0.6, 1]} />
        <pointLight position={[hp[0], hp[1] + 0.1, hp[2] + 0.15]} intensity={1.4} distance={1.6} color="#7fa8ff" />
      </>}
    </>
  );
};
const add2 = (color: string) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });

// ------------------------------------------------------------------ peças em HTML
const BAT_G = "#3ddc84", BAT_Y = "#f4c430", BAT_R = "#ff4d4d";
const Bateria: React.FC<{ x: number; y: number; pct: number; clock?: string; s?: number; op?: number }> = ({ x, y, pct, clock, s = 1, op = 1 }) => {
  const c = pct > 50 ? BAT_G : pct > 20 ? BAT_Y : BAT_R;
  const w = 118 * s, h = 48 * s;
  return (
    <div style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, opacity: op }}>
      {clock && <div style={{ position: "absolute", top: -30 * s, width: w, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 22 * s, color: "#d8dbe6", letterSpacing: 1 }}>{clock}</div>}
      <div style={{ position: "relative", width: w, height: h, border: `${4 * s}px solid ${c}`, borderRadius: 11 * s, boxSizing: "border-box", background: "rgba(8,9,14,.75)", boxShadow: `0 0 ${18 * s}px ${c}66` }}>
        <div style={{ position: "absolute", left: 4 * s, top: 4 * s, bottom: 4 * s, width: `calc(${Math.max(2, pct)}% - ${8 * s}px)`, background: c, borderRadius: 5 * s }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: INTER, fontWeight: 800, fontSize: 24 * s, color: pct > 45 ? "#0b0c10" : "#fff", textShadow: pct > 45 ? "none" : "0 1px 4px #000" }}>{Math.round(pct)}%</div>
      </div>
      <div style={{ position: "absolute", right: -10 * s, top: h / 2 - 9 * s, width: 7 * s, height: 18 * s, background: c, borderRadius: 3 * s }} />
    </div>
  );
};
const Balao: React.FC<{ x: number; y: number; txt: string; p: number; good?: boolean }> = ({ x, y, txt, p, good }) => (
  <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%, -100%) scale(${p})`, transformOrigin: "50% 100%", opacity: Math.min(1, p * 1.5) }}>
    <div style={{ background: good ? "#e8b04b" : "#f4f1ea", color: "#111", fontFamily: INTER, fontWeight: 800, fontSize: 26, padding: "10px 18px", borderRadius: 16, whiteSpace: "nowrap", boxShadow: "0 6px 20px rgba(0,0,0,.45)" }}>{txt}</div>
    <div style={{ position: "absolute", left: "50%", bottom: -10, marginLeft: -10, width: 0, height: 0, borderLeft: "10px solid transparent", borderRight: "10px solid transparent", borderTop: `12px solid ${good ? "#e8b04b" : "#f4f1ea"}` }} />
  </div>
);

// camada de UI que acompanha o boneco (bateria, hora, queda, balões, notificações)
const Hud: React.FC<{ v: View; W: number; H: number; aspect: number; bubbles?: boolean }> = ({ v, W, H, aspect, bubbles = true }) => {
  const a = actorAt(v.day, v.u);
  const head = L2W(a.pos, 0, [0, 1.12, 0]);
  const [bx, by] = project(v, [head[0], head[1] + 0.35, head[2]], aspect, W, H);
  const E = v.day === 1 ? EV1 : EV2;
  const pct = pctAt(E, v.u);
  const last = [...E].reverse().find((e) => v.u >= e.u && e.u > 0);
  const age = last ? v.u - last.u : 9;
  const prev = last ? pctAt(E, last.u - 0.001) : 100;
  const bub = [...E].reverse().find((e) => e.txt && v.u >= e.u && v.u < e.u + 1.0);
  const items: React.ReactNode[] = [];
  if (last && age < 0.9 && prev - last.pct > 0) {
    items.push(<div key="d" style={{ position: "absolute", left: bx + 74, top: by - 30 - age * 40, fontFamily: INTER, fontWeight: 800, fontSize: 28, color: BAT_R, opacity: 1 - age / 0.9, textShadow: "0 2px 8px #000" }}>-{prev - last.pct}%</div>);
  }
  if (bubbles && bub) {
    const p = er(v.u, bub.u, bub.u + 0.15) * (1 - er(v.u, bub.u + 0.8, bub.u + 1.0));
    const side = Math.floor(bub.u * 7) % 2 ? 1 : -1;
    items.push(<Balao key="b" x={Math.max(250, Math.min(W - 250, bx + side * 170))} y={by + 30} txt={bub.txt!} p={p} good={v.day === 2} />);
  }
  if (v.day === 1) NOTIF.forEach((n, i) => {
    const age2 = v.u - n.u; if (age2 < 0 || age2 > 1.1) return;
    const p = er(age2, 0, 0.15) * (1 - er(age2, 0.85, 1.1));
    items.push(
      <div key={`n${i}`} style={{ position: "absolute", left: Math.min(W - 420, bx + 40 + i * 20), top: by + 120 + i * 70 - age2 * 20, width: 360, opacity: p, transform: `scale(${0.8 + 0.2 * p})`, display: "flex", alignItems: "center", gap: 12, background: "rgba(244,241,234,.95)", borderRadius: 16, padding: "10px 14px", boxShadow: "0 8px 24px rgba(0,0,0,.5)" }}>
        <div style={{ width: 30, height: 30, borderRadius: 8, background: n.c }} />
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 21, color: "#16171d" }}>{n.txt}</div>
      </div>
    );
  });
  return <>
    <Bateria x={bx} y={by} pct={pct} clock={fmt(clockAt(v.day === 1 ? CLK1 : CLK2, v.u))} />
    {items}
  </>;
};
const Rodape: React.FC<{ txt: string; op: number }> = ({ txt, op }) => (
  <div style={{ position: "absolute", left: 120, width: 840, top: 1470, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 30, letterSpacing: 7, color: "#aeb3c2", opacity: op }}>{txt}</div>
);

// ------------------------------------------------------------------ composição
export const BateriaVideo: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const v = viewAt(t);
  const fadeIn = 1 - er(t, 0, 0.5);
  const rw = t >= T_D1 && t < T_RW;
  const split = t >= T_D2 && t < T_SPL;
  const end = t >= T_SPL;
  const flash = bell(t, T_RW - 0.15, T_RW + 0.25, 0.15) * 0.6;
  const footer = t < T_RW ? "CADA ESCOLHA TE GASTA" : "MESMO DIA. MENOS ESCOLHAS.";
  const fOp = (t < T_D2 ? 1 : 0) * er(t, 0.6, 1.2) * (1 - bell(t, T_RW - 0.3, T_RW + 0.5, 0.3) * 0.999);
  // final
  const charge = er(t, T_SPL + 0.4, T_SPL + 1.6);
  const tx1 = er(t, T_SPL + 1.2, T_SPL + 1.7), tx2 = er(t, T_SPL + 1.6, T_SPL + 2.1), tx3 = er(t, T_SPL + 2.3, T_SPL + 2.8);
  const VL: View = { day: 1, u: 13.0 }, VR: View = { day: 2, u: 13.4 };
  const sw = er(t, T_D2, T_D2 + 0.5);
  return (
    <AbsoluteFill style={{ background: BG }}>
      {ok && !split && !end && (
        <AbsoluteFill style={{ filter: rw ? "grayscale(.65) contrast(1.15) brightness(.9)" : undefined }}>
          <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1.5, 5.6] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
            <House v={v} aspect={1080 / 1920} />
          </ThreeCanvas>
        </AbsoluteFill>
      )}
      {ok && split && (
        <>
          <div style={{ position: "absolute", left: 0, top: 0, width: 540, height: 1920, overflow: "hidden" }}>
            <ThreeCanvas width={540} height={1920} camera={{ fov: 40, position: [0, 1.5, 5.6] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
              <House v={VL} aspect={540 / 1920} />
            </ThreeCanvas>
            <AbsoluteFill style={{ background: "rgba(40,60,120,.18)" }} />
            <Hud v={VL} W={540} H={1920} aspect={540 / 1920} bubbles={false} />
          </div>
          <div style={{ position: "absolute", left: 540, top: 0, width: 540, height: 1920, overflow: "hidden" }}>
            <ThreeCanvas width={540} height={1920} camera={{ fov: 40, position: [0, 1.5, 5.6] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
              <House v={VR} aspect={540 / 1920} />
            </ThreeCanvas>
            <Hud v={VR} W={540} H={1920} aspect={540 / 1920} bubbles={false} />
          </div>
          <div style={{ position: "absolute", left: 537, top: 1920 * (1 - sw), width: 6, height: 1920 * sw, background: GOLD, boxShadow: `0 0 18px ${GOLD}` }} />
          <div style={{ position: "absolute", left: 120, width: 300, top: 1470, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 28, letterSpacing: 4, color: "#aeb3c2", opacity: sw }}>DECIDIU TUDO</div>
          <div style={{ position: "absolute", left: 660, width: 300, top: 1470, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 28, letterSpacing: 4, color: GOLD, opacity: sw }}>DECIDIU MENOS</div>
        </>
      )}
      {!split && !end && <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,7,11,.85) 0%, rgba(6,7,11,0) 18%, rgba(6,7,11,0) 66%, rgba(6,7,11,.95) 80%, rgba(6,7,11,1) 100%)" }} />}
      {!split && !end && <Hud v={v} W={1080} H={1920} aspect={1080 / 1920} bubbles={!rw} />}
      {rw && <>
        <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(255,255,255,.05) 0px, rgba(255,255,255,.05) 2px, rgba(0,0,0,0) 3px, rgba(0,0,0,0) 7px)" }} />
        <div style={{ position: "absolute", left: 130, top: 330, fontFamily: INTER, fontWeight: 800, fontSize: 36, color: WHITE, letterSpacing: 3, opacity: 0.6 + 0.4 * Math.sin(t * 12) }}>◀◀ VOLTANDO</div>
      </>}
      {!split && !end && <Rodape txt={footer} op={fOp} />}
      {end && (
        <AbsoluteFill style={{ background: BG }}>
          <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 46%, rgba(61,220,132,${0.12 * charge}) 0%, rgba(0,0,0,0) 40%)` }} />
          <Bateria x={540} y={760} pct={charge * 100} s={1.6} op={er(t, T_SPL, T_SPL + 0.3)} />
          <div style={{ position: "absolute", left: 120, width: 840, top: 860, textAlign: "center" }}>
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 82, lineHeight: 1.05, color: WHITE, opacity: tx1, transform: `translateY(${(1 - tx1) * 20}px)`, textShadow: "0 0 30px rgba(255,255,255,.25)" }}>MENOS DECISÕES.</div>
            <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 82, lineHeight: 1.05, color: GOLD, opacity: tx2, transform: `translateY(${(1 - tx2) * 20}px)`, textShadow: "0 0 36px rgba(232,176,75,.45)", marginTop: 6 }}>MAIS ENERGIA.</div>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontWeight: 700, fontSize: 44, color: "#d8dbe6", opacity: tx3, marginTop: 34 }}>Gaste sua bateria no que importa.</div>
          </div>
        </AbsoluteFill>
      )}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 228, left: 508, width: 64, opacity: 0.7, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
      <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, bell(t, T_SPL - 0.3, T_SPL + 0.2, 0.25)) }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
