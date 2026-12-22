import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Animação 3D com boneco palito — tela dividida: os mesmos 5 minutos de manhã usados de dois jeitos (em cima levanta, embaixo soneca).
// Final na rua: mesmos 5 minutos, dia diferente. Só música + efeitos. Águia, cartão final.
export const FPS = 30;
const D = "cinco_minutos";
const INTER = "InterPP";
const SERIF = "PlayfairPP";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const BG = "#06070b";

export const CARD_T = 11.6;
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
      new FontFace("MonoCM", `url(${staticFile(`${D}/share-tech-mono-latin-400-normal.woff2`)})`, { weight: "400" }),
      new FontFace("BarlowPP", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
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
const UA = 0.31, FA = 0.29, TH = 0.425, SH = 0.425;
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

const STAND_HIP = 0.875;
const standFeet: [V3, V3] = [[0.07, -0.84, 0.02], [-0.07, -0.84, 0.02]];
const hang: [V3, V3] = [[0.23, -0.04, 0.06], [-0.23, -0.04, 0.06]];
// passo: fase em ciclos
const walk = (ph: number, amp = 1) => {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  const feet: [V3, V3] = [
    [0.05, -0.84 + Math.max(0, c) * 0.13 * amp, s * 0.34 * amp],
    [-0.05, -0.84 + Math.max(0, -c) * 0.13 * amp, -s * 0.34 * amp],
  ];
  const hands: [V3, V3] = [[0.23, -0.02, 0.06 - s * 0.2 * amp], [-0.23, -0.02, 0.06 + s * 0.2 * amp]];
  const bob = -(1 - Math.abs(c)) * 0.05 * amp;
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
const smoothAct = (fn: (t: number) => Act, t: number): Act => {
  const c = fn(t);
  if (c.plank) return c;
  const K = [-3, -2, -1, 0, 1, 2, 3], sig = 0.055, dt = 0.03;
  let W = 0, sy = 0, cy = 0, rz = 0, lean = 0, turn = 0, tilt = 0, roll = 0;
  const pos: V3 = [0, 0, 0];
  const hands: [V3, V3] = [[0, 0, 0], [0, 0, 0]], feet: [V3, V3] = [[0, 0, 0], [0, 0, 0]];
  let face: Face | null = null, fw = 0;
  const add = (o: V3, v: V3, w: number) => { o[0] += v[0] * w; o[1] += v[1] * w; o[2] += v[2] * w; };
  for (const k of K) {
    const tt = t + k * dt; if (tt < 0) continue;
    const a = k === 0 ? c : fn(tt);
    if (a.plank || Math.abs(a.rz - c.rz) > 0.5) continue;
    const w = Math.exp(-((k * dt) ** 2) / (2 * sig * sig));
    W += w; sy += Math.sin(a.yaw) * w; cy += Math.cos(a.yaw) * w; rz += a.rz * w;
    lean += a.pose.lean * w; turn += a.pose.turn * w; tilt += a.pose.tilt * w; roll += a.pose.roll * w;
    add(pos, a.pos, w); add(hands[0], a.pose.hands[0], w); add(hands[1], a.pose.hands[1], w); add(feet[0], a.pose.feet[0], w); add(feet[1], a.pose.feet[1], w);
    face = face ? mixFace(face, a.pose.face, w / (fw + w)) : a.pose.face; fw += w;
  }
  const d = (v: V3): V3 => [v[0] / W, v[1] / W, v[2] / W];
  return { ...c, yaw: Math.atan2(sy, cy), rz: rz / W, pos: d(pos),
    pose: { ...c.pose, lean: lean / W, turn: turn / W, tilt: tilt / W, roll: roll / W, face: face!, hands: [d(hands[0]), d(hands[1])], feet: [d(feet[0]), d(feet[1])] } };
};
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




FACE.relax = { brow: -0.2, browUp: 0.01, smile: 0.9, open: 0, eye: 1, lid: 0.55, look: 0.2, blush: 0.4 };
FACE.estresse = { brow: -0.75, browUp: 0.018, smile: -0.55, open: 0.25, eye: 1.15, lid: 0, look: -0.5, blush: 0 };
FACE.brava = { brow: 0.7, browUp: -0.008, smile: -0.45, open: 0, eye: 0.9, lid: 0.45, look: 0, blush: 0 };
FACE.animado = { brow: -0.3, browUp: 0.02, smile: 1, open: 0.55, eye: 1.15, lid: 0, look: 0.2, blush: 0.9 };
FACE.rindo = { brow: -0.35, browUp: 0.016, smile: 1, open: 0.5, eye: 1, lid: 0.7, look: 0.3, blush: 0.8 };
FACE.surto = { brow: -0.85, browUp: 0.026, smile: -0.3, open: 0.45, eye: 1.3, lid: 0, look: -0.6, blush: 0 };
FACE.morde = { brow: 0.3, browUp: 0.004, smile: -0.2, open: 0, eye: 1.05, lid: 0.2, look: 0.6, blush: 0 };
FACE.entediado = { brow: -0.25, browUp: 0, smile: -0.3, open: 0, eye: 0.9, lid: 0.65, look: -0.5, blush: 0 };
const drawParedeQ = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#b8956c"; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 32) { x.fillStyle = "rgba(255,240,210,.06)"; x.fillRect(i, 0, 14, 256); x.fillStyle = "rgba(0,0,0,.05)"; x.fillRect(i + 14, 0, 2, 256); }
};
const drawPisoQ = (x: CanvasRenderingContext2D) => {
  for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? "#6b4a31" : "#734f34"; x.fillRect(0, i * 32, 256, 32); x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, i * 32, 256, 2); }
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,220,180,${hash(i, 3) * 0.08})`; x.fillRect(hash(i, 1) * 256, hash(i, 2) * 256, 30, 1); }
};
const drawFeixe = (x: CanvasRenderingContext2D) => {
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "rgba(255,236,200,.9)"); g.addColorStop(1, "rgba(255,236,200,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 256);
  const h = x.createLinearGradient(0, 0, 128, 0); h.addColorStop(0, "rgba(0,0,0,1)"); h.addColorStop(0.25, "rgba(0,0,0,0)"); h.addColorStop(0.75, "rgba(0,0,0,0)"); h.addColorStop(1, "rgba(0,0,0,1)");
  x.globalCompositeOperation = "destination-out"; x.fillStyle = h; x.fillRect(0, 0, 128, 256); x.globalCompositeOperation = "source-over";
};
const drawCartaz = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#f4f1ea"; x.fillRect(0, 0, 128, 160);
  ["#e74c3c", "#f39c12", "#f1c40f", "#2ecc71", "#3498db"].forEach((c, i) => { x.strokeStyle = c; x.lineWidth = 7; x.beginPath(); x.arc(64, 110, 48 - i * 8, Math.PI, 0); x.stroke(); });
  x.fillStyle = "#2a2c34"; x.fillRect(16, 128, 96, 5); x.fillRect(16, 140, 70, 5);
};
const drawCeu = (x: CanvasRenderingContext2D, m: number) => {
  const h = m / 60;
  const day = clamp01(Math.min((h - 6) / 2, (20 - h) / 2));
  const dusk = clamp01(1 - Math.abs(h - 18.5) / 1.5);
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, day > 0.5 ? "#6aa8e8" : "#0a1230"); g.addColorStop(1, day > 0.5 ? (dusk > 0.3 ? "#f2a65a" : "#d6ecff") : "#1d2a55"); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  if (day <= 0.5) { for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,255,255,${0.3 + hash(i, 9) * 0.6})`; x.fillRect(hash(i, 1) * 256, hash(i, 2) * 150, 2, 2); } x.fillStyle = "#f4efd8"; x.beginPath(); x.arc(190, 54, 15, 0, Math.PI * 2); x.fill(); x.fillStyle = "#1d2a55"; x.beginPath(); x.arc(198, 48, 13, 0, Math.PI * 2); x.fill(); }
  for (let i = 0; i < 9; i++) { const bw = 22 + hash(i, 4) * 18, bh = 50 + hash(i, 5) * 70, bx = i * 30 - 6; x.fillStyle = day > 0.5 ? "#8a9ab4" : "#141b38"; x.fillRect(bx, 256 - bh, bw, bh); if (day <= 0.5) for (let j = 0; j < 6; j++) if (hash(i, j + 20) > 0.55) { x.fillStyle = "rgba(255,210,120,.8)"; x.fillRect(bx + 4 + (j % 2) * 9, 256 - bh + 8 + Math.floor(j / 2) * 14, 4, 6); } }
  x.fillStyle = "#e9e2d4"; x.fillRect(124, 0, 8, 256); x.fillRect(0, 124, 256, 8);
};

// ------------------------------------------------------------------ roteiro (segundos)
const T_ON = 0.4, T_S1 = 1.2, T_S2 = 2.6, T_SNZ2 = 4.4, T_S3 = 5.0, T_OVO = 6.0, T_S4 = 7.2, T_BANHO = 7.8, T_SAI = 9.5, T_PORTA = 10.7, T_DONE = 11.6, T_FLASH = 12.0, T_RUA = 12.15, T_FRASE = 12.7;
const clockSec = (t: number) => clamp01((t - T_S1) / (T_DONE - T_S1)) * 300;
const fmtMS = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const ringTop = (t: number) => t > T_ON && t < T_S1 + 0.15;
const ringBot = (t: number) => (t > T_ON && t < T_S1 + 0.25) || (t > T_SNZ2 && t < T_S3 - 0.1) || (t > T_S4 - 0.35 && t < T_S4 + 0.5);
const LAB_TOP: [number, string][] = [[T_S1, "ALARME DESLIGADO"], [T_S2, "FLEXÕES"], [T_S3, "OVOS"], [T_S4, "BANHO"], [T_SAI, "PRONTO"]];
const LAB_BOT: [number, string][] = [[T_S1, "SONECA"], [T_SNZ2, "SONECA x2"], [T_S4, "ATRASADO!"], [8.4, "ROSQUINHA"], [9.2, "SEM BANHO"]];
const labAt = (L: [number, string][], t: number) => { let s = ""; let t0 = 0; for (const [a, b] of L) if (t >= a) { s = b; t0 = a; } return { s, t0 }; };

// ------------------------------------------------------------------ espaço: quarto | cozinha | banheiro | entrada
const BED = { x0: -1.35, x1: 0.45, L: 0.48 };
const LIE_POS: V3 = [-0.66, BED.L + 0.19, -0.05];
const ALARM: V3 = [0.82, 0.62, -0.32];
const ISL = { x0: 2.4, x1: 3.6, z: 0.15, d: 0.54, h: 0.9 };
const PAN: V3 = [2.95, ISL.h + 0.03, 0.02];
const DONUT: V3 = [3.35, ISL.h + 0.03, 0.3];
const SHW = { x0: 5.5, x1: 6.4, c: 5.95 };
const DOOR = { x0: 9.3, x1: 9.85, c: 9.575 };
const HOOK: V3 = [8.5, 1.0, -0.58];
const PILLARS = [1.5, 4.5, 7.5];
const ROOMS = [0, 3, 6, 9];

