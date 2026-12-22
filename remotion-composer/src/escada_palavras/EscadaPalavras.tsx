import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import { useKit, Kit, Stick, SPose, F, Face, mixF, blink, V3, lerp, er, clamp01, basic, tex } from "../habitos_base/kit";

// "A escada de palavras": no fundo de um buraco, um boneco brilhando. Lá em cima, a multidão ri e joga caixas
// com palavras ("DESISTA", "PERDEDOR", "FRACO"...). Cada caixa que cai vira um degrau: ele sobe nela e a palavra
// fica dourada. Enterrado por quatro de uma vez, ele explode em luz e continua subindo até passar a multidão.
export const FPS = 30;
const D = "escada_palavras";
const BAR = "BarlowEP";
export const END_T = 32.6;
export const CARD_T = 32.6;
export const TOTAL = CARD_T + CARTAO_DUR;
const R = Math.PI / 2;
const SC = 0.6;              // escala dos bonecos
const HIP = 0.875 * SC;      // altura do quadril em pé
const CH = 0.44, CW = 0.86;  // caixa: altura, largura
const COLX = [-0.45, 0.45];
const LEDGE = 5.0;
const BURST = 17.0, BURST_E = 17.45;

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const f = new FontFace(BAR, `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    f.load().then((l) => { document.fonts.add(l); return document.fonts.ready; }).then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

// ------------------------------------------------------------------ caixas
type Cr = { w: string; tt: number; col: number; bury?: boolean; tl: number; row: number; th: number };
const RAW: [string, number, number, boolean?][] = [
  ["DESISTA", 0.4, 0], ["PERDEDOR", 1.8, 1], ["FRACO", 4.4, 0],
  ["TARDE DEMAIS", 7.9, 1], ["NINGUÉM", 8.35, 0], ["DESISTE", 8.8, 1], ["PREGUIÇOSO", 9.5, 0],
  ["LOUCO", 10.25, 1, true], ["FRACASSO", 10.45, 0, true], ["SEM FUTURO", 10.65, 1, true], ["NINGUÉM LIGA", 10.85, 0, true],
  ["NÃO CONSEGUE", 17.7, 1], ["VELHO DEMAIS", 18.35, 0], ["NUNCA", 19.0, 1], ["LENTO", 19.6, 0], ["INÚTIL", 20.2, 1],
  ["FALIDO", 20.8, 0], ["SONHADOR", 21.35, 1], ["PRA QUÊ?", 21.9, 0], ["NÃO VOCÊ", 22.4, 1], ["MEDÍOCRE", 22.9, 0],
  ["PEQUENO DEMAIS", 23.4, 1], ["MOLE", 23.9, 0], ["JOVEM DEMAIS", 24.4, 1], ["SENTA AÍ", 24.9, 0], ["PIADA", 25.4, 1],
  ["SEM CHANCE", 25.9, 0], ["SEM ESPERANÇA", 26.4, 1], ["FICA NO CHÃO", 26.9, 0],
];
const FLY = 0.75;
const CRATES: Cr[] = (() => { const n = [0, 0]; return RAW.map(([w, tt, col, bury], i) => ({ w, tt, col, bury, tl: tt + FLY, row: n[col]++, th: i % 6 })); })();
const slot = (c: Cr): V3 => [COLX[c.col], c.row * CH + CH / 2, 0];
const settled = (c: Cr, t: number) => (c.bury ? t >= BURST_E : t >= c.tl);
const colTop = (col: number, t: number) => CRATES.filter((c) => c.col === col && settled(c, t)).length * CH;

// ------------------------------------------------------------------ boneco herói: eventos de subir
type Ev = { t: number; x: number; y: number };
const EVENTS: Ev[] = (() => {
  const ev: Ev[] = [{ t: -1, x: COLX[1], y: 0 }];
  const n = [0, 0];
  for (const c of CRATES) {
    if (c.bury) continue;
    if (c.tt > BURST && ev[ev.length - 1].t < BURST_E) {
      const tops = [0, 1].map((k) => CRATES.filter((q) => q.col === k && q.tt < BURST).length * CH);
      const k = tops[0] >= tops[1] ? 0 : 1;
      ev.push({ t: BURST_E - 0.1, x: COLX[k], y: tops[k] });
    }
    n[c.col] = CRATES.filter((q) => q.col === c.col && q.tt <= c.tt).length;
    ev.push({ t: c.tl + 0.08, x: COLX[c.col], y: n[c.col] * CH });
  }
  return ev;
})();
const JUMP = 0.42;
const heroAt = (t: number) => {
  let i = 0;
  while (i + 1 < EVENTS.length && EVENTS[i + 1].t <= t) i++;
  const e = EVENTS[i], p = i > 0 ? EVENTS[i - 1] : e;
  const k = i > 0 ? clamp01((t - e.t) / JUMP) : 1;
  const ek = k * k * (3 - 2 * k);
  const arc = Math.sin(k * Math.PI) * (0.3 + Math.max(0, e.y - p.y) * 0.6);
  return { x: lerp(p.x, e.x, ek), y: lerp(p.y, e.y, ek) + (k < 1 ? arc : 0), jumping: k < 1 && i > 0, k, dir: Math.sign(e.x - p.x) };
};

// ------------------------------------------------------------------ materiais
const M = {
  hero: new THREE.MeshBasicMaterial({ color: "#f3efe6" }),
  crowd: new THREE.MeshBasicMaterial({ color: "#8c8a88" }),
  crate: new THREE.MeshBasicMaterial({ color: "#1d1c1a" }),
  crateSide: new THREE.MeshBasicMaterial({ color: "#121110" }),
  wall: new THREE.MeshBasicMaterial({ color: "#1e1e21" }),
  wallIn: new THREE.MeshBasicMaterial({ color: "#121215" }),
  rim: new THREE.MeshBasicMaterial({ color: "#9d978c" }),
  rimHi: new THREE.MeshBasicMaterial({ color: "#d8d1c4" }),
  frame: new THREE.MeshBasicMaterial({ color: "#b8b1a4" }),
  frameG: new THREE.MeshBasicMaterial({ color: "#d9a43a" }),
  edge: new THREE.LineBasicMaterial({ color: "#77736b" }),
  edgeW: new THREE.LineBasicMaterial({ color: "#4a4844" }),
  rock: new THREE.MeshBasicMaterial({ color: "#3a3835" }),
  edgeM: new THREE.MeshBasicMaterial({ color: "#6d685f" }),
};
const EDGES = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
const BOX = new THREE.BoxGeometry(1, 1, 1);
const PLANE = new THREE.PlaneGeometry(1, 1);
const DOT = new THREE.CircleGeometry(0.5, 16);
const Rect: React.FC<{ c: V3; w: number; h: number; th: number; m: THREE.Material }> = ({ c, w, h, th, m }) => (
  <group position={c}>
    <mesh geometry={BOX} material={m} position={[0, h / 2 - th / 2, 0]} scale={[w, th, th]} />
    <mesh geometry={BOX} material={m} position={[0, -h / 2 + th / 2, 0]} scale={[w, th, th]} />
    <mesh geometry={BOX} material={m} position={[-w / 2 + th / 2, 0, 0]} scale={[th, h, th]} />
    <mesh geometry={BOX} material={m} position={[w / 2 - th / 2, 0, 0]} scale={[th, h, th]} />
  </group>
);
// bloco de parede com contorno grosso na frente e aresta de cima ao fundo
const Block: React.FC<{ c: V3; s: V3; top?: boolean }> = ({ c, s, top = true }) => (
  <group>
    <mesh geometry={BOX} material={M.wall} position={c} scale={s} />
    <Rect c={[c[0], c[1], c[2] + s[2] / 2 + 0.01]} w={s[0]} h={s[1]} th={0.045} m={M.rim} />
    {top && <mesh geometry={BOX} material={M.rimHi} position={[c[0], c[1] + s[1] / 2 - 0.0, c[2] + s[2] / 2 + 0.012]} scale={[s[0], 0.05, 0.05]} />}
    {top && <mesh geometry={BOX} material={M.rim} position={[c[0], c[1] + s[1] / 2, c[2] - s[2] / 2]} scale={[s[0], 0.035, 0.035]} />}
    {top && [-1, 1].map((k) => <mesh key={k} geometry={BOX} material={M.rim} position={[c[0] + k * s[0] / 2, c[1] + s[1] / 2, c[2]]} scale={[0.035, 0.035, s[2]]} />)}
  </group>
);
const labelTex = (w: string, gold: boolean) => tex(`ep_${w}_${gold ? 1 : 0}`, 512, 256, (x) => {
  x.fillStyle = "#1d1c1a"; x.fillRect(0, 0, 512, 256);
  let fs = 150; x.font = `700 ${fs}px ${BAR}`;
  while (x.measureText(w).width > 440 && fs > 40) { fs -= 4; x.font = `700 ${fs}px ${BAR}`; }
  x.textAlign = "center"; x.textBaseline = "middle";
  if (gold) { x.shadowColor = "rgba(255,170,40,.6)"; x.shadowBlur = 18; }
  x.fillStyle = gold ? "#f0b43c" : "#e9e6df"; x.fillText(w, 256, 136);
});
const Crate: React.FC<{ c: Cr; pos: V3; rz: number; ry?: number; gold: boolean; s?: number }> = ({ c, pos, rz, ry = 0, gold, s = 1 }) => {
  const lm = useMemo(() => new THREE.MeshBasicMaterial({ map: labelTex(c.w, gold), toneMapped: false }), [c.w, gold]);
  return (
    <group position={pos} rotation={[0, ry, rz]} scale={s}>
      <mesh geometry={BOX} material={M.crateSide} scale={[CW, CH - 0.02, 0.5]} />
      <Rect c={[0, 0, 0.255]} w={CW} h={CH - 0.02} th={0.03} m={gold ? M.frameG : M.frame} />
      <Rect c={[0, 0, -0.25]} w={CW} h={CH - 0.02} th={0.022} m={M.edgeM} />
      {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b], i) => <mesh key={i} geometry={BOX} material={M.edgeM} position={[a * (CW / 2 - 0.011), b * ((CH - 0.02) / 2 - 0.011), 0]} scale={[0.022, 0.022, 0.5]} />)}
      <mesh geometry={PLANE} material={lm} position={[0, 0, 0.252]} scale={[CW - 0.06, CH - 0.07, 1]} />
    </group>
  );
};

// ------------------------------------------------------------------ poses
const P = (face: Face, o: Partial<SPose>): SPose => ({ face, lean: 0, hands: [[0.16, 0.02, 0.05], [-0.16, 0.02, 0.05]], feet: [[0.08, -0.84, 0.02], [-0.08, -0.84, 0.02]], ...o });
const stand = (face: Face, t: number, o: Partial<SPose> = {}) => P(face, { hands: [[0.17, 0.03 + Math.sin(t * 2) * 0.01, 0.06], [-0.17, 0.03, 0.06]], ...o });
const crouch = (face: Face) => P(face, { lean: 0.25, feet: [[0.1, -0.58, 0.12], [-0.1, -0.58, 0.05]], hands: [[0.16, 0.12, 0.25], [-0.16, 0.12, 0.25]] });

// ------------------------------------------------------------------ cena
const CROWD_X = [-4.25, -3.75, -3.25, -2.75, -2.25, -1.75];
const Fig: React.FC<{ K: Kit; p: SPose; at: V3; yaw: number; m: THREE.Material; rz?: number }> = ({ K, p, at, yaw, m, rz = 0 }) => (
  <group position={at} scale={SC} rotation-z={rz}><Stick K={K} p={p} pos={[0, 0.875, 0]} yaw={yaw} m={m} /></group>
);
const crowdPose = (i: number, t: number): { p: SPose; dy: number } => {
  const ph = t * 7 + i * 1.3;
  const laugh = { ...F.riso, mouth: 0.6 + 0.3 * Math.abs(Math.sin(ph)) } as Face;
  if (t > 27.7) {
    const k = er(t, 27.7, 28.0);
    return { p: P(blink(F.panico, t, i), { lean: -0.15 * k, hands: [[0.12, 0.62, 0.14], [-0.12, 0.62, 0.14]], feet: [[0.1, -0.84, 0.05], [-0.1, -0.84, -0.1]], hy: 0.4 }), dy: 0 };
  }
  if (t > 13.0 && t < 14.7) {
    const up = Math.sin((t - 13) * 9 + i) > 0;
    return { p: P(laugh, { hands: up ? [[0.22, 0.72, 0.05], [-0.2, 0.6, 0.12]] : [[0.25, 0.55, 0.1], [-0.22, 0.75, 0.0]], feet: [[0.1, -0.84, 0.05], [-0.1, -0.84, -0.05]] }), dy: Math.abs(Math.sin((t - 13) * 9 + i)) * 0.06 };
  }
  // carregando / jogando
  const mine = CRATES.filter((c) => c.th === i && t > c.tt - 0.5 && t < c.tt + 0.35)[0];
  if (mine) {
    if (t < mine.tt) return { p: P(blink(F.bravo, t, i), { lean: -0.12, hands: [[0.14, 0.8, 0.02], [-0.14, 0.8, 0.02]] }), dy: 0 };
    const k = er(t, mine.tt, mine.tt + 0.15);
    return { p: P(F.riso, { lean: 0.25 * k, hands: [[0.14, lerp(0.8, 0.35, k), lerp(0.02, 0.45, k)], [-0.14, lerp(0.8, 0.35, k), lerp(0.02, 0.45, k)]], feet: [[0.1, -0.84, 0.15], [-0.1, -0.84, -0.12]] }), dy: 0 };
  }
  // rindo e apontando
  return { p: P(blink(laugh, t, i), { lean: 0.08 + Math.sin(ph) * 0.06, hands: i % 2 ? [[0.12, 0.35, 0.45], [-0.15, 0.0, 0.18]] : [[0.15, 0.06, 0.18], [-0.15, 0.06, 0.18]] }), dy: Math.abs(Math.sin(ph)) * 0.02 };
};
const crowdHand = (i: number): V3 => [CROWD_X[i] + 0.05, LEDGE + 1.18, 0];
const PILE: [number, number, number][] = [[-0.38, 0.3, 0.35], [0.4, 0.28, -0.42], [-0.08, 0.68, 0.16], [0.3, 0.82, -0.25]];
const crateState = (c: Cr, t: number, hx: number, hy: number) => {
  const bi = CRATES.filter((q) => q.bury).indexOf(c);
  const pileE: V3 = bi >= 0 ? [EVENTS.filter((e) => e.t < BURST)[EVENTS.filter((e) => e.t < BURST).length - 1].x + PILE[bi][0], EVENTS.filter((e) => e.t < BURST)[EVENTS.filter((e) => e.t < BURST).length - 1].y + PILE[bi][1], 0.05] : [0, 0, 0];
  const end: V3 = c.bury ? pileE : slot(c);
  const endR = c.bury ? PILE[bi][2] : 0;
  if (t < c.tt - 0.5) return null;
  const S = crowdHand(c.th);
  if (t < c.tt) return { pos: S, rz: 0, gold: false, ry: 0.2 };
  if (t < c.tl) {
    const k = (t - c.tt) / FLY;
    const peak = Math.max(S[1], end[1]) + 0.9;
    const y = (1 - k) * (1 - k) * S[1] + 2 * (1 - k) * k * (peak + 0.4) + k * k * end[1];
    return { pos: [lerp(S[0], end[0], k), y, 0] as V3, rz: lerp(Math.PI * 2.2, endR, k) * (c.th % 2 ? 1 : -1), gold: false, ry: (1 - k) * 0.6 };
  }
  if (c.bury) {
    if (t < BURST) { const shake = t > 14.6 ? Math.sin(t * 70) * 0.015 * er(t, 14.6, 17) : 0; return { pos: [end[0] + shake, end[1], end[2]] as V3, rz: endR, gold: false, ry: 0 }; }
    const k = er(t, BURST, BURST_E); const sl = slot(c);
    const out: V3 = [end[0] + (end[0] - hx) * 1.6, end[1] + 0.9, 0.3];
    const k1 = clamp01(k * 2), k2 = clamp01(k * 2 - 1);
    const p: V3 = k < 0.5 ? [lerp(end[0], out[0], k1), lerp(end[1], out[1], k1), lerp(0.05, 0.3, k1)] : [lerp(out[0], sl[0], k2), lerp(out[1], sl[1], k2), lerp(0.3, 0, k2)];
    return { pos: p, rz: lerp(endR, 0, k) + Math.sin(k * Math.PI) * 2, gold: k > 0.6, ry: 0 };
  }
  void hy;
  const sq = 1 - Math.max(0, 1 - (t - c.tl) / 0.12) * 0.06;
  return { pos: slot(c), rz: 0, gold: t > c.tl + 0.2, ry: 0, s: sq };
};

const drawRay = (x: CanvasRenderingContext2D) => { const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "rgba(255,200,90,0)"); g.addColorStop(0.15, "rgba(255,190,80,.9)"); g.addColorStop(1, "rgba(255,150,30,0)"); x.fillStyle = g; x.beginPath(); x.moveTo(20, 512); x.lineTo(44, 512); x.lineTo(64, 0); x.lineTo(0, 0); x.closePath(); x.fill(); };
const drawGlow = (x: CanvasRenderingContext2D) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, "rgba(255,230,160,1)"); g.addColorStop(0.25, "rgba(255,180,60,.6)"); g.addColorStop(1, "rgba(255,140,20,0)"); x.fillStyle = g; x.fillRect(0, 0, 256, 256); };
const drawStar = (x: CanvasRenderingContext2D) => { x.clearRect(0, 0, 256, 256); x.translate(128, 128); for (let i = 0; i < 10; i++) { x.rotate(Math.PI / 5); const g = x.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.beginPath(); x.moveTo(-4, 0); x.lineTo(0, i % 2 ? 70 : 120); x.lineTo(4, 0); x.fill(); } };
const SPR = (k: string, draw: (x: CanvasRenderingContext2D) => void) => basic("#fff", { map: tex(k, 256, 256, draw), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }, `spr_${k}`);

const STARS = Array.from({ length: 220 }, (_, i) => { const r = (n: number) => { const s = Math.sin(i * 127.1 + n * 311.7) * 43758.5453; return s - Math.floor(s); }; return { x: (r(1) - 0.5) * 18, y: r(2) * 16 - 2, z: -1.5 - r(3) * 4, s: 0.012 + r(4) * 0.03, g: r(5) > 0.6, ph: r(6) * 6 }; });

const World: React.FC<{ t: number }> = ({ t }) => {
  const K = useKit();
  const { camera, scene } = useThree();
  scene.background = new THREE.Color("#030303");
  const h = heroAt(t);
  // câmera
  const shot = (() => {
    if (t < 3.0) return { look: [-1.55, 3.0, 0] as V3, d: 14.2 - t * 0.4 };
    if (t >= 7.6 && t < 8.9) return { look: [-2.9, LEDGE + 0.8, 0] as V3, d: 5.8 };
    if (t >= 13.0 && t < 14.6) return { look: [-2.9, LEDGE + 0.8, 0] as V3, d: 5.8 };
    if (t >= 14.6 && t < BURST_E + 0.2) return { look: [h.x * 0.5, h.y + 0.85, 0] as V3, d: 4.3 + (t - 14.6) * 0.15 };
    if (t >= 27.7 && t < 29.3) return { look: [-2.2, LEDGE + 1.1, 0] as V3, d: 5.0, up: 0.0 };
    if (t >= 29.3) { const k = er(t, 29.3, 32.4); return { look: [h.x, h.y + 0.7 - k * 0.5, 0] as V3, d: lerp(3.4, 6.2, k) }; }
    const cy = h.y + (t > 17.5 ? 0.7 : 1.1);
    return { look: [t > 19 ? -0.55 : 0.0, cy, 0] as V3, d: t > 17.5 ? 6.2 : 5.6 };
  })();
  const c = camera as THREE.PerspectiveCamera;
  c.fov = 40; c.near = 0.05; c.far = 80;
  const lk = new THREE.Vector3(...shot.look);
  c.position.set(lk.x + 0.25, lk.y + 0.25, shot.d); c.lookAt(lk); c.updateProjectionMatrix();

  // herói
  const buried = t > 11.05 && t < BURST;
  const burstK = er(t, 14.6, BURST);
  let hp: SPose;
  const lastLand = CRATES.filter((q) => !q.bury && t >= q.tl && t < q.tl + 0.3)[0];
  if (buried) hp = P(t > 11.8 ? F.raiva : F.panico, { lean: 0.1, feet: [[0.1, -0.62, 0.1], [-0.1, -0.62, 0.0]], hands: [[0.08, t > 11.8 ? 0.95 : 0.5, 0.05], [-0.18, 0.2, 0.2]] });
  else if (h.jumping) hp = P(F.firme, { lean: 0.15, feet: [[0.1, -0.62 + Math.sin(h.k * Math.PI) * 0.1, 0.15], [-0.1, -0.7, -0.1]], hands: [[0.22, 0.45, 0.1], [-0.22, 0.3, 0.1]] });
  else if (t > 29.3) hp = stand(blink({ ...F.sorriso, smile: 0.7 } as Face, t, 1), t, { hands: [[0.1, 0.05, -0.02], [-0.17, 0.03, 0.06]], hx: 0.05 });
  else if (lastLand && t < lastLand.tl + 0.3 && lastLand.tl > 1) hp = crouch(F.bravo);
  else if (t < 0.4) hp = stand(blink(F.cansado, t, 1), t);
  else hp = stand(blink(t > BURST ? F.firme : { ...F.firme, smile: 0 } as Face, t, 1), t);
  const heroY = buried ? h.y - 0.08 : h.y;
  const glowS = 0.55 + 0.08 * Math.sin(t * 5) + (t > BURST ? 0.25 : 0);

  return (
    <group>
      {/* estrelas */}
      {STARS.map((s, i) => <mesh key={i} geometry={DOT} position={[s.x, s.y, s.z]} scale={s.s * 2} material={basic(s.g ? "#ffc65a" : "#ffffff", { transparent: true, opacity: 0.35 + 0.4 * Math.abs(Math.sin(t * 1.3 + s.ph)), depthWrite: false }, `st${s.g ? 1 : 0}${Math.round(Math.abs(Math.sin(t * 1.3 + s.ph)) * 5)}`)} />)}
      {/* buraco: paredes, chão e beirada */}
      <Block c={[-4.15, LEDGE / 2 - 1, -0.2]} s={[6.3, LEDGE + 2, 1.2]} />
      <Block c={[3.65, (LEDGE + 0.6) / 2 - 1, -0.2]} s={[5.3, LEDGE + 2.6, 1.2]} />
      <Block c={[0, -0.5, -0.2]} s={[2.0, 1, 1.2]} top={false} />
      {/* fundo do buraco com faixas de tijolo e cantos internos marcados */}
      <mesh geometry={BOX} material={M.wallIn} position={[0, LEDGE / 2, -0.78]} scale={[2.0, LEDGE + 2, 0.06]} />
      {Array.from({ length: 16 }, (_, i) => <mesh key={`bk${i}`} geometry={BOX} material={basic("#26262a", {}, "brick")} position={[0, i * 0.5 + 0.25, -0.745]} scale={[2.0, 0.018, 0.01]} />)}
      {[-1, 1].map((k) => <mesh key={`ck${k}`} geometry={BOX} material={M.rim} position={[k * 0.99, LEDGE / 2, -0.76]} scale={[0.03, LEDGE + 2, 0.03]} />)}
      <mesh geometry={BOX} material={M.rim} position={[0, 0.0, -0.2]} scale={[2.0, 0.04, 1.2]} />
      {/* multidão */}
      {CROWD_X.map((x, i) => { const { p, dy } = crowdPose(i, t); return <Fig key={i} K={K} p={p} at={[x, LEDGE + dy, 0]} yaw={R * 0.55} m={M.crowd} />; })}
      {/* caixas */}
      {CRATES.map((cr, i) => { const s = crateState(cr, t, h.x, h.y); return s ? <Crate key={i} c={cr} pos={s.pos} rz={s.rz} ry={s.ry} gold={s.gold} s={(s as any).s ?? 1} /> : null; })}
      {/* pedras no soterramento */}
      {t > 10.9 && t < BURST + 0.6 && [[-0.6, 0.95], [0.6, 1.05], [0.05, 1.25], [-0.3, 1.2], [0.45, 0.6]].map(([dx, dy], i) => {
        const k = er(t, BURST, BURST + 0.6); const ex = EVENTS.filter((e) => e.t < BURST); const b = ex[ex.length - 1];
        return <mesh key={i} position={[b.x + dx + dx * k * 3, b.y + dy * (t < 11.1 ? 1 + (11.1 - t) * 6 : 1) + k * 1.5 - k * k * 3, 0.1]} rotation={[i, t * k * 4, i * 2]} scale={0.1 + (i % 3) * 0.03} material={M.rock}><dodecahedronGeometry args={[1, 0]} /></mesh>;
      })}
      {/* herói */}
      <group>
        <mesh geometry={PLANE} position={[h.x, heroY + HIP + 0.12, 0.2]} scale={glowS * 1.3} material={SPR("glow", drawGlow)} />
        <Fig K={K} p={hp} at={[h.x, heroY, 0.02]} yaw={t > 29.3 ? -0.25 : h.jumping ? (h.dir || 1) * 0.8 : -0.15} m={M.hero} />
        <mesh geometry={PLANE} position={[h.x + 0.02, heroY + HIP + 0.1, 0.09]} scale={0.11 + 0.02 * Math.sin(t * 8)} material={SPR("glowC", drawGlow)} />
      </group>
      {/* brilho de impacto quando a caixa cai */}
      {CRATES.map((cr, i) => { const a = t - cr.tl; if (a < 0 || a > 0.28) return null; const s = cr.bury ? null : slot(cr); const p = s ?? [h.x, h.y + 0.9, 0.2]; return <mesh key={`i${i}`} geometry={PLANE} position={[p[0], p[1] + CH / 2, 0.35]} rotation-z={a * 3} scale={0.9 * (1 - a / 0.28) + 0.2} material={SPR("star", drawStar)} />; })}
      {/* raios dourados e explosão */}
      {t > 14.6 && t < BURST + 0.9 && (() => { const ex = EVENTS.filter((e) => e.t < BURST); const b = ex[ex.length - 1]; const o = t < BURST ? burstK : 1 - er(t, BURST, BURST + 0.9);
        return <group position={[b.x, b.y + 0.6, 0.4]}>
          {Array.from({ length: 9 }, (_, i) => { const a = -1.3 + i * 0.33 + Math.sin(t * 2 + i) * 0.05; const L = (1 + burstK * 3) * (0.7 + (i % 3) * 0.2); return <mesh key={i} geometry={PLANE} rotation-z={a} position={[Math.sin(-a) * L / 2, Math.cos(a) * L / 2, 0]} scale={[0.22 + burstK * 0.2, L, 1]} material={basic("#fff", { map: tex("ray", 64, 512, drawRay), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }, `ray${Math.round(o * 10)}`)} />; })}
          <mesh geometry={PLANE} scale={0.6 + burstK * 1.6 + (t > BURST ? 3 * er(t, BURST, BURST + 0.3) : 0)} material={basic("#fff", { map: tex("glow", 256, 256, drawGlow), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }, `bg${Math.round(o * 10)}`)} />
        </group>; })()}
      {/* poeira dourada no final */}
      {t > 29.3 && Array.from({ length: 60 }, (_, i) => { const r = (n: number) => { const s = Math.sin(i * 91.7 + n * 47.3) * 43758.5; return s - Math.floor(s); }; const a = ((t - 29.3) * (0.25 + r(1) * 0.3) + r(2)) % 1; return <mesh key={`d${i}`} geometry={DOT} position={[h.x + (r(3) - 0.5) * 2.4 + Math.sin(a * 6 + i) * 0.15, h.y + 2.6 - a * 3.2, 0.3 + r(4) * 0.4]} scale={0.03 + r(5) * 0.03} material={basic("#ffc65a", { transparent: true, opacity: Math.sin(a * Math.PI) * 0.9, blending: THREE.AdditiveBlending, depthWrite: false }, `dust${Math.round(Math.sin(a * Math.PI) * 6)}`)} />; })}
    </group>
  );
};

export const EscadaPalavras: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const flash = Math.max(0, 1 - Math.abs(t - BURST) / 0.25);
  const fadeEnd = er(t, END_T - 0.4, END_T);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {ok && t < END_T && (
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 3, 12] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <World t={t} />
        </ThreeCanvas>
      )}
      <AbsoluteFill style={{ background: "#fff3d0", opacity: flash * 0.85 }} />
      <AbsoluteFill style={{ background: "#000", opacity: fadeEnd }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
