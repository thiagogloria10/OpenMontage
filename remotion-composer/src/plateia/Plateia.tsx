import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// Plano explicado — "A plateia": narração Voz 2, sala de cinema 2D em código, boneco palito com brilho dourado,
// legenda palavra a palavra embaixo, águia em cima, cartão final.
export const FPS = 30;
const D = "plateia";
const INTER = "InterPlt";
const GOLD = "#e8b04b";
const GOLD2 = "#ffd27a";
const WHITE = "#f4f1ea";
const MUTED = "#7d8496";
const RED = "#e5484d";
const BG = "#07080d";
const FLOOR = 1180;

const W: { w: string; s: number; e: number }[] = (PAL as any).words;
const ws = (i: number) => W[i].s;
const CARD_T = W[W.length - 1].e + 1.2;
export const TOTAL = CARD_T + CARTAO_DUR;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const er = (t: number, a: number, b: number) => ease(clamp01((t - a) / (b - a)));
const back = (t: number, a: number, d = 0.45) => {
  const x = clamp01((t - a) / d);
  const c1 = 1.70158, c3 = c1 + 1;
  return x <= 0 ? 0 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const rad = (d: number) => (d * Math.PI) / 180;
const P = (x: number, y: number, L: number, a: number): [number, number] => [x + L * Math.sin(rad(a)), y + L * Math.cos(rad(a))];

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};

// ------------------------------------------------------------------ boneco
// ângulos em graus: 0 = para baixo, positivo = para a frente (+x). torso: 0 = em pé.
type Pose = { torso: number; head: number; aL: [number, number]; aR: [number, number]; lL: [number, number]; lR: [number, number] };
type Mood = { smile: number; brow: number; eye: number; mouthO?: number };
const STAND: Pose = { torso: 0, head: 0, aL: [-8, -4], aR: [8, 4], lL: [-6, -6], lR: [6, 6] };
const mixP = (a: Pose, b: Pose, k: number): Pose => ({
  torso: lerp(a.torso, b.torso, k), head: lerp(a.head, b.head, k),
  aL: [lerp(a.aL[0], b.aL[0], k), lerp(a.aL[1], b.aL[1], k)], aR: [lerp(a.aR[0], b.aR[0], k), lerp(a.aR[1], b.aR[1], k)],
  lL: [lerp(a.lL[0], b.lL[0], k), lerp(a.lL[1], b.lL[1], k)], lR: [lerp(a.lR[0], b.lR[0], k), lerp(a.lR[1], b.lR[1], k)],
});
const walkPose = (ph: number, amp = 1): Pose => {
  const s = Math.sin(ph);
  return {
    torso: 4 * amp, head: 0,
    aL: [-26 * s * amp, -26 * s * amp + 18 * amp], aR: [26 * s * amp, 26 * s * amp + 18 * amp],
    lL: [26 * s * amp, 26 * s * amp - Math.max(0, -s) * 40 * amp], lR: [-26 * s * amp, -26 * s * amp - Math.max(0, s) * 40 * amp],
  };
};
const HAPPY: Mood = { smile: 1, brow: 0, eye: 1 };
const NEUTRAL: Mood = { smile: 0.25, brow: 0, eye: 1 };
const SAD: Mood = { smile: -1, brow: -1, eye: 0.7 };
const FIRM: Mood = { smile: 0.1, brow: 1, eye: 0.85 };
const TIRED: Mood = { smile: -0.5, brow: -0.6, eye: 0.35 };
const mixM = (a: Mood, b: Mood, k: number): Mood => ({ smile: lerp(a.smile, b.smile, k), brow: lerp(a.brow, b.brow, k), eye: lerp(a.eye, b.eye, k), mouthO: lerp(a.mouthO ?? 0, b.mouthO ?? 0, k) });

