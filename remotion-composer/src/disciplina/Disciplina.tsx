import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import TEMPOS from "./tempos.json";

// ==================================================================
// "A disciplina de não fazer" (formato do Cérebro de pipoca v6) — fala do Felipe Titto, voz Aquele Plot. Base: — explicativo, SEM pessoa: abre com um cérebro estourando pipoca; cada frase vira horário + objetos.
// Pipocas estouram da cabeça a cada estímulo; param na virada "dá pra treinar de volta".
// Narração: voz clonada "Aquele Plot" (audio_v2 take 3). Cenas em tempos.json (ST = começo de cada frase).
// ==================================================================
const D = "disciplina";
export const FPS = 30;
const BG1 = "#0d1117", BG2 = "#161d29";
const GOLD = "#e8b04b", GOLD2 = "#ffd27a", TEAL = "#4fb3bf", TEAL2 = "#2b6f78", RED = "#ef5a5a", WHITE = "#f4f1ea", MUTED = "#8a93a6";
const GREEN = "#25D366";
const BARLOW = "'Barlow Condensed', sans-serif";
const HOOK = ["A DISCIPLINA MAIS DIFÍCIL", "É A DE NÃO FAZER"];

type W = { w: string; s: number; e: number };
const ST: number[] = TEMPOS.ST;
export const TOTAL: number = TEMPOS.TOTAL;
const WORDS: W[] = TEMPOS.words as W[];
const KEY = ["fazer", "difícil", "jiu", "jitsu", "overtraining", "nada", "amanhã", "desenvolva", "agora", "ali", "descansar", "menos", "ócio", "lacuna"];

