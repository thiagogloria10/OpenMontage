import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import { useKit, Kit, Stick, SPose, F, Face, mixF, blink, V3, lerp, er, clamp01, mat, basic, tex, B, Ball, drawCity } from "../habitos_base/kit";
import { Bedroom, Blanket } from "../habitos_base/sets";

// "A luta de todo dia": a Disciplina (boneco dourado) acorda e enfrenta, um por um, o Conforto (que aperta o
// "+5 MIN" do despertador), as Desculpas ("Talvez amanhã") e a Preguiça. Cada um vencido vira um ícone de holograma
// no topo. No fim ela sai pela porta iluminada e corre na chuva ao amanhecer: "A gente levanta mesmo assim."
export const FPS = 30;
const D = "luta_disciplina";
const INTER = "InterLD";
export const END_T = 42.6;
export const CARD_T = 42.6;
export const TOTAL = CARD_T + CARTAO_DUR;
const STAND = 0.875;
const DIST = 1.5;
const R = Math.PI / 2;

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const f = new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" });
    f.load().then((l) => { document.fonts.add(l); return document.fonts.ready; }).then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

// ------------------------------------------------------------------ personagens
type Who = "dis" | "con" | "des" | "pre";
const COL: Record<Who, string> = { dis: "#e8b04b", con: "#3c8fe0", des: "#7262f2", pre: "#e2553a" };
const NAME: Record<Who, string> = { dis: "DISCIPLINA", con: "CONFORTO", des: "DESCULPAS", pre: "PREGUIÇA" };
const LCOL: Record<Who, string> = { dis: "#ffcf5a", con: "#8fd0ff", des: "#ffffff", pre: "#ffb27a" };
const FLAT: Record<string, THREE.Material> = {};
const flat = (w: Who) => (FLAT[w] ??= new THREE.MeshBasicMaterial({ color: COL[w] }));
const HOLO: Record<string, THREE.Material> = {};
const holo = (w: Who, o: number) => { const k = `${w}${Math.round(o * 20)}`; return (HOLO[k] ??= new THREE.MeshBasicMaterial({ color: new THREE.Color(COL[w]).lerp(new THREE.Color("#ffffff"), 0.45), transparent: true, opacity: 0.9 * o, blending: THREE.AdditiveBlending, depthWrite: false })); };
const ACC = { band: new THREE.MeshBasicMaterial({ color: "#1d2b57" }), beanie: new THREE.MeshBasicMaterial({ color: "#1f5aa8" }), beanieR: new THREE.MeshBasicMaterial({ color: "#16457f" }), pom: new THREE.MeshBasicMaterial({ color: "#d6ecff" }), hood: new THREE.MeshBasicMaterial({ color: "#5446c8" }), mask: new THREE.MeshBasicMaterial({ color: "#2a1210" }), out: new THREE.MeshBasicMaterial({ color: "#0a0a0c", side: THREE.BackSide }) };
// acessórios na cabeça (cabeça do palito tem raio 0.142, origem no centro, rosto em +z)
const Acc: React.FC<{ w: Who; K: Kit }> = ({ w, K }) => {
  if (w === "dis") return (<group>
    <mesh geometry={K.G.cylO} material={ACC.out} rotation-x={-0.15} position={[0, 0.05, -0.004]} scale={[0.152, 0.058, 0.152]} />
    <mesh geometry={K.G.cylO} material={ACC.band} rotation-x={-0.15} position={[0, 0.05, -0.004]} scale={[0.146, 0.05, 0.146]} />
    <mesh geometry={K.G.ball} material={ACC.band} position={[0, 0.07, -0.15]} rotation={[0.6, 0, 0.5]} scale={[0.025, 0.07, 0.012]} />
    <mesh geometry={K.G.ball} material={ACC.band} position={[0.03, 0.04, -0.15]} rotation={[0.9, 0, -0.4]} scale={[0.022, 0.065, 0.012]} />
  </group>);
  if (w === "con") return (<group>
    <mesh geometry={K.G.ball} material={ACC.out} position={[0, 0.045, -0.01]} scale={[0.166, 0.15, 0.166]} />
    <mesh geometry={K.G.ball} material={ACC.beanie} position={[0, 0.05, -0.01]} scale={[0.152, 0.14, 0.152]} />
    <mesh geometry={K.G.cyl} material={ACC.beanieR} position={[0, 0.03, -0.005]} scale={[0.156, 0.045, 0.156]} />
    <mesh geometry={K.G.ball} material={ACC.pom} position={[0, 0.2, -0.01]} scale={0.04} />
  </group>);
  if (w === "des") return (<group>
    <mesh geometry={K.G.ball} material={ACC.out} position={[0, 0.02, -0.04]} scale={[0.178, 0.172, 0.168]} />
    <mesh geometry={K.G.ball} material={ACC.hood} position={[0, 0.02, -0.04]} scale={[0.164, 0.158, 0.155]} />
  </group>);
  return (<group>
    <mesh geometry={K.G.cyl} material={ACC.mask} position={[0, 0.075, 0]} rotation-x={-0.1} scale={[0.146, 0.035, 0.146]} />
    {[-0.05, 0.05].map((x) => <mesh key={x} geometry={K.G.ball} material={ACC.mask} position={[x, 0.08, 0.13]} scale={[0.04, 0.03, 0.02]} />)}
  </group>);
};
// nome flutuando em cima da cabeça
const labelTex = (w: Who) => tex(`lbl_${w}`, 512, 96, (x) => { x.clearRect(0, 0, 512, 96); x.font = `800 58px ${INTER}`; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "rgba(0,0,0,.8)"; x.shadowBlur = 10; x.fillStyle = LCOL[w]; x.fillText(NAME[w], 256, 50); });
const SPR: Record<string, THREE.SpriteMaterial> = {};
const Label: React.FC<{ w: Who; p: V3; o?: number }> = ({ w, p, o = 1 }) => {
  const m = (SPR[w] ??= new THREE.SpriteMaterial({ map: labelTex(w), depthTest: false, transparent: true }));
  m.opacity = o;
  return <sprite material={m} position={p} scale={[0.86, 0.16, 1]} renderOrder={10} />;
};
type Ch = { w: Who; p: SPose; pos: V3; yaw: number; rz?: number; rx?: number; holo?: number; vis?: number; label?: boolean };
const Char: React.FC<{ K: Kit; c: Ch }> = ({ K, c }) => {
  const h = c.holo ?? 0;
  if ((c.vis ?? 1) <= 0.01) return null;
  if (h > 0.02 && (c.vis ?? 1) < 0.55) return null;
  const m = flat(c.w);
  // altura da cabeça no mundo (aproximada) para o nome
  const up = new THREE.Vector3(0, 0.86, 0).applyEuler(new THREE.Euler(c.rx ?? 0, 0, c.rz ?? 0));
  return (
    <group>
      <group position={c.pos} rotation={[0, 0, c.rz ?? 0]}>
        <Stick K={K} p={c.p} pos={[0, 0, 0]} yaw={c.yaw} rx={c.rx ?? 0} m={m} acc={<Acc w={c.w} K={K} />} />
      </group>
      {c.label !== false && <Label w={c.w} p={[c.pos[0] + up.x, c.pos[1] + up.y + 0.2, c.pos[2]]} o={(c.vis ?? 1)} />}
    </group>
  );
};