const LT = 125, LUA = 68, LFA = 62, LTH = 88, LSH = 86, HR = 30;
const HIP_H = LTH + LSH; // altura do quadril em pé
const Fig: React.FC<{ x: number; y: number; pose: Pose; mood: Mood; rot?: number; s?: number; glow?: number; dim?: number; flip?: boolean; blink?: number; col?: string; children?: React.ReactNode }> = ({ x, y, pose, mood, rot = 0, s = 1, glow = 1, dim = 1, flip = false, blink = 0, col = WHITE, children }) => {
  const hip: [number, number] = [0, 0];
  const neck = P(0, 0, LT, 180 + pose.torso);
  const head = P(neck[0], neck[1], HR + 4, 180 + pose.torso + pose.head);
  const sh = P(0, 0, LT - 12, 180 + pose.torso);
  const arm = (a: [number, number]) => { const e = P(sh[0], sh[1], LUA, a[0] + pose.torso * 0.3); const h = P(e[0], e[1], LFA, a[1] + pose.torso * 0.3); return [sh, e, h]; };
  const leg = (l: [number, number]) => { const k = P(0, 0, LTH, l[0]); const f = P(k[0], k[1], LSH, l[1]); return [hip, k, f]; };
  const lines = [[hip, neck], arm(pose.aL), arm(pose.aR), leg(pose.lL), leg(pose.lR)];
  const d = lines.map((pts) => "M" + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L")).join(" ");
  const eh = Math.max(0.08, mood.eye * (1 - blink));
  const fa = 180 + pose.torso + pose.head;
  return (
    <g transform={`translate(${x},${y}) rotate(${rot}) scale(${flip ? -s : s},${s})`} opacity={dim}>
      <path d={d} stroke={GOLD} strokeWidth={22} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={0.55 * glow} filter="url(#glow8)" />
      <circle cx={head[0]} cy={head[1]} r={HR} fill="none" stroke={GOLD} strokeWidth={20} opacity={0.5 * glow} filter="url(#glow8)" />
      <path d={d} stroke={col} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={head[0]} cy={head[1]} r={HR} fill={BG} stroke={col} strokeWidth={8} />
      <g transform={`translate(${head[0]},${head[1]}) rotate(${-(fa - 180)})`}>
        <ellipse cx={-9} cy={-3} rx={3.6} ry={4.8 * eh} fill={WHITE} />
        <ellipse cx={11} cy={-3} rx={3.6} ry={4.8 * eh} fill={WHITE} />
        <path d={`M-15,${-13 - 3 * mood.brow} L-4,${-12 + 3 * mood.brow}`} stroke={WHITE} strokeWidth={3} strokeLinecap="round" opacity={Math.abs(mood.brow) > 0.15 ? 1 : 0} />
        <path d={`M16,${-13 - 3 * mood.brow} L6,${-12 + 3 * mood.brow}`} stroke={WHITE} strokeWidth={3} strokeLinecap="round" opacity={Math.abs(mood.brow) > 0.15 ? 1 : 0} />
        {(mood.mouthO ?? 0) > 0.3 ? <ellipse cx={1} cy={12} rx={5} ry={6 * (mood.mouthO ?? 0)} fill="none" stroke={WHITE} strokeWidth={3} /> : <path d={`M-9,10 Q1,${10 + 9 * mood.smile} 11,10`} stroke={WHITE} strokeWidth={3.4} fill="none" strokeLinecap="round" />}
      </g>
      {children}
    </g>
  );
};
// posição da mão (para prender objetos)
const handOf = (pose: Pose, which: "L" | "R"): [number, number] => {
  const sh = P(0, 0, LT - 12, 180 + pose.torso);
  const a = which === "L" ? pose.aL : pose.aR;
  const e = P(sh[0], sh[1], LUA, a[0] + pose.torso * 0.3);
  return P(e[0], e[1], LFA, a[1] + pose.torso * 0.3);
};
const blinkAt = (t: number, seed: number) => { const p = (t + seed) % 3.3; return p < 0.12 ? 1 - Math.abs(p - 0.06) / 0.06 : 0; };

// ------------------------------------------------------------------ peças de cenário (linha branca fina)
const ST = { stroke: WHITE, strokeWidth: 5, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
const Nuvem: React.FC<{ x: number; y: number; r: number; k: number; t: number; o?: number; calm?: number }> = ({ x, y, r, k, t, o = 1, calm = 0 }) => {
  // rabisco embolado (bagunça na cabeça); calm=1 vira um círculo dourado calmo
  const n = 70;
  const pts = Array.from({ length: n }, (_, i) => {
    const a = i * 0.9 + t * 1.5;
    const rr = r * (0.45 + 0.55 * rnd(i * 3.1)) * (1 - calm) + r * 0.7 * calm;
    const aa = calm ? (i / (n - 1)) * Math.PI * 2 : a;
    return [x + Math.cos(aa) * rr * k, y + Math.sin(aa) * rr * 0.8 * k];
  });
  const d = "M" + pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" L");
  return <path d={d} stroke={calm > 0.5 ? GOLD2 : "#cfd3dd"} strokeWidth={3.2} fill="none" opacity={o} strokeLinejoin="round" filter={calm > 0.5 ? "url(#glow4)" : undefined} />;
};
const Check: React.FC<{ x: number; y: number; on: number; s?: number; red?: boolean }> = ({ x, y, on, s = 1, red }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    <rect x={-20} y={-20} width={40} height={40} rx={8} fill={on > 0.5 ? (red ? "rgba(229,72,77,0.25)" : "rgba(232,176,75,0.22)") : "none"} stroke={on > 0.5 ? (red ? RED : GOLD) : "#5b6173"} strokeWidth={3.5} />
    {red ? <path d="M-9,-9 L9,9 M9,-9 L-9,9" stroke={RED} strokeWidth={5} strokeLinecap="round" opacity={on} /> :
      <path d="M-10,1 L-3,9 L11,-8" stroke={GOLD2} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={40} strokeDashoffset={40 * (1 - on)} />}
  </g>
);
const Celular: React.FC<{ x: number; y: number; s?: number; glow?: number; rot?: number; o?: number; scroll?: number }> = ({ x, y, s = 1, glow = 0, rot = 0, o = 1, scroll = 0 }) => (
  <g transform={`translate(${x},${y}) rotate(${rot}) scale(${s})`} opacity={o}>
    {glow > 0 && <rect x={-30} y={-52} width={60} height={104} rx={12} fill="#9fb4ff" opacity={0.35 * glow} filter="url(#glow8)" />}
    <rect x={-24} y={-44} width={48} height={88} rx={9} fill="#0d0f16" stroke={WHITE} strokeWidth={4} />
    {glow > 0 && Array.from({ length: 4 }, (_, i) => { const yy = -32 + (((i * 20 - scroll * 60) % 80) + 80) % 80; return <rect key={i} x={-16} y={yy} width={32} height={12} rx={3} fill="#9fb4ff" opacity={0.55 * glow} />; })}
  </g>
);
const Badge: React.FC<{ t: number; a: number; n: string }> = ({ t, a, n }) => {
  const p = back(t, a, 0.5);
  const out = 1 - er(t, a + 0.95, a + 1.3);
  if (p <= 0 || out <= 0) return null;
  return (
    <g transform={`translate(540,760) scale(${p * (0.85 + 0.15 * out)})`} opacity={out}>
      <circle r={110} fill={GOLD} opacity={0.35} filter="url(#glow20)" />
      <circle r={92} fill={GOLD} />
      <text y={36} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={110} fill={BG}>{n}</text>
    </g>
  );
};

// ------------------------------------------------------------------ tempos
const T_PLAT = ws(14), T_WIDE2 = ws(23), T_FICHA = ws(34), T_PLANO = ws(39), T_MEDO = ws(47), T_LEVANTA = ws(54), T_CAL = ws(58);
const SC = [[0, T_PLAT], [T_PLAT, T_WIDE2], [T_WIDE2, T_FICHA], [T_FICHA, T_PLANO], [T_PLANO, T_MEDO], [T_MEDO, T_LEVANTA], [T_LEVANTA, T_CAL], [T_CAL, CARD_T + 0.3]];
const XF = 0.3;
const vis = (t: number, i: number) => {
  const [a, b] = SC[i];
  const fi = i === 0 ? 1 : er(t, a - XF / 2, a + XF / 2);
  const fo = i === SC.length - 1 ? 1 - er(t, CARD_T - 0.1, CARD_T + 0.3) : 1 - er(t, b - XF / 2, b + XF / 2);
  return Math.min(fi, fo);
};
const SURPRISE: Mood = { smile: 0, brow: -0.3, eye: 1.45, mouthO: 1 };
const WORRY: Mood = { smile: -0.6, brow: -1, eye: 0.9 };
const SIT: Pose = { torso: -4, head: 0, aL: [22, 78], aR: [28, 84], lL: [88, 2], lR: [92, 6] };
const SEAT = "#171925", SEAT2 = "#232636", HEAD = "#2e3245";

// ------------------------------------------------------------------ o filme na tela: boneco parado no sofá
const MESES = ["JUL", "AGO", "SET", "OUT", "NOV"];
const Filme: React.FC<{ t: number }> = ({ t }) => {
  const mi = Math.min(4, Math.floor(t / 0.85));
  const prog = clamp01(0.55 + t * 0.03);
  const scroll = t * 1.6;
  const lying: Pose = { torso: 0, head: 18, aL: [150, 175], aR: [8, 8], lL: [4, 4], lR: [-4, -4] };
  return (
    <g>
      <rect x={120} y={300} width={840} height={500} fill="#0d0f19" />
      {/* janela com prédios, luminária */}
      <rect x={170} y={410} width={190} height={130} rx={4} stroke="#3c4260" strokeWidth={4} fill="#111528" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={182 + i * 44} y={470 - (i % 2) * 22} width={30} height={70 + (i % 2) * 22} fill="#1d2440" />)}
      {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={188 + (i % 4) * 44} y={480 + Math.floor(i / 4) * 24} width={6} height={8} fill={GOLD2} opacity={0.6} />)}
      <path d="M880,560 L880,740 M850,560 L910,560 L895,520 L865,520 Z" stroke="#555b72" strokeWidth={4} fill="none" />
      <ellipse cx={880} cy={575} rx={70} ry={30} fill={GOLD2} opacity={0.12} filter="url(#glow20)" />
      {/* calendário com os meses passando */}
      <g transform="translate(720,380)">
        <rect width={110} height={110} rx={8} fill="#e9e6f0" />
        <rect width={110} height={30} rx={8} fill={GOLD} />
        <text x={55} y={22} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={20} fill={BG}>{MESES[mi]}</text>
        {Array.from({ length: 15 }, (_, i) => <rect key={i} x={10 + (i % 5) * 19} y={40 + Math.floor(i / 5) * 21} width={13} height={13} rx={2} fill="#b9b5c6" />)}
      </g>
      {/* sofá + boneco deitado com celular */}
      <path d="M250,760 L250,660 Q250,640 270,640 L630,640 Q650,640 650,660 L650,760 M250,700 L650,700 M230,690 L230,760 M670,690 L670,760" stroke="#4a5070" strokeWidth={6} fill="#141729" strokeLinejoin="round" />
      <Fig x={440} y={690} rot={-90} pose={lying} mood={TIRED} s={0.62} col="#e9e6f0" glow={0.7} blink={blinkAt(t, 0.5)} />
      <Celular x={375} y={610} s={0.5} glow={1} scroll={scroll} rot={-20} />
      {/* texto do filme */}
      <text x={540} y={345} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={34} fill={WHITE}>5 meses parado</text>
      <text x={540} y={385} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={34} fill={WHITE}>no mesmo sofá.</text>
      {/* barra de progresso */}
      <rect x={150} y={776} width={780} height={6} rx={3} fill="#2c3045" />
      <rect x={150} y={776} width={780 * prog} height={6} rx={3} fill={GOLD} />
      <circle cx={150 + 780 * prog} cy={779} r={8} fill={GOLD2} />
    </g>
  );
};

