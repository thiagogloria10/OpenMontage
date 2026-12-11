import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Vídeo deitado 1920×1080: boneco branco brilhante numa rua de cidade desenhada em linhas,
// ícones e etiquetas que entram a cada frase da narração.
const D = "corte_elogio";
const OFF = 0.0;
export const FALA_FIM = 17.3;
const tempoCena = (t: number) => t;
export const TOTAL = FALA_FIM + CARTAO_DUR;

const GROUND = 860;
const BAND_V = 580; // topo do palco no Reels
let VERT = false; // versão Reels (1080×1920): o palco 1920×1080 entra escalado e recortado no meio
const VX = (x: number) => (!VERT ? x : x === 260 ? 600 : x === 1250 ? 1000 : Math.min(Math.max(x, 470), 1330));
const VS = () => (VERT ? 1.28 : 1);
const c = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const r01 = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], c);
const eo = (x: number) => 1 - Math.pow(1 - x, 3);
const back = (x: number) => { const k = 1.7; return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2); };
const GLOW = "drop-shadow(0 0 6px rgba(255,255,255,.95)) drop-shadow(0 0 18px rgba(255,255,255,.55))";
const GLOW_S = "drop-shadow(0 0 4px rgba(255,255,255,.9)) drop-shadow(0 0 12px rgba(255,255,255,.45))";

// ---------------------------------------------------------------- cenário
const PRED = [
  [0, 540, 50], [62, 540, 180], [256, 540, 290], [558, 540, 150], [722, 562, 140], [932, 616, 150], [1093, 588, 190], [1318, 560, 210], [1563, 565, 158], [1742, 540, 122], [1900, 550, 120],
];
const Cidade: React.FC = () => (
  <svg width={1920} height={1080} style={{ position: "absolute", inset: 0 }}>
    {PRED.map(([x, y, w], i) => {
      const cols = Math.max(2, Math.floor((w - 20) / 32));
      const rows = Math.floor((790 - y - 20) / 42);
      const wins: React.ReactNode[] = [];
      for (let rr = 0; rr < rows; rr++) for (let cc = 0; cc < cols; cc++) {
        const lit = ((i * 7 + rr * 3 + cc * 5) % 9) < 3;
        wins.push(<rect key={`${rr}-${cc}`} x={x + 14 + cc * 32} y={y + 18 + rr * 42} width={13} height={18} fill={lit ? "rgba(150,150,150,.55)" : "none"} stroke="rgba(120,120,120,.55)" strokeWidth={1.4} />);
      }
      return (
        <g key={i}>
          {i % 3 === 1 && <rect x={x + 12} y={y - 22} width={w - 24} height={22} fill="none" stroke="rgba(120,120,120,.6)" strokeWidth={2} />}
          {i === 9 && <line x1={x + 60} y1={y} x2={x + 60} y2={y - 50} stroke="rgba(120,120,120,.6)" strokeWidth={2} />}
          <rect x={x} y={y} width={w} height={790 - y} fill="#191919" stroke="rgba(120,120,120,.65)" strokeWidth={2} />
          {wins}
        </g>
      );
    })}
    <line x1={0} y1={805} x2={1920} y2={805} stroke="rgba(140,140,140,.6)" strokeWidth={2} />
    <line x1={18} y1={832} x2={1920} y2={832} stroke="rgba(120,120,120,.55)" strokeWidth={4} strokeDasharray="64 46" />
    <line x1={0} y1={GROUND} x2={1920} y2={GROUND} stroke="rgba(200,200,200,.7)" strokeWidth={3} strokeDasharray="22 14" />
  </svg>
);