// ------------------------------------------------------------------ utilidades e peças (do Janela)
// ------------------------------------------------------------------ utilidades
type V = [number, number];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
// mola: entra passando um pouco do ponto e volta
const spring = (t: number, a: number, dur = 0.5) => { const x = (t - a) / dur; if (x <= 0) return 0; if (x >= 1) return 1; return 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
const sceneOf = (t: number) => { let s = 0; for (let i = 0; i < ST.length; i++) if (t >= ST[i]) s = i; return s; };
const blink = (t: number, p = 3.1, o = 0) => { const q = ((t + o) % p + p) % p; return q < 0.12 ? 1 - Math.abs(q - 0.06) / 0.06 : 0; };
const hhmm = (min: number) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(Math.floor(min % 60)).padStart(2, "0")}`;

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

// ------------------------------------------------------------------ peças de design
const Defs: React.FC = () => (
  <defs>
    <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" stopOpacity={0.11} /><stop offset="1" stopColor="#ffffff" stopOpacity={0.04} /></linearGradient>
    <linearGradient id="goldG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={GOLD2} /><stop offset="1" stopColor={GOLD} /></linearGradient>
    <linearGradient id="tealG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#7fd6df" /><stop offset="1" stopColor={TEAL2} /></linearGradient>
    <linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe1c4" /><stop offset="1" stopColor="#f2c39c" /></linearGradient>
    <linearGradient id="hood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b4a66" /><stop offset="1" stopColor="#26324a" /></linearGradient>
    <linearGradient id="curveFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={GOLD} stopOpacity={0.45} /><stop offset="1" stopColor={GOLD} stopOpacity={0} /></linearGradient>
    <filter id="soft" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="14" stdDeviation="18" floodColor="#000" floodOpacity="0.45" /></filter>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14" /></filter>
  </defs>
);
// cartão de vidro
const Glass: React.FC<{ x: number; y: number; w: number; h: number; r?: number; p?: number; children?: React.ReactNode; hl?: number }> = ({ x, y, w, h, r = 34, p = 1, children, hl = 0 }) => {
  const k = p;
  if (k <= 0.001) return null;
  return (
    <g transform={`translate(${x + w / 2},${y + h / 2}) scale(${lerp(0.86, 1, k)}) translate(${-x - w / 2},${-y - h / 2})`} opacity={clamp01(k * 1.4)}>
      <rect x={x} y={y} width={w} height={h} rx={r} fill="url(#glass)" stroke={hl > 0 ? GOLD : "#ffffff"} strokeOpacity={hl > 0 ? 0.4 + hl * 0.5 : 0.16} strokeWidth={hl > 0 ? 3 : 2} filter="url(#soft)" />
      <rect x={x + 2} y={y + 2} width={w - 4} height={Math.min(60, h / 3)} rx={r - 2} fill="#ffffff" opacity={0.04} />
      {children}
    </g>
  );
};
const Pill: React.FC<{ x: number; y: number; txt: string; color?: string; size?: number; p?: number; bg?: string }> = ({ x, y, txt, color = WHITE, size = 40, p = 1, bg = "#ffffff" }) => {
  if (p <= 0.001) return null;
  const w = txt.length * size * 0.52 + size * 1.1;
  return (
    <g transform={`translate(${x},${y}) scale(${lerp(0.6, 1, p)})`} opacity={clamp01(p * 1.5)}>
      <rect x={-w / 2} y={-size * 0.78} width={w} height={size * 1.56} rx={size * 0.78} fill={bg} fillOpacity={0.09} stroke="#ffffff" strokeOpacity={0.18} strokeWidth={2} />
      <text x={0} y={size * 0.34} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={size} fill={color} letterSpacing={2}>{txt}</text>
    </g>
  );
};

// ------------------------------------------------------------------ boneco moderno (vetorial liso)
type Pose = { hood?: string; closed?: number; x: number; y: number; s: number; mood: number; lean?: number; sit?: boolean; typing?: number; armL?: V; armR?: V; look?: number; drain?: number; hop?: number; t: number };
const Buddy: React.FC<Pose> = ({ hood = "url(#hood)", closed = 0, x, y, s, mood, lean = 0, sit = false, typing = 0, armL, armR, look = 0, drain = 0, hop = 0, t }) => {
  const by = -hop * 40 + drain * 18 + Math.sin(t * 2.2) * 3; // respiração
  const headY = -250 + by + drain * 14;
  const sh: V = [0, -175 + by];
  const tl = (Math.sin(t * 22) * 8) * typing;
  const aL: V = armL ?? (sit ? [-70, -95 + by + tl] : [-82, -40 + by]);
  const aR: V = armR ?? (sit ? [70, -95 + by - tl] : [82, -40 + by]);
  const elbow = (a: V, side: number): V => [lerp(sh[0] + side * 52, a[0], 0.5) + side * 22, lerp(sh[1] + 10, a[1], 0.5) + 18];
  const arm = (a: V, side: number) => { const e = elbow(a, side); return `M${sh[0] + side * 48},${sh[1] + 12} Q${e[0]},${e[1]} ${a[0]},${a[1]}`; };
  const op = 1 - blink(t, 3.2, x * 0.01) * 0.9;
  return (
    <g transform={`translate(${x},${y}) scale(${s}) rotate(${lean})`}>
      <ellipse cx={0} cy={6} rx={92} ry={14} fill="#000" opacity={0.3} />
      {/* pernas */}
      {sit ? (
        <g stroke="#1c2436" strokeWidth={30} strokeLinecap="round" fill="none">
          <path d={`M-24,-60 L-24,-30 L-36,0`} /><path d={`M24,-60 L24,-30 L36,0`} />
        </g>
      ) : (
        <g stroke="#1c2436" strokeWidth={32} strokeLinecap="round" fill="none">
          <path d={`M-22,${-70 + by} Q-26,${-30} -30,-6`} /><path d={`M22,${-70 + by} Q26,${-30} 30,-6`} />
        </g>
      )}
      <g fill="#f4f1ea">{sit ? <><ellipse cx={-42} cy={0} rx={22} ry={10} /><ellipse cx={42} cy={0} rx={22} ry={10} /></> : <><ellipse cx={-34} cy={-2} rx={24} ry={11} /><ellipse cx={34} cy={-2} rx={24} ry={11} /></>}</g>
      {/* corpo (moletom) */}
      <path d={`M-64,${-60 + by} Q-70,${-170 + by} -40,${-188 + by} L40,${-188 + by} Q70,${-170 + by} 64,${-60 + by} Q0,${-44 + by} -64,${-60 + by} Z`} fill={hood} />
      <path d={`M-22,${-188 + by} Q0,${-160 + by} 22,${-188 + by}`} stroke="#ffffff" strokeOpacity={0.18} strokeWidth={5} fill="none" />
      <rect x={-30} y={-120 + by} width={60} height={26} rx={10} fill="#ffffff" opacity={0.06} />
      {/* braços */}
      <g stroke={hood} strokeWidth={28} strokeLinecap="round" fill="none"><path d={arm(aL, -1)} /><path d={arm(aR, 1)} /></g>
      <circle cx={aL[0]} cy={aL[1]} r={16} fill="url(#skin)" /><circle cx={aR[0]} cy={aR[1]} r={16} fill="url(#skin)" />
      {/* cabeça */}
      <circle cx={look * 6} cy={headY} r={72} fill="url(#skin)" />
      <path d={`M${-72 + look * 6},${headY - 8} Q${-70 + look * 6},${headY - 86} ${look * 6 + 6},${headY - 80} Q${70 + look * 6},${headY - 78} ${72 + look * 6},${headY - 12} Q${30 + look * 6},${headY - 50} ${-72 + look * 6},${headY - 8} Z`} fill="#2a2230" />
      {/* olhos */}
      {[-1, 1].map((sd) => (
        <ellipse key={sd} cx={sd * 26 + look * 14} cy={headY + 8 + drain * 4} rx={9} ry={Math.max(1.5, 12 * op * (1 - drain * 0.45) * (1 - closed))} fill="#1c1720" />
      ))}
      {[-1, 1].map((sd) => <path key={sd} d={`M${sd * 14 + look * 14},${headY - 14 - mood * 3 + drain * 4} L${sd * 38 + look * 14},${headY - 16 + (mood < 0 ? sd * 0 + 4 : -2) + drain * 6}`} stroke="#1c1720" strokeWidth={5} strokeLinecap="round" />)}
      <path d={`M${-18 + look * 12},${headY + 36} Q${look * 12},${headY + 36 + mood * 16} ${18 + look * 12},${headY + 36}`} stroke="#1c1720" strokeWidth={5} strokeLinecap="round" fill={mood > 0.6 ? "#1c1720" : "none"} />
      {[-1, 1].map((sd) => <ellipse key={sd} cx={sd * 46 + look * 10} cy={headY + 30} rx={10} ry={6} fill="#ff8f7a" opacity={0.35 + Math.max(0, mood) * 0.25} />)}
    </g>
  );
};
const Desk: React.FC<{ x: number; y: number; glow?: number; t: number }> = ({ x, y, glow = 0, t }) => (
  <g transform={`translate(${x},${y})`}>
    <rect x={-80} y={-150} width={160} height={110} rx={12} fill="#20283a" stroke="#ffffff" strokeOpacity={0.15} strokeWidth={2} />
    <rect x={-70} y={-140} width={140} height={90} rx={8} fill={glow > 0 ? "#2a3550" : "#182030"} />
    {glow > 0 && [0, 1, 2, 3].map((i) => <rect key={i} x={-58} y={-128 + i * 20} width={(40 + ((i * 37 + Math.floor(t * 12) * 13) % 70)) * glow} height={8} rx={4} fill={GOLD} opacity={0.8} />)}
    <rect x={-120} y={-40} width={240} height={14} rx={7} fill="#2b3550" />
    <rect x={-220} y={-30} width={440} height={22} rx={11} fill="#33405e" />
    <rect x={-200} y={-8} width={18} height={130} rx={8} fill="#222b40" /><rect x={182} y={-8} width={18} height={130} rx={8} fill="#222b40" />
  </g>
);
const Battery: React.FC<{ x: number; y: number; lvl: number; t: number; p?: number }> = ({ x, y, lvl, t, p = 1 }) => {
  if (p <= 0) return null;
  const c = lvl < 0.3 ? RED : lvl < 0.6 ? GOLD : "#6ad08a";
  const bl = lvl < 0.3 ? 0.5 + 0.5 * Math.sin(t * 9) : 1;
  return (
    <g transform={`translate(${x},${y}) scale(${lerp(0.5, 1, p)})`} opacity={p}>
      <rect x={-50} y={-24} width={92} height={48} rx={12} fill="none" stroke={WHITE} strokeOpacity={0.8} strokeWidth={5} />
      <rect x={44} y={-10} width={10} height={20} rx={4} fill={WHITE} opacity={0.8} />
      <rect x={-42} y={-16} width={Math.max(6, 76 * lvl)} height={32} rx={7} fill={c} opacity={bl} />
    </g>
  );
};
const Bulb: React.FC<{ x: number; y: number; p: number }> = ({ x, y, p }) => p <= 0 ? null : (
  <g transform={`translate(${x},${y}) scale(${p})`}>
    <circle r={70} fill={GOLD} opacity={0.35} filter="url(#glow)" />
    <path d="M-30,10 Q-44,-40 0,-52 Q44,-40 30,10 L18,30 L-18,30 Z" fill="url(#goldG)" />
    <rect x={-16} y={32} width={32} height={16} rx={5} fill="#c9cfdb" />
    {[0, 1, 2, 3, 4].map((i) => { const a = -Math.PI / 2 + (i - 2) * 0.55; return <line key={i} x1={Math.cos(a) * 64} y1={Math.sin(a) * 64 - 10} x2={Math.cos(a) * 84} y2={Math.sin(a) * 84 - 10} stroke={GOLD2} strokeWidth={7} strokeLinecap="round" />; })}
  </g>
);
const ClockPill: React.FC<{ x: number; y: number; min: number; p?: number; hot?: boolean }> = ({ x, y, min, p = 1, hot = false }) => (
  <g opacity={p} transform={`translate(${x},${y}) scale(${lerp(0.7, 1, p)})`}>
    <rect x={-130} y={-50} width={260} height={100} rx={50} fill="#ffffff" fillOpacity={0.08} stroke={hot ? GOLD : "#ffffff"} strokeOpacity={hot ? 0.9 : 0.2} strokeWidth={3} />
    <circle cx={-78} cy={0} r={26} fill="none" stroke={hot ? GOLD : WHITE} strokeWidth={5} />
    <line x1={-78} y1={0} x2={-78 + Math.sin((min / 60) * Math.PI / 6) * 14} y2={-Math.cos((min / 60) * Math.PI / 6) * 14} stroke={hot ? GOLD : WHITE} strokeWidth={5} strokeLinecap="round" />
    <line x1={-78} y1={0} x2={-78 + Math.sin(min * Math.PI / 30) * 20} y2={-Math.cos(min * Math.PI / 30) * 20} stroke={hot ? GOLD : WHITE} strokeWidth={3} strokeLinecap="round" />
    <text x={30} y={20} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={60} fill={hot ? GOLD : WHITE} letterSpacing={2}>{hhmm(min)}</text>
  </g>
);
const TaskCard: React.FC<{ x: number; y: number; label: string; p: number; done?: number; wobble?: number; heavy?: boolean; s?: number; color?: string }> = ({ x, y, label, p, done = 0, wobble = 0, heavy = true, s = 1, color = GOLD }) => {
  if (p <= 0.001) return null;
  return (
    <g transform={`translate(${x},${y}) rotate(${wobble}) scale(${s * lerp(0.6, 1, p) * (1 - done * 0.25)})`} opacity={clamp01(p * 1.5) * (1 - er(done, 0.6, 1))}>
      <rect x={heavy ? -215 : -170} y={-62} width={heavy ? 430 : 340} height={124} rx={28} fill="#1c2436" stroke={color} strokeOpacity={0.8} strokeWidth={3} filter="url(#soft)" />
      {heavy && <g transform="translate(-150,0)"><path d="M-26,-6 Q-26,-34 0,-34 Q26,-34 26,-6" stroke={WHITE} strokeWidth={8} fill="none" /><rect x={-38} y={-10} width={76} height={50} rx={14} fill={color} /><text x={0} y={25} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={26} fill="#1c1720">50kg</text></g>}
      <text x={heavy ? 45 : 0} y={14} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={heavy ? 42 : 40} fill={WHITE} letterSpacing={2}>{label}</text>
      {done > 0 && <g opacity={er(done, 0, 0.3)}><circle cx={190} cy={-56} r={34} fill="#5fd08a" /><path d="M174,-56 L186,-44 L208,-68" stroke="#fff" strokeWidth={8} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>}
    </g>
  );
};

// ------------------------------------------------------------------ peças novas
const WaIcon: React.FC<{ x: number; y: number; s?: number; dim?: number; glow?: number }> = ({ x, y, s = 1, dim = 0, glow = 0 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} opacity={1 - dim * 0.55}>
    {glow > 0 && <circle r={70} fill={GREEN} opacity={0.45 * glow} filter="url(#glow)" />}
    <path d="M0,-50 a50,50 0 1 1 -28,91 L-48,48 L-41,26 A50,50 0 0 1 0,-50 Z" fill={GREEN} />
    <path d="M0,-38 a38,38 0 1 1 -21,69 L-35,36 L-30,22 A38,38 0 0 1 0,-38 Z" fill="none" stroke="#fff" strokeWidth={5} />
    <path transform="translate(-19,-19) scale(1.6)" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" fill="#fff" />
  </g>
);
const Badge: React.FC<{ x: number; y: number; n: number; t: number; shake?: number }> = ({ x, y, n, t, shake = 1 }) => {
  if (n <= 0) return null;
  const txt = n >= 99 ? "99+" : String(Math.round(n));
  const w = 30 + txt.length * 22;
  return (
    <g transform={`translate(${x},${y}) rotate(${Math.sin(t * 30) * 8 * shake})`}>
      <rect x={-w / 2} y={-28} width={w} height={56} rx={28} fill={RED} stroke={BG1} strokeWidth={5} />
      <text y={14} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={40} fill="#fff">{txt}</text>
    </g>
  );
};
// cadeado dourado: close=0..1 (desce e trava), open=0..1 (alça sobe e ele cai)
const Lock: React.FC<{ x: number; y: number; close: number; open?: number; s?: number }> = ({ x, y, close, open = 0, s = 1 }) => {
  if (close <= 0) return null;
  const fall = Math.max(0, open - 0.35) / 0.65;
  const dy = (1 - Math.min(1, close)) * -320 + fall * fall * 900;
  const alca = -26 * Math.min(1, open / 0.35) + (close < 1 ? -22 * (1 - close) : 0);
  return (
    <g transform={`translate(${x},${y + dy}) rotate(${fall * 35}) scale(${s})`} opacity={clamp01(close * 3) * (1 - clamp01((fall - 0.6) / 0.4))} filter="url(#soft)">
      <path d={`M-38,${-6 + alca} V${-40 + alca} a38,38 0 0 1 76,0 V${-6 + (open > 0 ? -6 : alca)}`} fill="none" stroke="url(#goldG)" strokeWidth={16} strokeLinecap="round" />
      <rect x={-62} y={-14} width={124} height={96} rx={18} fill="url(#goldG)" />
      <circle cx={0} cy={26} r={11} fill={BG1} /><rect x={-5} y={28} width={10} height={26} rx={4} fill={BG1} />
    </g>
  );
};
const Phone: React.FC<{ x: number; y: number; s?: number; children?: React.ReactNode; glow?: number }> = ({ x, y, s = 1, children, glow = 0 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    {glow > 0 && <rect x={-120} y={-220} width={240} height={440} rx={44} fill={GREEN} opacity={0.3 * glow} filter="url(#glow)" />}
    <rect x={-115} y={-215} width={230} height={430} rx={40} fill="#11161f" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={5} filter="url(#soft)" />
    <rect x={-100} y={-192} width={200} height={384} rx={28} fill="#1a2232" />
    <rect x={-30} y={-205} width={60} height={10} rx={5} fill="#000" opacity={0.6} />
    {children}
  </g>
);
// balão de mensagem com texto
const Msg: React.FC<{ x: number; y: number; txt: string; p: number; color?: string; s?: number; rot?: number }> = ({ x, y, txt, p, color = WHITE, s = 1, rot = 0 }) => {
  if (p <= 0.001) return null;
  const w = txt.length * 19 + 64;
  return (
    <g transform={`translate(${x},${y}) rotate(${rot}) scale(${s * lerp(0.4, 1, Math.min(1, p))})`} opacity={clamp01(p * 2)}>
      <rect x={-w / 2} y={-34} width={w} height={68} rx={22} fill="#1f2a3d" stroke={color} strokeOpacity={0.7} strokeWidth={3} filter="url(#soft)" />
      <path d={`M${-w / 2 + 18},30 l-10,18 l26,-14 z`} fill="#1f2a3d" />
      <text y={12} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={36} fill={color} letterSpacing={1}>{txt}</text>
    </g>
  );
};
const Check: React.FC<{ x: number; y: number; k: number; size?: number; glow?: number }> = ({ x, y, k, size = 92, glow = 0 }) => {
  const pop = k > 0 ? 1 + 0.22 * Math.sin(clamp01(k / 0.6) * Math.PI) : 1;
  return (
    <g transform={`translate(${x},${y}) scale(${pop})`}>
      {glow > 0 && <rect x={-size / 2 - 6} y={-size / 2 - 6} width={size + 12} height={size + 12} rx={24} fill={GOLD} opacity={0.5 * glow} filter="url(#glow)" />}
      <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={20} fill={k > 0 ? GOLD : "#ffffff"} fillOpacity={k > 0 ? 0.16 : 0.04} stroke={k > 0 ? GOLD : "#ffffff"} strokeOpacity={k > 0 ? 1 : 0.4} strokeWidth={6} />
      <path d={`M${-size * 0.26},${size * 0.02} L${-size * 0.06},${size * 0.22} L${size * 0.3},${-size * 0.22}`} fill="none" stroke={GOLD2} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={100} strokeDashoffset={100 * (1 - clamp01(k))} />
    </g>
  );
};
const Bed: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y})`}>
    <rect x={-330} y={-150} width={40} height={250} rx={14} fill="#3a2f45" />
    <rect x={-310} y={-40} width={640} height={90} rx={26} fill="#2e3a55" />
    <rect x={-300} y={-110} width={150} height={70} rx={30} fill="#e9e4da" />
    <rect x={-310} y={30} width={640} height={30} rx={12} fill="#232c42" />
    <rect x={-290} y={60} width={20} height={40} rx={6} fill="#1b2235" /><rect x={290} y={60} width={20} height={40} rx={6} fill="#1b2235" />
  </g>
);
const Icon: React.FC<{ kind: "alvo" | "peso" | "coracao" | "papel" | "notas"; x: number; y: number; s?: number; color?: string }> = ({ kind, x, y, s = 1, color = GOLD }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} fill="none" stroke={color} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round">
    {kind === "alvo" && <><circle r={32} /><circle r={19} /><circle r={6} fill={color} /><path d="M6,-6 L34,-34 M24,-36 L34,-34 L32,-24" /></>}
    {kind === "peso" && <><line x1={-26} y1={0} x2={26} y2={0} /><rect x={-40} y={-20} width={12} height={40} rx={4} fill={color} /><rect x={28} y={-20} width={12} height={40} rx={4} fill={color} /><rect x={-50} y={-12} width={8} height={24} rx={3} /><rect x={42} y={-12} width={8} height={24} rx={3} /></>}
    {kind === "coracao" && <path d="M0,26 C-34,2 -26,-26 -10,-26 C-4,-26 0,-20 0,-14 C0,-20 4,-26 10,-26 C26,-26 34,2 0,26 Z" fill={color} fillOpacity={0.25} />}
    {kind === "papel" && <><rect x={-30} y={-38} width={60} height={76} rx={6} /><line x1={-18} y1={-18} x2={18} y2={-18} /><line x1={-18} y1={0} x2={18} y2={0} /><line x1={-18} y1={18} x2={6} y2={18} /></>}
    {kind === "notas" && <><rect x={-26} y={-42} width={52} height={84} rx={10} /><line x1={-14} y1={-20} x2={14} y2={-20} /><line x1={-14} y1={-4} x2={14} y2={-4} /><line x1={-14} y1={12} x2={4} y2={12} /></>}
  </g>
);