// ------------------------------------------------------------------ sala de cinema (plano aberto)
const ROWS = [{ y: 1010, n: 7, s: 0.8 }, { y: 1120, n: 6, s: 0.92 }, { y: 1240, n: 5, s: 1.05 }];
const HERO = { row: 1, col: 3 };
const seatX = (r: number, c: number) => { const n = ROWS[r].n; const w = 900 / n; return 90 + w / 2 + c * w; };
const Sala: React.FC<{ t: number; heroUp?: number; turn?: number }> = ({ t, heroUp = 0, turn = 0 }) => (
  <g>
    {/* luz do projetor */}
    <path d="M520,1400 L120,330 L960,330 L560,1400 Z" fill={WHITE} opacity={0.025} />
    <Filme t={t} />
    <rect x={120} y={300} width={840} height={500} fill="none" stroke="#2a2d3d" strokeWidth={6} />
    {/* cortinas */}
    <path d="M40,250 L130,250 L130,840 Q90,800 40,840 Z" fill="#3a2a12" />
    <path d="M1040,250 L950,250 L950,840 Q990,800 1040,840 Z" fill="#3a2a12" />
    {[60, 85, 110].map((x) => <line key={x} x1={x} y1={252} x2={x} y2={830} stroke="#5c4218" strokeWidth={3} />)}
    {[970, 995, 1020].map((x) => <line key={x} x1={x} y1={252} x2={x} y2={830} stroke="#5c4218" strokeWidth={3} />)}
    <path d="M40,240 L1040,240 L1040,280 Q540,310 40,280 Z" fill="#4a3514" />
    {/* plateia */}
    {ROWS.map((r, ri) => (
      <g key={ri}>
        {Array.from({ length: r.n }, (_, ci) => {
          const x = seatX(ri, ci);
          const hero = ri === HERO.row && ci === HERO.col;
          const tilt = hero ? 0 : (x < seatX(HERO.row, HERO.col) ? 1 : -1) * 14 * turn * (ri === HERO.row ? 1 : 0.6);
          return (
            <g key={ci} transform={`translate(${x},${r.y}) scale(${r.s})`}>
              {hero ? (
                <g>
                  <circle cx={0} cy={-80 - heroUp * 60} r={60} fill={GOLD} opacity={0.25 + 0.25 * heroUp} filter="url(#glow20)" />
                  <Fig x={0} y={lerp(-14, -82, heroUp)} s={0.5} pose={mixP({ ...SIT, lL: [6, 0], lR: [-6, 0] }, { ...STAND, aL: [-12, -6], aR: [12, 6] }, heroUp)} mood={mixM(NEUTRAL, FIRM, heroUp)} glow={1.3} blink={blinkAt(t, 0.9)} />
                </g>
              ) : (
                <g transform={`rotate(${tilt},0,-40)`}>
                  <circle cx={0} cy={-70} r={30} fill={HEAD} />
                  <path d="M-46,-10 Q-46,-40 -20,-40 L20,-40 Q46,-40 46,-10 Z" fill={HEAD} />
                </g>
              )}
              <rect x={-62} y={-28} width={124} height={86} rx={22} fill={SEAT2} />
              <rect x={-54} y={-20} width={108} height={70} rx={18} fill={SEAT} />
              {(ci + ri) % 3 === 0 && <g transform="translate(40,-30)"><path d="M-12,0 L12,0 L9,28 L-9,28 Z" fill="#c0392b" /><path d="M-6,0 L-5,28 M2,0 L2,28" stroke={WHITE} strokeWidth={3} /><circle cx={-6} cy={-4} r={6} fill="#f6e7b0" /><circle cx={5} cy={-6} r={6} fill="#f6e7b0" /></g>}
            </g>
          );
        })}
      </g>
    ))}
  </g>
);
const Cam: React.FC<{ s: number; cx: number; cy: number; children: React.ReactNode }> = ({ s, cx, cy, children }) => (
  <g transform={`translate(540,800) scale(${s}) translate(${-cx},${-cy})`}>{children}</g>
);