FACE.canta = { brow: -0.3, browUp: 0.012, smile: 0.7, open: 0.45, eye: 1, lid: 1, look: 0, blush: 0.6 };
FACE.irrita = { brow: 0.55, browUp: -0.004, smile: -0.4, open: 0, eye: 0.9, lid: 1, look: 0, blush: 0 };
FACE.exausto = { brow: -0.55, browUp: 0.012, smile: -0.5, open: 0.12, eye: 0.85, lid: 0.78, look: -0.4, blush: 0 };
FACE.ofega = { brow: -0.5, browUp: 0.01, smile: -0.4, open: 0.55, eye: 0.95, lid: 0.45, look: -0.3, blush: 0 };

FACE.confuso = { brow: -0.6, browUp: 0.02, smile: -0.25, open: 0.15, eye: 0.85, lid: 0.45, look: 0.5, blush: 0 };
FACE.abre = { brow: -0.3, browUp: 0.018, smile: 1, open: 0.35, eye: 1.1, lid: 0, look: 0.1, blush: 0.8 };
type Hold = "case" | "donut" | "cafe";
type Act = { pose: Pose; pos: V3; yaw: number; rz: number; hold?: Hold; plank?: number; sleepZ?: boolean; blanket?: number };
const REACH: V3 = [-0.42, 1.22, -0.12];
const lieBed = (face: Face): Act => ({ pose: { lean: 0, turn: 0, tilt: 0, roll: 0, face, hands: [[0.12, -0.02, 0.14], [-0.12, -0.02, 0.14]], feet: standFeet }, pos: LIE_POS, yaw: 0, rz: -Math.PI / 2, blanket: 1 });
const sitBed = (face: Face): Act => ({ pose: { lean: 0.08, turn: 0.05, tilt: 0.1, roll: 0, face, hands: [[0.12, 0.2, 0.3], [-0.12, 0.2, 0.3]], feet: SIT_FEET }, pos: [-0.05, BED.L + 0.08, 0.2], yaw: 0.2, rz: 0 });
const standA = (x: number, z: number, yaw: number, face: Face, extra?: Partial<Pose>): Act => ({ pose: { lean: 0.03, turn: 0, tilt: -0.02, roll: 0, face, hands: hang, feet: standFeet, ...extra }, pos: [x, STAND_HIP, z], yaw, rz: 0 });
const blendA = (a: Act, b: Act, k: number): Act => ({ ...b, pose: blendPose(a.pose, b.pose, k), pos: mixV(a.pos, b.pos, k), yaw: lerp(a.yaw, b.yaw, k), rz: lerp(a.rz, b.rz, k) });
const toW = (a: Act, l: V3): V3 => { const c = Math.cos(a.rz), s = Math.sin(a.rz); return L2W(a.pos, a.yaw, [l[0] * c - l[1] * s, l[0] * s + l[1] * c, l[2]]); };
// caminho por pontos (x,z): posição e direção
const pathAt = (pts: [number, number][], k: number) => {
  const L: number[] = []; let tot = 0;
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(d); tot += d; }
  let r = clamp01(k) * tot; let i = 0;
  while (i < L.length - 1 && r > L[i]) { r -= L[i]; i++; }
  const a = pts[i], b = pts[i + 1]; const u = L[i] ? Math.min(1, r / L[i]) : 1;
  return { x: lerp(a[0], b[0], u), z: lerp(a[1], b[1], u), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), dist: clamp01(k) * tot };
};
const pathLen = (pts: [number, number][]) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return s; };
const moveA = (pts: [number, number][], k: number, face: Face, run = false): Act => {
  const p = pathAt(pts, k);
  const ph = p.dist / (run ? 1.15 : 0.85);
  const w = walk(ph, run ? 1.6 : 1.05);
  const a = standA(p.x, p.z, p.yaw, face, { hands: w.hands, feet: w.feet, lean: run ? 0.28 : 0.06 });
  if (run) a.pose.hands = [[0.2, 0.15 + Math.max(0, -Math.sin(ph * Math.PI * 2)) * 0.25, 0.1 - Math.sin(ph * Math.PI * 2) * 0.28], [-0.2, 0.15 + Math.max(0, Math.sin(ph * Math.PI * 2)) * 0.25, 0.1 + Math.sin(ph * Math.PI * 2) * 0.28]];
  a.pos = [a.pos[0], a.pos[1] + w.bob, a.pos[2]];
  return a;
};
// flexão: o grupo deita de bruços (cabeça para +x) e as mãos/pés tocam o chão
const PLANK_A = 1.15;
const plankA = (t: number): Act => {
  // de lado para a câmera (rosto visível), cabeça para +x; o chão fica no +x local
  const rep = 0.5 - 0.5 * Math.cos((t - T_S2) * Math.PI * 2 * 1.15);
  const Py = lerp(0.4, 0.24, rep);
  const face = { ...FACE.firme, open: 0.3 * rep, brow: 0.6, smile: 0.1 - 0.3 * rep };
  return { pose: { lean: 0, turn: 0, tilt: 0.2, roll: -0.2, face, hands: [[Py - 0.066, 0.5, 0.08], [Py - 0.066, 0.52, -0.08]], feet: [[Py - 0.066, -0.74, 0.07], [Py - 0.066, -0.74, -0.07]], pole: [[0.2, -1, 0.3], [0.2, -1, -0.3]] }, pos: [-0.55, Py, 0.62], yaw: 0, rz: -Math.PI / 2 };
};

// ---- em cima: levanta e usa os 5 minutos
const P_COZ: [number, number][] = [[-0.3, 0.6], [1.3, 0.65], [2.05, -0.38], [2.95, -0.38]];
const P_BANHO: [number, number][] = [[2.95, -0.38], [3.9, -0.38], [4.4, 0.05], [SHW.c, -0.35]];
const P_SAI: [number, number][] = [[SHW.c, -0.35], [SHW.c, 0.35], [8.5, 0.35], [DOOR.c, -0.42]];
const caseK = (t: number) => (t >= T_SAI ? pathAt(P_SAI, (t - T_SAI) / (T_PORTA - T_SAI)).x >= 8.45 : false);
const topAt = (t: number): Act => {
  const bl = (f: Face) => blink(f, t, 1);
  if (t < T_S1 + 0.15) {
    const a = lieBed(ringTop(t) ? FACE.irrita : FACE.sono); a.sleepZ = !ringTop(t);
    const r = bell(t, T_S1 - 0.45, T_S1 + 0.25, 0.15);
    a.pose.hands = [a.pose.hands[0], mixV(a.pose.hands[1], REACH, r)];
    return a;
  }
  if (t < T_S2) {
    const sit = sitBed(bl(FACE.boceja));
    const k = (t - T_S1 - 0.15) / (T_S2 - T_S1 - 0.15);
    if (k < 0.25) return blendA(lieBed(FACE.sono), sit, ease(k / 0.25));
    if (k < 0.7) { const s = bell(k, 0.25, 0.7, 0.12); sit.pose.hands = [mixV(sit.pose.hands[0], [0.25, 1.0, -0.05], s), mixV(sit.pose.hands[1], [-0.25, 1.0, -0.05], s)]; sit.pose.lean -= 0.15 * s; sit.pose.face = bl(mixFace(FACE.boceja, FACE.feliz, er(k, 0.5, 0.7))); return sit; }
    sit.pose.face = bl(FACE.feliz);
    return blendA(sit, standA(0.15, 0.65, 0, bl(FACE.feliz)), ease((k - 0.7) / 0.3));
  }
  const crouchA = (f: Face) => { const c = standA(-0.55, 0.55, 0.2, f, { lean: 0.45, hands: [[0.2, -0.25, 0.3], [-0.2, -0.25, 0.3]], feet: [[0.12, -0.45, 0.2], [-0.12, -0.45, 0.05]] }); c.pos = [-0.55, 0.42, 0.55]; return c; };
  const DOWN = 0.5, UP0 = T_S3 - 0.55;
  if (t < T_S2 + DOWN) {
    const k = (t - T_S2) / DOWN;
    const st = standA(0.15, 0.65, 0, bl(FACE.feliz));
    if (k < 0.5) return blendA(st, crouchA(bl(FACE.firme)), ease(k / 0.5));
    return blendA(crouchA(bl(FACE.firme)), plankA(T_S2 + DOWN), ease((k - 0.5) / 0.5));
  }
  if (t < UP0) return plankA(t);
  if (t < T_S3) {
    const k = (t - UP0) / (T_S3 - UP0);
    const up = standA(-0.3, 0.6, 0.4, bl(FACE.orgulho), { hands: [[0.24, 0.0, 0.08], [-0.24, 0.0, 0.08]] });
    if (k < 0.45) return blendA(plankA(UP0), crouchA(bl(FACE.orgulho)), ease(k / 0.45));
    return blendA(crouchA(bl(FACE.orgulho)), up, ease((k - 0.45) / 0.55));
  }
  if (t < T_OVO) return moveA(P_COZ, (t - T_S3) / (T_OVO - T_S3), bl(FACE.feliz));
  if (t < T_S4) {
    const a = standA(2.95, -0.38, lerp(Math.PI / 2, 0, er(t, T_OVO, T_OVO + 0.2)), bl(t < 6.35 ? FACE.foco : FACE.feliz));
    const crack = bell(t, 6.05, 6.4, 0.08);
    const stir = Math.sin(t * 9) * 0.04 * er(t, 6.4, 6.5);
    const toss = t > 6.55 && t < 7.15 ? Math.max(0, Math.sin((t - 6.55) / 0.32 * Math.PI * 2)) * 0.06 : 0;
    a.pose.hands = [mixV([0.1 + stir, 0.12 + toss, 0.38], [0.05, 0.32, 0.3], crack), mixV([-0.16, 0.12, 0.34], [-0.05, 0.32, 0.3], crack)];
    if (t > 6.55) a.pose.face = bl(FACE.abre);
    a.pose.lean = 0.12; a.pose.tilt = 0.25;
    return a;
  }
  if (t < T_BANHO) return moveA(P_BANHO, (t - T_S4) / (T_BANHO - T_S4), bl(FACE.feliz));
  if (t < T_SAI) {
    const open = er(t, 8.95, 9.2);
    const a = standA(SHW.c, -0.35, lerp(Math.PI * 0.75, 0, er(t, T_BANHO, T_BANHO + 0.2)), mixFace(FACE.canta, FACE.abre, open));
    const sc = Math.sin(t * 16) * 0.03 * (1 - open);
    a.pose.hands = [mixV([0.13 + sc, 0.9, 0.06], [0.5, 0.42, 0.12], open), mixV([-0.13 - sc, 0.92, 0.08], [-0.5, 0.42, 0.12], open)];
    a.pose.tilt = -0.15 + Math.sin(t * 5) * 0.08; a.pose.roll = Math.sin(t * 3) * 0.1;
    return a;
  }
  if (t < T_PORTA) { const a = moveA(P_SAI, (t - T_SAI) / (T_PORTA - T_SAI), bl(FACE.feliz)); if (caseK(t)) a.hold = "case"; return a; }
  const a = standA(DOOR.c, -0.42, lerp(Math.PI * 0.6, 0, er(t, T_PORTA, T_PORTA + 0.3)), bl(FACE.orgulho), { tilt: -0.08 });
  a.pose.hands = [[0.24, -0.02, 0.08], [-0.24, -0.02, 0.06]]; a.hold = "case";
  return a;
};
// ---- embaixo: soneca e corre
const B_COZ: [number, number][] = [[-0.05, 0.6], [3.35, 0.6]];
const B_BANHO: [number, number][] = [[3.35, 0.6], [SHW.c, 0.2]];
const B_PORTA: [number, number][] = [[SHW.c, 0.2], [8.0, 0.45], [DOOR.c, -0.42]];
const T_CORRE = 8.0, T_ROSQ = 8.9, T_PARA = 9.3, T_PASSA = 9.8, T_CHEGA = 10.6;
const MOUTH: V3 = [-0.05, 0.84, 0.24];
const botAt = (t: number): Act => {
  const bl = (f: Face) => blink(f, t, 2);
  if (t < T_S4) {
    const a = lieBed(ringBot(t) ? FACE.irrita : FACE.sono); a.sleepZ = !ringBot(t);
    const r = Math.max(bell(t, T_S1 - 0.35, T_S1 + 0.35, 0.15), bell(t, T_S3 - 0.5, T_S3 + 0.1, 0.15));
    a.pose.hands = [a.pose.hands[0], mixV(a.pose.hands[1], REACH, r)];
    return a;
  }
  if (t < T_CORRE) {
    const k = (t - T_S4) / (T_CORRE - T_S4);
    const sit = sitBed(FACE.susto);
    const jit = Math.sin(t * 40) * 0.02;
    sit.pose.hands = [[0.3 + jit, 0.8, 0.15], [-0.3 - jit, 0.85, 0.15]];
    sit.pose.lean = -0.1;
    const a = k < 0.2 ? blendA(lieBed(FACE.susto), sit, ease(k / 0.2)) : sit;
    a.blanket = 1 - er(k, 0.05, 0.25);
    if (k > 0.75) return blendA(a, moveA(B_COZ, 0, FACE.surto, true), ease((k - 0.75) / 0.25));
    return a;
  }
  if (t < T_ROSQ) return moveA(B_COZ, (t - T_CORRE) / (T_ROSQ - T_CORRE), bl(FACE.surto), true);
  if (t < T_PARA) { const a = moveA(B_BANHO, (t - T_ROSQ) / (T_PARA - T_ROSQ), bl(FACE.estresse), true); a.hold = "donut"; a.pose.hands = [a.pose.hands[0], MOUTH]; return a; }
  if (t < T_PASSA) {
    const a = standA(SHW.c, 0.2, lerp(1.2, 0, er(t, T_PARA, T_PARA + 0.15)), bl(FACE.confuso), { lean: 0.12, tilt: 0.15, roll: 0.15 });
    const sc = Math.sin(t * 22) * 0.03;
    a.pose.hands = [[0.16 + sc, 0.98, 0.0], MOUTH]; a.hold = "donut";
    return a;
  }
  if (t < T_CHEGA) { const a = moveA(B_PORTA, (t - T_PASSA) / (T_CHEGA - T_PASSA), bl(FACE.estresse), true); a.hold = "donut"; a.pose.hands = [a.pose.hands[0], MOUTH]; return a; }
  const pant = Math.sin(t * 9) * 0.03;
  const a = standA(DOOR.c, -0.42, lerp(Math.PI * 0.75, 0, er(t, T_CHEGA, T_CHEGA + 0.25)), bl(FACE.ofega), { lean: 0.32 + pant, tilt: 0.2 });
  a.pose.hands = [[0.2, 0.3 + pant, 0.3], MOUTH]; a.hold = "donut";
  a.pos = [a.pos[0], a.pos[1] - 0.04, a.pos[2]];
  return a;
};
const doorAt = (t: number, top: boolean) => er(t, top ? T_PORTA - 0.1 : T_CHEGA - 0.05, (top ? T_PORTA : T_CHEGA) + 0.35);

