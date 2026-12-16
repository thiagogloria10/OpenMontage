import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL_OLD from "./palavras.json";
import PAL from "./palavras_voz2.json";

// ==================================================================
// "A corda" — Plano explicado: bonecos de traço com brilho dourado, uma cena por frase,
// legenda palavra por palavra, narração Aquele Plot + música baixa, assinatura da Foco.
// ==================================================================
const D = "corda_esforco";
export const FPS = 30;
export const FALA = 35.0; // fim das cenas no tempo da 1ª narração (34,4 s)
// narração Voz 2 (36,5 s): as cenas foram escritas no tempo da 1ª narração e são reajustadas palavra por palavra
const NEW_S = (PAL as [string, number, number][]).map((w) => w[1]);
const OLD_S = (PAL_OLD as [string, number, number][]).map((w) => w[1]);
export const FIM = (PAL as [string, number, number][])[NEW_S.length - 1][2] + 0.6;
const warp = (t: number) => {
  if (t <= NEW_S[0]) return t;
  for (let i = 0; i < NEW_S.length - 1; i++) if (t < NEW_S[i + 1]) return OLD_S[i] + ((t - NEW_S[i]) / (NEW_S[i + 1] - NEW_S[i])) * (OLD_S[i + 1] - OLD_S[i]);
  return OLD_S[OLD_S.length - 1] + (t - NEW_S[NEW_S.length - 1]);
};
export const TOTAL = FIM + CARTAO_DUR;
const GOLD = "#e8b04b", GOLD2 = "#ffd98a", WHITE = "#f3f1ec", GRAY = "#8d8fa3", RED = "#ef6a5a", ROPE = "#c8964a";
const BG1 = "#07080f", BG2 = "#141728";
const MONT = "MontK", INTER = "InterK", BARLOW = "BarlowK";
const GROUND = 1150;