// cena 1: zoom na tela → abre mostrando a plateia
const Cena1: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, ws(8) - 0.2, ws(11) + 0.4);
  return <Cam s={lerp(1.22, 0.92, k)} cx={540} cy={lerp(550, 820, k)}><Sala t={t} /></Cam>;
};

// cena 2: a plateia levanta e grita
const BALOES = [
  { x: 270, y: 520, txt: "VAI!", d: 0 },
  { x: 760, y: 470, txt: "LARGA ESSE CELULAR!", d: 0.35 },
  { x: 420, y: 650, txt: "COMEÇA!", d: 0.6 },
  { x: 820, y: 690, txt: "LEVANTA DAÍ!", d: 0.85 },
];
const Balao: React.FC<{ x: number; y: number; txt: string; p: number }> = ({ x, y, txt, p }) => {
  if (p <= 0) return null;
  const w = Math.max(150, txt.length * 23 + 50);
  return (
    <g transform={`translate(${x},${y}) scale(${p})`}>
      <path d={`M${-w / 2},-42 h${w} a16,16 0 0 1 16,16 v52 a16,16 0 0 1 -16,16 h${-w / 2 + 30} l-24,26 l-4,-26 h${-w / 2 + 2} a16,16 0 0 1 -16,-16 v-52 a16,16 0 0 1 16,-16 Z`} fill={WHITE} />
      <text y={12} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={34} fill={BG}>{txt}</text>
    </g>
  );
};
const Cena2: React.FC<{ t: number }> = ({ t }) => {
  const up = er(t, ws(19) - 0.3, ws(19) + 0.25);
  const people = [
    { x: 150, r: 0 }, { x: 330, r: 0 }, { x: 510, r: 0 }, { x: 690, r: 0 }, { x: 870, r: 0 },
    { x: 240, r: 1 }, { x: 420, r: 1 }, { x: 600, r: 1 }, { x: 780, r: 1 },
  ];
  return (
    <g>
      {/* holofote */}
      <path d="M470,240 L170,1150 L910,1150 L610,240 Z" fill={WHITE} opacity={0.05} />
      <ellipse cx={540} cy={250} rx={80} ry={14} fill={WHITE} opacity={0.6} filter="url(#glow8)" />
      {people.map((p, i) => {
        const y0 = p.r === 0 ? 1000 : 1160;
        const sc = p.r === 0 ? 0.72 : 0.9;
        const jump = up * Math.abs(Math.sin(t * 7 + i * 1.3)) * 14;
        const arms: Pose = { torso: 0, head: -6, aL: [-150 + 20 * Math.sin(t * 9 + i), -170], aR: [150 - 20 * Math.sin(t * 8 + i), 170], lL: [-6, -6], lR: [6, 6] };
        const pose = mixP(SIT, arms, up);
        const hipY = lerp(y0 - 40, y0 - HIP_H * sc, up) - jump;
        return <Fig key={i} x={p.x} y={hipY} s={sc} pose={pose} mood={up > 0.5 ? { smile: 0, brow: 1, eye: 1, mouthO: 1 } : NEUTRAL} col="#9aa0b4" glow={0} blink={blinkAt(t, i)} />;
      })}
      {[0, 1].map((r) => <rect key={r} x={0} y={r === 0 ? 1010 : 1170} width={1080} height={r === 0 ? 40 : 110} fill={r === 0 ? SEAT2 : SEAT} opacity={0.95} />)}
      {BALOES.map((b, i) => <Balao key={i} x={b.x} y={b.y} txt={b.txt} p={back(t, ws(19) + b.d, 0.35)} />)}
    </g>
  );
};