// ------------------------------------------------------------------ câmera
type Cam = { p: V3; l: V3; fov: number };
const camAt = (t: number, top: boolean): Cam => {
  const a = smoothAct(top ? topAt : botAt, t);
  const cx = Math.max(0, Math.min(9.25, a.pos[0] + (a.plank ? 0.5 : 0)));
  const z = er(t, (top ? T_PORTA : T_CHEGA) + 0.2, T_FLASH);
  const dr = Math.sin(t * 0.5) * 0.04;
  return { p: [cx + dr, 1.25 - 0.05 * z, 2.75 - 0.5 * z], l: [cx, 0.85, -0.1], fov: 52 };
};
const PW = 1000, PH = 530;
const setCam = (cam: THREE.PerspectiveCamera, c: Cam, asp = PW / PH) => { cam.fov = c.fov; cam.aspect = asp; cam.near = 0.05; cam.far = 80; cam.position.set(...c.p); cam.lookAt(...c.l); cam.updateMatrixWorld(); cam.updateProjectionMatrix(); };
const proj = (c: Cam, w: V3, W = PW, H = PH): [number, number] => { const cam = new THREE.PerspectiveCamera(); setCam(cam, c, W / H); const v = new THREE.Vector3(...w).project(cam); return [(v.x + 1) * W / 2, (1 - v.y) * H / 2]; };