// ---------------------------------------------------------------- boneco (perfil, olhando para a direita)
type Pose = { sF: number; eF: number; sB: number; eB: number; hF: number; kF: number; hB: number; kB: number; lean: number; head: number };
const P0: Pose = { sF: 4, eF: 6, sB: -4, eB: 6, hF: 0, kF: 0, hB: 0, kB: 0, lean: 0, head: 0 };
const POSES: Record<string, Pose> = {
  parado: P0,
  pensa: { ...P0, sF: 46, eF: 138, head: -4 },
  duvida: { ...P0, sF: 6, eF: 10, sB: -4, eB: 8, head: 14, lean: 2 },
  ombros: { ...P0, sF: 62, eF: 38, sB: -62, eB: -38, head: -10, lean: -2 },
  ideia: { ...P0, sF: 168, eF: 4, head: -10 },
  triste: { ...P0, sF: 2, eF: 4, sB: -2, lean: 7, head: 22 },
  segura: { ...P0, sF: 62, eF: 58, head: 6 },
  vibra: { ...P0, sF: 145, eF: -10, sB: -145, eB: 10, head: -8 },
  aponta: { ...P0, sF: 85, eF: 4 },
};
const lerpPose = (a: Pose, b: Pose, k: number): Pose => {
  const o: any = {};
  (Object.keys(a) as (keyof Pose)[]).forEach((key) => (o[key] = a[key] + (b[key] - a[key]) * k));
  return o;
};
type KF = { t: number; pose: string };
const poseAt = (t: number, kfs: KF[]): Pose => {
  let cur = POSES[kfs[0].pose];
  for (let i = 1; i < kfs.length; i++) {
    const k = eo(r01(t, kfs[i].t, kfs[i].t + 0.35));
    if (k > 0) cur = lerpPose(cur, POSES[kfs[i].pose], k);
  }
  return cur;
};
const rad = (d: number) => (d * Math.PI) / 180;
const pt = (x: number, y: number, ang: number, len: number) => [x + Math.sin(rad(ang)) * len, y + Math.cos(rad(ang)) * len];
const Seg: React.FC<{ a: number[]; b: number[]; w: number; fill?: string }> = ({ a, b, w, fill = "#f4f4f4" }) => (
  <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={fill} strokeWidth={w} strokeLinecap="round" />
);
const SegO: React.FC<{ a: number[]; b: number[]; w: number }> = ({ a, b, w }) => (
  <>
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#9a9a9a" strokeWidth={w + 3} strokeLinecap="round" />
    <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#f6f6f6" strokeWidth={w} strokeLinecap="round" />
  </>
);

