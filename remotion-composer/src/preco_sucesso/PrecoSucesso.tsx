import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import { useKit, Kit, Stick, SPose, F, Face, mixF, blink, V3, lerp, er, clamp01, mat, basic, tex, B, Cyl, Ball } from "../habitos_base/kit";

// "O preço do sucesso": o mesmo quarto visto de lado, dia após dia (cada dia = 2 s, o calendário anda 3 meses).
// De dia ele vai da cama para a mesa; de noite volta da mesa para a cama. Embaixo, 4 barras:
// dinheiro (dourado) enche só no fim; saúde, tempo e relações vão esvaziando. Planta murcha, copos acumulam.
export const FPS = 30;
const D = "preco_sucesso";
const MONO = "MonoPS";
export const END_T = 16.9;
export const CARD_T = 16.9;
export const TOTAL = CARD_T + CARTAO_DUR;
const CYC = 2;
const CW = 840, CH = 690;

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const f = new FontFace(MONO, `url(${staticFile(`${D}/share-tech-mono-latin-400-normal.woff2`)})`, { weight: "400" });
    f.load().then((l) => { document.fonts.add(l); return document.fonts.ready; }).then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

// ------------------------------------------------------------------ tempo
const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const cycleOf = (t: number) => Math.floor(t / CYC);
const monthAt = (t: number) => { const c = cycleOf(t), u = t - c * CYC; return 8 + 3 * c + (u < 1.1 ? 0 : u < 1.6 ? 1 : 2); }; // 8 = setembro (índice 0)
const flipAt = (t: number) => { const u = t % CYC; const ts = [0, 1.1, 1.6]; let k = 0; for (const a of ts) { const d = u - a; if (d >= 0 && d < 0.14) k = Math.sin((d / 0.14) * Math.PI); } return k; };
const fatigue = (t: number) => clamp01(t / 14);
// barras
const pw = (pts: [number, number][], t: number) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return lerp(va, vb, (t - a) / (b - a)); } return pts[pts.length - 1][1]; };
const money = (t: number) => pw([[0, 0.05], [11.9, 0.08], [12.25, 0.3], [12.6, 0.64], [13.0, 0.97], [16.9, 0.97]], t);
const drain = (t: number, off = 0) => pw([[0, 1], [1, 0.97], [4.5, 0.78], [7, 0.58], [9, 0.32], [11, 0.14], [12.6, 0.08], [13.2 + off, 0.012], [17, 0.012]], t);