// ------------------------------------------------------------------ texturas novas
const drawAmanhecer = (x: CanvasRenderingContext2D) => {
  const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "#2b3f7a"); g.addColorStop(0.55, "#c9708a"); g.addColorStop(1, "#f6b15a");
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const s = x.createRadialGradient(170, 210, 0, 170, 210, 90); s.addColorStop(0, "rgba(255,230,170,.95)"); s.addColorStop(1, "rgba(255,230,170,0)"); x.fillStyle = s; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9; i++) { const bw = 22 + hash(i, 4) * 18, bh = 30 + hash(i, 5) * 50, bx = i * 30 - 6; x.fillStyle = "#3a2a4a"; x.fillRect(bx, 256 - bh, bw, bh); }
  x.fillStyle = "#e9e2d4"; x.fillRect(124, 0, 8, 256); x.fillRect(0, 124, 256, 8);
};
const drawAzulejo = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#cfdde3"; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = "rgba(90,110,120,.5)"; x.lineWidth = 3;
  for (let i = 0; i <= 256; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
};
const drawRelogio = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#120606"; x.fillRect(0, 0, 128, 64);
  x.fillStyle = "#ff3b30"; x.font = "bold 44px monospace"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("6:00", 64, 34);
};
const drawRua = (x: CanvasRenderingContext2D) => {
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#141634"); g.addColorStop(0.45, "#3d2f63"); g.addColorStop(0.8, "#b8607a"); g.addColorStop(1, "#f0a35e");
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 50; i++) { x.fillStyle = `rgba(255,255,255,${0.2 + hash(i, 4) * 0.5})`; x.fillRect(hash(i, 5) * 1024, hash(i, 6) * 160, 2, 2); }
  let px = -10; let k = 0;
  while (px < 1030) {
    const w = 40 + hash(k, 1) * 60, h = 120 + hash(k, 2) * 220;
    x.fillStyle = k % 2 ? "#1a1430" : "#211a3a"; x.fillRect(px, 512 - h, w, h);
    for (let wy = 512 - h + 12; wy < 500; wy += 20) for (let wx = px + 7; wx < px + w - 8; wx += 14) {
      if (hash(wx * 0.37 + wy, k) > 0.5) { x.fillStyle = "#f2c66d"; x.globalAlpha = 0.5 + hash(wy, wx) * 0.5; x.fillRect(wx, wy, 7, 9); x.globalAlpha = 1; }
    }
    px += w + 3 + hash(k, 3) * 8; k++;
  }
};
const drawListra = (base: string, line: string) => (x: CanvasRenderingContext2D) => {
  x.fillStyle = base; x.fillRect(0, 0, 128, 128);
  x.fillStyle = line; for (let i = 0; i < 128; i += 16) x.fillRect(i, 0, 4, 128);
  for (let i = 0; i < 300; i++) { x.fillStyle = `rgba(255,255,255,${hash(i, 2) * 0.06})`; x.fillRect(hash(i, 3) * 128, hash(i, 4) * 128, 2, 1); }
};
const drawMalha = (base: string) => (x: CanvasRenderingContext2D) => {
  x.fillStyle = base; x.fillRect(0, 0, 128, 128);
  for (let j = 0; j < 128; j += 3) { x.fillStyle = j % 6 ? "rgba(255,255,255,.04)" : "rgba(0,0,0,.05)"; x.fillRect(0, j, 128, 1); }
};
const drawJeans = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#34497a"; x.fillRect(0, 0, 128, 128);
  for (let i = -128; i < 128; i += 4) { x.strokeStyle = "rgba(200,215,255,.10)"; x.lineWidth = 1.5; x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 128, 128); x.stroke(); }
  for (let i = 0; i < 200; i++) { x.fillStyle = `rgba(255,255,255,${hash(i, 5) * 0.08})`; x.fillRect(hash(i, 6) * 128, hash(i, 7) * 128, 3, 1); }
};
const drawEstampa = (x: CanvasRenderingContext2D) => {
  x.clearRect(0, 0, 64, 64); x.fillStyle = "#e8b04b"; x.beginPath(); x.moveTo(32, 8); x.lineTo(56, 52); x.lineTo(8, 52); x.closePath(); x.fill();
  x.fillStyle = "#3f9a78"; x.beginPath(); x.moveTo(32, 26); x.lineTo(44, 48); x.lineTo(20, 48); x.closePath(); x.fill();
};
const drawQuadro = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#f3e7c8"; x.fillRect(0, 0, 160, 120);
  const g = x.createLinearGradient(0, 10, 0, 110); g.addColorStop(0, "#8ec5e8"); g.addColorStop(1, "#f6d9a0"); x.fillStyle = g; x.fillRect(10, 10, 140, 100);
  x.fillStyle = "#f2b84b"; x.beginPath(); x.arc(112, 40, 12, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#4f7a5a"; x.beginPath(); x.moveTo(10, 110); x.lineTo(55, 52); x.lineTo(95, 110); x.fill();
  x.fillStyle = "#3a6048"; x.beginPath(); x.moveTo(60, 110); x.lineTo(110, 62); x.lineTo(150, 110); x.fill();
};
const drawTijolo = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#1f1a1d"; x.fillRect(0, 0, 128, 128);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { x.fillStyle = hash(r, c) > 0.5 ? "#3a2c2a" : "#33272a"; x.fillRect(c * 36 + (r % 2) * 18 + 2, r * 16 + 2, 32, 12); }
};
const drawCortina = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#8fb8c9"; x.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 16) { const g = x.createLinearGradient(i, 0, i + 16, 0); g.addColorStop(0, "rgba(0,0,0,.18)"); g.addColorStop(0.5, "rgba(255,255,255,.15)"); g.addColorStop(1, "rgba(0,0,0,.18)"); x.fillStyle = g; x.fillRect(i, 0, 16, 128); }
};
const tex = (w: number, h: number, d: (x: CanvasRenderingContext2D) => void, rx = 1, ry = 1) => { const c = document.createElement("canvas"); c.width = w; c.height = h; d(c.getContext("2d")!); const tt = new THREE.CanvasTexture(c); tt.colorSpace = THREE.SRGBColorSpace; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(rx, ry); tt.anisotropy = 8; return tt; };
const useMats = () => useMemo(() => {
  const std = (color: string, rough = 0.8, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.35 });
  return {
    wall: new THREE.MeshStandardMaterial({ color: "#6f6c74", roughness: 0.95, envMapIntensity: 0.2 }),
    slab: new THREE.MeshStandardMaterial({ color: "#b4b1b8", roughness: 0.9, envMapIntensity: 0.25 }),
    tile: new THREE.MeshStandardMaterial({ map: tex(256, 256, drawAzulejo, 4, 3), roughness: 0.3, envMapIntensity: 0.6 }),
    floor: new THREE.MeshStandardMaterial({ map: tex(256, 256, drawPisoQ, 14, 3), roughness: 0.6, envMapIntensity: 0.25 }),
    jan: new THREE.MeshBasicMaterial({ map: tex(256, 256, drawAmanhecer) }),
    relogio: new THREE.MeshBasicMaterial({ map: tex(128, 64, drawRelogio), toneMapped: false }),
    trim: std("#5a3d28", 0.7), frame: std("#e9e2d4", 0.6), pillar: std("#2a2523", 0.8),
    bed: std("#5a3c2c", 0.7), mattress: std("#e7e2d6", 0.85), sheet: std("#c9c6d8", 0.85), pillow: std("#f2eee6", 0.85), blanket: std("#8f8cc0", 0.9), rug: std("#8a3a34", 0.95),
    night: std("#5a3a22", 0.7), clock: std("#1b1c22", 0.4),
    islBase: std("#6b4a31", 0.7), islTop: std("#e9e4da", 0.35), cab: std("#d9d2c4", 0.6), fridge: std("#dfe3e8", 0.3, 0.3), steel: std("#9aa0ad", 0.3, 0.8),
    pan: std("#1c1d22", 0.35, 0.6), eggW: std("#fbfaf4", 0.4), yolk: new THREE.MeshStandardMaterial({ color: "#ffb21f", roughness: 0.3, emissive: "#ff8a00", emissiveIntensity: 0.15 }), carton: std("#c9b48a", 0.9),
    dough: std("#d29a5a", 0.6), glaze: new THREE.MeshStandardMaterial({ color: "#ff7fb0", roughness: 0.35, emissive: "#ff5f98", emissiveIntensity: 0.08 }), plate: std("#f4f1ea", 0.4),
    glass: new THREE.MeshPhysicalMaterial({ color: "#cfe8ff", roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.25, envMapIntensity: 1 }),
    water: new THREE.MeshBasicMaterial({ color: "#d8f0ff", transparent: true, opacity: 0.55 }),
    sink: std("#f4f4f2", 0.3), mirror: new THREE.MeshStandardMaterial({ color: "#a9c4d6", roughness: 0.05, metalness: 0.9 }),
    door: std("#6a4328", 0.6), knob: std("#c9a24a", 0.3, 0.9), hall: new THREE.MeshBasicMaterial({ color: "#fff1d6", toneMapped: false }),
    leather: std("#7a4a22", 0.55), plant: std("#2f7a4a", 0.8), pot: std("#b8693e", 0.8),
    skin: new THREE.MeshPhysicalMaterial({ color: "#e8b48c", roughness: 0.52, sheen: 0.6, sheenColor: new THREE.Color("#ffcfb0"), clearcoat: 0.15, envMapIntensity: 0.45 }),
    hair: new THREE.MeshPhysicalMaterial({ color: "#2e1c12", roughness: 0.45, sheen: 1, sheenColor: new THREE.Color("#8a5a3a"), envMapIntensity: 0.5 }),
    stW: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
    stG: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
    stOut: new THREE.MeshBasicMaterial({ color: "#0a0a0c", side: THREE.BackSide }),
    stGr: new THREE.MeshBasicMaterial({ color: "#9b9b9e" }),
    pijTop: new THREE.MeshPhysicalMaterial({ map: tex(128, 128, drawListra("#b9d0f2", "#6f8fd0"), 1, 1), roughness: 0.8, sheen: 0.6, sheenColor: new THREE.Color("#dbe8ff"), envMapIntensity: 0.4 }),
    pijBot: new THREE.MeshPhysicalMaterial({ map: tex(128, 128, drawListra("#5a78c0", "#3d5598"), 1, 2), roughness: 0.85, sheen: 0.5, sheenColor: new THREE.Color("#a8bce8"), envMapIntensity: 0.4 }),
    pijDet: new THREE.MeshStandardMaterial({ color: "#2e4a8e", roughness: 0.7 }),
    botao: new THREE.MeshStandardMaterial({ color: "#f4f1ea", roughness: 0.3 }),
    tee: new THREE.MeshPhysicalMaterial({ map: tex(128, 128, drawMalha("#3f9a78")), roughness: 0.75, sheen: 0.6, sheenColor: new THREE.Color("#a8e8c8"), envMapIntensity: 0.4 }),
    teeDet: new THREE.MeshStandardMaterial({ color: "#2f7a5e", roughness: 0.7 }),
    estampa: new THREE.MeshBasicMaterial({ map: tex(64, 64, drawEstampa), transparent: true }),
    jeans: new THREE.MeshStandardMaterial({ map: tex(128, 128, drawJeans, 1, 2), roughness: 0.85 }),
    jeansDet: new THREE.MeshStandardMaterial({ color: "#5a70a8", roughness: 0.85 }),
    cinto: new THREE.MeshStandardMaterial({ color: "#5a3a22", roughness: 0.5 }), fivela: new THREE.MeshStandardMaterial({ color: "#c9a24a", roughness: 0.3, metalness: 0.9 }),
    tenis: new THREE.MeshStandardMaterial({ color: "#f4f2ee", roughness: 0.5 }), sola: new THREE.MeshStandardMaterial({ color: "#2a2c34", roughness: 0.7 }), cadarco: new THREE.MeshStandardMaterial({ color: "#3f9a78", roughness: 0.6 }),
    towel: new THREE.MeshStandardMaterial({ map: tex(128, 128, drawMalha("#f2efe6"), 2, 1), roughness: 0.95 }), towelDet: new THREE.MeshStandardMaterial({ color: "#d9d2c0", roughness: 0.95 }),
    hairWet: new THREE.MeshPhysicalMaterial({ color: "#1e120a", roughness: 0.2, clearcoat: 1, envMapIntensity: 0.8 }),
    quadro: new THREE.MeshStandardMaterial({ map: tex(160, 120, drawQuadro), roughness: 0.6 }),
    tijolo: new THREE.MeshStandardMaterial({ map: tex(128, 128, drawTijolo, 1, 6), roughness: 0.9 }),
    cortina: new THREE.MeshStandardMaterial({ map: tex(128, 128, drawCortina, 2, 1), roughness: 0.7, side: THREE.DoubleSide }),
    cone: new THREE.MeshBasicMaterial({ color: "#ffe2b0", transparent: true, opacity: 0.035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    bulbo: new THREE.MeshBasicMaterial({ color: "#fff1d0", toneMapped: false }), bulboOff: new THREE.MeshStandardMaterial({ color: "#555a66", roughness: 0.4 }),
    cupula: new THREE.MeshStandardMaterial({ color: "#2a2c34", roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide }),
    livros: ["#b8312f", "#2e6da4", "#2f8f5a", "#c98a2b", "#6b3fa0"].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 })),
    chinelo: new THREE.MeshStandardMaterial({ color: "#3f5fa8", roughness: 0.8 }), fruta: new THREE.MeshStandardMaterial({ color: "#e0662a", roughness: 0.5 }), banana: new THREE.MeshStandardMaterial({ color: "#f2c94c", roughness: 0.5 }),
    mochila: new THREE.MeshStandardMaterial({ color: "#2b2e38", roughness: 0.6 }),
    sky: new THREE.MeshBasicMaterial({ map: tex(1024, 512, drawRua), toneMapped: false }),
    road: std("#1d1c26", 0.9), side: std("#4a4558", 0.85), rail: std("#2a2838", 0.5, 0.6),
    lampG: new THREE.MeshBasicMaterial({ color: "#ffd38a", toneMapped: false }),
  };
}, []);

