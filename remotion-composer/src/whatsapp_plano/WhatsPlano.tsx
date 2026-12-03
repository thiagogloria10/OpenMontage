import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import TEMPOS from "./tempos.json";

// ==================================================================
// "Não abra o WhatsApp antes de decidir 3 coisas" — formato Plano explicado
// (mesmo visual do "Sua energia tem horário": azul-marinho, cartões de vidro, boneco liso, legenda palavra por palavra).
// Narração Fish "alex jovem" em leitura única (public/whatsapp_plano/narracao.wav); cenas 0,15 s antes de cada frase.
// ==================================================================
const D = "whatsapp_plano";
export const FPS = 30;
const BG1 = "#0d1117", BG2 = "#161d29";
const GOLD = "#e8b04b", GOLD2 = "#ffd27a", TEAL = "#4fb3bf", TEAL2 = "#2b6f78", RED = "#ef5a5a", WHITE = "#f4f1ea", MUTED = "#8a93a6";
const GREEN = "#25D366";
const BARLOW = "'Barlow Condensed', sans-serif";
const HOOK = ["NÃO ABRA O WHATSAPP", "ANTES DE DECIDIR 3 COISAS."];

type W = { w: string; s: number; e: number };
const ST: number[] = TEMPOS.ST;
export const TOTAL: number = TEMPOS.TOTAL;
const WORDS: W[] = TEMPOS.words as W[];
const KEY = ["whatsapp", "cheia", "outros", "reagindo", "decidindo", "três", "decisões", "um", "valeu", "dois", "treino", "ajudar", "minutos", "abrir", "seu", "comenta", "amanhã"];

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
type Pose = { x: number; y: number; s: number; mood: number; lean?: number; sit?: boolean; typing?: number; armL?: V; armR?: V; look?: number; drain?: number; hop?: number; t: number };
const Buddy: React.FC<Pose> = ({ x, y, s, mood, lean = 0, sit = false, typing = 0, armL, armR, look = 0, drain = 0, hop = 0, t }) => {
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
      <path d={`M-64,${-60 + by} Q-70,${-170 + by} -40,${-188 + by} L40,${-188 + by} Q70,${-170 + by} 64,${-60 + by} Q0,${-44 + by} -64,${-60 + by} Z`} fill="url(#hood)" />
      <path d={`M-22,${-188 + by} Q0,${-160 + by} 22,${-188 + by}`} stroke="#ffffff" strokeOpacity={0.18} strokeWidth={5} fill="none" />
      <rect x={-30} y={-120 + by} width={60} height={26} rx={10} fill="#ffffff" opacity={0.06} />
      {/* braços */}
      <g stroke="url(#hood)" strokeWidth={28} strokeLinecap="round" fill="none"><path d={arm(aL, -1)} /><path d={arm(aR, 1)} /></g>
      <circle cx={aL[0]} cy={aL[1]} r={16} fill="url(#skin)" /><circle cx={aR[0]} cy={aR[1]} r={16} fill="url(#skin)" />
      {/* cabeça */}
      <circle cx={look * 6} cy={headY} r={72} fill="url(#skin)" />
      <path d={`M${-72 + look * 6},${headY - 8} Q${-70 + look * 6},${headY - 86} ${look * 6 + 6},${headY - 80} Q${70 + look * 6},${headY - 78} ${72 + look * 6},${headY - 12} Q${30 + look * 6},${headY - 50} ${-72 + look * 6},${headY - 8} Z`} fill="#2a2230" />
      {/* olhos */}
      {[-1, 1].map((sd) => (
        <ellipse key={sd} cx={sd * 26 + look * 14} cy={headY + 8 + drain * 4} rx={9} ry={12 * op * (1 - drain * 0.45)} fill="#1c1720" />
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

// ------------------------------------------------------------------ cenas (t = tempo local)
// 0 — acorda e já abre o WhatsApp
const S0 = (t: number) => {
  const pick = er(t, 0.7, 1.4);
  const n = Math.floor(lerp(0, 99, er(t, 1.75, 2.6) ** 2));
  return (
    <g>
      <Glass x={120} y={420} w={840} h={820} p={spring(t, 0, 0.45)}>
        <rect x={640} y={470} width={260} height={200} rx={20} fill="#2a3a63" />
        <rect x={640} y={590} width={260} height={80} rx={0} fill="#f2a65a" opacity={0.55} />
        <circle cx={780} cy={610} r={26} fill="#ffd27a" opacity={0.9} />
        <line x1={770} y1={470} x2={770} y2={670} stroke="#0d1117" strokeWidth={8} /><line x1={640} y1={570} x2={900} y2={570} stroke="#0d1117" strokeWidth={8} />
        <ClockPill x={330} y={540} min={6 * 60 + 30 + Math.floor(er(t, 0.2, 3) * 2)} p={spring(t, 0.15)} />
        <Bed x={560} y={1110} />
        <Buddy x={470} y={1080} s={0.95} sit mood={lerp(-0.1, -0.5, er(t, 2, 3))} drain={0.25} armR={[lerp(60, 120, pick), lerp(-90, -250, pick)]} look={pick} t={t} />
        {/* celular na mão */}
        <g transform={`translate(${lerp(560, 600, pick)},${lerp(1060, 820, pick)}) rotate(${lerp(-60, 0, pick)}) scale(0.34)`}>
          <Phone x={0} y={0} glow={er(t, 1.5, 1.8)}><WaIcon x={0} y={-20} s={1.2} /></Phone>
        </g>
        {t > 1.75 && <g transform={`translate(${600 + 40},${820 - 70})`}><Badge x={0} y={0} n={n} t={t} /></g>}
        {[0, 1, 2, 3].map((i) => <Msg key={i} x={[780, 330, 820, 360][i]} y={[760, 760, 900, 920][i]} txt={["BOM DIA!!", "URGENTE", "ÁUDIO 4:12", "VIU ISSO?"][i]} p={spring(t, 1.9 + i * 0.22, 0.4)} s={0.9} rot={[6, -5, -4, 5][i]} />)}
      </Glass>
    </g>
  );
};
// 1 — cabeça cheia dos problemas dos outros
const S1 = (t: number) => {
  const att = lerp(1, 0.12, er(t, 0.9, 2.7));
  const items = ["GRUPO DA FAMÍLIA", "CHEFE: URGENTE", "BOLETO VENCE HOJE", "PROMOÇÃO", "TÁ VIVO?"];
  return (
    <g>
      <Glass x={120} y={420} w={840} h={820}>
        <text x={170} y={500} fontFamily={BARLOW} fontWeight={700} fontSize={44} fill={WHITE} letterSpacing={3}>SUA ATENÇÃO</text>
        <text x={910} y={500} textAnchor="end" fontFamily={BARLOW} fontWeight={700} fontSize={44} fill={att < 0.3 ? RED : GOLD}>{Math.round(att * 100)}%</text>
        <rect x={170} y={525} width={740} height={30} rx={15} fill="#ffffff" opacity={0.08} />
        <rect x={170} y={525} width={740 * att} height={30} rx={15} fill={att < 0.3 ? RED : GOLD} />
        <Buddy x={540} y={1215} s={1.1} mood={lerp(0, -0.8, er(t, 0.5, 2.5))} drain={er(t, 1, 3)} t={t} />
        {/* mensagens voando para dentro da cabeça */}
        {items.map((m, i) => {
          const a0 = 0.8 + i * 0.3;
          const k = er(t, a0, a0 + 0.7);
          const sx = i % 2 ? 790 : 290, sy = 650 + (i % 3) * 110;
          const x = lerp(sx, 540 + (i - 2) * 30, k ** 2), y = lerp(sy, 940, k ** 2);
          return <Msg key={i} x={x} y={y} txt={m} p={spring(t, a0, 0.35) * (1 - er(k, 0.85, 1))} s={lerp(1, 0.3, k ** 2)} color={i === 1 ? RED : WHITE} rot={(i - 2) * 3} />;
        })}
        {/* nuvem de rabiscos sobre a cabeça */}
        <g opacity={er(t, 1.6, 2.4)} transform="translate(540,880)">
          {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${-70 + i * 30},${-120 - (i % 2) * 20} q20,-30 40,0 t40,0`} stroke={RED} strokeOpacity={0.8} strokeWidth={5} fill="none" transform={`rotate(${Math.sin(t * 8 + i) * 10})`} />)}
        </g>
      </Glass>
    </g>
  );
};
// 2 — reagindo × decidindo
const S2 = (t: number) => {
  const r = er(t, 0.9, 1.2), d = er(t, 1.85, 2.15);
  return (
    <g>
      <Glass x={120} y={430} w={405} h={800} p={spring(t, 0)} hl={0}>
        <text x={322} y={520} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={52} fill={RED} letterSpacing={2}>REAGINDO</text>
        <Buddy x={322} y={1100} s={0.8} mood={-0.6} drain={0.5} t={t} />
        {[0, 1, 2, 3, 4, 5].map((i) => { const a = -Math.PI / 2 + (i - 2.5) * 0.45; const q = ((t * 0.9 + i / 6) % 1); const R = lerp(260, 110, q); return <path key={i} transform={`translate(${322 + Math.cos(a) * R},${880 + Math.sin(a) * R}) rotate(${(a * 180) / Math.PI + 180})`} d="M0,0 L-34,-14 L-34,14 Z" fill={RED} opacity={r * Math.sin(q * Math.PI)} />; })}
        <text x={322} y={1190} textAnchor="middle" fontFamily={BARLOW} fontWeight={600} fontSize={38} fill={MUTED} opacity={r}>O DIA TE PUXA</text>
      </Glass>
      <Glass x={555} y={430} w={405} h={800} p={spring(t, 1.4)} hl={d}>
        <text x={757} y={520} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={52} fill={GOLD} letterSpacing={2}>DECIDINDO</text>
        <Buddy x={757} y={1100} s={0.8} mood={0.9} t={t} armR={[90, -230]} />
        <g opacity={d}>
          <line x1={800} y1={820} x2={lerp(800, 860, d)} y2={lerp(820, 650, d)} stroke={GOLD} strokeWidth={8} strokeLinecap="round" strokeDasharray="14 12" />
          <Icon kind="alvo" x={870} y={630} s={1.1} />
        </g>
        <text x={757} y={1190} textAnchor="middle" fontFamily={BARLOW} fontWeight={600} fontSize={38} fill={MUTED} opacity={d}>VOCÊ PUXA O DIA</text>
      </Glass>
    </g>
  );
};
// 3 — regra: só abre depois de 3 decisões
const S3 = (t: number) => {
  const lock = er(t, 1.4, 1.65);
  return (
    <g>
      <Glass x={120} y={420} w={840} h={820}>
        <text x={540} y={510} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={50} fill={WHITE} letterSpacing={4} opacity={er(t, 0.1, 0.4)}>A REGRA</text>
        <g transform={`translate(540,800) scale(${lerp(0.8, 1, spring(t, 0.05))})`}>
          <Phone x={0} y={0} s={1}>
            <WaIcon x={0} y={-60} s={1.3} dim={lock} />
            <Badge x={60} y={-120} n={99} t={t} shake={1 - lock} />
          </Phone>
        </g>
        <Lock x={540} y={790} close={lock} s={1.1} />
        {[0, 1, 2].map((i) => {
          const p = spring(t, 2.4 + i * 0.15, 0.4);
          return <g key={i} transform={`translate(${380 + i * 160},1130) scale(${lerp(0.5, 1, p)})`} opacity={clamp01(p * 2)}><rect x={-60} y={-46} width={120} height={92} rx={22} fill="#ffffff" fillOpacity={0.06} stroke={GOLD} strokeWidth={4} /><text y={20} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={60} fill={GOLD}>{i + 1}</text></g>;
        })}
      </Glass>
    </g>
  );
};
// 4, 5, 6 — o checklist (um cartão só, cada cena marca uma linha)
const ROWS = [
  { t: "TAREFA Nº 1", sub: "SE FIZER, O DIA JÁ VALEU", icon: "alvo" as const },
  { t: "TREINO", sub: "HORÁRIO MARCADO: 18H", icon: "peso" as const },
  { t: "AJUDAR ALGUÉM", sub: "UMA PESSOA, HOJE", icon: "coracao" as const },
];
const Lista = (row: number, t: number, glowAll = 0, compact = false) => (
  <g>
    <Glass x={120} y={420} w={840} h={compact ? 560 : 820} p={row === 0 ? spring(t, 0, 0.45) : 1} hl={glowAll}>
      <text x={170} y={505} fontFamily={BARLOW} fontWeight={700} fontSize={48} fill={WHITE} letterSpacing={3}>ANTES DE ABRIR</text>
      <g transform="translate(870,480) scale(0.45)"><WaIcon x={0} y={0} dim={1} /></g>
      <g transform="translate(870,500) scale(0.4)"><Lock x={0} y={0} close={1} /></g>
      {ROWS.map((r, i) => {
        const y = compact ? 600 + i * 130 : 640 + i * 205;
        const local = i === row ? t : i < row ? 99 : -1;
        const write = er(local, 0.15, 0.7);
        const ck = clamp01((local - [2.5, 1.2, 1.9][i]) / 0.35);
        const sub = er(local, 0.7, 1.1);
        const now = i === row && ck < 1;
        return (
          <g key={i}>
            {now && <rect x={150} y={y - 85} width={780} height={compact ? 120 : 175} rx={26} fill="#ffffff" opacity={0.05} />}
            <text x={190} y={y + 22} fontFamily={BARLOW} fontWeight={700} fontSize={64} fill={GOLD}>{i + 1}</text>
            <Check x={290} y={y} k={ck} size={compact ? 76 : 92} glow={glowAll} />
            <clipPath id={`cl${i}`}><rect x={360} y={y - 70} width={540 * write} height={140} /></clipPath>
            <g clipPath={`url(#cl${i})`}>
              <text x={370} y={y + (compact ? 22 : 8)} fontFamily={BARLOW} fontWeight={700} fontSize={compact ? 62 : 66} fill={WHITE} letterSpacing={2}>{r.t}</text>
            </g>
            {write === 0 && <rect x={370} y={y - 6} width={300} height={10} rx={5} fill="#ffffff" opacity={0.12} />}
            {!compact && <text x={372} y={y + 62} fontFamily={BARLOW} fontWeight={600} fontSize={40} fill={MUTED} letterSpacing={1} opacity={sub}>{r.sub}</text>}
            {!compact && <g opacity={sub}><Icon kind={r.icon} x={860} y={y} s={1.1} color={ck > 0 ? GOLD : MUTED} /></g>}
          </g>
        );
      })}
    </Glass>
  </g>
);
const S4 = (t: number) => Lista(0, t);
const S5 = (t: number) => Lista(1, t);
const S6 = (t: number) => Lista(2, t);
// 7 — leva 2 minutos, papel ou bloco de notas
const S7 = (t: number) => {
  const ring = er(t, 0.3, 0.9);
  return (
    <g>
      <Glass x={120} y={420} w={840} h={820}>
        <g transform="translate(540,640)">
          <circle r={130} fill="none" stroke="#ffffff" strokeOpacity={0.1} strokeWidth={22} />
          <circle r={130} fill="none" stroke={GOLD} strokeWidth={22} strokeDasharray={`${ring * 817} 817`} transform="rotate(-90)" strokeLinecap="round" />
          <text y={24} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={84} fill={WHITE}>{Math.max(0, Math.round(ring * 2))} MIN</text>
        </g>
        {[0, 1].map((i) => {
          const p = spring(t, 1.15 + i * 0.85, 0.45);
          const cx = 335 + i * 410;
          return (
            <g key={i} opacity={clamp01(p * 2)} transform={`translate(${cx},1000) scale(${lerp(0.7, 1, p)})`}>
              <rect x={-185} y={-170} width={370} height={340} rx={30} fill="#ffffff" fillOpacity={0.05} stroke="#ffffff" strokeOpacity={0.18} strokeWidth={2} />
              {i === 0 ? (
                <g transform="rotate(-4)">
                  <rect x={-110} y={-130} width={220} height={190} rx={8} fill="#efe9dc" />
                  {[0, 1, 2].map((k) => <g key={k}><text x={-90} y={-82 + k * 56} fontFamily={BARLOW} fontWeight={700} fontSize={36} fill="#2b3550">{k + 1}.</text><path d={`M-60,${-94 + k * 56} q20,-10 40,0 t40,0 t40,0`} stroke="#2b3550" strokeWidth={4} fill="none" strokeDasharray={140} strokeDashoffset={140 * (1 - er(t, 1.4 + k * 0.2, 1.65 + k * 0.2))} /></g>)}
                </g>
              ) : (
                <g>
                  <rect x={-75} y={-140} width={150} height={210} rx={22} fill="#11161f" stroke="#ffffff" strokeOpacity={0.35} strokeWidth={4} />
                  <rect x={-62} y={-124} width={124} height={178} rx={12} fill="#f4f1ea" />
                  {[0, 1, 2].map((k) => <rect key={k} x={-48} y={-100 + k * 44} width={lerp(0, [96, 80, 88][k], er(t, 2.2 + k * 0.15, 2.45 + k * 0.15))} height={14} rx={7} fill="#2b3550" />)}
                </g>
              )}
              <text y={130} textAnchor="middle" fontFamily={BARLOW} fontWeight={700} fontSize={44} fill={WHITE} letterSpacing={2}>{i === 0 ? "PAPEL" : "BLOCO DE NOTAS"}</text>
            </g>
          );
        })}
      </Glass>
    </g>
  );
};
// 8 — marcou as três? agora pode abrir. o dia já é seu.
const S8 = (t: number, tAbre: number, tMsg: number, tSeu: number) => {
  const glowAll = Math.max(0, Math.sin(er(t, 0.1, 1.0) * Math.PI));
  const ph = spring(t, tAbre - 0.6, 0.5);
  const open = er(t, tAbre, tAbre + 0.9);
  const seu = spring(t, tSeu, 0.45);
  return (
    <g>
      {t < tAbre - 0.3 ? Lista(3, 99, glowAll, true) : (
        <g>
          <Glass x={120} y={420} w={840} h={820} hl={seu}>
            <g transform={`translate(390,830) scale(${lerp(0.7, 1, ph)})`} opacity={clamp01(ph * 2)}>
              <Phone x={0} y={0} glow={er(t, tAbre + 0.4, tAbre + 0.8)}>
                <WaIcon x={0} y={-110} s={0.9} dim={1 - er(t, tAbre + 0.3, tAbre + 0.6)} />
                {[0, 1, 2].map((i) => <g key={i} opacity={er(t, tMsg + i * 0.2, tMsg + i * 0.2 + 0.25)}><rect x={-85} y={-20 + i * 62} width={170} height={48} rx={14} fill={i === 1 ? "#1f5e3d" : "#2b3550"} /><rect x={-70} y={-4 + i * 62} width={[120, 90, 110][i]} height={10} rx={5} fill="#fff" opacity={0.6} /></g>)}
              </Phone>
            </g>
            <Lock x={390} y={760} close={1} open={open} s={0.9} />
            {[0, 1, 2].map((i) => <g key={i} transform={`translate(180,${620 + i * 90})`} opacity={1 - er(t, tAbre - 0.3, tAbre)}><Check x={0} y={0} k={1} size={60} /></g>)}
            <Buddy x={740} y={1180} s={0.95} mood={lerp(0.4, 1, seu)} armR={[90, lerp(-100, -300, seu)]} hop={seu > 0.5 ? Math.max(0, Math.sin((t - tSeu) * 9)) * 0.35 : 0} t={t} />
            <Pill x={740} y={620} txt="O DIA JÁ É SEU." color={GOLD} size={50} p={seu} bg={GOLD} />
          </Glass>
        </g>
      )}
    </g>
  );
};
// 9 — comenta a tarefa nº 1 de amanhã
const S9 = (t: number) => {
  const typed = "Terminar o projeto";
  const n = Math.floor(clamp01((t - 0.9) / 1.2) * typed.length);
  const send = spring(t, 2.25, 0.45);
  return (
    <g>
      <Glass x={120} y={440} w={840} h={400} p={spring(t, 0.05, 0.45)} hl={send}>
        <circle cx={200} cy={540} r={40} fill="#33405e" />
        <text x={262} y={556} fontFamily={BARLOW} fontWeight={700} fontSize={46} fill={WHITE}>Sua tarefa nº 1 de amanhã?</text>
        <rect x={170} y={640} width={740} height={130} rx={65} fill="#ffffff" fillOpacity={0.07} stroke={GOLD} strokeOpacity={0.7} strokeWidth={4} />
        <text x={220} y={725} fontFamily={BARLOW} fontWeight={700} fontSize={64} fill={GOLD}>{typed.slice(0, n)}{Math.floor(t * 2) % 2 === 0 && n < typed.length ? "|" : ""}</text>
        <g transform={`translate(840,705) scale(${lerp(0.7, 1.15, send)})`}><circle r={44} fill={GOLD} /><path d="M-16,-18 L22,0 L-16,18 L-8,0 Z" fill="#1c1720" /></g>
      </Glass>
      <Buddy x={540} y={1215} s={1.05} mood={0.95} armR={[90, -300 + Math.sin(t * 10) * 20]} t={t} hop={Math.max(0, Math.sin(t * 4)) * 0.15} />
      {send > 0 && [0, 1, 2].map((i) => { const q = ((t * 0.7 + i / 3) % 1); return <path key={i} transform={`translate(${640 + i * 40},${930 - q * 120}) scale(${1.2 + q * 0.6})`} d="M0,14 C-16,2 -12,-10 -4,-10 C-1,-10 0,-7 0,-5 C0,-7 1,-10 4,-10 C12,-10 16,2 0,14 Z" fill={GOLD} opacity={Math.sin(q * Math.PI) * send} />; })}
    </g>
  );
};
const L8 = TEMPOS.l8 as { abre: number; msg: number; seu: number };
const SCENES = [S0, S1, S2, S3, S4, S5, S6, S7, (t: number) => S8(t, L8.abre, L8.msg, L8.seu), S9];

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
export const WhatsPlano: React.FC = () => {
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
        <g transform={`translate(540,830) scale(${z}) translate(-540,-830)`} opacity={1 - fade * 0.6}>{SCENES[s](lt)}</g>
      </svg>
      <div style={{ position: "absolute", top: 232, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 64, lineHeight: 1.0, letterSpacing: 3 }}>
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