// ------------------------------------------------------------------ texturas
const drawWindow = (season: number, night: boolean) => (x: CanvasRenderingContext2D) => {
  const W = 256, H = 320;
  if (night) {
    const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#0c1430"); g.addColorStop(1, "#152045"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.fillStyle = "#ffffff"; for (let i = 0; i < 26; i++) { const sx = (i * 97) % W, sy = (i * 53) % (H * 0.8); x.globalAlpha = 0.25 + (i % 3) * 0.15; x.fillRect(sx, sy, 2, 2); }
    x.globalAlpha = 1; x.fillStyle = "#f4f1e6"; x.beginPath(); x.arc(70, 62, 18, 0, Math.PI * 2); x.fill(); x.fillStyle = "#0c1430"; x.beginPath(); x.arc(80, 55, 16, 0, Math.PI * 2); x.fill();
    return;
  }
  const sky = ["#8fd0f4", "#5fb8ef", "#e9c98a", "#dfe7ee"][season], gnd = ["#6cc04a", "#5cb83c", "#d7a24a", "#f4f6f8"][season];
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, sky); g.addColorStop(1, season === 3 ? "#eef2f6" : "#cfeaf7"); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (season === 1) { x.fillStyle = "#ffffff"; [[60, 60, 26], [90, 52, 22], [180, 80, 20], [205, 74, 16]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill(); }); }
  // morro
  x.fillStyle = gnd; x.beginPath(); x.moveTo(0, 235); x.quadraticCurveTo(128, 205, 256, 240); x.lineTo(256, 320); x.lineTo(0, 320); x.fill();
  // árvore
  x.strokeStyle = "#6a4a2e"; x.lineWidth = 9; x.lineCap = "round"; x.beginPath(); x.moveTo(128, 260); x.lineTo(128, 150); x.stroke();
  if (season === 3) {
    x.lineWidth = 4; [[128, 175, 100, 140], [128, 165, 160, 128], [128, 190, 160, 165], [128, 200, 96, 180], [128, 150, 120, 110]].forEach(([a, b, c, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); });
    x.fillStyle = "#ffffff"; for (let i = 0; i < 40; i++) { x.globalAlpha = 0.8; x.beginPath(); x.arc((i * 61) % W, (i * 37) % 230, 2.5, 0, Math.PI * 2); x.fill(); } x.globalAlpha = 1;
  } else {
    const c = ["#4da84a", "#3c9a3e", "#e8752a", ""][season];
    x.fillStyle = c; [[128, 125, 46], [98, 150, 34], [158, 150, 34], [128, 165, 32]].forEach(([a, b, r]) => { x.beginPath(); x.arc(a, b, r, 0, Math.PI * 2); x.fill(); });
    if (season === 0) { x.fillStyle = "#ffffff"; for (let i = 0; i < 16; i++) { x.beginPath(); x.arc(92 + ((i * 37) % 72), 105 + ((i * 23) % 70), 3.5, 0, Math.PI * 2); x.fill(); }
      x.strokeStyle = "rgba(255,255,255,.55)"; x.lineWidth = 1.5; for (let i = 0; i < 18; i++) { const a = (i * 71) % W, b = (i * 43) % 200; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 5, b + 16); x.stroke(); } }
  }
};
const drawCal = (m: number, y: number) => (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#16171b"; x.fillRect(0, 0, 256, 220);
  x.fillStyle = "#26272d"; x.fillRect(0, 0, 256, 70);
  x.fillStyle = "#f2f2ee"; x.textAlign = "center"; x.textBaseline = "middle";
  x.font = `54px ${MONO}`; x.fillText(MESES[m], 128, 38);
  x.font = `86px ${MONO}`; x.fillText(String(y), 128, 145);
};