// ------------------------------------------------------------------ poses (palito nativo: origem no quadril, frente +z)
const P = (face: Face, o: Partial<SPose>): SPose => ({ face, lean: 0, hands: [[0.16, 0.02, 0.05], [-0.16, 0.02, 0.05]], feet: [[0.08, -0.84, 0.02], [-0.08, -0.84, 0.02]], ...o });
const mv = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const bl = (a: SPose, b: SPose, k: number): SPose => ({ face: mixF(a.face, b.face, k), lean: lerp(a.lean ?? 0, b.lean ?? 0, k), side: lerp(a.side ?? 0, b.side ?? 0, k), hx: lerp(a.hx ?? 0, b.hx ?? 0, k), hy: lerp(a.hy ?? 0, b.hy ?? 0, k), hz: lerp(a.hz ?? 0, b.hz ?? 0, k), feet: [mv(a.feet[0], b.feet[0], k), mv(a.feet[1], b.feet[1], k)], hands: [mv(a.hands[0], b.hands[0], k), mv(a.hands[1], b.hands[1], k)], poleA: b.poleA ?? a.poleA });
const guard = (face: Face, t: number, s = 0): SPose => { const b = Math.sin(t * 6 + s) * 0.015; return P(face, { lean: 0.12, feet: [[0.1, -0.8 + b, 0.2], [-0.1, -0.8 + b, -0.2]], hands: [[0.08, 0.6, 0.26], [-0.1, 0.55, 0.18]], hy: 0, poleA: [[1, -1, -0.3], [-1, -1, -0.3]] }); };
const punch = (face: Face, k: number): SPose => P(face, { lean: 0.15 + 0.2 * k, feet: [[0.1, -0.8, 0.32], [-0.1, -0.8, -0.28]], hands: [[0.04, 0.6, 0.26 + 0.34 * k], [-0.1, 0.55, 0.15]], poleA: [[1, -1, -0.3], [-1, -1, -0.3]] });
const kick = (face: Face, k: number): SPose => P(face, { lean: -0.3 * k, feet: [[0.08, -0.84 + 0.75 * k, 0.08 + 0.55 * k], [-0.08, -0.84, -0.05]], hands: [[0.14, 0.45, 0.2], [-0.2, 0.35, -0.1]] });
const point = (face: Face, t: number): SPose => P(face, { lean: -0.05, feet: [[0.1, -0.84, 0.1], [-0.1, -0.84, -0.12]], hands: [[0.05, 0.62 + Math.sin(t * 9) * 0.03, 0.55], [-0.2, 0.18, -0.05]], hy: 0.1 });
const grapple = (face: Face, t: number, push = 0): SPose => P(face, { lean: 0.38 + push * 0.12, feet: [[0.12, -0.74, 0.3], [-0.12, -0.78, -0.4]], hands: [[0.15, 0.5 + Math.sin(t * 14) * 0.02, 0.5], [-0.15, 0.48, 0.5]] });
const walk = (ph: number, face: Face, run = 0): SPose => {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  const amp = 1 + run * 0.6;
  return P(face, { lean: 0.06 + run * 0.22,
    feet: [[0.07, -0.84 + Math.max(0, c) * 0.13 * amp, s * 0.3 * amp], [-0.07, -0.84 + Math.max(0, -c) * 0.13 * amp, -s * 0.3 * amp]],
    hands: run > 0.5 ? [[0.14, 0.3 - s * 0.12, 0.12 - s * 0.22], [-0.14, 0.3 + s * 0.12, 0.12 + s * 0.22]] : [[0.13, 0.02, 0.04 - s * 0.2], [-0.13, 0.02, 0.04 + s * 0.2]] });
};
const lieFeet: [V3, V3] = [[0.08, -0.86, 0.02], [-0.08, -0.86, 0.0]];
const sitFeet: [V3, V3] = [[0.09, -0.02, 0.82], [-0.09, -0.02, 0.8]];