const SocialIcon: React.FC<{ dim?: number; glow?: number }> = ({ dim = 0, glow = 0 }) => (
  <g opacity={1 - dim * 0.55}>
    {glow > 0 && <rect x={-62} y={-62} width={124} height={124} rx={36} fill={GOLD} opacity={0.45 * glow} filter="url(#glow)" />}
    <rect x={-52} y={-52} width={104} height={104} rx={30} fill="url(#goldG)" />
    <path d="M-14,-4 C-34,-18 -28,-38 -16,-38 C-11,-38 -8,-34 -8,-30 C-8,-34 -5,-38 0,-38 C12,-38 18,-18 -2,-4 Z" transform="translate(-8,12) scale(0.9)" fill="#1c1720" />
    <path d="M10,-30 h26 a6,6 0 0 1 6,6 v14 a6,6 0 0 1 -6,6 h-14 l-8,7 v-7 h-4 a6,6 0 0 1 -6,-6 v-14 a6,6 0 0 1 6,-6 z" fill="#1c1720" />
    <circle cx={10} cy={22} r={20} fill="#1c1720" /><path d="M4,12 L20,22 L4,32 Z" fill={GOLD2} />
  </g>
);
const CREAM = "#fff3d6";
const Puff: React.FC<{ x: number; y: number; r: number; rot?: number; gold?: number }> = ({ x, y, r, rot = 0, gold = 0 }) => (
  <g transform={`translate(${x},${y}) rotate(${rot})`}>
    {[[0, 0, 1], [-0.62, 0.25, 0.72], [0.6, 0.3, 0.75], [-0.25, -0.55, 0.7], [0.35, -0.5, 0.68]].map(([a, b, c], i) => (
      <circle key={i} cx={a * r} cy={b * r} r={c * r} fill={i === 0 && gold > 0 ? GOLD2 : CREAM} stroke="#c9a46a" strokeOpacity={0.55} strokeWidth={r * 0.08} />
    ))}
    <circle cx={r * 0.15} cy={r * 0.35} r={r * 0.22} fill="#e8b04b" opacity={0.75} />
  </g>
);
// balde de pipoca listrado (vermelho/branco não: dourado/branco da marca)
const Bucket: React.FC<{ jig: number; calm: number }> = ({ jig, calm }) => (
  <g transform={`rotate(${jig * 6}) scale(${1 + jig * 0.06})`}>
    {calm > 0 && <circle r={80} fill={GOLD} opacity={0.4 * calm} filter="url(#glow)" />}
    {[[-30, -40, 22], [0, -52, 26], [30, -40, 22], [-14, -30, 20], [16, -30, 20]].map(([a, b, c], i) => <Puff key={i} x={a} y={b} r={c} rot={i * 40} />)}
    <clipPath id="bk"><path d="M-50,-30 L50,-30 L36,62 L-36,62 Z" /></clipPath>
    <g clipPath="url(#bk)">
      <rect x={-60} y={-40} width={120} height={110} fill={WHITE} />
      {[-40, -12, 16, 44].map((sx) => <path key={sx} d={`M${sx - 6},-40 L${sx + 10},-40 L${sx + 2 - sx * 0.3},70 L${sx - 14 - sx * 0.3},70 Z`} fill={GOLD} />)}
    </g>
    <rect x={-54} y={-34} width={108} height={12} rx={6} fill={GOLD2} />
  </g>
);
const Bell: React.FC<{ x: number; y: number; c?: string }> = ({ x, y, c = GOLD }) => (
  <g transform={`translate(${x},${y})`} fill={c}><path d="M-22,14 Q-20,-24 0,-26 Q20,-24 22,14 L28,20 L-28,20 Z" /><circle cx={0} cy={28} r={7} /><rect x={-4} y={-34} width={8} height={10} rx={3} /></g>
);
const Snail: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y})`} fill="none" stroke={MUTED} strokeWidth={5} strokeLinecap="round"><circle cx={2} cy={-4} r={18} /><path d="M2,-4 m-8,0 a8,8 0 1 1 8,8" /><path d="M-30,16 L34,16 Q40,16 38,6 L32,-10 M36,-10 L40,-22 M30,-10 L28,-22" /></g>
);
const Bookmark: React.FC<{ x: number; y: number; s?: number; fill?: number }> = ({ x, y, s = 1, fill = 0 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <path d="M-20,-28 h40 a6,6 0 0 1 6,6 v52 l-26,-16 l-26,16 v-52 a6,6 0 0 1 6,-6 z" fill={GOLD} fillOpacity={fill} stroke={GOLD} strokeWidth={6} strokeLinejoin="round" />
  </g>
);

// ------------------------------------------------------------------ peças da v3
const POPS: number[] = (TEMPOS as any).pops;
const SC: number[] = (TEMPOS as any).SC;
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const ws = (i: number) => WORDS[i].s;          // início da palavra i (tempo global)
// pipocas saindo do topo da cabeça (hx,hy = topo da cabeça na tela)
const HeadPops: React.FC<{ t: number; hx: number; hy: number; spread?: number; size?: number }> = ({ t, hx, hy, spread = 1, size = 1 }) => (
  <g>
    {POPS.map((p, i) => {
      const a = t - p;
      if (a < 0 || a > 1.0) return null;
      const vx = (hash(i, 1) - 0.5) * 520 * spread, vy = -330 - hash(i, 2) * 260;
      const x = hx + vx * a, y = hy + vy * a + 1300 * a * a;
      const sc = Math.min(1, a / 0.07);
      return (
        <g key={i} opacity={1 - clamp01((a - 0.7) / 0.3)}>
          {a < 0.12 && <circle cx={hx} cy={hy} r={20 + a * 300} fill="none" stroke={GOLD2} strokeWidth={4} opacity={1 - a / 0.12} />}
          <Puff x={x} y={y} r={(13 + hash(i, 3) * 8) * sc * size} rot={a * 500 * (hash(i, 4) - 0.5)} />
        </g>
      );
    })}
  </g>
);
// faixa de título dourada da cena (no lugar do relógio nas cenas da virada)
const Tag: React.FC<{ txt: string; lt: number; y?: number }> = ({ txt, lt, y = 500 }) => <Pill x={540} y={y} txt={txt} color={GOLD} size={44} p={spring(lt, 0.1, 0.4)} bg={GOLD} />;
const Clock: React.FC<{ min: number; lt: number; shake?: number }> = ({ min, lt, shake = 0 }) => (
  <g transform={`rotate(${Math.sin(lt * 50) * 4 * shake},540,480)`}><ClockPill x={540} y={480} min={min} p={spring(lt, 0, 0.4)} hot={shake > 0} /></g>
);
const Floor: React.FC<{ y?: number }> = ({ y = 1185 }) => <ellipse cx={540} cy={y} rx={440} ry={36} fill="#000" opacity={0.25} />;
const Nightstand: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y})`}><rect x={-70} y={-20} width={140} height={120} rx={12} fill="#2b3550" /><rect x={-58} y={20} width={116} height={30} rx={6} fill="#222b40" /><circle cx={0} cy={35} r={5} fill={GOLD} /></g>
);
const MiniPhone: React.FC<{ x: number; y: number; s?: number; rot?: number; glow?: number; down?: number }> = ({ x, y, s = 1, rot = 0, glow = 1, down = 0 }) => (
  <g transform={`translate(${x},${y}) rotate(${rot}) scale(${s},${s * (1 - 2 * clamp01(down)) || 0.02})`}>
    {glow > 0 && down < 0.5 && <rect x={-50} y={-90} width={100} height={180} rx={20} fill="#9fd3ff" opacity={0.35 * glow} filter="url(#glow)" />}
    <rect x={-38} y={-72} width={76} height={144} rx={14} fill="#11161f" stroke="#ffffff" strokeOpacity={0.4} strokeWidth={3} />
    {down < 0.5 ? <rect x={-31} y={-62} width={62} height={124} rx={9} fill="#2f4a6e" opacity={0.6 + 0.4 * glow} /> : <rect x={-31} y={-62} width={62} height={124} rx={9} fill="#1a2232" />}
  </g>
);
// cama com o boneco deitado (cabeça no travesseiro, cobertor do peito para baixo)
const BedScene: React.FC<{ t: number; lt: number; closed: number; mood: number; pops?: boolean }> = ({ t, lt, closed, mood, pops = true }) => (
  <g>
    <Bed x={560} y={1060} />
    <clipPath id="deitado"><rect x={0} y={700} width={680} height={500} /></clipPath>
    <g clipPath="url(#deitado)"><g transform="translate(700,1012) rotate(-90)"><Buddy x={0} y={0} s={1.05} mood={mood} closed={closed} t={lt} armL={[-40, -110]} armR={[40, -110]} /></g></g>
    <rect x={430} y={960} width={470} height={92} rx={34} fill="#3d5a7a" />
    <path d="M440,990 Q660,965 890,990" stroke="#ffffff" strokeOpacity={0.15} strokeWidth={5} fill="none" />
    <Nightstand x={150} y={1060} />
    {pops && <HeadPops t={t} hx={300} hy={1000} spread={0.8} />}
  </g>
);
const Table: React.FC<{ y?: number }> = ({ y = 1045 }) => (
  <g><rect x={170} y={y} width={740} height={26} rx={13} fill="#33405e" /><rect x={200} y={y + 26} width={20} height={130} rx={8} fill="#222b40" /><rect x={860} y={y + 26} width={20} height={130} rx={8} fill="#222b40" />
    <ellipse cx={350} cy={y - 4} rx={70} ry={14} fill="#e9e4da" /><ellipse cx={730} cy={y - 4} rx={70} ry={14} fill="#e9e4da" /></g>
);
const LunchScene: React.FC<{ t: number; lt: number; focus: number; pops?: boolean; phoneDown?: number }> = ({ t, lt, focus, pops = true, phoneDown = 0 }) => (
  <g>
    <Buddy x={300} y={1185} s={1.0} sit mood={0.6} look={1} hood="url(#hood2)" t={lt + 1} armL={[-60, -150]} armR={[70, -110 + Math.sin(lt * 7) * 10]} />
    <Buddy x={780} y={1185} s={1.0} sit mood={focus > 0.5 ? 0.8 : 0} look={focus > 0.5 ? -1 : 0} drain={focus > 0.5 ? 0 : 0.3} t={lt} armL={focus > 0.5 ? undefined : [-40, -130]} armR={focus > 0.5 ? undefined : [30, -130]} />
    <Table />
    {focus < 0.5 && <MiniPhone x={775} y={880} s={0.55} glow={1} />}
    {focus >= 0.5 && <MiniPhone x={600} y={1030} s={0.5} rot={80} down={phoneDown} glow={0} />}
    {pops && <HeadPops t={t} hx={780} hy={860} spread={0.7} />}
  </g>
);
const Book: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y})`}><path d="M0,-50 Q-60,-62 -110,-46 L-110,46 Q-60,30 0,42 Q60,30 110,46 L110,-46 Q60,-62 0,-50 Z" fill="url(#goldG)" /><path d="M0,-50 L0,42" stroke="#8a5a14" strokeWidth={4} />
    {[-24, -6, 12].map((yy) => <g key={yy}><line x1={-90} y1={yy} x2={-18} y2={yy - 2} stroke="#8a5a14" strokeWidth={4} strokeOpacity={0.5} /><line x1={18} y1={yy - 2} x2={90} y2={yy} stroke="#8a5a14" strokeWidth={4} strokeOpacity={0.5} /></g>)}</g>
);

// ------------------------------------------------------------------ cérebro (sem pessoa)
const BR_C: [number, number, number][] = [[-95, -10, 70], [-40, -55, 72], [30, -60, 74], [95, -25, 68], [112, 28, 52], [-100, 42, 52], [-40, 30, 80], [40, 22, 82], [0, -10, 85]];
const BR_PAL = { pink: ["#f6b8c4", "#e48ea0", "#b8606f"], gold: ["#ffd98a", "#e8b04b", "#a8741c"], gray: ["#a3a9b6", "#7d8494", "#555b68"] };
const Brain: React.FC<{ x: number; y: number; s?: number; tone?: number; gray?: number; jig?: number; glow?: number }> = ({ x, y, s = 1, tone = 0, gray = 0, jig = 0, glow = 0 }) => {
  // tone 0 = rosa, 1 = dourado; gray 0..1 = apagado
  const h = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const mixA = (A: number[], B: number[], k: number) => A.map((v, i) => v + (B[i] - v) * k);
  const col = (i: number) => `rgb(${mixA(mixA(h(BR_PAL.pink[i]), h(BR_PAL.gold[i]), clamp01(tone)), h(BR_PAL.gray[i]), clamp01(gray)).map(Math.round).join(",")})`;
  return (
    <g transform={`translate(${x},${y}) scale(${s * (1 + jig * 0.05)}) rotate(${jig * 3})`}>
      {glow > 0 && <circle r={200} fill={GOLD} opacity={0.35 * glow} filter="url(#glow)" />}
      <rect x={30} y={70} width={34} height={80} rx={16} transform="rotate(-18,47,110)" fill={col(1)} stroke={col(2)} strokeWidth={8} />
      <ellipse cx={90} cy={88} rx={52} ry={36} fill={col(1)} stroke={col(2)} strokeWidth={8} />
      {[88, 76, 100].map((yy, i) => <path key={i} d={`M${55 + i * 4},${yy} q35,${-8 + i * 4} 70,0`} stroke={col(2)} strokeWidth={4} fill="none" opacity={0.6} />)}
      {BR_C.map(([cx, cy, r], i) => <circle key={`o${i}`} cx={cx} cy={cy} r={r + 8} fill={col(2)} />)}
      {BR_C.map(([cx, cy, r], i) => <circle key={`f${i}`} cx={cx} cy={cy} r={r} fill={col(0)} />)}
      <g stroke={col(1)} strokeWidth={9} strokeLinecap="round" fill="none">
        <path d="M-5,-128 q22,40 -4,72 q-22,34 8,70" />
        <path d="M-150,-5 q25,-30 55,-12 q20,14 42,-6" /><path d="M-130,50 q30,-22 52,0 q18,18 44,0" />
        <path d="M-95,-85 q22,22 4,48" /><path d="M-60,-110 q30,10 22,40" /><path d="M40,-118 q-10,34 20,50 q24,12 18,40" />
        <path d="M90,-80 q30,10 40,40" /><path d="M150,10 q-34,-8 -48,22 q-12,26 -44,22" /><path d="M20,90 q20,-30 50,-20" />
        <path d="M-60,95 q10,-30 40,-30" />
      </g>
      <g fill="#ffffff" opacity={0.25}><ellipse cx={-60} cy={-80} rx={30} ry={14} transform="rotate(-25,-60,-80)" /></g>
    </g>
  );
};
const BrainPops: React.FC<{ t: number; x: number; y: number; s: number }> = ({ t, x, y, s }) => <HeadPops t={t} hx={x} hy={y - 125 * s} spread={0.4 + s * 0.6} size={0.6 + s * 0.6} />;
const jigAt = (t: number) => { const past = POPS.filter((p) => p <= t); const l = past[past.length - 1]; return l === undefined ? 0 : Math.max(0, 1 - (t - l) / 0.15) * (past.length % 2 ? 1 : -1); };
// cérebro pequeno no canto durante o dia (continua estourando)
const MiniBrain: React.FC<{ t: number; lt: number }> = ({ t, lt }) => { const k = spring(lt, 0, 0.4); return <g opacity={clamp01(k * 1.5)}><Brain x={865} y={500} s={0.36 * lerp(0.6, 1, Math.min(1, k))} jig={jigAt(t)} /><BrainPops t={t} x={865} y={500} s={0.36} /></g>; };
const EyeClosed: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} stroke={WHITE} strokeWidth={10} strokeLinecap="round" fill="none">
    <path d="M-90,0 Q0,60 90,0" />{[-60, -22, 22, 60].map((lx, i) => <line key={i} x1={lx} y1={18 + (Math.abs(lx) < 30 ? 12 : 0)} x2={lx * 1.2} y2={52 + (Math.abs(lx) < 30 ? 12 : 0)} />)}
  </g>
);
const SpeakerX: React.FC<{ x: number; y: number; p: number }> = ({ x, y, p }) => p <= 0.001 ? null : (
  <g transform={`translate(${x},${y}) scale(${lerp(0.5, 1, Math.min(1, p))})`} opacity={clamp01(p * 1.5)}>
    <circle r={70} fill="#1f2a3d" stroke={RED} strokeWidth={5} />
    <path d="M-38,-16 h18 l26,-24 v80 l-26,-24 h-18 z" fill={WHITE} transform="translate(-4,0)" />
    <path d="M22,-18 l32,36 M54,-18 l-32,36" stroke={RED} strokeWidth={9} strokeLinecap="round" />
  </g>
);
const Notif: React.FC<{ x: number; y: number; txt: string; p: number }> = ({ x, y, txt, p }) => p <= 0.001 ? null : (
  <g transform={`translate(${x},${y}) scale(${lerp(0.5, 1, Math.min(1, p))})`} opacity={clamp01(p * 1.6)}>
    <rect x={-170} y={-38} width={340} height={76} rx={22} fill="#1f2a3d" stroke={GOLD} strokeOpacity={0.6} strokeWidth={3} filter="url(#soft)" />
    <Bell x={-125} y={-4} /><text x={-90} y={12} fontFamily={BARLOW} fontWeight={700} fontSize={34} fill={WHITE} letterSpacing={1}>{txt}</text>
  </g>
);
const Bed2: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y})`}><Bed x={0} y={0} /><rect x={-150} y={-70} width={480} height={84} rx={30} fill="#3d5a7a" /></g>
);