// ------------------------------------------------------------------ boneco: poses nativas do palito
const ST_DAY = new THREE.MeshBasicMaterial({ color: "#ffffff" });
const ST_NIGHT = new THREE.MeshBasicMaterial({ color: "#b9bac2" });
const walkP = (ph: number, face: Face): SPose => {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  return {
    face, lean: 0.06,
    feet: [[0.06, -0.84 + Math.max(0, c) * 0.13, s * 0.32], [-0.06, -0.84 + Math.max(0, -c) * 0.13, -s * 0.32]],
    hands: [[0.12, 0.02, 0.04 - s * 0.2], [-0.12, 0.02, 0.04 + s * 0.2]],
  };
};
const sitP = (t: number, face: Face): SPose => ({
  face, lean: 0.14, hx: 0.12,
  feet: [[0.1, -0.505, 0.42], [-0.1, -0.505, 0.4]],
  hands: [[0.1, 0.24 + Math.max(0, Math.sin(t * 19)) * 0.03, 0.6], [-0.1, 0.24 + Math.max(0, Math.sin(t * 19 + 2)) * 0.03, 0.6]],
});
const blendP = (a: SPose, b: SPose, k: number): SPose => {
  const mv = (p: V3, q: V3): V3 => [lerp(p[0], q[0], k), lerp(p[1], q[1], k), lerp(p[2], q[2], k)];
  return { face: mixF(a.face, b.face, k), lean: lerp(a.lean ?? 0, b.lean ?? 0, k), hx: lerp(a.hx ?? 0, b.hx ?? 0, k), hy: lerp(a.hy ?? 0, b.hy ?? 0, k),
    feet: [mv(a.feet[0], b.feet[0]), mv(a.feet[1], b.feet[1])], hands: [mv(a.hands[0], b.hands[0]), mv(a.hands[1], b.hands[1])] };
};
const X_BED = -0.6, X_CHAIR = 0.42, HIP_W = 0.875, HIP_S = 0.55;
type St = { show: boolean; pos: V3; yaw: number; p: SPose; sleep: boolean };
const stateAt = (t: number): St => {
  const c = cycleOf(t), u = t - c * CYC, fg = fatigue(t);
  const fWalk = blink(mixF(F.neutro, F.cansado, fg), t, 1);
  const fWork = blink(mixF(F.foco, F.exausto, fg), t, 2);
  const R = Math.PI / 2;
  if (u < 0.38) {
    const k = u / 0.38;
    return { show: true, sleep: false, yaw: R, pos: [lerp(X_BED, X_CHAIR - 0.08, k), HIP_W - Math.abs(Math.cos(k * 2.2 * Math.PI)) * 0.03, 0.05], p: { ...walkP(k * 2.2, fWalk), hy: -1.05 } };
  }
  if (u < 0.52) {
    const k = er(u, 0.38, 0.52);
    return { show: true, sleep: false, yaw: R, pos: [lerp(X_CHAIR - 0.08, X_CHAIR, k), lerp(HIP_W, HIP_S, k), 0.05], p: { ...blendP(walkP(0, fWalk), sitP(t, fWork), k), hy: -1.05 * (1 - k) - 0.5 * k } };
  }
  if (u < 1.0) return { show: true, sleep: false, yaw: R, pos: [X_CHAIR, HIP_S, 0.05], p: { ...sitP(t, fWork), hy: -0.5 } };
  if (u < 1.14) {
    const k = er(u, 1.0, 1.14);
    return { show: true, sleep: false, yaw: lerp(R, -R, er(u, 1.07, 1.14)), pos: [lerp(X_CHAIR, X_CHAIR - 0.08, k), lerp(HIP_S, HIP_W, k), 0.05], p: { ...blendP(sitP(t, fWork), walkP(0, fWalk), k), hy: lerp(-0.5, 1.05, k) } };
  }
  if (u < 1.44) {
    const k = (u - 1.14) / 0.3;
    return { show: true, sleep: false, yaw: -R, pos: [lerp(X_CHAIR - 0.08, X_BED, k), HIP_W - Math.abs(Math.cos(k * 1.8 * Math.PI)) * 0.03, 0.05], p: { ...walkP(k * 1.8, fWalk), hy: 1.05 } };
  }
  return { show: false, sleep: true, yaw: 0, pos: [0, 0, 0], p: walkP(0, F.sono) };
};