// cena 3: plano aberto de novo, aproximando da poltrona dele
const Cena3: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, T_WIDE2, T_FICHA);
  const hx = seatX(HERO.row, HERO.col), hy = ROWS[HERO.row].y - 60;
  return <Cam s={lerp(0.92, 1.4, k)} cx={lerp(540, hx, k)} cy={lerp(820, hy - 20, k)}><Sala t={t + 4} /></Cam>;
};

// cena 4: close nele, cai a ficha
const Cena4: React.FC<{ t: number }> = ({ t }) => {
  const f = er(t, ws(36) - 0.1, ws(36) + 0.2);
  const pop = clamp01((t - ws(36)) / 0.8);
  const mood = mixM(NEUTRAL, SURPRISE, f);
  const pose = mixP(SIT, { ...SIT, head: -8, torso: -8 }, f);
  return (
    <g>
      <path d="M540,240 L260,1260 L820,1260 Z" fill={WHITE} opacity={0.04} />
      {/* vizinhos virando para ele */}
      {[-1, 1].map((sd) => (
        <g key={sd} transform={`translate(${540 + sd * 360},1060) rotate(${-sd * 14 * f},0,-40)`}>
          <circle cx={0} cy={-150} r={58} fill={HEAD} />
          <path d="M-90,-40 Q-90,-95 -40,-95 L40,-95 Q90,-95 90,-40 Z" fill={HEAD} />
        </g>
      ))}
      <rect x={300} y={930} width={480} height={300} rx={50} fill={SEAT2} />
      <Fig x={540} y={1040} s={1.45} pose={pose} mood={mood} glow={1.2} blink={f > 0.5 ? 0 : blinkAt(t, 0.2)} />
      {/* pipoca */}
      <g transform="translate(600,1010)">
        <path d="M-40,0 L40,0 L32,90 L-32,90 Z" fill="#c0392b" />
        <path d="M-20,0 L-16,90 M4,0 L4,90 M26,0 L22,90" stroke={WHITE} strokeWidth={5} />
        {Array.from({ length: 7 }, (_, i) => {
          const vx = (rnd(i) - 0.5) * 220, vy = -260 - rnd(i + 5) * 220;
          const p = pop;
          const x = (i - 3) * 11 + vx * p, y = -8 + vy * p + 560 * p * p;
          return <circle key={i} cx={x} cy={y} r={11} fill="#f6e7b0" opacity={p < 0.95 ? 1 : 0} />;
        })}
        {[[-18, -10], [2, -14], [20, -8]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={11} fill="#f6e7b0" />)}
      </g>
      <rect x={220} y={1170} width={640} height={110} rx={30} fill={SEAT} />
    </g>
  );
};

