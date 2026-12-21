import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Animação 3D — tela dividida: a mesma tarefa com prazo de 1 dia (em cima) e de 7 dias (embaixo).
// O trabalho cresce até ocupar o tempo dado. Só música + tique-taque. Frase em cima, águia, cartão final.
export const FPS = 30;
const D = "prazo_parkinson";
const INTER = "InterPP";
const SERIF = "PlayfairPP";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BG = "#06070b";

export const CARD_T = 28.2;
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



// ------------------------------------------------------------------ roteiro
const T_RW0 = 3.0, T_D1 = 4.2, T_D2 = 9.4, DLEN = 2.0, T_D7 = 19.4, T_FIM = 23.6;
const T_DONE = T_D1 + 0.55 * (T_D2 - T_D1);   // a tarefa de cima termina
type St = { d: number; u: number; rw: boolean; intro: boolean; fim: boolean };
const stAt = (t: number): St => {
  if (t < T_RW0) return { d: 7, u: 0.97, rw: false, intro: true, fim: false };
  if (t < T_D1) { const k = (t - T_RW0) / (T_D1 - T_RW0); const x = 7 - k * 6.2; return { d: Math.max(1, Math.ceil(x)), u: 1 - (x % 1 || 0), rw: true, intro: false, fim: false }; }
  if (t < T_D2) return { d: 1, u: (t - T_D1) / (T_D2 - T_D1), rw: false, intro: false, fim: false };
  if (t < T_D7) { const i = Math.floor((t - T_D2) / DLEN); return { d: 2 + i, u: (t - T_D2 - i * DLEN) / DLEN, rw: false, intro: false, fim: false }; }
  if (t < T_FIM) return { d: 7, u: (t - T_D7) / (T_FIM - T_D7), rw: false, intro: false, fim: false };
  return { d: 7, u: 1, rw: false, intro: false, fim: true };
};
// relógio (minutos do dia)
const clockMin = (s: St) => {
  if (s.intro) return 23 * 60 + 58;
  if (s.d === 7) return s.fim ? 24 * 60 : lerp(20 * 60, 24 * 60 - 0.5, Math.pow(s.u, 0.8));
  if (s.d === 1) return s.u < 0.55 ? lerp(8 * 60, 9 * 60, s.u / 0.55) : lerp(9 * 60, 22 * 60, (s.u - 0.55) / 0.45);
  return lerp(8 * 60, 22 * 60, s.u);
};
const fmtClock = (m: number) => { const mm = Math.floor(m) % (24 * 60); return `${String(Math.floor(mm / 60)).padStart(2, "0")}:${String(mm % 60).padStart(2, "0")}`; };
// tempo gasto (minutos)
const HRS = [0, 1, 2, 3, 5, 8, 11, 14];
const spent = (s: St, top: boolean) => {
  if (top) return s.d === 1 && !s.intro ? Math.min(60, (s.u / 0.55) * 60) : 60;
  if (s.intro) return 13 * 60;
  return lerp(HRS[s.d - 1], HRS[s.d], s.d === 7 && !s.fim ? s.u : Math.min(1, s.u)) * 60;
};
const fmtSpent = (m: number) => (m < 59.5 ? `${Math.round(m)} min` : `${Math.round(m / 60)} ${Math.round(m / 60) === 1 ? "hora" : "horas"}`);
const NOTES = [0, 2, 5, 9, 14, 20, 26, 32];
const notesAt = (s: St) => (s.intro ? 30 : Math.round(lerp(NOTES[s.d - 1], NOTES[s.d], s.d === 1 ? 0 : clamp01(s.u * 1.5))));
const done = (s: St) => s.intro || s.d > 1 || s.u >= 0.55;