// ------------------------------------------------------------------ quarto
const Room: React.FC<{ t: number }> = ({ t }) => {
  const K = useKit();
  const { camera, scene } = useThree();
  const c = camera as THREE.PerspectiveCamera;
  c.fov = 24; c.near = 0.1; c.far = 50; c.position.set(0.05, 1.95, 9.2); c.lookAt(0.05, 1.32, 0); c.updateProjectionMatrix();
  scene.background = new THREE.Color("#000");
  const cyc = cycleOf(t), u = t - cyc * CYC;
  const night = u >= 1.0;
  const m = monthAt(t), mi = ((m % 12) + 12) % 12, yr = 2026 + Math.floor(m / 12);
  const dayM = (((8 + 3 * cyc) % 12) + 12) % 12;
  const season = dayM === 8 ? 0 : dayM === 11 ? 1 : dayM === 2 ? 2 : 3;
  const winTex = tex(`win${night ? "n" : season}`, 256, 320, drawWindow(season, night));
  const calTex = tex(`cal${mi}_${yr}`, 256, 220, drawCal(mi, yr));
  const fl = flipAt(t);
  const st = stateAt(t);
  const stM = night ? ST_NIGHT : ST_DAY;
  const wall = night ? mat("#2c2d33", 0.95, 0, {}, "wallN") : mat("#66676d", 0.95, 0, {}, "wallD");
  const ph = 1 - clamp01((t - 5) / 7.5);
  const cups = Math.max(0, Math.min(7, Math.floor((t - 6) / 1.1)));
  const fg = fatigue(t);
  const dark = mat("#232327", 0.6, 0.2, {}, "dk");
  const wood = mat("#6a4a32", 0.7, 0, {}, "wd");
  return (
    <group>
      {night ? <>
        <ambientLight intensity={0.35} color="#8090c0" />
        <directionalLight position={[-2, 3, 5]} intensity={0.25} color="#9aa8d8" />
        <pointLight position={[1.55, 1.15, 0.2]} intensity={3.2} distance={3.2} decay={1.4} color="#e8f0ff" />
      </> : <>
        <ambientLight intensity={0.7} color="#f2efe8" />
        <directionalLight position={[-1, 4, 5]} intensity={0.9} color="#fff6e6" />
        <pointLight position={[0.0, 1.9, 0.4]} intensity={2.2} distance={4} decay={1.3} color="#fff4dc" />
      </>}
      {/* parede, rodapé e piso */}
      <mesh position={[0, 1.6, -1.2]} material={wall}><planeGeometry args={[9, 4]} /></mesh>
      <B K={K} p={[0, 0.05, -1.18]} s={[9, 0.1, 0.04]} m={dark} />
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0.3]} material={night ? mat("#2a1d15", 0.8, 0, {}, "flN") : mat("#4a3324", 0.8, 0, {}, "flD")}><planeGeometry args={[9, 3]} /></mesh>
      <B K={K} p={[0, -0.06, 1.78]} s={[9, 0.12, 0.06]} m={night ? mat("#1f150f", 0.8, 0, {}, "edN") : mat("#3a281c", 0.8, 0, {}, "edD")} />
      {/* janela com cortinas */}
      <group position={[0.05, 1.95, -1.17]}>
        <B K={K} p={[0, 0, 0]} s={[1.02, 1.28, 0.04]} m={dark} />
        <mesh position={[0, 0, 0.025]} material={basic("#fff", { map: winTex, toneMapped: false }, `wm${night ? "n" : season}`)}><planeGeometry args={[0.9, 1.16]} /></mesh>
        {night && <>
          <B K={K} p={[0, 0, 0.035]} s={[0.03, 1.16, 0.01]} m={dark} />
          <B K={K} p={[0, 0, 0.035]} s={[0.9, 0.03, 0.01]} m={dark} />
        </>}
        <B K={K} p={[0, 0.72, 0.08]} s={[1.6, 0.03, 0.03]} m={dark} />
        {[-0.62, 0.62].map((x) => <B key={x} K={K} p={[x, -0.05, 0.08]} s={[0.24, 1.5, 0.05]} m={night ? mat("#55565c", 0.9, 0, {}, "cuN") : mat("#9a9aa0", 0.9, 0, {}, "cuD")} g="rbox" />)}
      </group>
      {!night && <mesh position={[0.25, 0.75, -0.3]} rotation={[-0.55, 0, 0.12]} material={basic("#fff6dc", { transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }, "beam")}><planeGeometry args={[1.2, 2.6]} /></mesh>}
      {!night && <mesh rotation-x={-Math.PI / 2} position={[0.35, 0.004, 0.6]} material={basic("#fff3d6", { transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }, "patch")}><circleGeometry args={[0.6, 32]} /></mesh>}
      {/* calendário que vira */}
      <group position={[-1.6, 2.15, -1.15]}>
        {[-0.15, 0.15].map((x) => <B key={x} K={K} p={[x, 0.33, 0.03]} s={[0.03, 0.1, 0.03]} m={mat("#c9c9cc", 0.3, 0.8, {}, "ring")} />)}
        <mesh scale={[1, 1 - fl * 0.85, 1]} material={basic("#fff", { map: calTex, toneMapped: false, color: night ? "#9a9aa6" : "#ffffff" }, `cm${mi}_${yr}${night ? "n" : ""}`)}><planeGeometry args={[0.72, 0.62]} /></mesh>
      </group>
      {/* luminária pendente */}
      <B K={K} p={[1.3, 2.95, -0.4]} s={[0.012, 0.75, 0.012]} m={dark} />
      <mesh position={[1.3, 2.52, -0.4]} material={dark}><coneGeometry args={[0.14, 0.12, 24, 1, true]} /></mesh>
      <Ball K={K} p={[1.3, 2.47, -0.4]} s={0.03} m={basic(night ? "#55565c" : "#fff4d6", {}, night ? "bulbN" : "bulbD")} />
      {/* cama */}
      <group position={[-1.45, 0, -0.35]}>
        <B K={K} p={[0, 0.2, 0]} s={[1.75, 0.08, 0.95]} m={dark} />
        {[-0.82, 0.82].map((x) => <B key={x} K={K} p={[x, 0.1, 0.38]} s={[0.06, 0.2, 0.06]} m={dark} />)}
        <B K={K} p={[-0.86, 0.38, 0]} s={[0.05, 0.36, 0.95]} m={dark} />
        <B K={K} p={[0, 0.31, 0]} s={[1.68, 0.14, 0.9]} m={mat("#d8d8dc", 0.9, 0, {}, "mat")} g="rbox" />
        <B K={K} p={[-0.62, 0.43, 0]} s={[0.36, 0.12, 0.6]} m={mat("#f2f2f4", 0.9, 0, {}, "pil")} g="rbox3" />
        <mesh position={[0.18, 0.42, 0.02]} scale={[0.72, st.sleep ? 0.17 : 0.12, 0.47]} material={night ? mat("#3e4e6a", 0.9, 0, {}, "blN") : mat("#7d92b2", 0.9, 0, {}, "blD")} geometry={K.G.ball} />
        {st.sleep && (
          <group position={[-0.5, 0.6, 0.1]} rotation={[0, 0, 0.35]}>
            <mesh geometry={K.G.ball} material={basic("#0a0a0c", { side: THREE.BackSide }, "outl")} scale={0.158} />
            <mesh geometry={K.G.ball} material={stM} scale={0.142} />
            <group scale={0.142 / 0.5}><FaceSleep K={K} m={stM} /></group>
          </group>
        )}
      </group>
      {/* mesa, cadeira, monitor */}
      <group position={[1.38, 0, -0.35]}>
        <B K={K} p={[0, 0.74, 0]} s={[1.2, 0.05, 0.62]} m={wood} />
        {[-0.56, 0.56].map((x) => <B key={x} K={K} p={[x, 0.37, 0.25]} s={[0.04, 0.72, 0.04]} m={dark} />)}
        <B K={K} p={[0.1, 0.66, 0.05]} s={[0.5, 0.1, 0.5]} m={dark} />
        <B K={K} p={[0.38, 0.78, -0.05]} s={[0.12, 0.03, 0.16]} m={dark} />
        <B K={K} p={[0.38, 0.92, -0.05]} s={[0.03, 0.26, 0.03]} m={dark} />
        <B K={K} p={[0.38, 1.12, -0.05]} s={[0.035, 0.34, 0.56]} m={dark} />
        <mesh position={[0.36, 1.12, -0.05]} rotation-y={-Math.PI / 2} material={basic(night ? "#dfe9ff" : "#3a3e48", { toneMapped: false }, night ? "scrN" : "scrD")}><planeGeometry args={[0.52, 0.3]} /></mesh>
        {night && <mesh position={[0.2, 1.1, -0.8]} material={basic("#ffffff", { map: tex("glowR", 128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(220,232,255,0.55)"); g.addColorStop(1, "rgba(220,232,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }, "glowR")}><planeGeometry args={[1.6, 1.6]} /></mesh>}
        <B K={K} p={[-0.25, 0.775, 0.0]} s={[0.36, 0.02, 0.13]} m={dark} />
        <Cyl K={K} p={[0.48, 0.8, 0.15]} r={0.03} h={0.08} m={mat("#f2f2f0", 0.4, 0, {}, "cupD")} />
        {Array.from({ length: Math.min(4, cups) }, (_, i) => <Cyl key={`d${i}`} K={K} p={[0.0 + i * 0.09, 0.8, 0.2]} r={0.028} h={0.075} m={mat("#e8e8e4", 0.4, 0, {}, "cup")} />)}
      </group>
      {Array.from({ length: cups }, (_, i) => <Cyl key={`c${i}`} K={K} p={[1.0 + i * 0.12, 0.04, 0.25 + (i % 2) * 0.08]} r={0.03} h={0.08} m={mat("#e8e8e4", 0.4, 0, {}, "cup")} />)}
      {/* cadeira (encosto atrás, à esquerda) */}
      <group position={[X_CHAIR, 0, 0.05]}>
        <B K={K} p={[0.02, 0.48, 0]} s={[0.46, 0.07, 0.44]} m={dark} />
        <B K={K} p={[-0.22, 0.78, 0]} s={[0.05, 0.55, 0.4]} m={dark} g="rbox" />
        <Cyl K={K} p={[0, 0.25, 0]} r={0.025} h={0.42} m={dark} />
        <B K={K} p={[0, 0.03, 0]} s={[0.5, 0.03, 0.05]} m={dark} />
      </group>
      {/* planta que murcha */}
      <group position={[2.12, 0, -0.45]}>
        <Cyl K={K} p={[0, 0.13, 0]} r={0.12} r2={0.09} h={0.26} m={mat("#b5603a", 0.8, 0, {}, "pot")} />
        <B K={K} p={[0, 0.02, 0.0]} s={[0.2, 0.02, 0.2]} m={dark} />
        {Array.from({ length: 7 }, (_, i) => {
          const a = (i - 3) * 0.34;
          const droop = (1 - ph) * 1.1;
          const col = new THREE.Color("#4e8a3a").lerp(new THREE.Color("#7a5a32"), 1 - ph);
          return (
            <group key={i} position={[0, 0.27, 0]} rotation={[0, i * 0.9, a * (1 + droop * 0.6)]}>
              <mesh position={[0, 0.2 * (0.4 + ph * 0.6), 0]} scale={[0.04 * (0.5 + ph * 0.5), 0.2 * (0.35 + ph * 0.65), 0.012]} geometry={K.G.ball} material={mat(`#${col.getHexString()}`, 0.7, 0, {}, `leaf${Math.round(ph * 10)}`)} />
            </group>
          );
        })}
      </group>
      {/* boneco */}
      {st.show && <Stick K={K} p={{ ...st.p, face: fg > 0.6 && st.p.face.eye > 0.4 ? { ...st.p.face, eye: st.p.face.eye * 0.85 } : st.p.face }} pos={st.pos} yaw={st.yaw} m={stM} shadowY={-st.pos[1] + 0.006} />}
    </group>
  );
};
// rosto dormindo (olhos fechados, boca serena) para a cabeça no travesseiro
const FaceSleep: React.FC<{ K: Kit; m: THREE.Material }> = ({ K }) => (
  <group position={[0, 0, 0.5]}>
    {[-0.17, 0.17].map((x) => <mesh key={x} position={[x, 0.04, 0]} rotation-z={Math.PI} material={K.M.line}><torusGeometry args={[0.08, 0.018, 8, 20, Math.PI]} /></mesh>)}
    <mesh position={[0, -0.16, 0]} rotation-z={Math.PI} material={K.M.line}><torusGeometry args={[0.05, 0.015, 8, 20, Math.PI]} /></mesh>
  </group>
);