// boneco no formato da referência: cabeça grande (redonda), tronco fino, braços e pernas longos e finos.
// Roupas detalhadas: pijama listrado com gola e botões, toalha, camiseta com gola + jeans com cinto + tênis.
type Look = { kind: "pijama" | "banho" | "rua"; top: THREE.Material; legs: THREE.Material; shoes: THREE.Material | null };
const StickFig: React.FC<{ p: Pose; pos: V3; yaw: number; rz?: number; skin: THREE.Material; hair: THREE.Material; M: any; G: any; X: any; blush?: THREE.Material; look: Look }> = ({ p, pos, yaw, rz = 0, skin, hair, M, G, X, blush, look }) => {
  const cl = Math.cos(p.lean), sl = Math.sin(p.lean);
  const at = (h: number) => new THREE.Vector3(0, h * cl, h * sl);
  const N = at(0.6);
  const Hp = new THREE.Vector3(0, 0, 0);
  const banho = look.kind === "banho";
  const parts: React.ReactNode[] = [];
  [0, 1].forEach((i) => {
    const sx = i === 0 ? 1 : -1;
    const S = N.clone().add(new THREE.Vector3(sx * 0.06, -0.05 * cl, -0.05 * sl));
    const a = ik(S, vec(p.hands[i]), UA, FA, p.pole ? vec(p.pole[i]) : new THREE.Vector3(sx * 0.7, -1, -0.5));
    const mid = S.clone().lerp(a.E, look.kind === "pijama" ? 1 : 0.5);
    if (banho) parts.push(<Bone key={`u${i}`} a={S} b={a.E} r={0.024} mat={skin} G={G} />);
    else {
      parts.push(<Bone key={`u${i}`} a={S} b={mid} r={0.036} mat={look.top} G={G} />);
      parts.push(<Bone key={`hem${i}`} a={mid.clone().lerp(S, 0.06)} b={mid} r={0.039} mat={look.kind === "pijama" ? X.pijDet : X.teeDet} G={G} />);
      if (look.kind !== "pijama") parts.push(<Bone key={`u2${i}`} a={mid} b={a.E} r={0.024} mat={skin} G={G} />);
    }
    const longSleeve = look.kind === "pijama";
    parts.push(<mesh key={`e${i}`} geometry={G.ball} material={longSleeve ? look.top : skin} position={a.E} scale={longSleeve ? [0.035, 0.035, 0.035] : [0.025, 0.025, 0.025]} />);
    parts.push(<Bone key={`f${i}`} a={a.E} b={longSleeve ? a.E.clone().lerp(a.T, 0.85) : a.T} r={longSleeve ? 0.032 : 0.023} mat={longSleeve ? look.top : skin} G={G} />);
    if (longSleeve) { parts.push(<Bone key={`fc${i}`} a={a.E.clone().lerp(a.T, 0.78)} b={a.E.clone().lerp(a.T, 0.86)} r={0.035} mat={X.pijDet} G={G} />); parts.push(<Bone key={`fw${i}`} a={a.E.clone().lerp(a.T, 0.85)} b={a.T} r={0.022} mat={skin} G={G} />); }
    parts.push(<mesh key={`h${i}`} geometry={G.ball} material={skin} position={a.T} scale={[0.04, 0.04, 0.04]} />);
    const Hj = new THREE.Vector3(sx * 0.045, 0.0, 0);
    const l = ik(Hj, vec(p.feet[i]), TH, SH, new THREE.Vector3(sx * 0.15, 0.2, 1));
    if (banho) {
      parts.push(<Bone key={`t${i}`} a={Hj} b={l.E} r={0.03} mat={skin} G={G} />);
      parts.push(<Bone key={`s${i}`} a={l.E} b={l.T} r={0.026} mat={skin} G={G} />);
    } else {
      parts.push(<Bone key={`t${i}`} a={Hj} b={l.E} r={0.04} mat={look.legs} G={G} />);
      parts.push(<mesh key={`k${i}`} geometry={G.ball} material={look.legs} position={l.E} scale={[0.038, 0.038, 0.038]} />);
      const cuff = l.T.clone().lerp(l.E, 0.1);
      parts.push(<Bone key={`s${i}`} a={l.E} b={cuff} r={0.037} mat={look.legs} G={G} />);
      parts.push(<Bone key={`c${i}`} a={cuff} b={cuff.clone().lerp(l.E, 0.06)} r={0.041} mat={look.kind === "pijama" ? X.pijDet : X.jeansDet} G={G} />);
    }
    const F = new THREE.Vector3(l.T.x, l.T.y - 0.022, l.T.z + 0.045);
    if (look.shoes) {
      parts.push(<mesh key={`p${i}`} geometry={G.ball} material={look.shoes} position={F} scale={[0.05, 0.036, 0.1]} />);
      parts.push(<mesh key={`sole${i}`} geometry={G.ball} material={X.sola} position={[F.x, F.y - 0.018, F.z]} scale={[0.053, 0.016, 0.104]} />);
      parts.push(<mesh key={`lace${i}`} geometry={G.ball} material={X.cadarco} position={[F.x, F.y + 0.022, F.z + 0.03]} scale={[0.022, 0.01, 0.04]} />);
    } else parts.push(<mesh key={`p${i}`} geometry={G.ball} material={skin} position={F} scale={[0.034, 0.024, 0.075]} />);
  });
  // tronco fino (formato da referência) com a roupa por cima
  const chest = (h: number, z: number): V3 => [0, h * cl - z * sl * 0, h * sl + z];
  return (
    <group position={pos} rotation={[0, yaw, rz]}>
      <Bone a={at(-0.03)} b={N} r={0.062} mat={banho ? skin : look.top} G={G} />
      {banho && <mesh geometry={G.cyl} material={X.towel} position={[0, -0.02, 0]} scale={[0.085, 0.2, 0.08]} />}
      {banho && <mesh geometry={G.ball} material={X.towelDet} position={[0.05, 0.07, 0.07]} scale={[0.03, 0.025, 0.02]} />}
      {!banho && <mesh geometry={G.ball} material={look.legs} position={[0, -0.02, 0]} scale={[0.072, 0.06, 0.066]} />}
      {look.kind === "rua" && <><Bone a={at(-0.005)} b={at(0.025)} r={0.066} mat={X.cinto} G={G} /><mesh geometry={G.box} material={X.fivela} position={chest(0.01, 0.066)} scale={[0.03, 0.024, 0.008]} /></>}
      {look.kind === "rua" && <mesh geometry={G.torus} material={X.teeDet} position={at(0.59)} rotation-x={Math.PI / 2 - p.lean} scale={[0.36, 0.36, 0.28]} />}
      {look.kind === "rua" && <mesh geometry={G.plane} material={X.estampa} position={chest(0.42, 0.063)} rotation-x={-p.lean} scale={[0.07, 0.07, 1]} />}
      {look.kind === "pijama" && <>
        {[1, -1].map((k) => <mesh key={k} geometry={G.box} material={X.pijDet} position={[k * 0.028, 0.59 * cl, 0.59 * sl + 0.05]} rotation={[-p.lean, 0, k * 0.7]} scale={[0.06, 0.012, 0.03]} />)}
        {[0.5, 0.38, 0.26, 0.14].map((h) => <mesh key={h} geometry={G.ball} material={X.botao} position={chest(h, 0.062)} scale={[0.009, 0.009, 0.005]} />)}
        <mesh geometry={G.box} material={X.pijDet} position={chest(0.08, 0.06)} rotation-x={-p.lean} scale={[0.045, 0.04, 0.006]} />
      </>}
      <Bone a={N} b={at(0.7)} r={0.022} mat={skin} G={G} />
      {parts}
      <group position={at(0.88)} rotation={[p.tilt, p.turn, p.roll, "YXZ"]} scale={1.12}>
        <mesh geometry={G.head} material={skin} />
        <FaceMesh f={p.face} M={M} G={G} blush={blush} />
        <mesh geometry={G.hairCap} material={banho ? X.hairWet : hair} rotation-x={-0.5} />
        <mesh geometry={G.ball} material={banho ? X.hairWet : hair} position={[0.03, 0.15, 0.1]} rotation={[0.5, 0, -0.35]} scale={[0.15, 0.06, 0.09]} />
        <mesh geometry={G.ball} material={banho ? X.hairWet : hair} position={[-0.07, 0.14, 0.09]} rotation={[0.5, 0, 0.5]} scale={[0.1, 0.05, 0.08]} />
        {[1, -1].map((k) => <mesh key={k} geometry={G.ball} material={hair} position={[k * 0.185, 0.02, -0.04]} scale={[0.035, 0.09, 0.07]} />)}
        {[1, -1].map((k) => <mesh key={`e${k}`} geometry={G.ball} material={skin} position={[k * 0.2, -0.01, -0.01]} scale={[0.03, 0.05, 0.04]} />)}
      </group>
    </group>
  );
};

// boneco palito 3D: traço branco grosso com contorno preto, cabeça redonda lisa
const TBone: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; X: any; G: any; m: THREE.Material }> = ({ a, b, r, X, G, m }) => (<>
  <Bone a={a} b={b} r={r + 0.018} mat={X.stOut} G={G} />
  <Bone a={a} b={b} r={r} mat={m} G={G} />
</>);
const TBall: React.FC<{ p: THREE.Vector3 | V3; r: number; X: any; G: any; m: THREE.Material }> = ({ p, r, X, G, m }) => (<>
  <mesh geometry={G.ball} material={X.stOut} position={p} scale={[r + 0.018, r + 0.018, r + 0.018]} />
  <mesh geometry={G.ball} material={m} position={p} scale={[r, r, r]} />
</>);
const TOval: React.FC<{ p: V3 | THREE.Vector3; s: V3; rx: number; X: any; G: any; m: THREE.Material; o?: number }> = ({ p, s, rx, X, G, m, o = 0.018 }) => (
  <group position={p} rotation-x={rx}>
    <mesh geometry={G.ball} material={X.stOut} scale={[s[0] + o, s[1] + o, s[2] + o]} />
    <mesh geometry={G.ball} material={m} scale={s} />
  </group>
);
// corpo copiado do vídeo: cápsulas lisas de cor chapada (sem sombra), tronco um pouco mais grosso que braços e pernas,
// cabeça redonda encostada no tronco (sem pescoço), braços longos sem mão, pé em "L" curto, contorno preto fino só na silhueta
const OPEN_CYL = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);
const LINE = 0.016;
const Cap: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; X: any; G: any; m: THREE.Material }> = ({ a, b, r, X, G, m }) => {
  const d = b.clone().sub(a); const L = Math.max(d.length(), 1e-4);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const c = a.clone().add(b).multiplyScalar(0.5);
  return (<>
    <mesh geometry={OPEN_CYL} material={X.stOut} position={c} quaternion={q} scale={[r + LINE, L, r + LINE]} />
    <mesh geometry={G.ball} material={X.stOut} position={a} scale={[r + LINE, r + LINE, r + LINE]} />
    <mesh geometry={G.ball} material={X.stOut} position={b} scale={[r + LINE, r + LINE, r + LINE]} />
    <mesh geometry={G.cyl} material={m} position={c} quaternion={q} scale={[r, L, r]} />
    <mesh geometry={G.ball} material={m} position={a} scale={[r, r, r]} />
    <mesh geometry={G.ball} material={m} position={b} scale={[r, r, r]} />
  </>);
};
const ToonStick: React.FC<{ p: Pose; pos: V3; yaw: number; rz?: number; G: any; X: any; m: THREE.Material; M: any; blush?: THREE.Material }> = ({ p, pos, yaw, rz = 0, G, X, m, M, blush }) => {
  const cl = Math.cos(p.lean), sl = Math.sin(p.lean);
  const at = (h: number) => new THREE.Vector3(0, h * cl, h * sl);
  const RL = 0.05, RT = 0.066, HR = 0.142;
  const Hp = at(0.02), Top = at(0.58);
  const parts: React.ReactNode[] = [];
  [0, 1].forEach((i) => {
    const sx = i === 0 ? 1 : -1;
    const S = at(0.54).add(new THREE.Vector3(sx * 0.012, 0, 0));
    const a = ik(S, vec(p.hands[i]), UA, FA, p.pole ? vec(p.pole[i]) : new THREE.Vector3(sx * 0.7, -1, -0.5));
    parts.push(<Cap key={`ua${i}`} a={S} b={a.E} r={RL} X={X} G={G} m={m} />);
    parts.push(<Cap key={`fa${i}`} a={a.E} b={a.T} r={RL} X={X} G={G} m={m} />);
    const Hj = new THREE.Vector3(sx * 0.03, 0, 0);
    const l = ik(Hj, vec(p.feet[i]), TH, SH, new THREE.Vector3(sx * 0.15, 0.2, 1));
    parts.push(<Cap key={`th${i}`} a={Hj} b={l.E} r={RL} X={X} G={G} m={m} />);
    parts.push(<Cap key={`sh${i}`} a={l.E} b={l.T} r={RL} X={X} G={G} m={m} />);
    parts.push(<Cap key={`ft${i}`} a={l.T} b={new THREE.Vector3(l.T.x, l.T.y - 0.004, l.T.z + 0.085)} r={RL} X={X} G={G} m={m} />);
  });
  return (
    <group position={pos} rotation={[0, yaw, rz]}>
      <Cap a={Hp} b={Top} r={RT} X={X} G={G} m={m} />
      {parts}
      <group position={at(0.58 + RT + HR + 0.04)} rotation={[p.tilt, p.turn, p.roll, "YXZ"]}>
        <mesh geometry={G.ball} material={X.stOut} scale={[HR + LINE, HR + LINE, HR + LINE]} />
        <mesh geometry={G.ball} material={m} scale={[HR, HR, HR]} />
        <group scale={HR / 0.2}><FaceMesh f={p.face} M={M} G={G} blush={blush} /></group>
      </group>
    </group>
  );
};