// ------------------------------------------------------------------ espaço
const XD = 1.0;                       // quadril sentado na mesa
const DESK_C: V3 = [XD + 0.62, 0.74, -0.28];
const BED = { x0: -1.95, x1: -0.15, L: 0.48 };
const WIN = { x: -0.05, y: 1.55, w: 0.8, h: 0.72 };
const DY = Math.PI / 2 - 0.3;

FACE.relax = { brow: -0.2, browUp: 0.01, smile: 0.9, open: 0, eye: 1, lid: 0.55, look: 0.2, blush: 0.4 };
FACE.estresse = { brow: -0.75, browUp: 0.018, smile: -0.55, open: 0.25, eye: 1.15, lid: 0, look: -0.5, blush: 0 };
FACE.brava = { brow: 0.7, browUp: -0.008, smile: -0.45, open: 0, eye: 0.9, lid: 0.45, look: 0, blush: 0 };

type Act = { pose: Pose; pos: V3; yaw: number; rz: number; hold?: "phone" | "book" };
const deskA = (face: Face, t: number, speed = 14, amp = 0.02, extra?: Partial<Pose>): Act => {
  const w = Math.sin(t * speed) * amp;
  return { pose: { lean: 0.15, turn: -0.1, tilt: 0.2, roll: 0, face, hands: [[0.13 + w, 0.25, 0.44], [-0.13 - w, 0.25, 0.44]], feet: SIT_FEET, ...extra }, pos: [XD, 0.56, -0.25], yaw: DY, rz: 0 };
};
const lieBed = (face: Face): Act => ({ pose: { lean: 0, turn: 0, tilt: 0, roll: 0, face, hands: [[0.12, -0.02, 0.14], [-0.12, -0.02, 0.14]], feet: standFeet }, pos: [-1.08, BED.L + 0.19, -0.05], yaw: 0, rz: -Math.PI / 2 });
const sitBed = (face: Face, hold?: "phone" | "book"): Act => ({ pose: { lean: 0.12, turn: 0.05, tilt: 0.25, roll: 0, face, hands: [[0.1, 0.42, 0.36], [-0.1, 0.42, 0.36]], feet: SIT_FEET }, pos: [-0.9, BED.L + 0.08, 0.2], yaw: 0.25, rz: 0, hold });
const standA = (x: number, z: number, yaw: number, face: Face, extra?: Partial<Pose>): Act => ({ pose: { lean: 0.03, turn: 0, tilt: -0.02, roll: 0, face, hands: hang, feet: standFeet, ...extra }, pos: [x, STAND_HIP, z], yaw, rz: 0 });