const Junta: React.FC<{ p: number[]; r: number }> = ({ p, r }) => <circle cx={p[0]} cy={p[1]} r={r} fill="#fafafa" stroke="#8c8c8c" strokeWidth={2.2} />;
const Boneco: React.FC<{ x: number; pose: Pose; walk?: number; alpha?: number; scale?: number; dim?: boolean }> = ({ x, pose, walk = -1, alpha = 1, scale = 1, dim = false }) => {
  let p = { ...pose };
  let bob = 0;
  if (walk >= 0) {
    const ph = walk * Math.PI * 2;
    const s = Math.sin(ph);
    // perna da frente/de trás em oposição; o joelho dobra na fase em que a perna volta (balanço)
    const kneeF = Math.max(0, Math.cos(ph)) * 42 + 6, kneeB = Math.max(0, -Math.cos(ph)) * 42 + 6;
    const livre = p.sF === P0.sF;
    p = { ...p, hF: 28 * s, kF: kneeF, hB: -28 * s, kB: kneeB, sF: livre ? -24 * s : p.sF, eF: livre ? 16 + 10 * Math.max(0, -s) : p.eF, sB: 24 * s, eB: 16 + 10 * Math.max(0, s), lean: p.lean + 3 };
    bob = -Math.abs(Math.cos(ph)) * 7;
  }
  const hip = [0, -226 + bob];
  const up = 180 - p.lean;
  const waist = pt(hip[0], hip[1], up, 22);
  const chest = pt(hip[0], hip[1], up, 78);
  const sh = pt(hip[0], hip[1], up, 100);
  const neckB = pt(hip[0], hip[1], up, 128);
  const neckT = pt(neckB[0], neckB[1], up - p.head * 0.5, 16);
  const headC = pt(neckT[0], neckT[1], up - p.head * 0.7, 30);
  const leg = (h: number, k: number) => {
    const knee = pt(hip[0], hip[1], h, 112);
    const ank = pt(knee[0], knee[1], h - Math.abs(k), 102);
    const toe = pt(ank[0], ank[1], 90 + (h - Math.abs(k)) * 0.6, 58);
    return { knee, ank, toe };
  };
  const arm = (sA: number, e: number) => {
    const el = pt(sh[0], sh[1], sA, 92);
    const ha = pt(el[0], el[1], sA + e, 84);
    const tip = pt(ha[0], ha[1], sA + e, 18);
    return { el, ha, tip };
  };
  const lB = leg(p.hB, p.kB), lF = leg(p.hF, p.kF), aB = arm(p.sB, p.eB), aF = arm(p.sF, p.eF);
  // boneco em estilo pictograma: cabeça redonda com pescoço, tronco arredondado (ombro mais largo que a cintura),
  // braços e pernas grossos que afinam nas pontas; os membros da frente têm um contorno escuro fino que separa
  // do tronco, e os de trás são um tom mais cinza, para o corpo não virar "uma coisa só".
  const curva = (a: number[], j: number[], b: number[]) => { const cx = 2 * j[0] - (a[0] + b[0]) / 2, cy = 2 * j[1] - (a[1] + b[1]) / 2; return `M ${a[0]} ${a[1]} Q ${cx} ${cy} ${b[0]} ${b[1]}`; };
  const BR = "#fafafa", CZ = "#bdbdbd", ESC = "#151515";
  const traco = (d: string, w: number, cor: string, sep: boolean) => (
    <>
      {sep && <path d={d} fill="none" stroke={ESC} strokeWidth={w + 7} strokeLinecap="round" strokeLinejoin="round" />}
      <path d={d} fill="none" stroke={cor} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
  // cada braço/perna é UM traço só, curvo e suave, passando pela junta (sem emendas)
  const membroD = (a: number[], j: number[], b: number[]) => { const c1 = [(a[0] + j[0]) / 2, (a[1] + j[1]) / 2]; return `M ${a[0]} ${a[1]} Q ${c1[0]} ${c1[1]} ${j[0]} ${j[1]} T ${b[0]} ${b[1]}`; };
  const perna = (l: ReturnType<typeof leg>, cor: string, sep: boolean) => {
    const pe = [l.ank[0] + (l.toe[0] - l.ank[0]) * 0.8, l.ank[1] + (l.toe[1] - l.ank[1]) * 0.8];
    return traco(membroD(hip, l.knee, l.ank), 27, cor, sep);
  };
  const braco = (a: ReturnType<typeof arm>, cor: string, sep: boolean) => traco(membroD(sh, a.el, a.ha), 22, cor, sep);
  // tronco: contorno com ombro largo e arredondado, cintura mais fina
  const ax = (q: number[], dist: number, lado: number) => { const u = rad(up); return [q[0] + Math.sin(u) * dist + Math.cos(u) * lado, q[1] + Math.cos(u) * dist - Math.sin(u) * lado]; };
  const tA = ax(hip, 112, 0); // topo do ombro
  const P = (d: number, l: number) => ax(hip, d, l).map((v) => v.toFixed(1)).join(" ");
  const tronco = `M ${P(0, -28)} Q ${P(-24, 0)} ${P(0, 28)} Q ${P(40, 26)} ${P(64, 32)} Q ${P(100, 40)} ${P(110, 22)} Q ${P(118, 0)} ${P(110, -22)} Q ${P(100, -40)} ${P(64, -32)} Q ${P(40, -26)} ${P(0, -28)} Z`;
  const pescoco = ax(hip, 112, 0), cab = pt(tA[0], tA[1], up - p.head * 0.6, 44);
  return (
    <svg width={600} height={700} viewBox="-300 -560 600 700" style={{ position: "absolute", left: x - 300 * scale, top: GROUND - 560 * scale, width: 600 * scale, height: 700 * scale, opacity: alpha, overflow: "visible", filter: dim ? "drop-shadow(0 0 6px rgba(255,255,255,.35))" : GLOW }}>
      <g opacity={dim ? 0.55 : 1}>
        {perna(lB, CZ, false)}
        {braco(aB, CZ, false)}
        <path d={tronco} fill={BR} stroke={BR} strokeWidth={8} strokeLinejoin="round" />
        {/* pescoço curto e cabeça */}
        <line x1={pescoco[0]} y1={pescoco[1]} x2={cab[0]} y2={cab[1]} stroke={BR} strokeWidth={22} strokeLinecap="round" />
        <circle cx={cab[0]} cy={cab[1] - 6} r={35} fill={BR} />
        {perna(lF, BR, false)}
        {braco(aF, BR, true)}
      </g>
    </svg>
  );

};

// ---------------------------------------------------------------- elementos
const Pill: React.FC<{ txt: string; size?: number }> = ({ txt, size = 34 }) => (
  <div style={{ fontFamily: "PopK", fontWeight: 800, fontSize: size, color: "#fff", border: `${Math.max(4, size / 7)}px solid #fff`, borderRadius: 999, padding: `${size * 0.16}px ${size * 0.72}px`, whiteSpace: "nowrap", lineHeight: 1.15, filter: GLOW_S, background: "rgba(20,20,20,.55)" }}>{txt}</div>
);
const S = { fill: "none", stroke: "#fff", strokeWidth: 5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const Ico: React.FC<{ w: number; h: number; children: React.ReactNode; vb?: string }> = ({ w, h, children, vb }) => (
  <svg width={w} height={h} viewBox={vb ?? `0 0 ${w} ${h}`} style={{ overflow: "visible", filter: GLOW_S }}>{children}</svg>
);
const Calendario: React.FC<{ n: number; w?: number }> = ({ n, w = 130 }) => (
  <Ico w={w} h={w * 1.08} vb="0 0 130 140">
    <rect x={5} y={14} width={120} height={122} rx={14} {...S} />
    <path d="M 5 44 L 125 44" {...S} />
    <rect x={7} y={16} width={116} height={28} rx={12} fill="rgba(255,255,255,.85)" />
    <line x1={36} y1={4} x2={36} y2={24} {...S} /><line x1={94} y1={4} x2={94} y2={24} {...S} />
    <text x={65} y={38} textAnchor="middle" style={{ fontFamily: "PopK", fontWeight: 800, fontSize: 15, fill: "#222" }}>DIA</text>
    <text x={65} y={116} textAnchor="middle" style={{ fontFamily: "PopK", fontWeight: 800, fontSize: n >= 10 ? 58 : 66, fill: "#fff" }}>{n}</text>
  </Ico>
);
const Nota: React.FC<{ w?: number }> = ({ w = 150 }) => (
  <Ico w={w} h={w * 0.55} vb="0 0 150 82">
    <rect x={4} y={4} width={142} height={74} rx={6} {...S} />
    <circle cx={75} cy={41} r={20} {...S} strokeWidth={4} />
    <text x={75} y={53} textAnchor="middle" style={{ fontFamily: "PopK", fontWeight: 800, fontSize: 32, fill: "#fff" }}>$</text>
    <circle cx={22} cy={41} r={4} fill="#fff" /><circle cx={128} cy={41} r={4} fill="#fff" />
  </Ico>
);
const Txt: React.FC<{ t: string; size: number }> = ({ t, size }) => (
  <div style={{ fontFamily: "PopK", fontWeight: 800, fontSize: size, color: "#fff", filter: GLOW, lineHeight: 1 }}>{t}</div>
);
const Casa = () => (<Ico w={140} h={130}><path d="M 10 62 L 70 8 L 130 62" {...S} /><path d="M 26 50 L 26 124 L 114 124 L 114 50" {...S} /><rect x={56} y={80} width={28} height={44} {...S} /></Ico>);
const Porta = () => (<Ico w={110} h={160}><rect x={8} y={6} width={80} height={150} {...S} /><path d="M 88 6 L 104 18 L 104 150 L 88 156" {...S} /><circle cx={76} cy={84} r={4} fill="#fff" /></Ico>);
const Sol: React.FC<{ rot?: number }> = ({ rot = 0 }) => (
  <Ico w={130} h={130}><circle cx={65} cy={65} r={28} {...S} />
    {Array.from({ length: 10 }).map((_, i) => { const a = (i / 10) * Math.PI * 2 + rad(rot); return <line key={i} x1={65 + Math.cos(a) * 42} y1={65 + Math.sin(a) * 42} x2={65 + Math.cos(a) * 58} y2={65 + Math.sin(a) * 58} {...S} strokeWidth={4} />; })}
  </Ico>
);
const Check = () => (<Ico w={54} h={54}><circle cx={27} cy={27} r={22} {...S} strokeWidth={4} /><path d="M 16 28 L 24 36 L 39 19" {...S} strokeWidth={5} /></Ico>);
const Barra: React.FC<{ k: number }> = ({ k }) => (<Ico w={250} h={40}><rect x={4} y={6} width={242} height={28} rx={14} {...S} strokeWidth={4} /><rect x={10} y={12} width={Math.max(16, 230 * k)} height={16} rx={8} fill="#fff" /></Ico>);
const Igual = () => (<Ico w={110} h={90}><rect x={8} y={14} width={94} height={18} rx={4} fill="#fff" /><rect x={8} y={56} width={94} height={18} rx={4} fill="#fff" /></Ico>);
const Lampada: React.FC<{ k: number }> = ({ k }) => (
  <Ico w={200} h={200}>
    <path d="M 75 128 Q 58 108 60 84 Q 64 52 100 50 Q 136 52 140 84 Q 142 108 125 128 Z" {...S} />
    <line x1={80} y1={142} x2={120} y2={142} {...S} /><line x1={86} y1={156} x2={114} y2={156} {...S} />
    <path d="M 88 110 L 100 92 L 112 110" {...S} strokeWidth={4} />
    {Array.from({ length: 9 }).map((_, i) => { const a = -Math.PI * 0.95 + (i / 8) * Math.PI * 0.9 * 2.1; const r0 = 66 + 8 * k, r1 = 76 + 18 * k; return <line key={i} x1={100 + Math.cos(a) * r0} y1={90 + Math.sin(a) * r0} x2={100 + Math.cos(a) * r1} y2={90 + Math.sin(a) * r1} {...S} strokeWidth={4} opacity={k} />; })}
  </Ico>
);
const Alerta = () => (<Ico w={150} h={134}><path d="M 75 8 L 144 126 L 6 126 Z" {...S} /><line x1={75} y1={50} x2={75} y2={88} {...S} strokeWidth={8} /><circle cx={75} cy={106} r={5} fill="#fff" /></Ico>);
const Seta: React.FC<{ len: number; ang?: number }> = ({ len, ang = -90 }) => (
  <Ico w={len + 40} h={len + 40} vb={`${-len / 2 - 20} ${-len / 2 - 20} ${len + 40} ${len + 40}`}>
    <g transform={`rotate(${ang + 90})`}><line x1={0} y1={len / 2} x2={0} y2={-len / 2} {...S} /><path d={`M -16 ${-len / 2 + 20} L 0 ${-len / 2} L 16 ${-len / 2 + 20}`} {...S} /></g>
  </Ico>
);
const Lista = () => (<Ico w={120} h={150}><rect x={6} y={6} width={108} height={138} rx={6} {...S} />{[34, 56, 78, 100, 122].map((y, i) => <line key={y} x1={24} y1={y} x2={i % 2 ? 80 : 96} y2={y} {...S} strokeWidth={4} />)}</Ico>);
const Olho = () => (<Ico w={150} h={80}><path d="M 6 40 Q 75 -18 144 40 Q 75 98 6 40 Z" {...S} /><circle cx={75} cy={40} r={16} {...S} /></Ico>);
const Pote: React.FC<{ k: number }> = ({ k }) => (<Ico w={120} h={150}><rect x={22} y={6} width={76} height={18} rx={4} {...S} /><rect x={10} y={30} width={100} height={114} rx={18} {...S} /><rect x={20} y={134 - 90 * k} width={80} height={90 * k} rx={8} fill="rgba(255,255,255,.9)" /></Ico>);
const Caixa: React.FC<{ kind: "q" | "x" }> = ({ kind }) => (<Ico w={120} h={120}><rect x={6} y={6} width={108} height={108} rx={10} {...S} />{kind === "q" ? <text x={60} y={86} textAnchor="middle" style={{ fontFamily: "PopK", fontWeight: 800, fontSize: 70, fill: "#fff" }}>?</text> : <path d="M 32 32 L 88 88 M 88 32 L 32 88" {...S} />}</Ico>);
const Envelope = () => (<Ico w={170} h={120}><rect x={6} y={6} width={158} height={108} rx={8} {...S} /><path d="M 8 10 L 85 70 L 162 10" {...S} /></Ico>);
const CirculoQ = () => (<Ico w={120} h={120}><circle cx={60} cy={60} r={52} {...S} /><text x={60} y={84} textAnchor="middle" style={{ fontFamily: "PopK", fontWeight: 800, fontSize: 66, fill: "#fff" }}>?</text></Ico>);
const BalaoFala: React.FC<{ txt: string }> = ({ txt }) => (
  <div style={{ position: "relative" }}>
    <div style={{ fontFamily: "PopK", fontWeight: 800, fontSize: 34, color: "#fff", border: "5px solid #fff", borderRadius: 18, padding: "14px 40px", whiteSpace: "nowrap", filter: GLOW_S, minWidth: 560, textAlign: "center" }}>{txt}</div>
  </div>
);

// bolha de pensamento: elipse + bolinhas a partir da cabeça
const Bolha: React.FC<{ k: number; w?: number; h?: number; children?: React.ReactNode }> = ({ k, w = 480, h = 250, children }) => (
  <div style={{ position: "relative", width: w, height: h }}>
    <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible", filter: GLOW_S }}>
      <ellipse cx={w / 2} cy={h / 2} rx={(w / 2 - 4) * eo(k)} ry={(h / 2 - 4) * eo(k)} {...S} />
    </svg>
    <div style={{ position: "absolute", inset: 0, display: "flex", justifyContent: "space-evenly", alignItems: "center", opacity: r01(k, 0.6, 1) }}>{children}</div>
  </div>
);
const Bolinhas: React.FC<{ k: number; x: number; y: number }> = ({ k, x, y }) => (
  <svg width={260} height={60} style={{ position: "absolute", left: x, top: y, overflow: "visible", filter: GLOW_S }}>
    {[0, 1, 2].map((i) => <circle key={i} cx={20 + i * 80} cy={30} r={(7 + i * 4) * eo(r01(k, i * 0.25, i * 0.25 + 0.4))} {...S} strokeWidth={4} />)}
  </svg>
);

// elemento posicionado (centro x,y), entra com "pop" em a e sai em b
type El = { a: number; b: number; x: number; y: number; node: (t: number) => React.ReactNode; anim?: "pop" | "sobe" | "fade" };
const Item: React.FC<{ e: El; t: number }> = ({ e, t }) => {
  if (t < e.a - 0.01 || t > e.b + 0.3) return null;
  const kin = r01(t, e.a, e.a + 0.35), kout = 1 - r01(t, e.b, e.b + 0.25);
  const anim = e.anim ?? "pop";
  const sc = anim === "pop" ? 0.55 + 0.45 * back(kin) : 1;
  const dy = anim === "sobe" ? (1 - eo(kin)) * 30 : 0;
  return (
    <div style={{ position: "absolute", left: VX(e.x), top: e.y, transform: `translate(-50%,-50%) translateY(${dy}px) scale(${sc * VS()})`, opacity: Math.min(eo(kin), kout) }}>{e.node(t)}</div>
  );
};

// ---------------------------------------------------------------- roteiro visual (tempos da narração)
// tempos escritos na narração anterior -> remapeados para a narração nova por âncoras (palavra a palavra)
const ANC: [number, number][] = [[0, 0], [100, 100]];
const T = (x: number) => {
  if (x <= ANC[0][0]) return x + OFF;
  for (let i = 1; i < ANC.length; i++) {
    const [a0, b0] = ANC[i - 1], [a1, b1] = ANC[i];
    if (x <= a1) return b0 + ((x - a0) / (a1 - a0)) * (b1 - b0) + OFF;
  }
  const [a, b] = ANC[ANC.length - 1];
  return b + (x - a) + OFF;
};
const HX = 420; // posição do boneco
const L = (a: number, b: number, x: number, y: number, txt: string, size?: number): El => ({ a: T(a), b: T(b), x, y, node: () => <Pill txt={txt} size={size} />, anim: "sobe" });
const I = (a: number, b: number, x: number, y: number, node: (t: number) => React.ReactNode, anim?: El["anim"]): El => ({ a: T(a), b: T(b), x, y, node, anim });
const contar = (t: number, a: number, b: number, n0: number, n1: number) => Math.round(interpolate(t, [T(a), T(b)], [n0, n1], c));

const Coluna: React.FC<{ children: React.ReactNode; txt: string; size?: number }> = ({ children, txt, size = 24 }) => (
  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>{children}<Pill txt={txt} size={size} /></div>
);
const ELS: El[] = [
  // 1 — quem depende de elogio / apoio pra vencer, não vai vencer
  I(0.55, 4.6, 1100, 330, () => <Coluna txt="ELOGIO"><BalaoFala txt="PARABÉNS!" /></Coluna>),
  I(2.25, 4.6, 1100, 560, () => <Coluna txt="APOIO"><BalaoFala txt="VOCÊ CONSEGUE!" /></Coluna>),
  I(3.1, 4.6, 1100, 790, () => <div style={{ display: "flex", alignItems: "center", gap: 20 }}><Caixa kind="x" /><Pill txt="NÃO VAI VENCER" size={30} /></div>),
  // 2 — processo difícil, provações, coisa antinatural
  L(5.9, 10.2, 1100, 128, "PROCESSO DIFÍCIL"),
  I(5.98, 10.2, 900, 430, (t) => <Coluna txt="DIA APÓS DIA"><Calendario n={contar(t, 5.98, 9.8, 1, 90)} w={150} /></Coluna>),
  I(7.7, 10.2, 1300, 440, () => <Coluna txt="PROVAÇÕES"><Alerta /></Coluna>),
  I(9.3, 10.2, 1100, 700, () => <Pill txt="ANTINATURAL" size={32} />),
  // 3 — ninguém acompanhando, ninguém entende
  L(10.85, 12.9, 1100, 128, "NINGUÉM ACOMPANHANDO"),
  I(12.0, 12.95, 1100, 720, () => <div style={{ display: "flex", alignItems: "center", gap: 20 }}><CirculoQ /><Pill txt="NINGUÉM ENTENDE" size={28} /></div>),
  // 4 — só você entende seu sonho
  I(12.95, 14.6, 1080, 420, (t) => <Bolha k={r01(t, T(12.95), T(13.4))}><div style={{ opacity: r01(t, T(13.4), T(13.7)) }}><Lampada k={r01(t, T(13.8), T(14.1))} /></div></Bolha>, "fade"),
  L(13.1, 14.6, 1080, 128, "SÓ VOCÊ ENTENDE SEU SONHO"),
  // 5 — disposto a suportar mesmo sem isso
  L(15.3, 17.3, 1100, 128, "DISPOSTO A SUPORTAR"),
  I(16.4, 17.3, 1250, 420, () => <Pill txt="MESMO SEM ISSO" size={30} />),
];

// poses e posições do boneco principal
const KFS: KF[] = [
  { t: 0, pose: "parado" }, { t: 0.6, pose: "duvida" }, { t: 3.0, pose: "triste" }, { t: 4.7, pose: "parado" },
  { t: 7.6, pose: "triste" }, { t: 9.0, pose: "parado" }, { t: 10.5, pose: "duvida" }, { t: 12.9, pose: "pensa" },
  { t: 14.5, pose: "parado" }, { t: 16.6, pose: "vibra" },
];
// trechos andando: [início, fim, x0, x1]
const WALKS: [number, number, number, number][] = [
  [5.0, 7.5, HX, 560],
  [14.7, 16.5, 560, 760],
];

// ---------------------------------------------------------------- composição
export const CorteElogio: React.FC<{ vertical?: boolean }> = ({ vertical = false }) => {
  VERT = vertical;
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace("PopK", `url(${staticFile(`${D}/poppins-latin-800-normal.woff2`)})`, { weight: "800" }),
      new FontFace("PopM", `url(${staticFile(`${D}/poppins-latin-500-normal.woff2`)})`, { weight: "500" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h]);
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = tempoCena(f / fps);
  const tReal = f / fps;

  // boneco principal
  let x = t < 5.0 ? HX : t > 16.5 ? 760 : 560, walk = -1;
  for (const [a, b, x0, x1] of WALKS) if (t >= a && t <= b) { x = x0 + (x1 - x0) * r01(t, a, b); walk = (t - a) * 1.6; }
  const pose = poseAt(t, KFS);

  // os outros que vão sumindo (ninguém acompanhando)
  const outros = r01(t, 10.6, 11.0) * (1 - r01(t, 11.9, 12.7));
  const flash = 0;
  const fala = tReal < FALA_FIM;
  const palco = (
    <>
          <Cidade />
          <AbsoluteFill style={{ background: `rgba(255,255,255,${flash})` }} />
          {t > 12.95 && t < 14.6 && <div style={{ opacity: 1 - r01(t, 14.4, 14.6) }}><Bolinhas k={r01(t, 12.95, 13.35)} x={690} y={470} /></div>}
          {outros > 0 && [820, 1060, 1300].map((bx, i) => <Boneco key={i} x={bx + 30 * r01(t, 10.6, 12.7) * (i + 1)} pose={P0} alpha={outros * (1 - r01(t, 11.6 + i * 0.25, 12.2 + i * 0.25))} dim />)}
          <Boneco x={x} pose={pose} walk={walk} />
          {ELS.map((e, i) => <Item key={i} e={e} t={t} />)}

          {t > 15.0 && t < 17.3 && [0, 1, 2, 3].map((i) => <div key={i} style={{ position: "absolute", left: 610 + i * 70, top: GROUND - 8, width: 46, height: 14, borderRadius: 7, border: "4px solid #fff", filter: GLOW_S, opacity: r01(t, 15.2 + i * 0.4, 15.4 + i * 0.4) }} />)}
    </>
  );
  return (
    <AbsoluteFill style={{ background: "#141414" }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      {fala && !vertical && (
        <AbsoluteFill>
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, #2a2a2a 0%, #1a1a1a 45%, #0d0d0d 100%)" }} />
          {palco}
          {/* marca d'água: águia da Foco no canto superior esquerdo */}
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 34, top: 28, width: 84, opacity: 0.75, filter: "drop-shadow(0 0 6px rgba(255,255,255,.35))" }} />
          {/* selo e rodapé */}
        </AbsoluteFill>
      )}
      {fala && vertical && (
        <AbsoluteFill>
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, #2a2a2a 0%, #1a1a1a 40%, #0b0b0b 100%)" }} />
          {/* palco 1920×1080 a 75%, mostrando do x=240 ao x=1680, com a rua em y≈1225 */}
          <div style={{ position: "absolute", left: -240 * 0.75, top: BAND_V, width: 1920, height: 1080, transform: "scale(0.75)", transformOrigin: "0 0" }}>{palco}</div>
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 130, top: 250, width: 96, opacity: 0.75, filter: "drop-shadow(0 0 6px rgba(255,255,255,.35))" }} />
        </AbsoluteFill>
      )}
      <Sequence from={Math.round(FALA_FIM * fps)} durationInFrames={Math.round(CARTAO_DUR * fps)}>
        <CartaoFoco soLogo />
      </Sequence>
    </AbsoluteFill>
  );
};