// itens na mão
const CUP_W = new THREE.MeshLambertMaterial({ color: "#f3efe8", emissive: "#6a665e" });
const CUP_SL = new THREE.MeshLambertMaterial({ color: "#8a5a36", emissive: "#3a2414" });
const CUP_LID = new THREE.MeshLambertMaterial({ color: "#2a2a2e", emissive: "#111114" });
const CUP_OUT = new THREE.MeshBasicMaterial({ color: "#0a0a0c", side: THREE.BackSide });
const Item: React.FC<{ K: Kit; X: any; a: Act; t: number }> = ({ K, X, a, t }) => {
  if (!a.hold || a.plank) return null;
  const hi = a.hold === "case" ? 0 : 1;
  if (a.hold === "cafe") { const hc = toW(a, a.pose.hands[1]); return (
    <group position={hc} rotation-y={a.yaw} scale={1.3}>
      <mesh geometry={K.G.cyl} material={CUP_OUT} position={[0, 0.06, 0.03]} scale={[0.058, 0.16, 0.058]} />
      <mesh geometry={K.G.cyl} material={CUP_W} position={[0, 0.06, 0.03]} scale={[0.048, 0.15, 0.048]} />
      <mesh geometry={K.G.cyl} material={CUP_SL} position={[0, 0.05, 0.03]} scale={[0.05, 0.06, 0.05]} />
      <mesh geometry={K.G.cyl} material={CUP_OUT} position={[0, 0.145, 0.03]} scale={[0.06, 0.025, 0.06]} />
      <mesh geometry={K.G.cyl} material={CUP_LID} position={[0, 0.145, 0.03]} scale={[0.052, 0.02, 0.052]} />
    </group>
  ); }
  if (a.hold === "donut") { const hd = toW(a, [0, 0.84, 0.13]); return (
    <group position={hd} rotation={[0.2, a.yaw, 0, "YXZ"]}>
      <mesh geometry={K.G.torus} material={X.dough} scale={[0.45, 0.45, 0.6]} />
      <mesh geometry={K.G.torus} material={X.glaze} position={[0, 0, 0.012]} scale={[0.45, 0.45, 0.4]} />
    </group>
  ); }
  const h = toW(a, a.pose.hands[hi]);
  if (a.hold === "case") return (
    <group position={h} rotation-y={a.yaw}>
      <Box K={K} p={[0, -0.15, 0]} s={[0.06, 0.2, 0.28]} m={X.leather} round />
      <Box K={K} p={[0, -0.03, 0]} s={[0.015, 0.03, 0.08]} m={X.leather} />
    </group>
  );
  return (
    <group position={[h[0], h[1] + 0.02, h[2]]} rotation={[Math.PI / 2 - 0.4, a.yaw, 0, "YXZ"]}>
      <mesh geometry={K.G.torus} material={X.dough} scale={[0.6, 0.6, 0.6]} />
      <mesh geometry={K.G.torus} material={X.glaze} position={[0, 0, 0.012]} scale={[0.6, 0.6, 0.4]} />
    </group>
  );
};
// roupa conforme o momento: pijama na cama, toalha no banho, camiseta + jeans + tênis + mochila para sair
type Veste = "pijama" | "banho" | "rua";
const vesteAt = (t: number, top: boolean): Veste => (!top ? "pijama" : t < T_BANHO ? "pijama" : t < T_SAI ? "banho" : "rua");
const lookOf = (X: any, v: Veste): Look => v === "pijama" ? { kind: "pijama", top: X.pijTop, legs: X.pijBot, shoes: null }
  : v === "banho" ? { kind: "banho", top: X.skin, legs: X.towel, shoes: null }
  : { kind: "rua", top: X.tee, legs: X.jeans, shoes: X.tenis };
const FigA: React.FC<{ K: Kit; X: any; a: Act; v: Veste }> = ({ K, X, a, v }) => {
  const props = { skin: X.skin, hair: X.hair, M: K.M, G: K.G, X, blush: K.M.blush, look: lookOf(X, v) };
  const sh = !a.plank && a.rz === 0 && a.pos[1] < STAND_HIP + 0.1 ? <Shadow K={K} x={a.pos[0]} z={a.pos[2] + 0.02} w={0.55} y={0.006} /> : null;
  void props;
  const m = v === "pijama" && X.cinzaMode ? X.stG : (X.__bot ? X.stG : X.stW);
  return <>{sh}<ToonStick p={a.pose} pos={a.pos} yaw={a.yaw} rz={a.rz} G={K.G} X={X} m={m} M={K.M} blush={K.M.blush} /></>;
};