// em cima: prazo de 1 dia
const topAt = (s: St, t: number): Act => {
  const bl = (f: Face) => blink(f, t, 1);
  if (s.intro || s.d === 7) return lieBed(FACE.sono);
  if (s.d === 1) {
    if (s.u < 0.55) return deskA(bl(FACE.foco), t);
    const k = bell(s.u, 0.56, 0.78, 0.06);
    const a = deskA(bl(mixFace(FACE.foco, FACE.feliz, er(s.u, 0.55, 0.6))), t, 0, 0);
    a.pose.hands = [mixV(a.pose.hands[0], [0.25, 1.0, 0.05], k), mixV(a.pose.hands[1], [-0.25, 1.0, 0.05], k)];
    a.pose.lean -= 0.25 * er(s.u, 0.56, 0.7); a.pose.tilt -= 0.3 * er(s.u, 0.56, 0.7);
    if (s.u > 0.78) { a.pose.hands = [[0.1, 0.8, -0.12], [-0.1, 0.8, -0.12]]; a.pose.face = bl(FACE.relax); }
    return a;
  }
  if (s.d % 2 === 0) return lieBed(bl(FACE.relax));
  return sitBed(bl(FACE.feliz), s.d === 3 ? "book" : "phone");
};
// embaixo: prazo de 7 dias
const botAt = (s: St, t: number): Act => {
  const bl = (f: Face) => blink(f, t, 2);
  if (s.intro) return deskA(bl(FACE.estresse), t, 26, 0.035);
  switch (s.d) {
    case 1: { const ph = bell(s.u, 0.35, 0.75, 0.1); const a = deskA(bl(mixFace(FACE.neutro, FACE.tela, ph)), t, ph > 0.5 ? 0 : 12); if (ph > 0.5) { a.pose.hands = [[0.06, 0.62, 0.36], a.pose.hands[1]]; a.hold = "phone"; a.pose.tilt = 0.35; } return a; }
    case 2: { const ph = er(s.u, 0.4, 0.5); const a = deskA(bl(mixFace(FACE.neutro, FACE.tela, ph)), t, ph > 0.5 ? 0 : 12); if (ph > 0.5) { a.pose.hands = [[0.06, 0.62, 0.36], [-0.12, 0.3, 0.3]]; a.hold = "phone"; a.pose.lean = -0.05; a.pose.tilt = 0.35; } return a; }
    case 3: { const a = deskA(bl(FACE.pensa), t, 0, 0); a.pose.hands = [[0.05, 0.72, 0.36], [-0.13, 0.25, 0.44]]; return a; }
    case 4: return standA(1.25, 0.15, Math.PI - 0.35, bl(FACE.pensa), { hands: [[0.06, 0.62, 0.32], [-0.2, 0.2, 0.2]], tilt: -0.25 });
    case 5: return deskA(bl(FACE.cansado), t, 10, 0.02);
    case 6: { const w = walk(t * 1.4, 0.7); const x = lerp(0.2, 0.8, 0.5 + 0.5 * Math.sin(t * 1.6)); const a = standA(x, 0.35, Math.cos(t * 1.6) > 0 ? Math.PI / 2 : -Math.PI / 2, bl(FACE.estresse), { hands: [[0.16, 0.86, 0.05], [-0.16, 0.86, 0.05]], feet: w.feet }); a.pos[1] += w.bob; return a; }
    default: {
      const end = s.fim || s.u > 0.97;
      if (!end) return deskA(bl(FACE.estresse), t, 30, 0.035);
      const a = deskA(FACE.cansado, t, 0, 0, { lean: -0.1, tilt: -0.15 });
      a.pose.hands = [[0.22, 0.05, 0.25], [-0.22, 0.05, 0.25]];
      return a;
    }
  }
};