// cena 5: o plano (ele já sabe)
const ITENS = [{ txt: "Treinar", a: () => ws(41) }, { txt: "Estudar inglês", a: () => ws(43) }, { txt: "Ler", a: () => ws(45) }];
const Cena5: React.FC<{ t: number }> = ({ t }) => {
  const inP = back(t, T_PLANO - 0.05, 0.4);
  const point: Pose = { torso: 0, head: -6, aL: [-8, -4], aR: [-120, -110], lL: [-6, -6], lR: [6, 6] };
  return (
    <g>
      <g transform={`translate(430,760) scale(${0.8 + 0.2 * inP}) rotate(${-3 * (1 - inP)})`} opacity={inP}>
        <rect x={-260} y={-260} width={520} height={480} rx={14} fill="#ecebf2" />
        {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={-230 + i * 42} cy={-260} r={9} fill="none" stroke="#9097ad" strokeWidth={4} />)}
        <text x={-220} y={-180} fontFamily={INTER} fontWeight={800} fontSize={56} fill="#1a1c28" letterSpacing={4}>PLANO</text>
        <rect x={-220} y={-164} width={150} height={6} fill={GOLD} />
        {ITENS.map((it, i) => {
          const a = it.a();
          const n = Math.round(it.txt.length * clamp01((t - a) / 0.45));
          return (
            <g key={i} transform={`translate(-210,${-80 + i * 95})`}>
              <rect x={0} y={-30} width={40} height={40} rx={6} fill="none" stroke="#1a1c28" strokeWidth={4} />
              <text x={64} y={4} fontFamily={INTER} fontWeight={600} fontSize={44} fill="#1a1c28">{it.txt.slice(0, n)}</text>
            </g>
          );
        })}
      </g>
      <Fig x={850} y={1180 - HIP_H} pose={mixP(STAND, point, er(t, ws(40), ws(40) + 0.3))} mood={mixM(NEUTRAL, { smile: 0.2, brow: 0.4, eye: 0.9 }, er(t, ws(42), ws(46)))} blink={blinkAt(t, 1.1)} />
      <line x1={0} y1={1180} x2={1080} y2={1180} stroke="#2a2e3c" strokeWidth={3} />
    </g>
  );
};