// ------------------------------------------------------------------ casa 3D (uma por painel)
const Casa: React.FC<{ t: number; top: boolean }> = ({ t, top }) => {
  const { camera } = useThree();
  const K = useKit(); const { G } = K;
  const X0 = useMats();
  const X = useMemo(() => ({ ...X0, __bot: !top }), [X0, top]);
  const c = camAt(t, top);
  setCam(camera as THREE.PerspectiveCamera, c);
  const a = smoothAct(top ? topAt : botAt, t);
  const door = doorAt(t, top);
  const ring = top ? ringTop(t) : ringBot(t);
  const egg = top ? er(t, 6.3, 6.5) : 0;
  const donutGone = !top && t >= T_ROSQ;
  const water = top && t > T_BANHO - 0.1 && t < T_SAI - 0.05;
  const tFly = top ? T_S1 + 0.05 : T_S4 + 0.02;
  const fk = er(t, tFly, tFly + 0.45);
  const B0: V3 = [-0.72, BED.L + 0.19, -0.06];
  const B1: V3 = top ? [-1.05, BED.L + 0.08, -0.1] : [-1.75, 0.12, 0.35];
  const bPos: V3 = [lerp(B0[0], B1[0], fk), lerp(B0[1], B1[1], fk) + Math.sin(fk * Math.PI) * 0.7, lerp(B0[2], B1[2], fk)];
  const bRot: V3 = top ? [0, 0, Math.sin(fk * Math.PI) * 1.2] : [fk * 0.3, 0, fk * 1.25];
  const bScale: V3 = fk < 1 ? [lerp(1.3, top ? 0.5 : 0.9, fk), lerp(0.42, top ? 0.16 : 0.2, fk), 0.8] : (top ? [0.5, 0.16, 0.8] : [0.9, 0.2, 0.7]);
  return (
    <>
      {top ? <>
        <ambientLight intensity={0.32} color="#ffe9d6" />
        <directionalLight position={[-3, 4, 4]} intensity={0.4} color="#ffe2c0" />
        {ROOMS.map((x) => <pointLight key={x} position={[x, 2.15, 0.3]} intensity={1.3} distance={3.6} decay={1.5} color="#ffd9a8" />)}
        <pointLight position={[-0.4, 1.4, 0.2]} intensity={1.2} distance={3} decay={1.3} color="#ffb070" />
      </> : <>
        <ambientLight intensity={0.28} color="#5a6cb0" />
        <directionalLight position={[-3, 4, 4]} intensity={0.18} color="#8fa2e8" />
        {ROOMS.map((x) => <pointLight key={x} position={[x, 2.0, 1.2]} intensity={0.45} distance={4} decay={1.4} color="#6f86d8" />)}
        <pointLight position={[ALARM[0], ALARM[1] + 0.05, ALARM[2] + 0.15]} intensity={0.5} distance={0.9} decay={1.5} color="#ff3b30" />
      </>}
      <pointLight position={[DOOR.c, 1.2, -0.2]} intensity={3 * door} distance={3.2} decay={1.2} color="#ffe2b0" />
      {/* paredes, chão e divisórias */}
      <Box K={K} p={[(-2.2 + DOOR.x0) / 2, 1.6, -0.65]} s={[DOOR.x0 + 2.2, 3.4, 0.1]} m={X.wall} />
      <Box K={K} p={[(DOOR.x1 + 11.5) / 2, 1.6, -0.65]} s={[11.5 - DOOR.x1, 3.4, 0.1]} m={X.wall} />
      <Box K={K} p={[DOOR.c, 2.6, -0.65]} s={[DOOR.x1 - DOOR.x0, 1.4, 0.1]} m={X.wall} />
      <mesh geometry={G.plane} material={X.tile} position={[6.0, 1.3, -0.594]} scale={[2.8, 2.6, 1]} />
      <mesh geometry={G.plane} material={X.floor} position={[4.6, 0, 1.0]} rotation-x={-Math.PI / 2} scale={[14, 3.3, 1]} />
      <Box K={K} p={[4.6, 0.05, -0.59]} s={[14, 0.1, 0.03]} m={X.trim} />
      {PILLARS.map((x) => <group key={x}>
        <Box K={K} p={[x, 1.6, -0.38]} s={[0.12, 3.4, 0.56]} m={X.slab} />
        <Box K={K} p={[x, 2.45, 0.45]} s={[0.12, 1.4, 1.1]} m={X.slab} />
      </group>)}
      {[-1.6, 10.7].map((x) => <Box key={x} K={K} p={[x, 1.6, 0.4]} s={[0.12, 3.4, 2.2]} m={X.slab} />)}
      {ROOMS.map((x) => <group key={`l${x}`} position={[x, 0, 0.1]}>
        <Box K={K} p={[0, 2.28, 0]} s={[0.3, 0.04, 0.16]} m={X.cupula} />
        <Box K={K} p={[0, 2.255, 0]} s={[0.26, 0.012, 0.12]} m={top ? X.bulbo : X.bulboOff} />
      </group>)}
      {/* quarto */}
      <Box K={K} p={[-0.3, 1.55, -0.6]} s={[0.9, 0.82, 0.06]} m={X.frame} />
      <mesh geometry={G.plane} material={X.jan} position={[-0.3, 1.55, -0.565]} scale={[0.8, 0.72, 1]} />
      <Box K={K} p={[(BED.x0 + BED.x1) / 2, BED.L - 0.24, -0.1]} s={[BED.x1 - BED.x0, 0.3, 0.95]} m={X.bed} />
      <Box K={K} p={[(BED.x0 + BED.x1) / 2, BED.L - 0.06, -0.1]} s={[BED.x1 - BED.x0 - 0.05, 0.12, 0.9]} m={X.mattress} round />
      <Box K={K} p={[(BED.x0 + BED.x1) / 2 - 0.25, BED.L + 0.005, -0.1]} s={[BED.x1 - BED.x0 - 0.6, 0.02, 0.92]} m={X.sheet} />
      <Box K={K} p={[BED.x1 - 0.02, BED.L - 0.05, -0.1]} s={[0.06, 0.4, 0.95]} m={X.bed} />
      <Box K={K} p={[0.22, BED.L + 0.06, -0.14]} s={[0.3, 0.12, 0.56]} m={X.pillow} round />
      <group position={bPos} rotation={bRot}><Box K={K} p={[0, 0, 0]} s={bScale} m={X.blanket} round /></group>
      <Box K={K} p={[0.82, 0.27, -0.32]} s={[0.34, 0.54, 0.36]} m={X.night} />
      <group position={ALARM} rotation-z={ring ? Math.sin(t * 60) * 0.12 : 0}>
        <Box K={K} p={[0, 0.06, 0]} s={[0.2, 0.12, 0.1]} m={X.clock} round />
        <mesh geometry={G.plane} material={X.relogio} position={[0, 0.06, 0.052]} scale={[0.16, 0.08, 1]} />
      </group>
      {/* cozinha */}
      {[2.0, 2.55, 3.1, 3.65].map((x) => <Box key={x} K={K} p={[x, 1.9, -0.45]} s={[0.52, 0.55, 0.32]} m={X.cab} />)}
      <Box K={K} p={[4.05, 0.95, -0.35]} s={[0.6, 1.9, 0.55]} m={X.fridge} round />
      <Box K={K} p={[3.82, 1.2, -0.06]} s={[0.03, 0.4, 0.03]} m={X.steel} />
      <Box K={K} p={[(ISL.x0 + ISL.x1) / 2, ISL.h / 2 - 0.03, ISL.z]} s={[ISL.x1 - ISL.x0, ISL.h - 0.06, ISL.d]} m={X.islBase} />
      <Box K={K} p={[(ISL.x0 + ISL.x1) / 2, ISL.h - 0.015, ISL.z]} s={[ISL.x1 - ISL.x0 + 0.06, 0.04, ISL.d + 0.06]} m={X.islTop} />
      <group position={PAN}>
        <mesh geometry={G.cyl} material={X.pan} position={[0, 0.02, 0]} scale={[0.15, 0.04, 0.15]} />
        <Box K={K} p={[-0.25, 0.03, 0]} s={[0.22, 0.02, 0.04]} m={X.pan} />
        {egg > 0 && [0, 1].map((e) => { const ph = clamp01((t - 6.55 - e * 0.12) / 0.32) % 1; const flips = t > 6.55 && t < 7.15 ? ((t - 6.55 - e * 0.12) / 0.32) : 0; const fy = flips > 0 && flips < 1.7 ? Math.abs(Math.sin(flips * Math.PI)) * 0.32 : 0; void ph; return <group key={e} position={[e ? 0.05 : -0.05, fy, e ? 0.02 : -0.02]} rotation-x={flips > 0 && flips < 1.7 ? flips * Math.PI * 2 : 0} scale={[egg, egg, egg]}>
          <mesh geometry={G.ball} material={X.eggW} position={[0, 0.045, 0]} scale={[0.07, 0.01, 0.065]} />
          <mesh geometry={G.ball} material={X.yolk} position={[0.005, 0.054, 0]} scale={[0.026, 0.018, 0.026]} />
        </group>; })}
      </group>
      <Box K={K} p={[2.6, ISL.h + 0.03, 0.22]} s={[0.24, 0.05, 0.14]} m={X.carton} />
      {[0, 1, 2].map((i) => <mesh key={i} geometry={G.ball} material={X.eggW} position={[2.52 + i * 0.08, ISL.h + 0.08, 0.22]} scale={[0.028, 0.036, 0.028]} />)}
      <mesh geometry={G.cyl} material={X.plate} position={[DONUT[0], DONUT[1], DONUT[2]]} scale={[0.12, 0.01, 0.12]} />
      {!donutGone && <group position={[DONUT[0], DONUT[1] + 0.03, DONUT[2]]} rotation-x={-Math.PI / 2}>
        <mesh geometry={K.G.torus} material={X.dough} scale={[0.6, 0.6, 0.6]} />
        <mesh geometry={K.G.torus} material={X.glaze} position={[0, 0, 0.012]} scale={[0.6, 0.6, 0.4]} />
      </group>}
      {/* banheiro */}
      <Box K={K} p={[SHW.x0, 1.05, -0.33]} s={[0.02, 2.1, 0.6]} m={X.glass} />
      <Box K={K} p={[SHW.c, 0.02, -0.33]} s={[0.9, 0.04, 0.6]} m={X.sink} />
      <Box K={K} p={[SHW.c + 0.2, 1.6, -0.56]} s={[0.03, 0.9, 0.03]} m={X.steel} />
      <group position={[SHW.c, 2.05, -0.42]}>
        <Box K={K} p={[0.1, 0, -0.08]} s={[0.24, 0.03, 0.03]} m={X.steel} />
        <mesh geometry={G.cyl} material={X.steel} scale={[0.08, 0.03, 0.08]} />
      </group>
      {water && Array.from({ length: 34 }).map((_, i) => { const ph = (t * 2.6 + hash(i, 1)) % 1; return <mesh key={i} geometry={G.box} material={X.water} position={[SHW.c + (hash(i, 2) - 0.5) * 0.4, 2.0 - ph * 2.0, -0.42 + (hash(i, 3) - 0.3) * 0.45]} scale={[0.008, 0.12, 0.008]} />; })}
      <Box K={K} p={[7.0, 0.42, -0.45]} s={[0.14, 0.84, 0.14]} m={X.sink} />
      <Box K={K} p={[7.0, 0.86, -0.42]} s={[0.5, 0.08, 0.34]} m={X.sink} round />
      <Box K={K} p={[7.0, 1.45, -0.59]} s={[0.46, 0.6, 0.02]} m={X.mirror} />
      {/* entrada */}
      <mesh geometry={G.plane} material={X.hall} position={[DOOR.c, 1.0, -1.8]} scale={[0.9, 2.2, 1]} />
      {[DOOR.x0 - 0.03, DOOR.x1 + 0.03].map((x) => <Box key={x} K={K} p={[x, 0.97, -0.6]} s={[0.06, 1.95, 0.1]} m={X.trim} />)}
      <Box K={K} p={[DOOR.c, 1.93, -0.6]} s={[DOOR.x1 - DOOR.x0 + 0.12, 0.06, 0.1]} m={X.trim} />
      <group position={[DOOR.x1, 0, -0.64]} rotation-y={-door * 1.7}>
        <Box K={K} p={[-(DOOR.x1 - DOOR.x0) / 2, 0.95, 0]} s={[DOOR.x1 - DOOR.x0, 1.9, 0.05]} m={X.door} />
        <mesh geometry={G.ball} material={X.knob} position={[-(DOOR.x1 - DOOR.x0) + 0.07, 0.95, 0.04]} scale={[0.025, 0.025, 0.025]} />
      </group>
      <Box K={K} p={[HOOK[0], HOOK[1] + 0.3, -0.58]} s={[0.4, 0.04, 0.05]} m={X.trim} />
      {top && !caseK(t) && t < T_PORTA && <group position={HOOK}>
        <Box K={K} p={[0, -0.16, 0.02]} s={[0.28, 0.2, 0.06]} m={X.leather} round />
        <Box K={K} p={[0, -0.04, 0.02]} s={[0.08, 0.03, 0.015]} m={X.leather} />
      </group>}
      <mesh geometry={G.plane} material={X.rug} position={[DOOR.c, 0.004, 0.1]} rotation-x={-Math.PI / 2} scale={[0.9, 0.6, 1]} />
      {/* boneco */}
      <FigA K={K} X={X} a={a} v={vesteAt(t, top)} />
      <Item K={K} X={X} a={a} t={t} />
    </>
  );
};