// ------------------------------------------------------------------ janela
const drawCeu = (x: CanvasRenderingContext2D, m: number) => {
  const h = m / 60;
  const day = clamp01(Math.min((h - 6) / 2, (20 - h) / 2));
  const dusk = clamp01(1 - Math.abs(h - 18.5) / 1.5);
  const g = x.createLinearGradient(0, 0, 0, 256);
  const top = day > 0.5 ? "#4d8fdc" : "#060a1a", bot = day > 0.5 ? (dusk > 0.3 ? "#f2a65a" : "#bfe0ff") : "#141c3a";
  g.addColorStop(0, top); g.addColorStop(1, bot); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  if (day <= 0.5) { for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + hash(i, 9) * 0.6})`; x.fillRect(hash(i, 1) * 256, hash(i, 2) * 150, 2, 2); } x.fillStyle = "#f4efd8"; x.beginPath(); x.arc(190, 54, 15, 0, Math.PI * 2); x.fill(); }
  else { const sx = lerp(40, 220, clamp01((h - 7) / 12)), sy = 70 + Math.abs(h - 13) * 10; const sg = x.createRadialGradient(sx, sy, 0, sx, sy, 80); sg.addColorStop(0, "rgba(255,250,220,.9)"); sg.addColorStop(1, "rgba(255,240,200,0)"); x.fillStyle = sg; x.fillRect(0, 0, 256, 256); x.fillStyle = "#fff6d0"; x.beginPath(); x.arc(sx, sy, 18, 0, Math.PI * 2); x.fill(); }
  for (let i = 0; i < 9; i++) { const bw = 22 + hash(i, 4) * 18, bh = 50 + hash(i, 5) * 70, bx = i * 30 - 6; x.fillStyle = day > 0.5 ? "#5f7594" : "#0a0f22"; x.fillRect(bx, 256 - bh, bw, bh); if (day <= 0.5) for (let j = 0; j < 6; j++) if (hash(i, j + 20) > 0.55) { x.fillStyle = "rgba(255,210,120,.8)"; x.fillRect(bx + 4 + (j % 2) * 9, 256 - bh + 8 + Math.floor(j / 2) * 14, 4, 6); } }
  x.fillStyle = "#1a1c24"; x.fillRect(124, 0, 8, 256); x.fillRect(0, 124, 256, 8);
};
const NOTE_C = ["#f7d65a", "#ff8fa3", "#7cc7ff", "#8be38b", "#ffb35a"];

// ------------------------------------------------------------------ quarto 3D (um por painel)
const PW = 1000, PH = 530;
const Sala: React.FC<{ t: number; top: boolean }> = ({ t, top }) => {
  const { camera } = useThree();
  const K = useKit(); const { M, G } = K;
  const X = useMemo(() => {
    const mk = (w: number, h: number, d: (x: CanvasRenderingContext2D) => void, rx: number, ry: number) => { const c = document.createElement("canvas"); c.width = w; c.height = h; d(c.getContext("2d")!); const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(rx, ry); tt.anisotropy = 8; return tt; };
    const std = (color: string, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.35 });
    const jan = mkCanvas(256, 256);
    return {
      wall: new THREE.MeshStandardMaterial({ map: mk(256, 256, drawParede, 12, 3), roughness: 0.95, envMapIntensity: 0.2 }),
      floor: new THREE.MeshStandardMaterial({ map: mk(256, 256, drawPiso, 6, 3), roughness: 0.7, envMapIntensity: 0.25 }),
      trim: std("#121319", 0.7), frame: std("#1b1d24", 0.7), wood: std("#6a4328", 0.6), woodD: std("#3e2817", 0.8),
      bed: std("#3a2a20", 0.8), mattress: std("#565b70", 0.85), pillow: std("#dcdee6", 0.85), blanket: std("#34507e", 0.9),
      chair: std("#2c2f39", 0.6, 0.3), laptop: std("#9aa0ad", 0.3, 0.7), screen: new THREE.MeshBasicMaterial({ color: "#cfe0ff", toneMapped: false }),
      shade: new THREE.MeshStandardMaterial({ color: "#ffe2a8", emissive: "#ffb24a", emissiveIntensity: 1.6, roughness: 0.6, side: THREE.DoubleSide }),
      paper: std("#f2eee2", 0.9), cup: std("#e8e4da", 0.4), coffee: std("#3a2214", 0.3), book: std("#b8312f", 0.7), phone: std("#0d0f18", 0.3, 0.4),
      notes: NOTE_C.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, emissive: c, emissiveIntensity: 0.12, side: THREE.DoubleSide })),
      jan, janM: new THREE.MeshBasicMaterial({ map: jan.tx, toneMapped: false }),
      skin: new THREE.MeshPhysicalMaterial({ color: "#d9a07a", roughness: 0.52, sheen: 0.6, sheenColor: new THREE.Color("#ffcfb0"), clearcoat: 0.15, envMapIntensity: 0.45 }),
      hair: new THREE.MeshPhysicalMaterial({ color: "#2e1c12", roughness: 0.45, sheen: 1, sheenColor: new THREE.Color("#8a5a3a"), envMapIntensity: 0.5 }),
      tee: new THREE.MeshPhysicalMaterial({ color: "#3f8f6a", roughness: 0.75, sheen: 0.6, sheenColor: new THREE.Color("#a8e8c8"), envMapIntensity: 0.4 }),
    };
  }, []);
  const cam = camera as THREE.PerspectiveCamera;
  cam.fov = 27; cam.aspect = PW / PH; cam.near = 0.05; cam.far = 60;
  cam.position.set(0.2, 1.1, 5.3); cam.lookAt(0.2, 0.95, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const s = stAt(t);
  const m = clockMin(s); const h = m / 60;
  drawCeu(X.jan.x, m); X.jan.tx.needsUpdate = true;
  const day = clamp01(Math.min((h - 6) / 2, (20 - h) / 2));
  const a = top ? topAt(s, t) : botAt(s, t);
  const nNotes = top ? 0 : notesAt(s);
  const nPapers = top ? (done(s) ? 1 : 0) : Math.min(14, Math.round(spent(s, false) / 60));
  const nCups = top ? 0 : Math.min(5, Math.floor((s.intro ? 7 : s.d) * 0.75));
  const lampOn = (1 - day) * (top && done(s) && !s.intro && s.d !== 1 ? 0.25 : 1);
  const hand = L2W(a.pos, a.yaw, a.pose.hands[0]);
  return (
    <>
      <ambientLight intensity={0.25 + 0.15 * day} color="#9aa4c8" />
      <directionalLight position={[-2, 4, 5]} intensity={0.35 + 0.35 * day} color="#ffe8c8" />
      <pointLight position={[WIN.x, WIN.y, 0.6]} intensity={1.4 * day} distance={4} decay={1.2} color="#ffe2b0" />
      <pointLight position={[DESK_C[0] + 0.25, 1.15, -0.4]} intensity={1.6 * lampOn + 0.15} distance={3} decay={1.2} color="#ffc070" />
      <pointLight position={[0.4, 1.4, 2.4]} intensity={0.45} distance={5} decay={1.2} color="#dfe6ff" />
      {/* parede, chão */}
      <Box K={K} p={[0, 1.6, -0.65]} s={[8, 3.4, 0.1]} m={X.wall} />
      <mesh geometry={G.plane} material={X.floor} position={[0, 0, 1.0]} rotation-x={-Math.PI / 2} scale={[8, 3.3, 1]} />
      <Box K={K} p={[0, 0.04, -0.59]} s={[8, 0.08, 0.03]} m={X.trim} />
      {/* janela */}
      <Box K={K} p={[WIN.x, WIN.y, -0.6]} s={[WIN.w + 0.1, WIN.h + 0.1, 0.06]} m={X.frame} />
      <mesh geometry={G.plane} material={X.janM} position={[WIN.x, WIN.y, -0.565]} scale={[WIN.w, WIN.h, 1]} />
      <Box K={K} p={[WIN.x, WIN.y - WIN.h / 2 - 0.06, -0.54]} s={[WIN.w + 0.2, 0.04, 0.12]} m={X.frame} />
      {/* cama */}
      <Box K={K} p={[(BED.x0 + BED.x1) / 2, BED.L - 0.24, -0.1]} s={[BED.x1 - BED.x0, 0.3, 0.95]} m={X.bed} />
      <Box K={K} p={[(BED.x0 + BED.x1) / 2, BED.L - 0.06, -0.1]} s={[BED.x1 - BED.x0 - 0.05, 0.12, 0.9]} m={X.mattress} round />
      <Box K={K} p={[BED.x1 - 0.02, BED.L + 0.05, -0.1]} s={[0.06, 0.6, 0.95]} m={X.bed} />
      <Box K={K} p={[-0.38, BED.L + 0.06, -0.14]} s={[0.3, 0.12, 0.56]} m={X.pillow} round />
      {top && (s.intro || s.d === 7) && <Box K={K} p={[-1.2, BED.L + 0.17, -0.06]} s={[1.5, 0.36, 0.78]} m={X.blanket} round />}
      {/* mesa, cadeira, notebook, luminária */}
      <Box K={K} p={DESK_C} s={[0.8, 0.05, 0.85]} m={X.wood} />
      {[[-0.36, -0.38], [0.36, -0.38], [-0.36, 0.38], [0.36, 0.38]].map(([dx, dz], i) => <Box key={i} K={K} p={[DESK_C[0] + dx, 0.36, DESK_C[2] + dz]} s={[0.04, 0.72, 0.04]} m={X.woodD} />)}
      <group position={[XD, 0, -0.25]} rotation-y={DY}>
        <Box K={K} p={[0, 0.44, 0.02]} s={[0.42, 0.05, 0.4]} m={X.chair} />
        <Box K={K} p={[0, 0.72, -0.2]} s={[0.42, 0.5, 0.04]} m={X.chair} />
        <Box K={K} p={[0, 0.22, 0]} s={[0.04, 0.42, 0.04]} m={X.chair} />
      </group>
      <group position={[DESK_C[0] + 0.12, 0.775, -0.2]} rotation-y={-Math.PI / 2 + 0.3}>
        <Box K={K} p={[0, 0, 0]} s={[0.36, 0.015, 0.25]} m={X.laptop} />
        <group position={[0, 0, -0.12]} rotation-x={-0.25}>
          <Box K={K} p={[0, 0.12, 0]} s={[0.36, 0.24, 0.012]} m={X.laptop} />
          <mesh geometry={G.plane} material={X.screen} position={[0, 0.12, 0.008]} scale={[0.32, 0.2, 1]} />
        </group>
      </group>
      <group position={[DESK_C[0] + 0.3, 0.77, -0.6]}>
        <Box K={K} p={[0, 0.01, 0]} s={[0.14, 0.02, 0.14]} m={X.chair} />
        <Box K={K} p={[0, 0.2, 0]} s={[0.02, 0.4, 0.02]} m={X.chair} />
        <mesh geometry={G.shade} material={X.shade} position={[-0.05, 0.42, 0.06]} rotation-z={0.5} />
      </group>
      {/* papéis empilhados e xícaras */}
      {Array.from({ length: nPapers }).map((_, i) => <Box key={`p${i}`} K={K} p={[DESK_C[0] - 0.2 + hash(i, 3) * 0.05, 0.775 + i * 0.012, DESK_C[2] + 0.22]} s={[0.21, 0.01, 0.29]} r={[0, (hash(i, 4) - 0.5) * 0.6, 0]} m={X.paper} />)}
      {Array.from({ length: nCups }).map((_, i) => <group key={`c${i}`} position={[DESK_C[0] + 0.28 - i * 0.09, 0.81, DESK_C[2] + 0.32 - (i % 2) * 0.08]}><mesh geometry={G.cyl} material={X.cup} scale={[0.035, 0.07, 0.035]} /><mesh geometry={G.cyl} material={X.coffee} position={[0, 0.036, 0]} scale={[0.03, 0.002, 0.03]} /></group>)}
      {/* post-its na parede */}
      {Array.from({ length: nNotes }).map((_, i) => <mesh key={`n${i}`} geometry={G.plane} material={X.notes[i % 5]} position={[0.75 + hash(i, 1) * 1.55, 1.05 + hash(i, 2) * 1.1, -0.595 + i * 0.0004]} rotation-z={(hash(i, 3) - 0.5) * 0.4} scale={[0.13, 0.13, 1]} />)}
      {/* boneco */}
      <Figure p={a.pose} pos={a.pos} yaw={a.yaw} rz={a.rz} mat={X.skin} hair={X.hair} M={M} G={G} blush={M.blush} o={{ kind: "shirt", top: X.tee, pants: M.jeans, shoes: M.sneaker }} />
      {a.hold === "phone" && <group position={hand}><Box K={K} p={[0, 0.05, 0]} s={[0.05, 0.1, 0.012]} m={X.phone} r={[0, a.yaw, 0]} /></group>}
      {a.hold === "book" && <group position={hand}><Box K={K} p={[-0.08, 0.02, 0]} s={[0.24, 0.16, 0.03]} m={X.book} r={[-0.4, a.yaw, 0]} /></group>}
    </>
  );
};

// ------------------------------------------------------------------ painel com HUD
const Painel: React.FC<{ t: number; top: boolean; y: number }> = ({ t, top, y }) => {
  const s = stAt(t);
  const m = clockMin(s);
  const sp = spent(s, top);
  const lateNight = !top && s.d === 7 && !s.fim && m > 23 * 60 + 50;
  const feito = top ? bell(t, T_DONE, T_DONE + 1.4, 0.15) : 0;
  const end = er(t, T_FIM - 0.25, T_FIM + 0.2);
  const pop = er(t, T_FIM - 0.1, T_FIM + 0.25);
  const hi = er(t, T_FIM + 0.6, T_FIM + 1.0);
  return (
    <div style={{ position: "absolute", left: 40, top: y, width: PW, height: PH, borderRadius: 26, overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,.55)", border: `2px solid ${top ? "rgba(232,176,75,.55)" : "rgba(255,255,255,.08)"}` }}>
      <AbsoluteFill style={{ filter: s.rw ? "grayscale(.7) contrast(1.1) brightness(.85)" : undefined }}>
        <ThreeCanvas width={PW} height={PH} camera={{ fov: 28, position: [0.2, 1.1, 5.3] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Sala t={t} top={top} />
        </ThreeCanvas>
      </AbsoluteFill>
      {s.rw && <AbsoluteFill style={{ background: "repeating-linear-gradient(0deg, rgba(255,255,255,.05) 0px, rgba(255,255,255,.05) 2px, rgba(0,0,0,0) 3px, rgba(0,0,0,0) 7px)" }} />}
      {/* prazo e tempo gasto */}
      <div style={{ position: "absolute", left: 86, top: 24, background: "rgba(8,9,14,.78)", borderRadius: 14, padding: "10px 16px", border: `1.5px solid ${top ? GOLD : "rgba(255,255,255,.18)"}` }}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 24, letterSpacing: 2, color: top ? GOLD : "#ff8a7a" }}>PRAZO: {top ? "1 DIA" : "7 DIAS"}</div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 16, letterSpacing: 2, color: "#9aa0b0", marginTop: 4 }}>TEMPO GASTO</div>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 40 * (1 + 0.2 * hi), color: hi > 0 ? (top ? GOLD : "#ff6a5a") : WHITE, lineHeight: 1.1, textShadow: hi > 0 ? `0 0 18px ${top ? GOLD : "#ff6a5a"}88` : "none" }}>{fmtSpent(sp)}</div>
      </div>
      {/* relógio digital */}
      <div style={{ position: "absolute", right: 124, top: 24, background: "#0b0b0f", borderRadius: 10, padding: "6px 14px", border: "1.5px solid #2a2c34", fontFamily: INTER, fontWeight: 800, fontSize: 40, color: lateNight && Math.floor(t * 4) % 2 ? "#ffffff" : "#ff3b30", letterSpacing: 2, textShadow: "0 0 12px rgba(255,59,48,.6)" }}>{fmtClock(m)}</div>
      {/* FEITO */}
      {feito > 0 && <div style={{ position: "absolute", left: 640, top: 150, transform: `scale(${0.6 + 0.4 * Math.min(1, feito * 1.3)})`, opacity: feito, background: "#2fbf71", color: "#fff", fontFamily: INTER, fontWeight: 800, fontSize: 30, padding: "8px 18px", borderRadius: 14, boxShadow: "0 6px 20px rgba(0,0,0,.4)" }}>✓ FEITO</div>}
      {/* entrega final: o mesmo papel nos dois */}
      {end > 0 && <>
        <AbsoluteFill style={{ background: `rgba(0,0,0,${0.45 * end})` }} />
        <div style={{ position: "absolute", left: PW / 2 - 95, top: PH / 2 - 125, width: 190, height: 250, background: "#f4f1ea", borderRadius: 8, transform: `scale(${0.4 + 0.6 * pop}) rotate(${(1 - pop) * 10 - 3}deg)`, opacity: pop, boxShadow: "0 14px 40px rgba(0,0,0,.6)", padding: 20, boxSizing: "border-box" }}>
          <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 18, color: "#15161c", letterSpacing: 2 }}>TAREFA</div>
          {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} style={{ height: 6, width: `${90 - (i % 3) * 18}%`, background: "#c9c5ba", borderRadius: 3, marginTop: 14 }} />)}
          <div style={{ position: "absolute", right: 14, bottom: 14, width: 72, height: 72, borderRadius: "50%", border: "5px solid #2fbf71", color: "#2fbf71", fontFamily: INTER, fontWeight: 800, fontSize: 40, display: "flex", alignItems: "center", justifyContent: "center", transform: `rotate(-12deg) scale(${er(t, T_FIM + 0.25, T_FIM + 0.45) * 1})` }}>✓</div>
        </div>
      </>}
    </div>
  );
};

// ------------------------------------------------------------------ composição
export const PrazoParkinson: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const s = stAt(t);
  const fadeIn = 1 - er(t, 0, 0.5);
  const black = Math.max(fadeIn, er(t, CARD_T - 0.35, CARD_T));
  const tTitle = er(t, 0.3, 0.8) * (1 - er(t, T_RW0 - 0.2, T_RW0));
  const tDay = er(t, T_RW0, T_RW0 + 0.2) * (1 - er(t, T_FIM + 1.3, T_FIM + 1.7));
  const tFim = er(t, T_FIM + 1.7, T_FIM + 2.2);
  const dayPop = s.rw ? 1 : 1 + 0.12 * (1 - er(t - (s.d === 1 ? T_D1 : s.d === 7 ? T_D7 : T_D2 + (s.d - 2) * DLEN), 0, 0.25));
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #15131f 0%, #06070b 70%)" }} />
      {/* cabeçalho */}
      <div style={{ position: "absolute", left: 120, width: 840, top: 300, textAlign: "center", opacity: tTitle }}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 48, color: WHITE, lineHeight: 1.15 }}>Uma tarefa de 1 hora.</div>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 48, color: GOLD, lineHeight: 1.15, textShadow: `0 0 24px ${GOLD}66` }}>Por que levou a semana toda?</div>
      </div>
      <div style={{ position: "absolute", left: 120, width: 840, top: 318, textAlign: "center", opacity: tDay, fontFamily: INTER, fontWeight: 800, color: WHITE, letterSpacing: 4 }}>
        <span style={{ fontSize: 44, color: "#c9cdd8" }}>{s.rw ? "◀◀ " : ""}DIA </span>
        <span style={{ display: "inline-block", fontSize: 76, color: GOLD, transform: `scale(${dayPop})`, textShadow: `0 0 24px ${GOLD}66` }}>{s.d}</span>
      </div>
      <div style={{ position: "absolute", left: 120, width: 840, top: 292, textAlign: "center", opacity: tFim, transform: `translateY(${(1 - tFim) * 14}px)` }}>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 44, color: WHITE, lineHeight: 1.15 }}>O trabalho cresce até ocupar</div>
        <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 44, color: GOLD, lineHeight: 1.15, textShadow: `0 0 24px ${GOLD}66` }}>o tempo que você dá a ele.</div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 22, letterSpacing: 6, color: "#9aa0b0", marginTop: 10 }}>LEI DE PARKINSON</div>
      </div>
      {ok && <Painel t={t} top y={440} />}
      {ok && <Painel t={t} top={false} y={990} />}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <AbsoluteFill style={{ background: "#000", opacity: black }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