// calendário grande
const Calendario: React.FC<{ x: number; y: number; t: number; mark: number }> = ({ x, y, t, mark }) => (
  <g transform={`translate(${x},${y})`}>
    <rect x={-170} y={-190} width={340} height={380} rx={16} fill="#ecebf2" />
    <rect x={-170} y={-190} width={340} height={80} rx={16} fill={GOLD} />
    <rect x={-170} y={-130} width={340} height={20} fill={GOLD} />
    <text y={-133} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={44} fill={BG}>NOV</text>
    {Array.from({ length: 30 }, (_, i) => {
      const c = i % 7, r = Math.floor(i / 7);
      const x0 = -150 + c * 43, y0 = -90 + r * 52;
      return (
        <g key={i}>
          <rect x={x0} y={y0} width={34} height={40} rx={5} fill="none" stroke="#a3a8bb" strokeWidth={3} />
          {i === 17 && mark > 0 && <g>
            <circle cx={x0 + 17} cy={y0 + 20} r={40 * mark} fill={GOLD} opacity={0.35 * mark} filter="url(#glow8)" />
            <circle cx={x0 + 17} cy={y0 + 20} r={32} fill="none" stroke={GOLD} strokeWidth={7} strokeDasharray={202} strokeDashoffset={202 * (1 - mark)} />
            <text x={x0 + 17} y={y0 + 32} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={30} fill="#a06c14" opacity={clamp01(mark * 2 - 1)}>7h</text>
          </g>}
        </g>
      );
    })}
  </g>
);

// cena 6: medo de se comprometer
const Cena6: React.FC<{ t: number }> = ({ t }) => {
  const reach = er(t, ws(47), ws(49)) * (1 - er(t, ws(50) - 0.1, ws(50) + 0.4));
  const shake = er(t, ws(50), ws(50) + 0.3) * Math.sin(t * 40) * 3;
  const reachP: Pose = { torso: 6, head: -4, aL: [-10, -4], aR: [-95, -100], lL: [-6, -6], lR: [6, 6] };
  const backP: Pose = { torso: -6, head: 10, aL: [-20, -150], aR: [20, 150], lL: [-8, -8], lR: [8, 8] };
  const fear = er(t, ws(50), ws(50) + 0.4);
  const pose = mixP(mixP(STAND, reachP, reach), backP, fear);
  return (
    <g>
      <Calendario x={720} y={760} t={t} mark={0} />
      <Fig x={330 - fear * 40 + shake} y={1180 - HIP_H} pose={pose} mood={mixM(NEUTRAL, WORRY, Math.max(fear, reach * 0.5))} blink={blinkAt(t, 0.8)} />
      <line x1={0} y1={1180} x2={1080} y2={1180} stroke="#2a2e3c" strokeWidth={3} />
    </g>
  );
};

// cena 7: ele levanta na plateia
const Cena7: React.FC<{ t: number }> = ({ t }) => {
  const up = er(t, ws(55), ws(57));
  const hx = seatX(HERO.row, HERO.col), hy = ROWS[HERO.row].y - 60;
  return <Cam s={1.15} cx={lerp(540, hx, 0.4)} cy={lerp(820, hy, 0.5)}><Sala t={t + 4} heroUp={up} turn={er(t, ws(54), ws(55))} /></Cam>;
};