// ------------------------------------------------------------------ texturas e cenários
const drawNightCity = (x: CanvasRenderingContext2D) => {
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#071027"); g.addColorStop(1, "#143066"); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 26; i++) { const w = 30 + ((i * 53) % 60), h = 120 + ((i * 97) % 260), bx = (i * 41) % 1024; x.fillStyle = i % 2 ? "#0b1836" : "#0e1d40"; x.fillRect(bx, 512 - h, w, h);
    for (let r = 0; r < h / 16; r++) for (let c = 0; c < w / 10; c++) if (((i * 7 + r * 3 + c * 5) % 6) === 0) { x.fillStyle = "rgba(255,196,110,.85)"; x.fillRect(bx + 3 + c * 10, 512 - h + 6 + r * 16, 4, 6); } }
};
const drawRain = (x: CanvasRenderingContext2D) => { x.clearRect(0, 0, 256, 256); x.strokeStyle = "rgba(200,220,255,.55)"; x.lineWidth = 1.2; for (let i = 0; i < 70; i++) { const a = (i * 73) % 256, b = (i * 151) % 256; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 4, b + 22); x.stroke(); } };
const drawDawn = (x: CanvasRenderingContext2D) => {
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, "#2a2a4a"); g.addColorStop(0.5, "#c56a3a"); g.addColorStop(0.78, "#ffb25a"); g.addColorStop(1, "#ffd68a"); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 30; i++) { const w = 26 + ((i * 53) % 50), h = 60 + ((i * 97) % 160), bx = (i * 37) % 1024; x.fillStyle = "rgba(40,24,30,.75)"; x.fillRect(bx, 512 - h, w, h); }
};
const Rain: React.FC<{ t: number; p: V3; s: [number, number]; o?: number; rep?: number }> = ({ t, p, s, o = 0.5, rep = 3 }) => {
  const tx = tex("rain", 256, 256, drawRain, rep, rep);
  tx.offset.set(0, (t * 2.4) % 1);
  return <mesh position={p} material={basic("#ffffff", { map: tx, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending }, `rain${o}`)}><planeGeometry args={s} /></mesh>;
};
const drawClock = (txt: string) => (x: CanvasRenderingContext2D) => { x.fillStyle = "#14100a"; x.fillRect(0, 0, 256, 128); x.font = `800 86px ${INTER}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#ffb43a"; x.shadowColor = "#ff8a00"; x.shadowBlur = 16; x.fillText(txt, 128, 68); };
const drawBtn = (x: CanvasRenderingContext2D) => { x.fillStyle = "#0e2238"; x.fillRect(0, 0, 256, 128); x.strokeStyle = "#7fc4ff"; x.lineWidth = 8; x.strokeRect(6, 6, 244, 116); x.font = `800 62px ${INTER}`; x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#cfeaff"; x.fillText("+5 MIN", 128, 68); };

const Clock: React.FC<{ K: Kit; p: V3; txt: string; flash: number }> = ({ K, p, txt, flash }) => (
  <group position={p} rotation-y={-0.5}>
    <B K={K} p={[0, 0, 0]} s={[0.34, 0.2, 0.14]} m={mat("#e8782a", 0.5, 0, {}, "clk")} g="rbox" />
    {[-0.11, 0.11].map((x) => <Ball key={x} K={K} p={[x, 0.12, 0]} s={0.05} m={mat("#e8782a", 0.5, 0, {}, "clk")} />)}
    <mesh position={[0, 0, 0.072]} material={basic("#fff", { map: tex(`clk${txt}`, 256, 128, drawClock(txt)), toneMapped: false }, `clkm${txt}`)}><planeGeometry args={[0.28, 0.14]} /></mesh>
    {flash > 0 && <mesh position={[0, 0, 0.08]} material={basic("#ffb43a", { transparent: true, opacity: 0.35 * flash, blending: THREE.AdditiveBlending, depthWrite: false }, "clkF")}><planeGeometry args={[0.5, 0.3]} /></mesh>}
  </group>
);
const BtnPad: React.FC<{ p: V3; press: number }> = ({ p, press }) => (
  <group position={p} rotation={[-0.3, -0.9, 0]} scale={1 - press * 0.06}>
    <mesh material={basic("#fff", { map: tex("btn", 256, 128, drawBtn), toneMapped: false }, "btnm")}><planeGeometry args={[0.26, 0.13]} /></mesh>
    {press > 0.3 && <mesh position={[0, 0, 0.01]} material={basic("#7fc4ff", { transparent: true, opacity: 0.4 * press, blending: THREE.AdditiveBlending, depthWrite: false }, "btnF")}><planeGeometry args={[0.4, 0.24]} /></mesh>}
  </group>
);
const WinRoom: React.FC<{ K: Kit; t: number }> = ({ K, t }) => (
  <group>
    <ambientLight intensity={0.35} color="#7088c8" />
    <directionalLight position={[0, 3, -4]} intensity={0.6} color="#6f8fff" />
    <directionalLight position={[2, 3, 4]} intensity={0.35} color="#ffd2a0" />
    <mesh position={[0, 1.5, -2.6]} material={basic("#fff", { map: tex("ncity", 1024, 512, drawNightCity), toneMapped: false }, "ncm")}><planeGeometry args={[7, 3.5]} /></mesh>
    <Rain t={t} p={[0, 1.5, -2.2]} s={[6, 3.4]} o={0.35} />
    {/* parede com janelão */}
    <B K={K} p={[-5.0, 1.6, -2.0]} s={[6.4, 3.2, 0.1]} m={mat("#131a2e", 0.9, 0, {}, "wr")} />
    <B K={K} p={[5.0, 1.6, -2.0]} s={[6.4, 3.2, 0.1]} m={mat("#131a2e", 0.9, 0, {}, "wr")} />
    <B K={K} p={[0, 0.3, -1.85]} s={[30, 0.6, 0.1]} m={basic("#0c0f1a", {}, "base")} />
    <B K={K} p={[0, 0.25, -2.0]} s={[3.8, 0.5, 0.1]} />
    <B K={K} p={[0, 3.6, -2.0]} s={[16, 1.6, 0.1]} m={mat("#131a2e", 0.9, 0, {}, "wr")} />
    <B K={K} p={[0, 3.0, -2.0]} s={[3.8, 0.4, 0.1]} m={mat("#131a2e", 0.9, 0, {}, "wr")} />
    {[-1.2, -0.4, 0.4, 1.2].map((x) => <B key={x} K={K} p={[x, 1.65, -1.98]} s={[0.05, 2.3, 0.06]} m={mat("#0a0e1a", 0.6, 0, {}, "mull")} />)}
    <B K={K} p={[0, 1.65, -1.98]} s={[3.8, 0.04, 0.06]} m={mat("#0a0e1a", 0.6, 0, {}, "mull")} />
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, 6]} material={mat("#0b0908", 0.95, 0, {}, "flW")}><planeGeometry args={[30, 18]} /></mesh>
    <mesh rotation-x={-Math.PI / 2} position={[0, 0.003, -0.6]} material={basic("#6f8fff", { transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false }, "flr")}><planeGeometry args={[3.6, 2]} /></mesh>
    {/* sofá e planta ao fundo */}
    <B K={K} p={[-2.4, 0.3, -1.6]} s={[1.4, 0.55, 0.6]} m={mat("#1d2238", 0.9, 0, {}, "sof")} g="rbox2" />
    <B K={K} p={[2.3, 0.25, -1.7]} s={[0.3, 0.5, 0.3]} m={mat("#2a1d18", 0.8, 0, {}, "pt")} g="rbox" />
    <Ball K={K} p={[2.3, 0.75, -1.7]} s={[0.35, 0.4, 0.3]} m={mat("#1c3a2a", 0.8, 0, {}, "plt")} />
  </group>
);
const flashAt = (t: number, a: number, d = 0.3) => Math.max(0, 1 - Math.abs(t - a) / d);

// ------------------------------------------------------------------ roteiro dos planos
type Shot = { cam: { pos: V3; look: V3; fov: number }; node: React.ReactNode; bg: string };
const cam = (pos: V3, look: V3, fov = 40) => ({ pos, look, fov });
const sceneAt = (K: Kit, t: number): Shot => {
  // ---------------- quarto: Conforto aperta o +5 MIN
  if (t < 12.3) {
    const fs = (a: number, b: number) => er(t, a, b);
    // disciplina: deitada → senta → empurrada → deitada → senta brava → empurra → levanta
    let rx = -1.35, hip: V3 = [0, 0.66, -0.35];
    let face: Face = F.sono;
    const up1 = fs(1.5, 2.5) * (1 - fs(3.6, 4.3));
    const up2 = fs(6.3, 7.2);
    const up = Math.max(up1, up2);
    rx = lerp(-1.35, -0.12, up);
    hip = [0, lerp(0.66, 0.64, up), lerp(-0.35, -0.4, up)];
    if (t > 1.5) face = blink(mixF(F.sono, F.cansado, up), t, 1);
    if (t > 3.6 && t < 4.6) face = F.triste;
    if (t > 6.3) face = blink(F.bravo, t, 2);
    const shove = fs(8.4, 8.8) * (1 - fs(9.6, 10.2));
    const standK = fs(10.5, 11.3);
    let disP = P(face, { lean: lerp(0, 0.05, up), feet: up > 0.01 ? [mv(lieFeet[0], sitFeet[0], up), mv(lieFeet[1], sitFeet[1], up)] : lieFeet, hands: [[0.16, 0.3, 0.32], [-0.16, 0.3, 0.32]], hy: up2 > 0.5 ? 0.6 * fs(7.2, 7.8) : 0 });
    let disYaw = 0;
    if (t > 7.6) { disYaw = lerp(0, 0.9, fs(7.6, 8.3)); disP = { ...disP, hy: 0.2, hands: [[0.16, lerp(0.3, 0.55, shove), lerp(0.32, 0.62, shove)], [-0.16, lerp(0.3, 0.52, shove), lerp(0.32, 0.6, shove)]], lean: 0.05 + shove * 0.3, face: shove > 0.3 ? F.raiva : F.bravo }; }
    let disPos: V3 = hip, disRx = rx;
    if (standK > 0) {
      disPos = mv(hip, [0.95, STAND, 0.05], standK); disRx = lerp(rx, 0, standK); disYaw = lerp(disYaw, 0.35, standK);
      disP = bl(disP, guard(F.firme, t), standK);
    }
    // conforto em pé ao lado da cama
    const press = Math.max(flashAt(t, 0.6, 0.25), flashAt(t, 5.3, 0.25), flashAt(t, 2.2, 0.2));
    const push = fs(3.1, 3.6) * (1 - fs(4.3, 4.8));
    const fly = fs(8.8, 10.6);
    let conP = P(blink(F.sorriso, t, 3), { lean: 0.25, feet: [[0.1, -0.84, 0.05], [-0.1, -0.84, -0.08]], hands: [[0.1, lerp(0.42, 0.36, press), lerp(0.32, 0.4, press)], [-0.12, 0.38, 0.3]] });
    if (push > 0) conP = bl(conP, P(F.sorriso, { lean: 0.45, feet: conP.feet, hands: [[0.12, 0.2, 0.62], [-0.12, 0.25, 0.6]] }), push);
    let conPos: V3 = [1.05, STAND, -0.42];
    let conRz = 0;
    const hol = fs(9.4, 10.0);
    if (t > 8.6) {
      const k = fs(8.6, 8.9);
      conP = bl(conP, P(F.panico, { lean: -0.3, feet: [[0.1, -0.7, 0.2], [-0.1, -0.84, -0.1]], hands: [[0.3, 0.6, 0.1], [-0.3, 0.6, 0.1]] }), k);
      conPos = [1.05 + fly * 1.6, STAND + Math.sin(fly * Math.PI) * 0.7, -0.42 + fly * 0.3];
      conRz = -fly * 2.2;
    }
    const conVis = 1 - fs(10.2, 10.8);
    const clockTxt = t < 5.3 ? "5:00" : "5:05";
    const c0 = cam([2.0, 1.9, 1.75], [0.5, 0.9, -0.6], 40), c1 = cam([2.1, 1.75, 2.6], [0.55, 0.95, -0.4], 42);
    const ck = fs(9.8, 12.3);
    return {
      bg: "#06070c",
      cam: { pos: mv(c0.pos, c1.pos, ck), look: mv(c0.look, c1.look, ck), fov: lerp(c0.fov, c1.fov, ck) },
      node: <group>
        <ambientLight intensity={0.06} color="#ffcf9a" />
        <hemisphereLight args={["#ffb070", "#120c08", 0.08]} />
        <pointLight position={[1.3, 1.05, -1.0]} intensity={7} distance={4.5} decay={1.4} color="#ffa040" />
        <pointLight position={[-1.5, 2.2, 0.5]} intensity={1.2} distance={6} decay={1.4} color="#5a78ff" />
        <Bedroom K={K} mood="dark" lamp={1} window={false} />
        <Blanket K={K} mood="dark" h={0.55} z={0.35} />
        <Clock K={K} p={[0.95, 0.72, -0.85]} txt={clockTxt} flash={flashAt(t, 5.4, 0.5)} />
        <Char K={K} c={{ w: "dis", p: disP, pos: disPos, yaw: disYaw, rx: disRx }} />
        <Char K={K} c={{ w: "con", p: conP, pos: conPos, yaw: -R - 0.25, rz: conRz, holo: hol, vis: conVis }} />
        {t < 8.7 && <BtnPad p={[conPos[0] - 0.33, 1.28 - press * 0.03, conPos[2] + 0.12]} press={press} />}
      </group>,
    };
  }
  // ---------------- caminha até o janelão
  if (t < 15.3) {
    const k = (t - 12.3) / 3.0;
    const z = lerp(1.3, -0.3, er(t, 12.3, 15.1));
    const ph = (t - 12.3) * 1.6;
    const p = er(t, 14.8, 15.3) > 0 ? bl(walk(ph, F.firme), guard(F.firme, t), er(t, 14.8, 15.3)) : walk(ph, F.firme);
    return {
      bg: "#06070c",
      cam: cam([0.35, 1.55, z + 2.3 - k * 0.4], [0, 1.2, z - 1.5], 42),
      node: <group><WinRoom K={K} t={t} /><Char K={K} c={{ w: "dis", p, pos: [0, STAND, z], yaw: Math.PI }} /></group>,
    };
  }
  // ---------------- luta 1: Desculpas
  if (t < 23.8) {
    const appear = er(t, 15.4, 16.0);
    let dX = -0.55, dRz = 0, dY = STAND, dP = guard(blink(F.firme, t, 1), t);
    let eX = 0.55, eRz = 0, eY = STAND, eP = point(blink(F.sorriso, t, 2), t);
    let eHolo = appear < 1 ? 1 : 0, eVis = appear < 1 ? (Math.sin(t * 60) > 0 ? appear : appear * 0.4) : 1;
    // chute das Desculpas
    if (t > 18.5) { const k = er(t, 18.5, 18.9) * (1 - er(t, 19.3, 19.7)); eP = bl(guard(F.bravo, t), kick(F.bravo, 1), k); }
    if (t > 18.85) {
      const k = er(t, 18.85, 20.2);
      dX = -0.55 - k * 0.9; dY = STAND + Math.sin(k * Math.PI) * 0.45 - er(t, 19.9, 20.3) * 0.7; dRz = k * Math.PI * 0.5 * 1.0 + Math.sin(k * Math.PI) * 1.2;
      dP = P(F.panico, { lean: -0.2, feet: [[0.1, -0.7, 0.25], [-0.1, -0.75, -0.1]], hands: [[0.3, 0.55, 0.1], [-0.3, 0.55, 0.1]] });
    }
    if (t > 20.3) { dRz = R; dY = 0.14; dX = -1.45; dP = P(F.cansado, { feet: lieFeet, hands: [[0.25, 0.2, 0.1], [-0.25, 0.25, 0.1]] }); }
    if (t > 20.8) { const k = er(t, 20.8, 21.5); dRz = lerp(R, 0, k); dY = lerp(0.14, STAND, k); dX = lerp(-1.45, -0.65, k); dP = bl(dP, guard(F.raiva, t), k); }
    if (t > 21.5) { const k = er(t, 21.5, 21.95) * (1 - er(t, 22.5, 22.9)); dX = lerp(-0.65, -0.3, er(t, 21.5, 21.9)); dP = punch(F.raiva, k); }
    if (t > 21.95) {
      const k = er(t, 21.95, 22.9);
      eX = 0.55 + k * 0.9; eY = STAND + Math.sin(k * Math.PI) * 0.35 - er(t, 22.6, 22.95) * 0.73; eRz = -Math.min(R, k * R * 1.1);
      eP = P(F.panico, { lean: -0.2, feet: [[0.1, -0.7, 0.2], [-0.1, -0.75, -0.1]], hands: [[0.3, 0.5, -0.1], [-0.3, 0.5, -0.1]] });
    }
    if (t > 22.9) { eRz = -R; eY = 0.14; eX = 1.45; eP = P(F.cansado, { feet: lieFeet, hands: [[0.25, 0.2, 0.1], [-0.25, 0.25, 0.1]] }); eHolo = er(t, 23.0, 23.3) > 0 ? 1 : 0; eVis = 1 - er(t, 23.2, 23.7); }
    const shake = flashAt(t, 21.98, 0.15) * 0.04 + flashAt(t, 18.9, 0.15) * 0.03;
    const c = cam([0 + Math.sin(t * 50) * shake, 1.45, 4.3 - er(t, 15.3, 18) * 0.5], [0, 1.32, 0], 40);
    return {
      bg: "#06070c", cam: c,
      node: <group>
        <WinRoom K={K} t={t} />
        <Char K={K} c={{ w: "dis", p: dP, pos: [dX, dY, 0], yaw: R, rz: dRz }} />
        {eVis > 0.01 && <Char K={K} c={{ w: "des", p: eP, pos: [eX, eY, 0], yaw: -R, rz: eRz, holo: eHolo, vis: eVis }} />}
        {flashAt(t, 21.98, 0.18) > 0 && <Ball K={K} p={[0.22, 1.45, 0.05]} s={0.22 * flashAt(t, 21.98, 0.18) + 0.05} m={basic("#ffe9a8", { transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }, "hit")} />}
      </group>,
    };
  }
  // ---------------- luta 2: Preguiça
  if (t < 34.0) {
    const appear = er(t, 24.0, 24.7);
    let dX = 0.35, dY = STAND, dRz = 0, dYaw = -R, dP = guard(blink(F.firme, t, 1), t);
    let pX = -0.75, pY = STAND, pRz = 0, pYaw = R, pP = guard(blink({ ...F.cansado, smile: 0.3 }, t, 2), t, 1);
    let pHolo = appear < 1 ? 1 : 0, pVis = appear < 1 ? (Math.sin(t * 60) > 0 ? appear : appear * 0.4) : 1;
    if (t < 24.3) { const k = er(t, 23.8, 24.3); dX = lerp(-0.3, 0.35, k); dYaw = lerp(R, -R, k); dP = walk((t - 23.8) * 2, F.firme); }
    // agarra e empurra
    if (t > 24.9) {
      const k = er(t, 24.9, 25.5);
      const wob = Math.sin(t * 3.1) * 0.05;
      pX = lerp(-0.75, -0.28 + wob, k); dX = lerp(0.35, 0.3 + wob, k);
      pP = bl(pP, grapple(F.bravo, t, 1), k);
      dP = bl(dP, P(blink(F.raiva, t, 3), { ...grapple(F.raiva, t), lean: 0.3, feet: [[0.12, -0.62, 0.25], [-0.12, -0.7, -0.45]] }), k);
      dY = lerp(STAND, 0.78, k);
    }
    // arremesso por cima do ombro
    if (t > 29.9) {
      const k = er(t, 29.9, 31.0);
      pX = lerp(-0.28, 1.25, k); pY = STAND + Math.sin(k * Math.PI) * 0.95 - er(t, 30.8, 31.05) * 0.73; pRz = -k * Math.PI * 1.5;
      pP = P(F.panico, { lean: 0, feet: [[0.1, -0.7, 0.1], [-0.1, -0.75, -0.1]], hands: [[0.3, 0.5, 0.1], [-0.3, 0.5, 0.1]] });
      dP = bl(dP, P(F.raiva, { lean: 0.5 - k * 0.6, feet: [[0.12, -0.72, 0.2], [-0.12, -0.78, -0.3]], hands: [[0.15, 0.7 - k * 0.3, 0.1 - k * 0.3], [-0.15, 0.7 - k * 0.3, 0.05 - k * 0.3]] }), er(t, 29.9, 30.2));
      dYaw = lerp(-R, R, er(t, 30.3, 30.9)); dY = lerp(0.78, STAND, k);
    }
    if (t > 31.0) { pRz = -Math.PI * 1.5; pY = 0.14; pX = 1.25; pP = P(F.exausto, { feet: lieFeet, hands: [[0.25, 0.2, 0.1], [-0.25, 0.25, 0.1]] }); dP = guard(blink(F.firme, t, 1), t); pHolo = er(t, 32.6, 32.9) > 0 ? 1 : 0; pVis = 1 - er(t, 32.8, 33.4); }
    const shake = flashAt(t, 31.0, 0.18) * 0.05;
    return {
      bg: "#06070c",
      cam: cam([0.1 + Math.sin(t * 50) * shake, 1.45, 4.0 - er(t, 24, 29) * 0.4], [0.1, 1.32, 0], 40),
      node: <group>
        <WinRoom K={K} t={t} />
        <Char K={K} c={{ w: "dis", p: dP, pos: [dX, dY, 0.05], yaw: dYaw, rz: dRz }} />
        {pVis > 0.01 && <Char K={K} c={{ w: "pre", p: pP, pos: [pX, pY, -0.05], yaw: pYaw, rz: pRz, holo: pHolo, vis: pVis }} />}
      </group>,
    };
  }
  // ---------------- porta iluminada
  if (t < 37.0) {
    const z = lerp(1.4, -0.9, er(t, 34.0, 36.9));
    const op = er(t, 34.0, 34.8);
    return {
      bg: "#050505",
      cam: cam([0.45, 1.35, z + 2.4], [0, 1.15, -1.6], 44),
      node: <group>
        <ambientLight intensity={0.25} color="#ffcf9a" />
        <pointLight position={[0, 1.2, -1.3]} intensity={8 * op} distance={6} decay={1.2} color="#ffcf70" />
        <B K={K} p={[-3.4, 1.6, -1.5]} s={[6, 3.2, 0.1]} m={mat("#2a1d14", 0.9, 0, {}, "dw")} />
        <B K={K} p={[3.4, 1.6, -1.5]} s={[6, 3.2, 0.1]} m={mat("#2a1d14", 0.9, 0, {}, "dw")} />
        <B K={K} p={[0, 2.65, -1.5]} s={[0.8, 1.1, 0.1]} m={mat("#2a1d14", 0.9, 0, {}, "dw")} />
        <mesh position={[0, 1.05, -1.56]} material={basic("#ffe7a0", { toneMapped: false }, "door")}><planeGeometry args={[0.8, 2.1]} /></mesh>
        <group position={[-0.4, 0, -1.5]} rotation-y={-1.25 * op}><B K={K} p={[0.4, 1.05, 0]} s={[0.8, 2.1, 0.05]} m={mat("#4a3020", 0.7, 0, {}, "doorP")} /></group>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0, 6]} material={mat("#1a1410", 0.4, 0.2, {}, "flD2")}><planeGeometry args={[30, 18]} /></mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.004, -0.6]} material={basic("#ffcf70", { transparent: true, opacity: 0.25 * op, blending: THREE.AdditiveBlending, depthWrite: false }, "doorF")}><planeGeometry args={[0.9, 1.8]} /></mesh>
        <Char K={K} c={{ w: "dis", p: walk((t - 34) * 1.6, F.firme), pos: [0, STAND, z], yaw: Math.PI }} />
      </group>,
    };
  }
  // ---------------- corrida na rua, chuva, amanhecer
  const run = (t - 37) * 2.2;
  const off = (t - 37) * 4.2;
  const sun = er(t, 38, 42.5);
  return {
    bg: "#140c10",
    cam: cam([1.9, 1.15, 2.4], [0, 0.95, -0.2], 42),
    node: <group>
      <ambientLight intensity={0.35 + sun * 0.25} color="#ffb070" />
      <directionalLight position={[-3, 2, -5]} intensity={1.4 + sun} color="#ffb050" />
      <directionalLight position={[3, 3, 4]} intensity={0.4} color="#9ab0ff" />
      <mesh position={[0, 2.0, -7]} material={basic("#fff", { map: tex("dawn", 1024, 512, drawDawn), toneMapped: false }, "dawnm")}><planeGeometry args={[22, 9]} /></mesh>
      <Ball K={K} p={[-3.5, lerp(0.4, 1.8, sun), -6.8]} s={0.8} m={basic("#ffe2a0", { toneMapped: false }, "sun")} />
      <mesh position={[-3.5, lerp(0.4, 1.8, sun), -6.75]} material={basic("#ffb050", { transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }, "sunG")}><circleGeometry args={[2.2, 40]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, -2]} material={mat("#2a2228", 0.15, 0.45, {}, "road")}><planeGeometry args={[30, 12]} /></mesh>
      {Array.from({ length: 14 }, (_, i) => { const x = ((i * 1.4 - off) % 19.6 + 19.6) % 19.6 - 9.8; return <B key={i} K={K} p={[x, 0.006, -2.2]} s={[0.7, 0.01, 0.08]} m={basic("#e8d8b0", {}, "lane")} />; })}
      {/* calçada, grade e postes passando */}
      <B K={K} p={[0, 0.05, 0.2]} s={[30, 0.1, 1.6]} m={mat("#3a3036", 0.3, 0.3, {}, "walk")} />
      <B K={K} p={[0, 0.65, -0.85]} s={[30, 0.04, 0.04]} m={mat("#1a1418", 0.5, 0.6, {}, "rail")} />
      <B K={K} p={[0, 0.35, -0.85]} s={[30, 0.03, 0.03]} m={mat("#1a1418", 0.5, 0.6, {}, "rail")} />
      {Array.from({ length: 30 }, (_, i) => { const x = ((i * 0.5 - off) % 15 + 15) % 15 - 7.5; return <B key={`r${i}`} K={K} p={[x, 0.36, -0.85]} s={[0.03, 0.62, 0.03]} m={mat("#1a1418", 0.5, 0.6, {}, "rail")} />; })}
      {Array.from({ length: 4 }, (_, i) => { const x = ((i * 4 - off) % 16 + 16) % 16 - 8; return <group key={`l${i}`} position={[x, 0, -1.0]}><B K={K} p={[0, 1.5, 0]} s={[0.06, 3, 0.06]} m={mat("#141014", 0.5, 0.5, {}, "pole")} /><Ball K={K} p={[0, 3.0, 0.15]} s={0.1} m={basic("#ffd890", { toneMapped: false }, "lampB")} /><pointLight position={[0, 2.8, 0.3]} intensity={1.5} distance={3} decay={1.5} color="#ffc070" /></group>; })}
      {/* carro passando ao fundo */}
      {(() => { const x = 9 - ((t - 37) * 5.5) % 20; return <group position={[x, 0, -3.6]}><B K={K} p={[0, 0.35, 0]} s={[1.8, 0.4, 0.8]} m={mat("#c8582a", 0.35, 0.3, {}, "car")} g="rbox" /><B K={K} p={[-0.1, 0.68, 0]} s={[1.0, 0.32, 0.7]} m={mat("#1a1c24", 0.2, 0.4, {}, "carW")} g="rbox" /><Ball K={K} p={[-0.92, 0.36, 0.25]} s={0.07} m={basic("#fff2c0", { toneMapped: false }, "hl")} /></group>; })()}
      <Rain t={t} p={[0.6, 1.3, 0.9]} s={[5, 3.5]} o={0.45} rep={4} />
      <Char K={K} c={{ w: "dis", p: { ...walk(run, blink(F.firme, t, 1), 1), hy: 0.45 }, pos: [0, STAND + 0.1 + Math.abs(Math.sin(run * Math.PI * 2)) * 0.04 - 0.04, 0.25], yaw: R - 0.55 }} />
    </group>,
  };
};

const World: React.FC<{ t: number }> = ({ t }) => {
  const K = useKit();
  const { camera, scene } = useThree();
  const s = sceneAt(K, t);
  scene.background = new THREE.Color(s.bg);
  const c = camera as THREE.PerspectiveCamera;
  c.fov = s.cam.fov; c.near = 0.05; c.far = 60;
  const lk = new THREE.Vector3(...s.cam.look); const ps = new THREE.Vector3(...s.cam.pos); ps.sub(lk).multiplyScalar(DIST).add(lk);
  c.position.copy(ps); c.lookAt(new THREE.Vector3(...s.cam.look)); c.updateProjectionMatrix();
  return <>{s.node}</>;
};

// ------------------------------------------------------------------ ícones de holograma no topo
const ICON: { w: Who; t: number; x: number }[] = [{ w: "con", t: 10.6, x: 210 }, { w: "pre", t: 33.4, x: 540 }, { w: "des", t: 23.6, x: 870 }];
const HoloIcon: React.FC<{ w: Who; t: number; x: number; now: number }> = ({ w, t, x, now }) => {
  const k = er(now, t, t + 0.45);
  if (k <= 0) return null;
  const c = new THREE.Color(COL[w]).lerp(new THREE.Color("#ffffff"), 0.35).getStyle();
  const flick = now - t < 0.5 ? (Math.sin(now * 70) > 0 ? 1 : 0.5) : 1;
  const bob = Math.sin(now * 2 + x) * 3;
  return (
    <div style={{ position: "absolute", left: x - 70, top: 290 + bob, width: 140, textAlign: "center", opacity: k * flick, transform: `scale(${0.6 + 0.4 * k})` }}>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 26, color: LCOL[w] === "#ffffff" ? "#c9c2ff" : LCOL[w], textShadow: "0 2px 8px rgba(0,0,0,.8)" }}>{NAME[w]}</div>
      <svg width={110} height={150} viewBox="0 0 110 150" style={{ filter: `drop-shadow(0 0 8px ${c})` }}>
        <g fill="none" stroke={c} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" opacity={0.95}>
          <circle cx={55} cy={22} r={15} />
          <path d="M55 40 V92 M55 52 L32 84 M55 52 L78 84 M55 92 L38 138 M55 92 L72 138" />
        </g>
        <g fill="none" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" opacity={0.6}>
          <circle cx={55} cy={22} r={15} />
          <path d="M55 40 V92 M55 52 L32 84 M55 52 L78 84 M55 92 L38 138 M55 92 L72 138" />
        </g>
      </svg>
    </div>
  );
};
// frases
const CAPS: { a: number; b: number; l1: string; l2: string; c2: string }[] = [
  { a: 16.1, b: 18.7, l1: "“TALVEZ", l2: "AMANHÃ.”", c2: "#b9b0ff" },
  { a: 26.8, b: 30.7, l1: "MESMO QUANDO", l2: "É DIFÍCIL...", c2: "#ffc23a" },
  { a: 38.2, b: 42.4, l1: "A GENTE LEVANTA", l2: "MESMO ASSIM.", c2: "#ffc23a" },
];
const Captions: React.FC<{ t: number }> = ({ t }) => (
  <>{CAPS.map((c, i) => {
    const o1 = er(t, c.a, c.a + 0.2) * (1 - er(t, c.b - 0.3, c.b)), o2 = er(t, c.a + 0.45, c.a + 0.7) * (1 - er(t, c.b - 0.3, c.b));
    if (o1 <= 0) return null;
    const pop = 1 + 0.15 * (1 - er(t, c.a + 0.45, c.a + 0.75));
    return (
      <div key={i} style={{ position: "absolute", left: 120, width: 840, top: 478, textAlign: "center", fontFamily: INTER, fontWeight: 800, color: "#fff", textShadow: "0 4px 14px rgba(0,0,0,.85)" }}>
        <div style={{ fontSize: 58, letterSpacing: 1, opacity: o1 }}>{c.l1}</div>
        <div style={{ fontSize: 84, lineHeight: 1.0, color: c.c2, opacity: o2, transform: `scale(${pop})`, WebkitTextStroke: "2px rgba(0,0,0,.5)" }}>{c.l2}</div>
      </div>
    );
  })}</>
);

export const LutaDisciplina: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const white = flashAt(t, 37.0, 0.35);
  const fadeEnd = er(t, END_T - 0.45, END_T);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {ok && t < END_T && (
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1.5, 4] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <World t={t} />
        </ThreeCanvas>
      )}
      {t < END_T && <>{ICON.map((i) => <HoloIcon key={i.w} w={i.w} t={i.t} x={i.x} now={t} />)}<Captions t={t} /></>}
      <AbsoluteFill style={{ background: "#fff8e0", opacity: white }} />
      <AbsoluteFill style={{ background: "#000", opacity: fadeEnd }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