// ------------------------------------------------------------------ barras
const Icon: React.FC<{ k: number; gold?: boolean }> = ({ k, gold }) => {
  const c = gold ? "#e8b04b" : "#f2f0ea";
  const s = { width: 46, height: 46 };
  if (k === 0) return <svg viewBox="0 0 24 24" style={s}><circle cx="12" cy="12" r="10" fill="none" stroke={c} strokeWidth="1.8" /><text x="12" y="16.5" textAnchor="middle" fontSize="13" fontWeight="700" fill={c} fontFamily="Arial">$</text></svg>;
  if (k === 1) return <svg viewBox="0 0 24 24" style={s}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" fill="none" stroke={c} strokeWidth="1.8" strokeLinejoin="round" /></svg>;
  if (k === 2) return <svg viewBox="0 0 24 24" style={s}><circle cx="12" cy="12" r="9.5" fill="none" stroke={c} strokeWidth="1.8" /><path d="M12 6.5V12l3.5 2" fill="none" stroke={c} strokeWidth="1.8" strokeLinecap="round" /></svg>;
  return <svg viewBox="0 0 24 24" style={s}><circle cx="8.5" cy="8" r="3" fill="none" stroke={c} strokeWidth="1.7" /><circle cx="15.5" cy="8" r="3" fill="none" stroke={c} strokeWidth="1.7" /><path d="M3 19c0-3.3 2.5-5.5 5.5-5.5S14 15.7 14 19M10 19c0-3.3 2.5-5.5 5.5-5.5S21 15.7 21 19" fill="none" stroke={c} strokeWidth="1.7" strokeLinecap="round" /></svg>;
};
const Tube: React.FC<{ v: number; gold?: boolean; t: number; moving: number }> = ({ v, gold, t, moving }) => {
  const W = 112, H = 252, pad = 7, iw = W - pad * 2, ih = H - pad * 2;
  const top = ih * (1 - v);
  const amp = 3 + moving * 9;
  let d = `M0 ${top}`;
  for (let i = 0; i <= 20; i++) { const x = (i / 20) * iw; d += ` L${x.toFixed(1)} ${(top + Math.sin(i / 20 * Math.PI * 2 + t * 7) * amp * (v > 0.03 && v < 0.98 ? 1 : 0.2)).toFixed(1)}`; }
  d += ` L${iw} ${ih} L0 ${ih} Z`;
  const id = gold ? "gg" : "wg";
  return (
    <div style={{ position: "relative", width: W, height: H, border: "3px solid #e9e7e0", borderRadius: 24, boxSizing: "border-box", background: "#050608" }}>
      <svg width={iw} height={ih} style={{ position: "absolute", left: pad - 3, top: pad - 3, borderRadius: 16, overflow: "hidden" }}>
        <defs>
          <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stopColor={gold ? "#c99228" : "#d8d4ca"} /><stop offset="0.5" stopColor={gold ? "#f0c454" : "#f6f3ec"} /><stop offset="1" stopColor={gold ? "#b98420" : "#cfcabe"} />
          </linearGradient>
          <clipPath id={`c${id}`}><rect width={iw} height={ih} rx={16} /></clipPath>
        </defs>
        <g clipPath={`url(#c${id})`}>{v > 0.004 && <path d={d} fill={`url(#${id})`} />}</g>
      </svg>
      {[0.25, 0.5, 0.75].map((k) => <div key={k} style={{ position: "absolute", right: 10, top: H * k, width: 10, height: 2, background: "rgba(255,255,255,.35)" }} />)}
    </div>
  );
};
const Bars: React.FC<{ t: number }> = ({ t }) => {
  const vs = [money(t), drain(t, 0), drain(t, 0.25), drain(t, 0.5)];
  const mv = (f: (x: number) => number) => clamp01(Math.abs(f(t + 0.05) - f(t - 0.05)) * 8);
  return (
    <div style={{ position: "absolute", left: 120, top: 1086, width: 840, height: 372, background: "#07080b", border: "2px solid #17191f", borderRadius: 18, boxSizing: "border-box", display: "flex", justifyContent: "space-around", alignItems: "flex-start", paddingTop: 22 }}>
      {vs.map((v, i) => (
        <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }}>
          <Icon k={i} gold={i === 0} />
          <Tube v={v} gold={i === 0} t={t + i} moving={i === 0 ? mv(money) : mv((x) => drain(x))} />
        </div>
      ))}
    </div>
  );
};

export const PrecoSucesso: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const fade = 1 - er(t, 16.35, END_T) * 0.75;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {t < CARD_T && <>
        <div style={{ position: "absolute", left: 120, width: 840, top: 300, textAlign: "center", fontFamily: MONO, fontSize: 52, letterSpacing: 7, color: "#f4f2ec", opacity: fade }}>O PREÇO DO SUCESSO.</div>
        <div style={{ position: "absolute", left: 120, top: 376, width: CW, height: CH, borderRadius: 18, overflow: "hidden", opacity: fade }}>
          {ok && <ThreeCanvas width={CW} height={CH} camera={{ fov: 24, position: [0, 2, 9] }} gl={{ antialias: true, preserveDrawingBuffer: true }}><Room t={t} /></ThreeCanvas>}
        </div>
        <div style={{ opacity: fade }}><Bars t={t} /></div>
      </>}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