// cena 8: você também — marca o dia
const Cena8: React.FC<{ t: number }> = ({ t }) => {
  const walk = er(t, T_CAL - 0.1, ws(59));
  const mark = er(t, ws(59), ws(59) + 0.6);
  const markP: Pose = { torso: 6, head: -4, aL: [-10, -4], aR: [-100, -96], lL: [-6, -6], lR: [6, 6] };
  const x = lerp(260, 420, walk);
  const pose = walk > 0 && walk < 1 ? walkPose(t * 9, 0.8) : mark < 1 ? mixP(STAND, markP, er(t, ws(59) - 0.2, ws(59))) : mixP(markP, { ...STAND, aL: [-140, -160], aR: [10, 4] }, er(t, ws(59) + 0.8, ws(59) + 1.2));
  return (
    <g>
      <circle cx={x} cy={900} r={220} fill={GOLD} opacity={0.08 + 0.1 * mark} filter="url(#glow20)" />
      <Calendario x={720} y={760} t={t} mark={mark} />
      <Fig x={x} y={1180 - HIP_H} pose={pose} mood={mixM({ smile: 0.45, brow: 0.5, eye: 0.9 }, HAPPY, er(t, ws(59) + 0.5, ws(59) + 1))} glow={1 + mark * 0.8} blink={blinkAt(t, 0.3)} />
      <line x1={0} y1={1180} x2={1080} y2={1180} stroke="#2a2e3c" strokeWidth={3} />
      {mark > 0.3 && Array.from({ length: 10 }, (_, i) => { const p = ((t - ws(59)) * 0.6 + rnd(i)) % 1; return <circle key={i} cx={560 + rnd(i + 9) * 320} cy={900 - p * 400} r={4} fill={GOLD2} opacity={(1 - p) * 0.8} />; })}
    </g>
  );
};

// ------------------------------------------------------------------ legenda (embaixo)
const KEY = /^(filme|assistindo|plateia|gritando|fazer|diferente|vida|ficha|sei|fazendo|medo|comprometer|sabe|também)$/i;
const GROUPS: [number, number][] = (() => {
  const g: [number, number][] = [];
  let s = 0, n = 0;
  for (let i = 0; i < W.length; i++) {
    n++;
    const w = W[i].w;
    if (/[.?!]$/.test(w) || /\.\.\.$/.test(w) || (/,$/.test(w) && n >= 3) || n >= 6 || i === W.length - 1) { g.push([s, i]); s = i + 1; n = 0; }
  }
  return g;
})();
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  let gi = -1;
  GROUPS.forEach(([s], i) => { if (t >= ws(s) - 0.1) gi = i; });
  if (gi < 0 || t > CARD_T - 0.2) return null;
  const [s, e] = GROUPS[gi];
  const words = Array.from({ length: e - s + 1 }, (_, k) => ({ i: s + k, txt: W[s + k].w.replace(/\.\.\.$/, "...") }));
  const gin = er(t, ws(s) - 0.1, ws(s) + 0.08);
  return (
    <div style={{ position: "absolute", top: 1350, left: 120, width: 840, textAlign: "center", opacity: gin }}>
      <div style={{ fontFamily: INTER, fontSize: 54, lineHeight: 1.25, color: WHITE }}>
        {words.map((w) => {
          const on = er(t, W[w.i].s - 0.06, W[w.i].s + 0.06);
          const key = KEY.test(w.txt.replace(/[.,!?]/g, ""));
          return <span key={w.i} style={{ display: "inline-block", marginRight: 13, opacity: 0.28 + 0.72 * on, fontWeight: 800, color: key && on > 0.5 ? GOLD : on > 0.5 ? WHITE : MUTED }}>{w.txt}</span>;
        })}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ composição
export const Plateia: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const scenes = [<Cena1 t={t} />, <Cena2 t={t} />, <Cena3 t={t} />, <Cena4 t={t} />, <Cena5 t={t} />, <Cena6 t={t} />, <Cena7 t={t} />, <Cena8 t={t} />];
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920">
          <defs>
            <filter id="glow4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={4} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <filter id="glow8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={8} /></filter>
            <filter id="glow20" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation={26} /></filter>
            <clipPath id="palco"><rect x={0} y={200} width={1080} height={1100} /></clipPath>
          </defs>
          <g clipPath="url(#palco)">
            {scenes.map((s, i) => {
              const v = vis(t, i);
              if (v <= 0.001) return null;
              return <g key={i} opacity={v}>{s}</g>;
            })}
          </g>
          <rect x={0} y={1300} width={1080} height={300} fill="#0b0c13" />
        </svg>
      </AbsoluteFill>
      <Legenda t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 228, left: 508, width: 64, opacity: 0.7, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