// ------------------------------------------------------------------ painel com HUD
const BAR = "BarlowPP";
const Painel: React.FC<{ t: number; top: boolean; y: number }> = ({ t, top, y }) => {
  const c = camAt(t, top);
  const a = smoothAct(top ? topAt : botAt, t);
  const lab = labAt(top ? LAB_TOP : LAB_BOT, t);
  const labIn = er(t, lab.t0, lab.t0 + 0.2);
  const ring = top ? ringTop(t) : ringBot(t);
  const [ax, ay] = proj(c, [ALARM[0], ALARM[1] + 0.1, ALARM[2]]);
  const head = a.plank ? null : proj(c, toW(a, [0, 1.02, 0]));
  const zz = a.sleepZ ? proj(c, toW(a, [0, 0.95, 0])) : null;
  const shock = !top && t > T_S4 && t < T_CORRE + 0.2 ? bell(t, T_S4, T_CORRE + 0.2, 0.1) : 0;
  const stink = !top && t >= T_PARA;
  const strike = !top ? er(t, 11.3, 11.6) : 0;
  const spark = top ? bell(t, T_DONE - 0.05, T_DONE + 0.4, 0.1) : 0;
  return (
    <div style={{ position: "absolute", left: 40, top: y, width: PW, height: PH, borderRadius: 26, overflow: "hidden", boxShadow: "0 12px 40px rgba(0,0,0,.55)", border: `2px solid ${top ? "rgba(232,176,75,.55)" : "rgba(120,140,220,.25)"}` }}>
      <AbsoluteFill style={{ filter: top ? "brightness(.9) contrast(1.05) saturate(.9)" : undefined }}>
        <ThreeCanvas width={PW} height={PH} camera={{ fov: 52, position: [0, 1.25, 2.75] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <Casa t={t} top={top} />
        </ThreeCanvas>
      </AbsoluteFill>
      {!top && <AbsoluteFill style={{ background: "#4a5cae", mixBlendMode: "multiply" }} />}
      {!top && <AbsoluteFill style={{ background: "#0a1030", opacity: 0.12 }} />}
      {!top && (() => { const [ax2, ay2] = proj(c, [ALARM[0], ALARM[1] + 0.06, ALARM[2] + 0.06]); return <div style={{ position: "absolute", left: ax2 - 40, top: ay2 - 25, width: 80, height: 50, borderRadius: "50%", background: "radial-gradient(rgba(255,59,48,.55), rgba(255,59,48,0) 70%)" }} />; })()}
      {!top && doorAt(t, false) > 0 && (() => { const [dx, dy] = proj(c, [DOOR.c, 1.0, -0.6]); return <div style={{ position: "absolute", left: dx - 160, top: dy - 220, width: 320, height: 440, background: "radial-gradient(ellipse, rgba(255,214,150,.55), rgba(255,214,150,0) 65%)", opacity: doorAt(t, false), mixBlendMode: "screen" }} />; })()}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 75% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,.45) 100%)" }} />
      {ring && [0, 1].map((i) => { const ph = (t * 3 + i * 0.5) % 1; return <div key={i} style={{ position: "absolute", left: ax - 30 - ph * 20, top: ay - 40 - ph * 20, width: 60 + ph * 40, height: 60 + ph * 40, borderRadius: "50%", border: "3px solid #ff5a4a", opacity: 1 - ph, clipPath: "polygon(0 0,100% 0,100% 45%,0 45%)" }} />; })}
      {zz && [0, 1, 2].map((i) => { const ph = (t * 0.7 + i / 3) % 1; return <div key={i} style={{ position: "absolute", left: zz[0] + 10 + ph * 40, top: zz[1] - 20 - ph * 60, fontFamily: INTER, fontWeight: 800, fontSize: 20 + ph * 14, color: "#e8ecf6", opacity: Math.sin(ph * Math.PI) * 0.9, textShadow: "0 2px 6px #000" }}>z</div>; })}
      {shock > 0 && head && <div style={{ position: "absolute", left: head[0] + 26, top: head[1] - 70, fontFamily: BAR, fontWeight: 700, fontSize: 64, color: "#ff5a4a", transform: `scale(${0.6 + 0.4 * shock}) rotate(10deg)`, opacity: shock, textShadow: "0 3px 10px #000" }}>!</div>}
      {stink && head && [0, 1, 2].map((i) => { const ph = (t * 1.2 + i / 3) % 1; return <svg key={i} width={24} height={60} style={{ position: "absolute", left: head[0] - 30 + i * 22, top: head[1] - 40 - ph * 30, opacity: Math.sin(ph * Math.PI) * 0.85 }}><path d="M12 58 C 2 46, 22 38, 12 28 C 2 18, 22 10, 12 2" stroke="#9fd18a" strokeWidth={3} fill="none" strokeLinecap="round" /></svg>; })}
      {spark > 0 && head && <div style={{ position: "absolute", left: head[0] - 40, top: head[1] - 110, width: 80, height: 80, transform: `scale(${0.5 + spark}) rotate(${t * 90}deg)`, opacity: spark }}>
        <svg width={80} height={80} viewBox="-40 -40 80 80"><path d="M0 -38 L8 -8 L38 0 L8 8 L0 38 L-8 8 L-38 0 L-8 -8 Z" fill={GOLD} style={{ filter: `drop-shadow(0 0 10px ${GOLD})` }} /></svg>
      </div>}
      {/* rótulo */}
      <div style={{ position: "absolute", left: 30, top: 22 }}>
        <div style={{ position: "relative", display: "inline-block", fontFamily: "MonoCM", fontSize: 44, letterSpacing: 5, color: WHITE, textShadow: "0 2px 8px rgba(0,0,0,.6)" }}>
          {top ? "5 MINUTOS" : "SEM TEMPO"}
          {strike > 0 && <div style={{ position: "absolute", left: -4, top: "52%", height: 6, width: `${strike * 104}%`, background: "#ff3b30", borderRadius: 3, boxShadow: "0 0 10px rgba(255,59,48,.7)" }} />}
        </div>
        {lab.s && <div style={{ fontFamily: "MonoCM", fontSize: 24, letterSpacing: 4, color: "#c9c9d2", opacity: labIn, transform: `translateX(${(1 - labIn) * -16}px)`, textShadow: "0 2px 8px rgba(0,0,0,.7)" }}>{lab.s}</div>}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ rua (final)
const RW = 1080, RH = 1920;
const RCAM: Cam = { p: [0, 1.4, 12], l: [0, 1.7, 0], fov: 30 };
const Rua: React.FC<{ t: number }> = ({ t }) => {
  const { camera } = useThree();
  const K = useKit(); const { G } = K;
  const X = useMats();
  setCam(camera as THREE.PerspectiveCamera, RCAM, RW / RH);
  const tt = t - T_RUA;
  const scroll = tt * 1.1;
  const phA = tt * 1.25, phB = tt * 1.0;
  const wa = walk(phA, 1.0), wb = walk(phB, 0.7);
  const A: Act = standA(0.5, STAND_HIP + wa.bob, Math.PI / 2, blink(FACE.orgulho, t, 1), { hands: [wa.hands[0], [-0.24, -0.02, 0.06]], feet: wa.feet });
  A.pos = [0.5, STAND_HIP + wa.bob, 0.15]; A.hold = "case";
  const B: Act = standA(-0.5, STAND_HIP, Math.PI / 2, blink(FACE.exausto, t, 1.6), { hands: [wb.hands[0], [-0.07, 0.42, 0.34]], feet: wb.feet, lean: 0.3, tilt: 0.3, turn: -0.85, roll: 0.08 * Math.sin(tt * 1.3) });
  B.pos = [-0.5, STAND_HIP - 0.04 + wb.bob, -0.15]; B.hold = "cafe";
  return (
    <>
      <ambientLight intensity={0.45} color="#c9a8d8" />
      <directionalLight position={[3, 3, 4]} intensity={0.9} color="#ffc08a" />
      <directionalLight position={[-3, 2, -2]} intensity={0.4} color="#7a8ae8" />
      <mesh geometry={G.plane} material={X.sky} position={[0, 3.2, -8]} scale={[22, 11, 1]} />
      <mesh geometry={G.plane} material={X.road} position={[0, 0, 0]} rotation-x={-Math.PI / 2} scale={[30, 16, 1]} />
      <mesh geometry={G.plane} material={X.side} position={[0, 0.003, 0]} rotation-x={-Math.PI / 2} scale={[30, 1.6, 1]} />
      <Box K={K} p={[0, 0.7, -0.9]} s={[30, 0.04, 0.04]} m={X.rail} />
      <Box K={K} p={[0, 0.4, -0.9]} s={[30, 0.03, 0.03]} m={X.rail} />
      {Array.from({ length: 16 }).map((_, i) => { const x = ((i * 0.9 - scroll) % 14.4 + 14.4) % 14.4 - 7.2; return <Box key={i} K={K} p={[x, 0.36, -0.9]} s={[0.04, 0.72, 0.04]} m={X.rail} />; })}
      {Array.from({ length: 3 }).map((_, i) => { const x = ((i * 4.2 + 1.5 - scroll) % 12.6 + 12.6) % 12.6 - 6.3; return <group key={i} position={[x, 0, -1.4]}>
        <Box K={K} p={[0, 1.4, 0]} s={[0.06, 2.8, 0.06]} m={X.rail} />
        <Box K={K} p={[0.2, 2.78, 0]} s={[0.45, 0.05, 0.08]} m={X.rail} />
        <mesh geometry={G.ball} material={X.lampG} position={[0.36, 2.72, 0]} scale={[0.07, 0.05, 0.07]} />
        <pointLight position={[0.36, 2.6, 0.3]} intensity={2.2} distance={3.5} decay={1.3} color="#ffc878" />
      </group>; })}
      <FigA K={K} X={{ ...X, __bot: true, stG: X.stGr }} a={B} v="pijama" />
      <Item K={K} X={X} a={B} t={t} />
      <FigA K={K} X={X} a={A} v="rua" />
      <Item K={K} X={X} a={A} t={t} />
    </>
  );
};

// ------------------------------------------------------------------ composição
export const CincoMinutos: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const to = f / FPS;
  const t = to < 7.7 ? to * (T_FLASH / 7.7) : T_FLASH + (to - 7.7);
  const rua = t >= T_RUA;
  const black = Math.max(1 - er(to, 0, 0.3), er(to, CARD_T - 0.35, CARD_T));
  const flash = bell(t, T_FLASH - 0.05, T_RUA + 0.25, 0.12);
  const sec = clockSec(t);
  const done = er(t, T_DONE - 0.05, T_DONE + 0.2);
  const frase = clamp01((t - (T_RUA + 0.15)) / 0.9), frase2 = clamp01((t - (T_RUA + 1.15)) / 0.8);
  const tt = t - T_RUA;
  const stinkB = rua ? proj(RCAM, [-0.5 + 0.1, 1.85, -0.15], RW, RH) : null;
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #15141c 0%, #07060a 70%)" }} />
      {ok && !rua && <>
        <Painel t={t} top y={440} />
        <Painel t={t} top={false} y={990} />
        {/* relógio dos 5 minutos */}
        <div style={{ position: "absolute", left: 540 - 56, top: 980 - 56, width: 112, height: 112, borderRadius: "50%", background: "#050507" }}>
          <svg width={112} height={112} style={{ position: "absolute", left: 0, top: 0 }}>
            <circle cx={56} cy={56} r={48} stroke="rgba(255,255,255,.18)" strokeWidth={4} fill="none" />
            <circle cx={56} cy={56} r={48} stroke={done > 0 ? GOLD : WHITE} strokeWidth={4} fill="none" strokeDasharray={`${(sec / 300) * 301.6} 301.6`} transform="rotate(-90 56 56)" />
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "MonoCM", fontSize: 32, letterSpacing: 1, color: done > 0 ? GOLD : WHITE, transform: `scale(${1 + 0.12 * bell(t, T_DONE - 0.05, T_DONE + 0.5, 0.15)})` }}>{fmtMS(sec)}</div>
        </div>
      </>}
      {ok && rua && <>
        <AbsoluteFill>
          <ThreeCanvas width={RW} height={RH} camera={{ fov: 30, position: [0, 1, 6.2] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
            <Rua t={t} />
          </ThreeCanvas>
        </AbsoluteFill>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,7,11,.85) 0%, rgba(6,7,11,0) 30%, rgba(6,7,11,0) 82%, rgba(6,7,11,.8) 100%)" }} />
        {stinkB && [0, 1, 2].map((i) => { const ph = (tt * 1.2 + i / 3) % 1; return <svg key={i} width={36} height={90} style={{ position: "absolute", left: stinkB[0] - 50 + i * 34, top: stinkB[1] - 30 - ph * 50, opacity: Math.sin(ph * Math.PI) * 0.85 }}><path d="M18 88 C 4 70, 32 58, 18 44 C 4 30, 32 18, 18 2" stroke="#9fd18a" strokeWidth={4} fill="none" strokeLinecap="round" /></svg>; })}
        <div style={{ position: "absolute", left: 120, width: 840, top: 330, textAlign: "center", fontFamily: "MonoCM", fontSize: 54, letterSpacing: 6, lineHeight: 1.35, color: WHITE, textShadow: "0 3px 12px rgba(0,0,0,.6)" }}>
          <div>{"MESMOS 5 MINUTOS.".slice(0, Math.round(frase * 17))}</div>
          <div style={{ color: GOLD }}>{"DIA DIFERENTE.".slice(0, Math.round(frase2 * 14))}</div>
        </div>
      </>}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <AbsoluteFill style={{ background: "#e8e2dc", opacity: Math.max(flash, rua ? 0.75 * (1 - er(t, T_RUA, T_RUA + 1.0)) : 0) }} />
      <AbsoluteFill style={{ background: "#000", opacity: black }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