// ------------------------------------------------------------------ utilidades
type V = [number, number];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const spring = (t: number, a: number, dur = 0.5) => { const x = (t - a) / dur; if (x <= 0) return 0; if (x >= 1) return 1; return 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
const fmt = (v: number) => v.toFixed(1).replace(".", ",");

// cenas: [início, fim]
const SC: [number, number][] = [[0, 3.15], [3.15, 6.95], [6.95, 11.0], [11.0, 13.5], [13.5, 15.6], [15.6, 19.2], [19.2, 21.2], [21.2, 25.7], [25.7, 28.75], [28.75, FALA]];
const XF = 0.28; // fusão entre cenas
const vis = (t: number, i: number) => { const [a, b] = SC[i]; const fi = i === 0 ? 1 : er(t, a - XF / 2, a + XF / 2); const fo = i === SC.length - 1 ? 1 : 1 - er(t, b - XF / 2, b + XF / 2); return Math.min(fi, fo); };

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace(MONT, `url(${staticFile(`${D}/montserrat-latin-900-normal.woff2`)})`, { weight: "900" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace(BARLOW, `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
      new FontFace(BARLOW, `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};

// ------------------------------------------------------------------ boneco de traço
type StickP = { x: number; y?: number; s?: number; lean?: number; hand?: V | null; hand2?: V | null; glow?: number; col?: string; op?: number; t: number; stride?: number; arms?: "down" | "up" | "shrug" | "back"; ph?: number; face?: number };
// hand = alvo das mãos em coordenadas absolutas (segura a corda); lean em graus (+ = para trás, à direita)
const Stick: React.FC<StickP> = ({ x, y = GROUND, s = 1, lean = 0, hand = null, hand2 = null, glow = 0, col = WHITE, op = 1, t, stride = 0, arms = "down", ph = 0, face = 0 }) => {
  if (op <= 0.01) return null;
  const br = Math.sin(t * 2.4 + ph) * 2;
  const hipL: V = [0, -150 + br * 0.3];
  const a = (lean * Math.PI) / 180;
  const neck: V = [hipL[0] + Math.sin(a) * 120, hipL[1] - Math.cos(a) * 120 + br];
  const head: V = [neck[0] + Math.sin(a) * 46, neck[1] - Math.cos(a) * 46];
  const sh: V = [lerp(hipL[0], neck[0], 0.88), lerp(hipL[1], neck[1], 0.88)];
  const sp = 34 + stride * 34;
  const fL: V = [-sp - stride * 18, 0], fR: V = [sp, 0];
  const knee = (f: V, sd: number): V => [lerp(hipL[0], f[0], 0.5) + sd * 8 - stride * 10, lerp(hipL[1], f[1], 0.5) + 2];
  const toL = (p: V): V => [(p[0] - x) / s, (p[1] - y) / s];
  const armTo = (target: V, sd: number) => {
    const e: V = [lerp(sh[0], target[0], 0.5) + sd * 6, lerp(sh[1], target[1], 0.5) + 22];
    return `M${sh[0]},${sh[1]} Q${e[0]},${e[1]} ${target[0]},${target[1]}`;
  };
  let h1: V, h2: V;
  if (hand) { h1 = toL(hand); h2 = toL(hand2 ?? [hand[0] + 26 * s, hand[1]]); }
  else if (arms === "up") { h1 = [sh[0] - 60, sh[1] - 110]; h2 = [sh[0] + 60, sh[1] - 110]; }
  else if (arms === "shrug") { h1 = [sh[0] - 78, sh[1] - 20]; h2 = [sh[0] + 78, sh[1] - 20]; }
  else if (arms === "back") { h1 = [head[0] - 34, head[1] - 6]; h2 = [head[0] + 34, head[1] - 6]; }
  else { h1 = [sh[0] - 34, sh[1] + 118]; h2 = [sh[0] + 34, sh[1] + 118]; }
  const sw = 11;
  const body = (
    <g stroke={col} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d={`M${fL[0]},${fL[1]} Q${knee(fL, -1)[0]},${knee(fL, -1)[1]} ${hipL[0]},${hipL[1]}`} />
      <path d={`M${fR[0]},${fR[1]} Q${knee(fR, 1)[0]},${knee(fR, 1)[1]} ${hipL[0]},${hipL[1]}`} />
      <path d={`M${hipL[0]},${hipL[1]} L${neck[0]},${neck[1]}`} />
      <path d={armTo(h1, -1)} />
      <path d={armTo(h2, 1)} />
      <circle cx={head[0]} cy={head[1]} r={36} fill={BG1} />
    </g>
  );
  return (
    <g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
      {glow > 0 && <g filter="url(#glow)" opacity={glow}>{React.cloneElement(body, { stroke: GOLD, strokeWidth: sw + 10 })}</g>}
      {body}
      {hand && <g fill={col}><circle cx={h1[0]} cy={h1[1]} r={9} /><circle cx={h2[0]} cy={h2[1]} r={9} /></g>}
      {/* rosto */}
      <g fill={col}>
        <circle cx={head[0] - 12} cy={head[1] - 2 - face * 2} r={4.5} />
        <circle cx={head[0] + 12} cy={head[1] - 2 - face * 2} r={4.5} />
      </g>
      <path d={`M${head[0] - 12},${head[1] + 16} Q${head[0]},${head[1] + 16 + face * 10} ${head[0] + 12},${head[1] + 16}`} stroke={col} strokeWidth={4} fill="none" strokeLinecap="round" />
    </g>
  );
};

// medidor de força
const Gauge: React.FC<{ x: number; y: number; r: number; v: number; max?: number; label?: string; sepia?: boolean }> = ({ x, y, r, v, max = 8, label = "FORÇA", sepia = false }) => {
  const ang = (val: number) => (-220 + (val / max) * 260) * (Math.PI / 180);
  const face = sepia ? "#efe4cc" : "#f3f1ec", ink = sepia ? "#3a2f22" : "#11131f";
  const na = ang(Math.min(max, v));
  return (
    <g>
      <rect x={x - 18} y={y - 6} width={36} height={GROUND - y + 6} fill={sepia ? "#4a3d2c" : "#2a2d40"} />
      <circle cx={x} cy={y} r={r + 14} fill={sepia ? "#4a3d2c" : "#262a3d"} />
      <circle cx={x} cy={y} r={r} fill={face} />
      {Array.from({ length: max * 2 + 1 }, (_, i) => {
        const a = ang(i / 2); const big = i % 2 === 0;
        return <line key={i} x1={x + Math.cos(a) * r * (big ? 0.8 : 0.86)} y1={y + Math.sin(a) * r * (big ? 0.8 : 0.86)} x2={x + Math.cos(a) * r * 0.94} y2={y + Math.sin(a) * r * 0.94} stroke={ink} strokeWidth={big ? 4 : 2} />;
      })}
      {Array.from({ length: max + 1 }, (_, i) => { const a = ang(i); return <text key={i} x={x + Math.cos(a) * r * 0.64} y={y + Math.sin(a) * r * 0.64 + r * 0.07} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={r * 0.17} fill={ink}>{i}</text>; })}
      <text x={x} y={y + r * 0.3} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={r * 0.11} fill={ink} letterSpacing={2} opacity={0.6}>{label}</text>
      <text x={x} y={y + r * 0.56} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={r * 0.26} fill={ink}>{fmt(v)}</text>
      <line x1={x} y1={y} x2={x + Math.cos(na) * r * 0.78} y2={y + Math.sin(na) * r * 0.78} stroke={sepia ? "#8a3b22" : "#d8463a"} strokeWidth={6} strokeLinecap="round" />
      <circle cx={x} cy={y} r={10} fill={ink} />
    </g>
  );
};

// corda: de (x0,y0) até (x1,y1) com folga (0 = esticada)
const Rope: React.FC<{ a: V; b: V; slack?: number; col?: string; w?: number }> = ({ a, b, slack = 0, col = ROPE, w = 9 }) => (
  <path d={`M${a[0]},${a[1]} Q${(a[0] + b[0]) / 2},${(a[1] + b[1]) / 2 + slack} ${b[0]},${b[1]}`} stroke={col} strokeWidth={w} fill="none" strokeLinecap="round" />
);

// barrinha de esforço sobre a cabeça
const Effort: React.FC<{ x: number; y: number; v: number; op?: number; w?: number }> = ({ x, y, v, op = 1, w = 56 }) => (
  <g opacity={op}>
    <rect x={x - w / 2} y={y} width={w} height={10} rx={5} fill="#ffffff" opacity={0.14} />
    <rect x={x - w / 2} y={y} width={w * clamp01(v)} height={10} rx={5} fill={v < 0.55 ? RED : GOLD} />
  </g>
);

const Pill: React.FC<{ x: number; y: number; txt: string; p: number; gold?: boolean; size?: number }> = ({ x, y, txt, p, gold = false, size = 34 }) => {
  if (p <= 0.01) return null;
  const w = txt.length * size * 0.62 + size * 1.2;
  return (
    <g transform={`translate(${x},${y}) scale(${lerp(0.6, 1, spring(p, 0, 1))})`} opacity={clamp01(p * 2)}>
      <rect x={-w / 2} y={-size * 0.8} width={w} height={size * 1.6} rx={size * 0.8} fill={gold ? GOLD : "#1d2033"} stroke={gold ? GOLD2 : "#ffffff"} strokeOpacity={gold ? 1 : 0.25} strokeWidth={3} />
      <text x={0} y={size * 0.35} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={size} letterSpacing={2} fill={gold ? "#16130c" : WHITE}>{txt}</text>
    </g>
  );
};

const Moon: React.FC<{ x: number; y: number; r?: number }> = ({ x, y, r = 44 }) => (
  <g><circle cx={x} cy={y} r={r * 2.4} fill={GOLD} opacity={0.06} filter="url(#glow)" /><circle cx={x} cy={y} r={r} fill="#e9e3d2" /><circle cx={x - r * 0.3} cy={y - r * 0.2} r={r * 0.18} fill="#d6cdb6" /><circle cx={x + r * 0.25} cy={y + r * 0.3} r={r * 0.12} fill="#d6cdb6" /></g>
);
const Ground: React.FC<{ col?: string }> = ({ col = "#1b1e30" }) => (
  <path d={`M0,${GROUND} Q300,${GROUND - 40} 620,${GROUND - 10} T1080,${GROUND - 20} L1080,1920 L0,1920 Z`} fill={col} />
);

// ------------------------------------------------------------------ cenas
// 1: uma pessoa puxa com tudo
const S1: React.FC<{ t: number }> = ({ t }) => {
  const pull = er(t, 0.9, 1.5), all = er(t, 2.4, 2.8);
  const gv = lerp(0, 0.35, pull) + 0.65 * all;
  const hx = 650 - pull * 10, hy = GROUND - 165;
  return (
    <g>
      <Moon x={820} y={420} />
      <Ground />
      <Gauge x={300} y={960} r={150} v={gv} max={8} />
      <Rope a={[452, 968]} b={[hx, hy]} slack={lerp(120, 0, pull)} />
      <Stick x={760} t={t} lean={lerp(0, 24 + all * 8, pull)} hand={pull > 0.05 ? [hx, hy] : null} stride={pull} glow={all} face={-all * 0.6} />
      <Effort x={790 + pull * 40} y={GROUND - 420} v={0.3 + 0.7 * pull} op={pull} w={90} />
    </g>
  );
};
// 2: oito pessoas, cada uma puxa menos
const S2: React.FC<{ t: number }> = ({ t }) => {
  const gx = 225, gy = 1000, hy = GROUND - 100;
  const gv = lerp(0, 3.9, er(t, 4.3, 5.4));
  const less = er(t, 5.6, 6.4);
  return (
    <g>
      <Moon x={860} y={430} r={34} />
      <Ground />
      <Gauge x={gx} y={gy} r={100} v={gv} max={8} />
      <Rope a={[gx + Math.sqrt(100 * 100 - (hy - gy) ** 2), hy]} b={[1010, hy]} />
      {Array.from({ length: 8 }, (_, i) => {
        const x = 400 + i * 74; const inn = spring(t, 3.35 + i * 0.09, 0.45);
        const ex = x + (1 - inn) * 500;
        return (
          <g key={i}>
            <Stick x={ex} s={0.62} t={t} ph={i} lean={20} hand={[ex - 40, hy]} stride={0.8} op={clamp01(inn * 2)} glow={0.35 * (1 - less)} />
            <Effort x={ex + 18} y={GROUND - 290} v={lerp(1, 0.45 + (i % 3) * 0.05, less)} op={clamp01(inn * 2)} w={50} />
          </g>
        );
      })}
      <Pill x={gx} y={gy - 180} txt="ESPERADO: 8,0" p={er(t, 5.9, 6.3)} size={30} />
    </g>
  );
};
// 3: o experimento, em sépia
const S3: React.FC<{ t: number }> = ({ t }) => {
  const card = er(t, 7.9, 8.4);
  const flick = 0.04 * Math.sin(t * 47) + 0.03 * Math.sin(t * 13);
  return (
    <g>
      <rect width={1080} height={1920} fill="#cdbf9e" />
      <ellipse cx={540} cy={900} rx={700} ry={800} fill="#efe3c6" opacity={0.9} />
      <rect width={1080} height={1920} fill="#2b2015" opacity={0.08 + flick} />
      <path d={`M0,${GROUND} L1080,${GROUND} L1080,1920 L0,1920 Z`} fill="#7d6b52" />
      <Gauge x={520} y={960} r={120} v={3.9} sepia />
      <Rope a={[599, GROUND - 100]} b={[1000, GROUND - 100]} col="#5a4632" />
      {Array.from({ length: 4 }, (_, i) => <Stick key={i} x={720 + i * 90} s={0.62} t={t} ph={i} lean={18} hand={[680 + i * 90, GROUND - 100]} stride={0.8} col="#3a2f22" />)}
      {/* pesquisador com prancheta */}
      <Stick x={250} s={0.8} t={t} col="#3a2f22" hand={[300, GROUND - 210]} hand2={[312, GROUND - 190]} />
      <rect x={280} y={GROUND - 250} width={56} height={74} rx={4} fill="#f6efdd" stroke="#3a2f22" strokeWidth={5} />
      <g transform={`translate(0,${Math.sin(t * 2.4) * 2 * 0.8})`}>
        <path d={`M218,${GROUND - 276} L290,${GROUND - 276} M230,${GROUND - 276} L238,${GROUND - 314} L270,${GROUND - 314} L278,${GROUND - 276}`} stroke="#3a2f22" strokeWidth={8} fill="#3a2f22" />
      </g>
      <g opacity={card} transform={`translate(540,${lerp(420, 400, card)})`}>
        <rect x={-330} y={-80} width={660} height={160} fill="#14110c" stroke="#e9dcc0" strokeWidth={4} />
        <rect x={-318} y={-68} width={636} height={136} fill="none" stroke="#e9dcc0" strokeWidth={1.5} />
        <text x={0} y={-6} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={56} letterSpacing={6} fill="#f2e8d2">MAX RINGELMANN</text>
        <text x={0} y={44} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={28} fill="#cdbf9e">engenheiro, França · há mais de 100 anos</text>
      </g>
    </g>
  );
};
// 4: gráfico — quanto cada um puxa
const S4: React.FC<{ t: number }> = ({ t }) => {
  const bars: [string, number, number][] = [["1 pessoa", 100, 1], ["2 pessoas", 93, 2], ["3 pessoas", 85, 3], ["8 pessoas", 49, 8]];
  const base = 1130, top = 640, H = base - top;
  return (
    <g>
      <text x={540} y={440} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={64} letterSpacing={4} fill={GOLD} opacity={er(t, 11.0, 11.3)}>QUANTO CADA UM PUXA</text>
      <text x={540} y={492} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={28} fill={GRAY} opacity={er(t, 11.1, 11.4)}>comparado com quem puxa sozinho</text>
      <line x1={150} y1={base} x2={930} y2={base} stroke="#ffffff" strokeOpacity={0.25} strokeWidth={3} />
      <line x1={150} y1={top} x2={930} y2={top} stroke="#ffffff" strokeOpacity={0.2} strokeWidth={2} strokeDasharray="10 10" opacity={er(t, 11.3, 11.6)} />
      {bars.map(([lab, pct, n], i) => {
        const g = er(t, 11.15 + i * 0.32, 11.6 + i * 0.32);
        const h = (H * pct) / 100 * g; const x = 175 + i * 192; const last = i === 3;
        const col = last ? RED : GOLD;
        return (
          <g key={i}>
            <rect x={x} y={base - h} width={150} height={h} rx={8} fill={col} opacity={0.95} />
            {last && <rect x={x} y={top} width={150} height={H - h} rx={8} fill="none" stroke={RED} strokeWidth={3} strokeDasharray="10 8" opacity={g} />}
            <text x={x + 75} y={base - h - 22} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={44} fill={last ? RED : WHITE} opacity={g}>{Math.round(pct * g)}%</text>
            <text x={x + 75} y={base + 50} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={28} fill={GRAY} opacity={g}>{lab}</text>
            {Array.from({ length: n }, (_, k) => { const cols = Math.min(n, 4); const xx = x + 75 + ((k % cols) - (cols - 1) / 2) * 26; const yy = base + 86 + Math.floor(k / cols) * 34; return <g key={k} opacity={g} stroke={GRAY} strokeWidth={4} strokeLinecap="round"><circle cx={xx} cy={yy - 10} r={6} fill="none" /><line x1={xx} y1={yy - 4} x2={xx} y2={yy + 12} /></g>; })}
          </g>
        );
      })}
    </g>
  );
};
// 5: ninguém se sente responsável
const S5: React.FC<{ t: number }> = ({ t }) => {
  const d = spring(t, 13.55, 0.8);
  const sw = Math.sin((t - 13.5) * 3.2) * 4 * (1 - er(t, 14.6, 15.4));
  const q = er(t, 14.45, 14.75);
  return (
    <g>
      <g transform={`rotate(${sw},540,220)`}>
        <line x1={420} y1={220} x2={420} y2={lerp(260, 620, d)} stroke={GOLD} strokeWidth={6} />
        <line x1={660} y1={220} x2={660} y2={lerp(260, 620, d)} stroke={GOLD} strokeWidth={6} />
        <g transform={`translate(540,${lerp(300, 680, d)})`}>
          <rect x={-250} y={-60} width={500} height={120} rx={14} fill="#f3f1ec" stroke={GOLD} strokeWidth={8} />
          <text x={0} y={22} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={66} fill="#16130c">RESPONSÁVEL</text>
        </g>
      </g>
      {Array.from({ length: 7 }, (_, i) => {
        const x = 170 + i * 123;
        return (
          <g key={i}>
            <Stick x={x} s={0.6} t={t} ph={i * 1.3} arms={q > 0.5 ? "shrug" : "down"} col={i === 3 ? WHITE : "#b9bbcc"} glow={i === 3 ? 0.3 : 0} />
            <text x={x} y={GROUND - 270 - q * 20} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={52} fill={GOLD} opacity={q}>?</text>
          </g>
        );
      })}
    </g>
  );
};
// 6: trabalho, faculdade, família
const Card: React.FC<{ x: number; title: string; p: number; t: number; kind: number; lit: number }> = ({ x, title, p, t, kind, lit }) => {
  if (p <= 0.01) return null;
  const w = 250, y0 = 560, h = 520;
  return (
    <g transform={`translate(${x + w / 2},${y0 + h / 2}) scale(${lerp(0.7, 1, spring(p, 0, 1))}) translate(${-x - w / 2},${-y0 - h / 2})`} opacity={clamp01(p * 2) * (0.3 + 0.7 * lit)}>
      <rect x={x} y={y0} width={w} height={h} rx={28} fill="#161a2b" stroke={GOLD} strokeOpacity={0.25 + 0.5 * lit} strokeWidth={3 + lit * 2} />
      <text x={x + w / 2} y={y0 + 66} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={40} letterSpacing={3} fill={GOLD}>{title}</text>
      {kind === 0 && <g><rect x={x + 40} y={y0 + 140} width={170} height={110} rx={8} fill="#2a2f48" stroke={WHITE} strokeWidth={4} /><rect x={x + 25} y={y0 + 250} width={200} height={14} rx={5} fill={WHITE} /><text x={x + 125} y={y0 + 205} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={24} fill={GOLD}>PRAZO</text></g>}
      {kind === 1 && <g><rect x={x + 45} y={y0 + 130} width={160} height={130} rx={6} fill="#f3f1ec" /><text x={x + 125} y={y0 + 180} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={22} fill="#16130c">TRABALHO</text><text x={x + 125} y={y0 + 210} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={22} fill="#16130c">EM GRUPO</text><text x={x + 125} y={y0 + 244} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={20} fill={RED}>entrega amanhã</text></g>}
      {kind === 2 && <g stroke={WHITE} strokeWidth={6} fill="none" strokeLinejoin="round"><path d={`M${x + 55},${y0 + 270} L${x + 55},${y0 + 185} L${x + 125},${y0 + 125} L${x + 195},${y0 + 185} L${x + 195},${y0 + 270} Z`} /><rect x={x + 108} y={y0 + 215} width={34} height={55} /></g>}
      <g transform={`translate(0,0)`}>
        {[0, 1, 2].map((k) => <Stick key={k} x={x + 55 + k * 70} y={y0 + h - 40} s={0.34} t={t} ph={k * 2 + kind} arms={k === 1 ? "back" : "down"} col={k === 0 ? WHITE : "#b9bbcc"} glow={k === 0 ? 0.4 : 0} />)}
      </g>
    </g>
  );
};
const S6: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <Card x={125} title="TRABALHO" p={er(t, 15.7, 16.2)} lit={er(t, 16.9, 17.2)} t={t} kind={0} />
    <Card x={415} title="FACULDADE" p={er(t, 15.85, 16.35)} lit={er(t, 17.65, 17.95)} t={t} kind={1} />
    <Card x={705} title="FAMÍLIA" p={er(t, 16.0, 16.5)} lit={er(t, 18.45, 18.75)} t={t} kind={2} />
  </g>
);
// 7: todo mundo acha que o outro vai resolver (a tarefa passa de mão em mão)
const S7: React.FC<{ t: number }> = ({ t }) => {
  const cx = 540, cy = 1000, rx = 330, ry = 120;
  const n = 5; const pos = (i: number): V => { const a = Math.PI / 2 + (i / n) * Math.PI * 2; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry * 0.6]; };
  const hop = clamp01((t - 19.45) / 1.6) * 4; const k = Math.floor(hop); const f = ease(hop - k);
  const pa = pos(k % n), pb = pos((k + 1) % n);
  const cp: V = [lerp(pa[0], pb[0], f), lerp(pa[1], pb[1], f) - 230 - Math.sin(f * Math.PI) * 120];
  return (
    <g>
      <ellipse cx={cx} cy={cy + 10} rx={rx + 60} ry={ry} fill="none" stroke="#ffffff" strokeOpacity={0.18} strokeWidth={3} strokeDasharray="12 12" />
      {Array.from({ length: n }, (_, i) => { const p = pos(i); const has = i === k % n && f < 0.15; return <Stick key={i} x={p[0]} y={p[1] + 20} s={0.56} t={t} ph={i} arms={has ? "up" : i === (k + 1) % n && f > 0.85 ? "up" : "down"} col={WHITE} glow={0.15} />; })}
      <g transform={`translate(${cp[0]},${cp[1]}) rotate(${Math.sin(f * Math.PI) * 14})`}>
        <rect x={-70} y={-55} width={140} height={110} rx={10} fill="#f3f1ec" stroke={GOLD} strokeWidth={6} />
        <rect x={-70} y={-55} width={140} height={32} rx={10} fill={GOLD} />
        <text x={0} y={-30} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={26} letterSpacing={2} fill="#16130c">TAREFA</text>
        <text x={0} y={38} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={56} fill={RED}>?</text>
      </g>
    </g>
  );
};
// 8: se esconder no grupo e ficar mais fraco
const S8: React.FC<{ t: number }> = ({ t }) => {
  const hide = er(t, 22.6, 23.2), weak = er(t, 23.9, 25.2);
  const desk = 1040;
  return (
    <g>
      {/* cidade à noite */}
      {Array.from({ length: 9 }, (_, i) => { const w = 90 + (i % 3) * 20, h = 180 + ((i * 53) % 160), x = 110 + i * 96; return <g key={i}><rect x={x} y={640 - h} width={w} height={h} fill="#161a2b" stroke="#ffffff" strokeOpacity={0.06} />{Array.from({ length: 8 }, (_, j) => <rect key={j} x={x + 14 + (j % 3) * 24} y={640 - h + 20 + Math.floor(j / 3) * 40} width={12} height={16} fill={GOLD} opacity={(i * 7 + j * 3) % 5 === 0 ? 0.7 : 0.12} />)}</g>; })}
      {[0, 1, 2].map((i) => { const x = 220 + i * 200; return <g key={i}><Stick x={x} y={desk + 30} s={0.5} t={t} ph={i} hand={[x - 30, desk - 10]} hand2={[x + 30, desk - 10]} col="#c9cbd8" /><rect x={x - 60} y={desk - 70} width={120} height={70} rx={6} fill="#262a3d" stroke={WHITE} strokeOpacity={0.5} strokeWidth={3} /><text x={x} y={desk - 205} textAnchor="middle" fontFamily={MONT} fontWeight={900} fontSize={30} fill={GOLD} opacity={0.8}>★★★</text></g>; })}
      {/* ele, recostado, some no meio do grupo */}
      <g>
        <Stick x={820} y={desk + 30} s={0.5} t={t} lean={lerp(0, 30, hide)} arms={hide > 0.5 ? "back" : "down"} hand={hide > 0.5 ? null : [790, desk - 10]} col={`rgb(${Math.round(lerp(243, 120, weak))},${Math.round(lerp(241, 122, weak))},${Math.round(lerp(236, 140, weak))})`} glow={0.7 * (1 - weak)} />
        <rect x={100} y={desk} width={880} height={22} rx={6} fill="#2a2f48" />
        <Effort x={850} y={desk - 250} v={lerp(1, 0.25, weak)} w={120} op={er(t, 23.5, 23.9)} />
        <text x={850} y={desk - 268} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={28} letterSpacing={3} fill={GRAY} opacity={er(t, 23.5, 23.9)}>FORÇA</text>
      </g>
    </g>
  );
};
// 9: o esforço de cada um some
const S9: React.FC<{ t: number }> = ({ t }) => {
  const n = 12, hy = GROUND - 80;
  const lose = er(t, 28.3, 28.75);
  return (
    <g>
      <Moon x={860} y={460} r={30} />
      <Ground />
      <Rope a={[60, hy]} b={[1040, hy]} />
      {Array.from({ length: n }, (_, i) => {
        const x = 120 + i * 78;
        return (
          <g key={i}>
            <Stick x={x} s={0.5} t={t} ph={i} lean={16} hand={[x - 34, hy]} stride={0.8} col={i === 5 ? WHITE : "#a9abbd"} glow={i === 5 ? 0.5 : 0} />
            {Array.from({ length: 5 }, (_, k) => {
              const a = (i * 5 + k) * 2.1; const dx = Math.cos(a) * 30, up = 40 + k * 22 + lose * (120 + k * 30);
              return <circle key={k} cx={x + 20 + dx + lose * Math.sin(a) * 40} cy={GROUND - 260 - up} r={6 - k * 0.6} fill={GOLD} opacity={er(t, 27.5 + i * 0.03, 27.9 + i * 0.03) * (1 - lose)} />;
            })}
          </g>
        );
      })}
    </g>
  );
};
// 10: cada um sabe a sua parte — e puxa como se estivesse sozinho
const S10: React.FC<{ t: number }> = ({ t }) => {
  const gx = 200, gy = 980, hy = GROUND - 120;
  const part = er(t, 31.6, 32.0), solo = er(t, 33.0, 33.6);
  const gv = lerp(2.0, 4.8, er(t, 29.0, 30.4)) + 2.4 * solo;
  return (
    <g>
      <Moon x={860} y={430} r={40} />
      <Ground />
      <Gauge x={gx} y={gy} r={110} v={gv} max={8} />
      <Rope a={[gx + Math.sqrt(110 * 110 - (hy - gy) ** 2), hy]} b={[1010, hy]} />
      {Array.from({ length: 5 }, (_, i) => {
        const x = 400 + i * 120; const me = i === 0;
        return (
          <g key={i}>
            <Stick x={x} s={0.66} t={t} ph={i} lean={me ? 22 + solo * 10 : 20} hand={[x - 44, hy]} stride={0.9} col={me ? WHITE : "#a9abbd"} glow={me ? 0.4 + part * 0.6 : 0.1} op={me ? 1 : lerp(1, 0.35, solo)} face={me ? -solo * 0.6 : 0} />
            <Pill x={me ? x + 30 : x + 14} y={me ? GROUND - 420 : GROUND - (i % 2 ? 300 : 352)} txt={me ? "SUA PARTE" : ["PESQUISA", "SLIDES", "TEXTO", "FALA"][i - 1]} p={er(t, 29.9 + i * 0.12, 30.3 + i * 0.12)} gold={me && part > 0.2} size={me ? 32 : 20} />
          </g>
        );
      })}
    </g>
  );
};
const SCENES = [S1, S2, S3, S4, S5, S6, S7, S8, S9, S10];

// ------------------------------------------------------------------ legenda palavra por palavra
const KEYS = new Set(["tudo.", "oito", "menos.", "cem", "menos", "responsável.", "tudo,", "outro", "fraco", "dono", "some.", "sua", "parte", "sozinho."]);
type W = [string, number, number];
const WORDS = PAL as W[];
// grupos curtos (até 4 palavras ou fim de frase/vírgula)
const GROUPS: W[][] = (() => {
  const g: W[][] = []; let cur: W[] = [];
  WORDS.forEach((w, i) => { cur.push(w); const end = /[.,?!]$/.test(w[0]); const nx = WORDS[i + 1]; if (end || cur.length >= 4 || !nx || nx[1] - w[2] > 0.5) { g.push(cur); cur = []; } });
  return g;
})();
const Caption: React.FC<{ t: number }> = ({ t }) => {
  const gi = GROUPS.findIndex((g, i) => t >= g[0][1] - 0.05 && (i === GROUPS.length - 1 || t < GROUPS[i + 1][0][1] - 0.05));
  if (gi < 0 || t > FIM) return null;
  const g = GROUPS[gi];
  const endG = g[g.length - 1][2];
  if (t > endG + 0.9) return null;
  return (
    <div style={{ position: "absolute", left: 120, width: 840, top: 1290, height: 230, display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "center", gap: "4px 18px" }}>
      {g.map((w, i) => {
        const on = t >= w[1] - 0.04; const k = er(t, w[1] - 0.04, w[1] + 0.12);
        const key = KEYS.has(w[0]) || (w[0] === "um" && false);
        return (
          <span key={i} style={{ fontFamily: MONT, fontWeight: 900, fontSize: 62, lineHeight: 1.12, color: key ? GOLD : WHITE, opacity: on ? lerp(0.25, 1, k) : 0.25, transform: `translateY(${(1 - k) * 10}px)`, textShadow: "0 4px 0 rgba(0,0,0,0.55), 0 0 24px rgba(0,0,0,0.6)", letterSpacing: "-0.01em" }}>{w[0]}</span>
        );
      })}
    </div>
  );
};

// assinatura padrão (marca/assinatura.md)
const Assinatura: React.FC = () => (
  <div style={{ position: "absolute", left: 0, top: 1556, width: 1080, height: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW }}>
    <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
    <div style={{ display: "flex", flexDirection: "column" }}>
      <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
      <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
    </div>
  </div>
);

export const CordaEsforco: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = f / fps;
  const tw = Math.min(FALA, warp(t)); // tempo das cenas
  return (
    <AbsoluteFill style={{ background: `linear-gradient(180deg, ${BG1} 0%, ${BG2} 55%, ${BG1} 100%)` }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      {t < FIM && (
        <>
          <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute" }}>
            <defs>
              <filter id="glow" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="12" /></filter>
              <radialGradient id="vig" cx="50%" cy="45%" r="75%"><stop offset="60%" stopColor="#000" stopOpacity={0} /><stop offset="100%" stopColor="#000" stopOpacity={0.7} /></radialGradient>
            </defs>
            {SCENES.map((S, i) => { const o = vis(tw, i); return o > 0.001 ? <g key={i} opacity={o}><S t={tw} /></g> : null; })}
            <rect width={1080} height={1920} fill="url(#vig)" />
          </svg>
          <Caption t={t} />
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 540 - 40, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6)) drop-shadow(0 0 2px rgba(0,0,0,.35))" }} />
        </>
      )}
      <Sequence from={Math.round(FIM * fps)}><CartaoFoco /></Sequence>
    </AbsoluteFill>
  );
};