// ------------------------------------------------------------------ peças novas (disciplina)
const rk = (s: number, k: number) => ws(SC[s] + k) - ST[s];   // início da k-ésima palavra da cena s (tempo da cena)
const Dumbbell: React.FC<{ x: number; y: number; s?: number; rot?: number; glow?: number }> = ({ x, y, s = 1, rot = 0, glow = 0 }) => (
  <g transform={`translate(${x},${y}) rotate(${rot}) scale(${s})`}>
    {glow > 0 && <ellipse rx={260} ry={120} fill={GOLD} opacity={0.3 * glow} filter="url(#glow)" />}
    <rect x={-170} y={-14} width={340} height={28} rx={14} fill="#c9cfdb" />
    {[-1, 1].map((sd) => (
      <g key={sd}>
        <rect x={sd > 0 ? 95 : -135} y={-80} width={40} height={160} rx={14} fill="url(#goldG)" />
        <rect x={sd > 0 ? 140 : -170} y={-58} width={30} height={116} rx={12} fill="url(#goldG)" />
        <rect x={sd > 0 ? 95 : -135} y={-80} width={40} height={30} rx={10} fill="#fff" opacity={0.18} />
      </g>
    ))}
  </g>
);
const PauseBtn: React.FC<{ x: number; y: number; p: number; press?: number; glow?: number; t: number }> = ({ x, y, p, press = 0, glow = 0, t }) => {
  if (p <= 0.001) return null;
  const pulse = 1 + 0.03 * Math.sin(t * 5);
  return (
    <g transform={`translate(${x},${y}) scale(${lerp(0.4, 1, Math.min(1, p)) * pulse})`} opacity={clamp01(p * 1.5)}>
      <circle r={190} fill={GOLD} opacity={0.18 + 0.3 * glow} filter="url(#glow)" />
      <circle r={170} fill="#1c2436" stroke={GOLD} strokeWidth={10} filter="url(#soft)" />
      <circle r={150} cy={press * 8} fill="url(#goldG)" />
      <rect x={-52} y={-62 + press * 8} width={36} height={124} rx={12} fill={BG1} />
      <rect x={16} y={-62 + press * 8} width={36} height={124} rx={12} fill={BG1} />
    </g>
  );
};
const Belt: React.FC<{ x: number; y: number; p: number; s?: number }> = ({ x, y, p, s = 1 }) => {
  if (p <= 0.001) return null;
  return (
    <g transform={`translate(${x + (1 - Math.min(1, p)) * -700},${y}) scale(${s})`} opacity={clamp01(p * 1.5)}>
      <rect x={-330} y={-26} width={660} height={52} rx={10} fill="#15181f" stroke="#ffffff" strokeOpacity={0.25} strokeWidth={3} />
      <rect x={150} y={-26} width={110} height={52} fill={RED} />
      {[170, 195, 220].map((bx) => <rect key={bx} x={bx} y={-26} width={8} height={52} fill="#fff" opacity={0.9} />)}
      <path d="M-40,-46 L40,-46 L30,46 L-30,46 Z" fill="#20242d" stroke="#ffffff" strokeOpacity={0.3} strokeWidth={3} />
      <path d="M-20,40 L-70,140 L-36,150 L0,46 Z M20,40 L66,140 L32,152 L0,46 Z" fill="#15181f" stroke="#ffffff" strokeOpacity={0.25} strokeWidth={3} />
      <text x={0} y={112} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={0}>.</text>
    </g>
  );
};
const DAYS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const Week: React.FC<{ y: number; lt: number; t0: number; per: number; p: number }> = ({ y, lt, t0, per, p }) => {
  if (p <= 0.001) return null;
  return (
    <g opacity={clamp01(p * 1.5)}>
      {DAYS.map((d, i) => {
        const k = spring(lt, t0 + i * per, 0.35);
        const x = 180 + i * 120;
        return (
          <g key={d} transform={`translate(${x},${y})`}>
            <rect x={-52} y={-80} width={104} height={160} rx={18} fill="#1c2436" stroke="#ffffff" strokeOpacity={0.18} strokeWidth={2} />
            <text y={-42} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={32} fill={MUTED}>{d}</text>
            {k > 0.01 && <g transform={`scale(${lerp(0.3, 1, Math.min(1, k))})`} opacity={clamp01(k * 2)}>
              <Icon kind="peso" x={0} y={8} s={0.85} color={i > 4 ? RED : GOLD} />
              <text y={58} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={24} fill={i > 4 ? RED : GOLD} letterSpacing={1}>TREINO</text>
            </g>}
          </g>
        );
      })}
    </g>
  );
};
const Stamp: React.FC<{ x: number; y: number; txt: string; k: number; color?: string; size?: number; rot?: number }> = ({ x, y, txt, k, color = GOLD, size = 120, rot = -8 }) => {
  if (k <= 0.001) return null;
  const sc = lerp(2.2, 1, ease(Math.min(1, k / 0.6)));
  const w = txt.length * size * 0.5 + size * 0.8;
  return (
    <g transform={`translate(${x},${y}) rotate(${rot}) scale(${sc})`} opacity={clamp01(k * 3)}>
      <rect x={-w / 2} y={-size * 0.72} width={w} height={size * 1.44} rx={20} fill="none" stroke={color} strokeWidth={10} />
      <text y={size * 0.36} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={size} fill={color} letterSpacing={6}>{txt}</text>
    </g>
  );
};
const DayCard: React.FC<{ x: number; y: number; title: string; p: number; s?: number; children?: React.ReactNode; hl?: number }> = ({ x, y, title, p, s = 1, children, hl = 0 }) => {
  if (p <= 0.001) return null;
  return (
    <g transform={`translate(${x},${y}) scale(${s * lerp(0.6, 1, Math.min(1, p))})`} opacity={clamp01(p * 1.5)}>
      {hl > 0 && <rect x={-250} y={-240} width={500} height={480} rx={40} fill={GOLD} opacity={0.3 * hl} filter="url(#glow)" />}
      <rect x={-230} y={-220} width={460} height={440} rx={34} fill="#1c2436" stroke="#ffffff" strokeOpacity={0.2} strokeWidth={3} filter="url(#soft)" />
      <path d="M-230,-120 V-186 a34,34 0 0 1 34,-34 H196 a34,34 0 0 1 34,34 V-120 Z" fill={hl > 0.5 ? GOLD : "#2b3550"} />
      {[-120, 120].map((rx) => <rect key={rx} x={rx - 10} y={-244} width={20} height={50} rx={10} fill="#c9cfdb" />)}
      <text y={-150} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={56} fill={hl > 0.5 ? BG1 : WHITE} letterSpacing={4}>{title}</text>
      {children}
    </g>
  );
};
const Scale: React.FC<{ y: number; tilt: number; left: number; right: number; p: number; t: number; drop?: number }> = ({ y, tilt, left, right, p, t, drop = 1 }) => {
  if (p <= 0.001) return null;
  const a = (tilt * 14 * Math.PI) / 180; // positivo = esquerda desce
  const arm = 260;
  const L: V = [540 - arm * Math.cos(a), y + arm * Math.sin(a)];
  const R: V = [540 + arm * Math.cos(a), y - arm * Math.sin(a)];
  const pan = (c: V, label: string, n: number, gold: boolean, dropK: number) => (
    <g>
      <line x1={c[0]} y1={c[1]} x2={c[0] - 110} y2={c[1] + 170} stroke="#c9cfdb" strokeWidth={4} />
      <line x1={c[0]} y1={c[1]} x2={c[0] + 110} y2={c[1] + 170} stroke="#c9cfdb" strokeWidth={4} />
      <path d={`M${c[0] - 140},${c[1] + 170} h280 q-20,46 -140,46 q-120,0 -140,-46 z`} fill="#2b3550" stroke="#ffffff" strokeOpacity={0.25} strokeWidth={3} />
      {Array.from({ length: n }).map((_, i) => {
        const k = gold ? clamp01(dropK * 3 - i) : 1;
        const fy = (1 - ease(k)) * -520;
        return <g key={i} opacity={clamp01(k * 4)}><rect x={c[0] - 70 + (i % 2) * 10} y={c[1] + 120 - i * 52 + fy} width={140} height={48} rx={12} fill={gold ? "url(#goldG)" : "#7d8494"} stroke="#000" strokeOpacity={0.2} strokeWidth={2} /></g>;
      })}
      <text x={c[0]} y={c[1] + 280} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={48} fill={gold ? GOLD : WHITE} letterSpacing={2}>{label}</text>
    </g>
  );
  return (
    <g opacity={clamp01(p * 1.5)}>
      <path d={`M520,${y} L560,${y} L590,${y + 330} L490,${y + 330} Z`} fill="#33405e" />
      <rect x={430} y={y + 320} width={220} height={26} rx={12} fill="#2b3550" />
      <line x1={L[0]} y1={L[1]} x2={R[0]} y2={R[1]} stroke="url(#goldG)" strokeWidth={16} strokeLinecap="round" />
      <circle cx={540} cy={y} r={20} fill={GOLD2} />
      {pan(L, "FAZER", left, false, 1)}
      {pan(R, "NÃO FAZER", right, true, drop)}
    </g>
  );
};
const Strike: React.FC<{ x: number; y: number; w: number; k: number }> = ({ x, y, w, k }) => k <= 0 ? null : (
  <line x1={x - w / 2} y1={y + 18} x2={x - w / 2 + w * clamp01(k)} y2={y - 18} stroke={RED} strokeWidth={12} strokeLinecap="round" />
);
const Pin: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y})`}><path d="M0,26 C-22,0 -26,-10 -26,-20 a26,26 0 0 1 52,0 c0,10 -4,20 -26,46 z" fill={GOLD} /><circle cy={-20} r={10} fill={BG1} /></g>
);
const Sofa: React.FC<{ x: number; y: number; s?: number }> = ({ x, y, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-150} y={-60} width={300} height={70} rx={26} fill="#3d5a7a" />
    <rect x={-170} y={-10} width={340} height={70} rx={24} fill="#4a6b8f" />
    <rect x={-190} y={-40} width={50} height={100} rx={20} fill="#3d5a7a" /><rect x={140} y={-40} width={50} height={100} rx={20} fill="#3d5a7a" />
    <rect x={-150} y={60} width={16} height={26} rx={5} fill="#1b2235" /><rect x={134} y={60} width={16} height={26} rx={5} fill="#1b2235" />
  </g>
);

// ------------------------------------------------------------------ cenas (lt = tempo dentro da cena, t = tempo global)
const CY = 860;
const SCENES: ((lt: number, t: number) => React.ReactNode)[] = [
  // 0 — "Existe a disciplina do fazer." — halter subindo e descendo
  (lt) => {
    const up = Math.abs(Math.sin(lt * 4.2));
    return <g><Dumbbell x={540} y={CY + 150 - up * 300} s={1.25} glow={0.6 + up * 0.4} />
      <Pill x={540} y={CY + 290} txt="FAZER" color={GOLD} size={56} p={spring(lt, rk(0, 4) - 0.1, 0.4)} bg={GOLD} /></g>;
  },
  // 1 — "Existe uma disciplina mais difícil, a de não fazer." — o halter cai e aparece o botão de pausa
  (lt, t) => {
    const fall = er(lt, 0, 0.35);
    const btn = spring(lt, rk(1, 4) - 0.2, 0.5);
    return <g>
      <g opacity={1 - er(lt, rk(1, 4) - 0.3, rk(1, 4))}><Dumbbell x={540} y={lerp(CY - 150, CY + 230, fall * fall)} s={1.25} rot={fall * 6} /></g>
      <PauseBtn x={540} y={CY - 20} p={btn} t={t} />
      <Pill x={540} y={CY + 250} txt="NÃO FAZER" color={GOLD} size={56} p={spring(lt, rk(1, 7) - 0.1, 0.4)} bg={GOLD} /></g>;
  },
  // 2 — "O meu parceiro de treino no jiu-jitsu me deu um toque, porque eu estava meio que no overtraining."
  (lt) => {
    const lvl = lerp(1, 0.08, er(lt, rk(2, 2), rk(2, 18) + 0.3));
    const ot = spring(lt, rk(2, 18) - 0.1, 0.4);
    return <g>
      <Belt x={540} y={540} p={spring(lt, rk(2, 6) - 0.35, 0.5)} s={0.95} />
      <Week y={CY + 20} lt={lt} t0={0.15} per={0.32} p={spring(lt, 0, 0.4)} />
      <g transform={`translate(${430},${CY + 250}) scale(2)`}><Battery x={0} y={0} lvl={lvl} t={lt} p={spring(lt, 0.4, 0.4)} /></g>
      {ot > 0.01 && <g transform={`translate(700,${CY + 250}) rotate(${Math.sin(lt * 40) * 3 * clamp01(1 - (lt - rk(2, 18)) / 0.6)})`}><Pill x={0} y={0} txt="OVERTRAINING" color={RED} size={44} p={ot} bg={RED} /></g>}
    </g>;
  },
  // 3 — "Cara, eu preciso que você tenha a disciplina de não fazer nada amanhã."
  (lt) => {
    const nada = clamp01((lt - (rk(3, 11) - 0.05)) / 0.5);
    return <g>
      <Msg x={540} y={560} txt="O TOQUE DO PARCEIRO" p={spring(lt, 0.05, 0.4)} color={GOLD2} s={1.2} />
      <DayCard x={540} y={CY + 110} title="AMANHÃ" p={spring(lt, 0.2, 0.45)} s={1.0} hl={er(lt, rk(3, 11), rk(3, 12))}>
        {nada <= 0 && [0, 1, 2].map((i) => <rect key={i} x={-170} y={-70 + i * 70} width={340} height={40} rx={14} fill="#ffffff" opacity={0.06} />)}
        <Stamp x={0} y={40} txt="NADA" k={nada} size={110} />
      </DayCard>
    </g>;
  },
  // 4 — "A disciplina de fazer eu sei que você tem. Eu preciso que você desenvolva a disciplina de não fazer." — balança
  (lt, t) => {
    const dK = er(lt, rk(4, 13) - 0.1, rk(4, 13) + 1.0);
    const tilt = lerp(lerp(0, 1, er(lt, 0.2, 0.9)), 0, er(lt, rk(4, 13) + 0.3, rk(4, 18) + 0.3));
    const okFazer = spring(lt, rk(4, 5) - 0.1, 0.4);
    return <g>
      <Scale y={CY - 230} tilt={tilt + Math.sin(t * 3) * 0.02} left={3} right={dK > 0 ? 3 : 0} p={spring(lt, 0, 0.45)} t={t} drop={dK} />
      {okFazer > 0.01 && dK <= 0 && <g opacity={clamp01(okFazer * 1.5)}><Check x={240} y={CY - 340} k={clamp01(okFazer)} size={80} /></g>}
    </g>;
  },
  // 5 — "Às vezes eu faço muita coisa que eu não tenho o que fazer. E não precisava ser agora. Não precisava ser ali."
  (lt) => {
    const labels = ["REUNIÃO", "E-MAIL", "ARRUMAR", "LIGAÇÃO", "PLANILHA", "RECADO"];
    const ag = spring(lt, rk(5, 17) - 0.15, 0.4), al = spring(lt, rk(5, 21) - 0.15, 0.4);
    return <g>
      {labels.map((lb, i) => {
        const p = spring(lt, rk(5, 3) + i * 0.3, 0.45);
        return <TaskCard key={lb} x={i % 2 ? 735 : 345} y={590 + Math.floor(i / 2) * 150} label={lb} p={p} heavy={false} s={1.08} wobble={Math.sin(lt * 2 + i) * 1.5} color={MUTED} />;
      })}
      {ag > 0.01 && <g transform={`translate(330,1120) scale(${lerp(0.7, 1, Math.min(1, ag))})`} opacity={clamp01(ag * 1.5)}>
        <rect x={-150} y={-50} width={300} height={100} rx={50} fill="#ffffff" fillOpacity={0.08} stroke="#ffffff" strokeOpacity={0.2} strokeWidth={3} />
        <circle cx={-92} cy={0} r={26} fill="none" stroke={WHITE} strokeWidth={5} /><path d="M-92,-14 V0 L-82,8" stroke={WHITE} strokeWidth={5} fill="none" strokeLinecap="round" />
        <text x={24} y={20} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={58} fill={WHITE} letterSpacing={2}>AGORA?</text>
        <Strike x={0} y={0} w={300} k={(lt - rk(5, 17) - 0.2) / 0.3} />
      </g>}
      {al > 0.01 && <g transform={`translate(750,1120) scale(${lerp(0.7, 1, Math.min(1, al))})`} opacity={clamp01(al * 1.5)}>
        <rect x={-130} y={-50} width={260} height={100} rx={50} fill="#ffffff" fillOpacity={0.08} stroke="#ffffff" strokeOpacity={0.2} strokeWidth={3} />
        <Pin x={-70} y={0} /><text x={30} y={20} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={58} fill={WHITE} letterSpacing={2}>ALI?</text>
        <Strike x={0} y={0} w={280} k={(lt - rk(5, 21) - 0.2) / 0.3} />
      </g>}
    </g>;
  },
  // 6 — "Era um dia que eu tinha para descansar." — o domingo de descanso vai sendo invadido por tarefas
  (lt) => {
    const inv = [0.55, 0.85, 1.15].map((d) => spring(lt, rk(6, 3) + d - 0.5, 0.4));
    return <g>
      <DayCard x={540} y={CY + 60} title="DOMINGO" p={spring(lt, 0.05, 0.45)} s={1.1}>
        <Sofa x={0} y={30} s={0.85} />
        <text y={170} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={50} fill={GOLD} letterSpacing={4}>DESCANSO</text>
      </DayCard>
      {["E-MAIL", "REUNIÃO", "LIGAÇÃO"].map((lb, i) => <TaskCard key={lb} x={[380, 700, 540][i]} y={[930, 1000, 1080][i]} label={lb} p={inv[i]} heavy={false} wobble={[-6, 5, -3][i]} color={RED} s={0.95} />)}
    </g>;
  },
  // 7 — "Fazer menos é respeitar a minha ociosidade." — bateria enchendo de dourado
  (lt, t) => {
    const fill = lerp(0.12, 1, er(lt, rk(7, 2), rk(7, 8) + 0.6));
    const glow = er(lt, rk(7, 8) - 0.1, rk(7, 8) + 0.4);
    return <g>
      <Pill x={540} y={560} txt="FAZER MENOS" color={GOLD} size={56} p={spring(lt, rk(7, 1) - 0.1, 0.4)} bg={GOLD} />
      {glow > 0 && <circle cx={540} cy={CY + 60} r={260} fill={GOLD} opacity={0.25 * glow} filter="url(#glow)" />}
      <g transform={`translate(540,${CY + 60}) scale(3.4)`}>
        <rect x={-50} y={-24} width={92} height={48} rx={12} fill="none" stroke={WHITE} strokeOpacity={0.85} strokeWidth={5} />
        <rect x={44} y={-10} width={10} height={20} rx={4} fill={WHITE} opacity={0.8} />
        <rect x={-42} y={-16} width={Math.max(6, 76 * fill)} height={32} rx={7} fill={fill < 0.3 ? RED : "url(#goldG)"} />
        {fill > 0.3 && fill < 0.99 && <path d="M2,-14 L-10,2 L0,2 L-4,14 L10,-4 L0,-4 Z" fill={BG1} opacity={0.8} />}
      </g>
      <Pill x={540} y={CY + 290} txt={`${Math.round(fill * 100)}%`} color={fill < 0.3 ? RED : GOLD} size={50} p={spring(lt, 0.2, 0.4)} bg={GOLD} />
    </g>;
  },
  // 8 — "É parar de preencher lacuna que não precisa ser preenchida." — agenda com espaços livres que ficam livres
  (lt, t) => {
    const stop = er(lt, rk(8, 1) - 0.1, rk(8, 1) + 0.5);
    const livre = spring(lt, rk(8, 6) - 0.1, 0.5);
    const GAPS = [1, 6, 8];
    return <g>
      <Glass x={150} y={520} w={780} h={640} p={spring(lt, 0, 0.45)}>
        <text x={540} y={590} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={46} fill={WHITE} letterSpacing={4}>AGENDA</text>
        {Array.from({ length: 9 }).map((_, i) => {
          const x = 200 + (i % 3) * 240, y = 630 + Math.floor(i / 3) * 170;
          const gap = GAPS.includes(i);
          if (!gap) return <rect key={i} x={x} y={y} width={200} height={140} rx={20} fill="#2b3550" stroke="#ffffff" strokeOpacity={0.12} strokeWidth={2} />;
          // bloco tentando cair na lacuna; para e sai quando "parar"
          const drop = (lt * 1.6 + i * 0.3) % 1;
          const by = y - 220 + ease(Math.min(1, drop * 1.4)) * 180 * (1 - stop) - stop * 260;
          return <g key={i}>
            <rect x={x} y={y} width={200} height={140} rx={20} fill={GOLD} fillOpacity={0.1 + 0.15 * livre} stroke={GOLD} strokeWidth={4} strokeDasharray="14 10" />
            {livre > 0.01 && <text x={x + 100} y={y + 86} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={46 * lerp(0.6, 1, Math.min(1, livre))} fill={GOLD2} opacity={clamp01(livre * 1.5)} letterSpacing={3}>LIVRE</text>}
            <g opacity={(1 - stop) * clamp01((by - (y - 230)) / 40)}><rect x={x + 10} y={by} width={180} height={120} rx={18} fill="#7d8494" /></g>
          </g>;
        })}
      </Glass>
    </g>;
  },
];
// ------------------------------------------------------------------ legenda palavra por palavra (tempos reais)
const PAGES: W[][] = (() => {
  const out: W[][] = []; let cur: W[] = []; let len = 0;
  WORDS.forEach((w, i) => {
    const prev = WORDS[i - 1];
    if (cur.length && (len + w.w.length > 18 || (prev && /[.!?:]$/.test(prev.w)) || (prev && /,$/.test(prev.w) && len > 8) || (prev && w.s - prev.e > 0.4))) { out.push(cur); cur = []; len = 0; }
    cur.push(w); len += w.w.length + 1;
  });
  if (cur.length) out.push(cur);
  return out;
})();
const Caption: React.FC<{ t: number }> = ({ t }) => {
  const k = PAGES.findIndex((pg, i) => t >= pg[0].s - 0.05 && (i === PAGES.length - 1 || t < PAGES[i + 1][0].s - 0.05));
  if (k < 0) return null;
  const pg = PAGES[k];
  if (t > pg[pg.length - 1].e + 0.9) return null;
  return (
    <div style={{ position: "absolute", left: 120, right: 120, top: 1300, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 72, lineHeight: 1.06, letterSpacing: 1 }}>
      {pg.map((w, i) => {
        const p = ease((t - w.s + 0.03) / 0.14);
        const clean = w.w.toLowerCase().replace(/[^a-zà-ú0-9]/g, "");
        const ativo = t >= w.s - 0.03 && t < (pg[i + 1] ? pg[i + 1].s - 0.03 : w.e + 0.3);
        return <span key={i} style={{ display: "inline-block", margin: "0 10px", color: KEY.includes(clean) || ativo ? GOLD : WHITE, opacity: p, transform: `translateY(${(1 - p) * 12}px) scale(${ativo ? 1.06 : 1})`, textShadow: "0 4px 18px rgba(0,0,0,.6)" }}>{w.w.replace(/[.,!?;:]/g, "").toUpperCase()}</span>;
      })}
    </div>
  );
};

// ------------------------------------------------------------------ raiz
export const Disciplina: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const s = sceneOf(t);
  const lt = t - ST[s];
  const z = lerp(1.06, 1, ease(lt / 0.5)) * (1 + Math.sin(t * 0.4) * 0.006);
  const fade = Math.max(0, 1 - lt / 0.18);
  return (
    <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 35%, ${BG2} 0%, ${BG1} 70%)` }}>
      <Audio src={staticFile(`${D}/mix.wav`)} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${30 + Math.sin(t * 0.3) * 10}% ${40 + Math.cos(t * 0.25) * 8}%, rgba(232,176,75,.10) 0%, rgba(0,0,0,0) 35%), radial-gradient(circle at ${72 + Math.cos(t * 0.27) * 8}% ${70 + Math.sin(t * 0.33) * 8}%, rgba(79,179,191,.10) 0%, rgba(0,0,0,0) 35%)` }} />
      <svg width={1080} height={1920} style={{ position: "absolute" }}>
        <Defs />
        <g transform={`translate(540,830) scale(${z}) translate(-540,-830)`} opacity={1 - fade * 0.6}>{SCENES[s](lt, t)}<defs><linearGradient id="hood2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3f7a80" /><stop offset="1" stopColor="#2b5a60" /></linearGradient></defs></g>
      </svg>
      <div style={{ position: "absolute", top: 232, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 76, lineHeight: 1.02, letterSpacing: 2, whiteSpace: "nowrap" }}>
        <div style={{ color: WHITE }}>{HOOK[0]}</div>
        <div style={{ color: GOLD }}>{HOOK[1]}</div>
      </div>
      <Caption t={t} />
      <div style={{ position: "absolute", left: 0, top: 1556, width: 1080, height: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW }}>
        <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
          <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
