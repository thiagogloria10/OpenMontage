import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// Plano explicado — "30 dias": narração Voz 2, boneco palito branco com brilho dourado, uma cena por semana,
// título em cima, legenda palavra a palavra embaixo, grade dos 30 dias.
export const FPS = 30;
const D = "vida_30_dias";
const INTER = "InterV30";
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

// ------------------------------------------------------------------ tempos (palavras)
const T_S1 = ws(22), T_S2 = ws(46), T_S3 = ws(75), T_S4 = ws(107), T_S5 = ws(138), T_S6 = ws(158);
const SC = [[0, T_S1], [T_S1, T_S2], [T_S2, T_S3], [T_S3, T_S4], [T_S4, T_S5], [T_S5, CARD_T + 0.3]];
const XF = 0.35;
const vis = (t: number, i: number) => {
  const [a, b] = SC[i];
  const fi = i === 0 ? 1 : er(t, a - XF / 2, a + XF / 2);
  const fo = i === SC.length - 1 ? 1 : 1 - er(t, b - XF / 2, b + XF / 2);
  return Math.min(fi, fo);
};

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
const Fig: React.FC<{ x: number; y: number; pose: Pose; mood: Mood; rot?: number; s?: number; glow?: number; dim?: number; flip?: boolean; blink?: number; children?: React.ReactNode }> = ({ x, y, pose, mood, rot = 0, s = 1, glow = 1, dim = 1, flip = false, blink = 0, children }) => {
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
      <path d={d} stroke={WHITE} strokeWidth={9} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={head[0]} cy={head[1]} r={HR} fill={BG} stroke={WHITE} strokeWidth={8} />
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

// ------------------------------------------------------------------ cena 0: abertura
const Notebook: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x},${y})`}><path d="M-70,0 L70,0 M-55,0 L-70,-80 L40,-90 L52,0" {...ST} /></g>
);
const Grade30: React.FC<{ x: number; y: number; cell: number; fill: (i: number) => number; rowHi?: (r: number) => number; xIdx?: number; xOn?: number }> = ({ x, y, cell, fill, rowHi, xIdx = -1, xOn = 0 }) => {
  const g = cell * 0.22;
  return (
    <g transform={`translate(${x},${y})`}>
      {Array.from({ length: 30 }, (_, i) => {
        const r = Math.floor(i / 7), c = i % 7;
        const f = fill(i);
        const hi = rowHi ? rowHi(r) : 0;
        return (
          <g key={i} transform={`translate(${c * (cell + g)},${r * (cell + g)})`}>
            <rect width={cell} height={cell} rx={cell * 0.2} fill={f > 0 ? GOLD : "none"} fillOpacity={f * 0.95} stroke={f > 0.5 || hi > 0.5 ? GOLD2 : "#3f4455"} strokeWidth={3} opacity={0.55 + 0.45 * Math.max(f, hi)} />
            {i === xIdx && xOn > 0 && <path d={`M${cell * 0.28},${cell * 0.28} L${cell * 0.72},${cell * 0.72} M${cell * 0.72},${cell * 0.28} L${cell * 0.28},${cell * 0.72}`} stroke={RED} strokeWidth={5} strokeLinecap="round" opacity={xOn} />}
          </g>
        );
      })}
    </g>
  );
};
const Cena0: React.FC<{ t: number }> = ({ t }) => {
  const up = er(t, ws(7) - 0.3, ws(7) + 0.5); // levanta em "Uma semana"
  const sit: Pose = { torso: 38, head: 25, aL: [70, 110], aR: [40, 85], lL: [-75, 10], lR: [-60, 20] };
  const pose = mixP(sit, STAND, up);
  const hipY = lerp(FLOOR - 70, FLOOR - HIP_H, up);
  const mood = mixM(SAD, NEUTRAL, up);
  const knot = 1 - er(t, ws(7) - 0.2, ws(7) + 0.4);
  const gridIn = er(t, ws(7), ws(8) + 0.2);
  const rowsLit = (r: number) => er(t, ws(8) + r * 0.18, ws(8) + r * 0.18 + 0.2);
  const fourth = er(t, ws(14), ws(14) + 0.4);
  const breathe = Math.sin(t * 2.2) * 2;
  return (
    <g>
      <g opacity={1 - up * 0.9}>
        <Notebook x={230} y={FLOOR} />
        <rect x={330} y={FLOOR - 22} width={58} height={22} rx={5} {...ST} />
        <Nuvem x={790} y={FLOOR - 30} r={36} k={1} t={0} o={0.9} />
      </g>
      <Fig x={560} y={hipY + breathe * (1 - up)} pose={pose} mood={mood} blink={blinkAt(t, 0.4)} />
      {knot > 0 && <Nuvem x={600 + 40 * (1 - up)} y={FLOOR - 410 - 30 * up} r={90} k={0.6 + 0.4 * er(t, 0, 0.8)} t={t} o={knot} />}
      {gridIn > 0 && (
        <g opacity={gridIn}>
          <Grade30 x={540 - (7 * 46 + 6 * 46 * 0.22) / 2} y={560} cell={46} fill={() => 0} rowHi={(r) => (r < 4 ? Math.max(rowsLit(r) * 0.5, r === 3 ? fourth : 0) : 0)} />
          {fourth > 0 && <rect x={540 - (7 * 46 + 6 * 46 * 0.22) / 2 - 14} y={560 + 3 * 56.12 - 12} width={7 * 46 + 6 * 10.12 + 28} height={70} rx={16} fill="none" stroke={GOLD2} strokeWidth={4} opacity={fourth} filter="url(#glow4)" />}
        </g>
      )}
    </g>
  );
};

// ------------------------------------------------------------------ cena 1: o sono
const Cama: React.FC<{ x: number; y: number; w?: number; mess?: number; t?: number }> = ({ x, y, w = 360, mess = 0, t = 0 }) => (
  <g transform={`translate(${x},${y})`}>
    <path d={`M0,0 L0,-150 M0,-70 L${w},-70 M0,-50 L${w},-50 M${w},0 L${w},-110`} {...ST} />
    <rect x={14} y={-100} width={70} height={28} rx={10} {...ST} />
    {mess > 0 ? <path d={`M100,-74 Q150,${-120 - 10 * mess} 190,-82 T280,-88 Q320,-112 ${w - 10},-76`} {...ST} opacity={mess} /> : null}
  </g>
);
const Lua: React.FC<{ x: number; y: number; o: number }> = ({ x, y, o }) => (
  <g transform={`translate(${x},${y})`} opacity={o}><path d="M10,-34 A36,36 0 1 0 10,34 A28,28 0 1 1 10,-34 Z" fill={WHITE} filter="url(#glow4)" /><text y={74} textAnchor="middle" fontFamily="monospace" fontSize={28} fill={WHITE}>22:30</text></g>
);
const Sol: React.FC<{ x: number; y: number; o: number; t: number }> = ({ x, y, o, t }) => (
  <g transform={`translate(${x},${y})`} opacity={o}>
    <circle r={26} fill={GOLD2} filter="url(#glow4)" />
    {Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4 + t * 0.4; return <line key={i} x1={Math.cos(a) * 36} y1={Math.sin(a) * 36} x2={Math.cos(a) * 48} y2={Math.sin(a) * 48} stroke={GOLD2} strokeWidth={5} strokeLinecap="round" />; })}
    <text y={86} textAnchor="middle" fontFamily="monospace" fontSize={28} fill={WHITE}>06:30</text>
  </g>
);
const Bateria: React.FC<{ x: number; y: number; lvl: number; o: number; red: number; label: string }> = ({ x, y, lvl, o, red, label }) => (
  <g transform={`translate(${x},${y})`} opacity={o}>
    <text x={-90} y={14} textAnchor="end" fontFamily={INTER} fontWeight={800} fontSize={40} fill={red > 0.5 ? RED : WHITE}>{label}</text>
    <rect x={-70} y={-28} width={140} height={56} rx={10} {...ST} stroke={red > 0.5 ? RED : WHITE} />
    <rect x={72} y={-12} width={10} height={24} rx={3} fill={red > 0.5 ? RED : WHITE} />
    <rect x={-62} y={-20} width={124 * lvl} height={40} rx={6} fill={red > 0.5 ? RED : GOLD} />
  </g>
);
const Cena1: React.FC<{ t: number }> = ({ t }) => {
  const a = T_S1;
  const walk = er(t, a + 1.0, ws(28)); // vai até a cama
  const lie = er(t, ws(28), ws(28) + 0.6);
  const x = lerp(250, 650, walk);
  const ph = t * 9;
  const standPose = walk > 0 && walk < 1 ? walkPose(ph, 0.9) : STAND;
  const lyingPose: Pose = { torso: 0, head: 0, aL: [10, 10], aR: [-6, -6], lL: [3, 3], lR: [-3, -3] };
  const pose = mixP(standPose, lyingPose, lie);
  const moonO = er(t, ws(32), ws(32) + 0.4), sunO = er(t, ws(33), ws(33) + 0.4);
  const checks = (i: number) => er(t, ws(34) + i * 0.17, ws(34) + i * 0.17 + 0.15);
  const phoneOut = er(t, ws(37) + 0.2, ws(38) + 0.5);
  const bat = er(t, ws(41), ws(41) + 0.4);
  const bad = er(t, ws(44), ws(44) + 0.3);
  const sleepNight = lie * (1 - er(t, ws(41), ws(41) + 0.4));
  const mood = bad > 0 ? mixM(NEUTRAL, TIRED, bad) : lie > 0.5 ? { smile: 0.4, brow: 0, eye: 0.08 } : NEUTRAL;
  return (
    <g>
      <Badge t={t} a={a} n="1" />
      <g opacity={er(t, a + 0.9, a + 1.3)}>
        <rect x={380} y={560} width={150} height={150} rx={6} {...ST} /><line x1={455} y1={560} x2={455} y2={710} {...ST} />
        <rect x={384} y={564} width={142} height={142} fill="#1b2240" opacity={0.6 * (1 - sunO * 0.6)} />
        <Lua x={250} y={630} o={moonO} />
        <Sol x={830} y={620} o={sunO} t={t} />
        <g transform="translate(330,800)">{Array.from({ length: 7 }, (_, i) => <Check key={i} x={i * 70} y={0} on={checks(i)} />)}</g>
        <Bateria x={560} y={900} lvl={lerp(1, 0.22, bat)} o={bat} red={bad} label="4h" />
        <Cama x={440} y={FLOOR} w={410} />
        {/* criado-mudo */}
        <rect x={880} y={FLOOR - 90} width={80} height={90} rx={6} {...ST} />
      </g>
      <Fig x={lie > 0 ? lerp(x, 650, lie) : x} y={lerp(FLOOR - HIP_H, FLOOR - 90, lie)} rot={-90 * lie} pose={pose} mood={mood} blink={blinkAt(t, 1.3)} />
      {sleepNight > 0.5 && [0, 1, 2].map((i) => { const p = ((t * 0.7 + i / 3) % 1); return <text key={i} x={560 + 20 + p * 60} y={FLOOR - 170 - p * 120} fontFamily={INTER} fontWeight={800} fontSize={30 + 14 * p} fill={WHITE} opacity={(1 - p) * sleepNight}>z</text>; })}
      {/* celular: na cama → criado-mudo longe */}
      <Celular x={lerp(720, 920, phoneOut)} y={lerp(FLOOR - 92, FLOOR - 134, phoneOut) - Math.sin(phoneOut * Math.PI) * 120} s={0.6} rot={lerp(-90, 0, phoneOut)} glow={(1 - phoneOut) * er(t, ws(37) - 0.4, ws(37))} o={er(t, ws(36), ws(37) - 0.2)} />
    </g>
  );
};

// ------------------------------------------------------------------ cena 2: o quarto
const Comoda: React.FC<{ x: number; y: number; open: (i: number) => number; ok: (i: number) => number }> = ({ x, y, open, ok }) => (
  <g transform={`translate(${x},${y})`}>
    <rect x={0} y={-230} width={170} height={230} rx={6} {...ST} />
    {[0, 1, 2].map((i) => {
      const o = open(i);
      return (
        <g key={i}>
          <rect x={14 + o * 40} y={-214 + i * 72} width={142} height={60} rx={5} {...ST} fill={BG} />
          <line x1={65 + o * 40} y1={-184 + i * 72} x2={105 + o * 40} y2={-184 + i * 72} {...ST} />
          {ok(i) > 0 && <path d={`M190,${-190 + i * 72} l10,12 l20,-24`} stroke={GOLD2} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={50} strokeDashoffset={50 * (1 - ok(i))} />}
        </g>
      );
    })}
  </g>
);
const Cadeira: React.FC<{ x: number; y: number; pile: number }> = ({ x, y, pile }) => (
  <g transform={`translate(${x},${y})`}>
    <path d="M0,0 L0,-110 L110,-110 L110,0 M110,-110 L110,-260" {...ST} />
    {Array.from({ length: 5 }, (_, i) => (
      <rect key={i} x={6 + (i % 2) * 8} y={-140 - i * 30} width={96} height={26} rx={9} fill="#5a6075" opacity={clamp01(pile * 5 - i)} />
    ))}
  </g>
);
const Cena2: React.FC<{ t: number }> = ({ t }) => {
  const a = T_S2;
  const app = er(t, a + 0.9, a + 1.3);
  const bedOk = er(t, ws(52), ws(54) + 0.2);
  const dr = (i: number) => { const s0 = ws(55) + i * 0.45; return er(t, s0, s0 + 0.2) * (1 - er(t, s0 + 0.3, s0 + 0.5)); };
  const drOk = (i: number) => er(t, ws(55) + i * 0.45 + 0.35, ws(55) + i * 0.45 + 0.55);
  const pile = 1 - er(t, ws(60), ws(65));
  const knot = er(t, ws(66), ws(66) + 0.5);
  const calm = er(t, ws(73) + 0.3, ws(74) + 0.4);
  // boneco: arruma a cama → cômoda → cadeira
  const xs = [[a, 250], [ws(52), 250], [ws(55), 400], [ws(60), 680], [ws(66), 390]] as const;
  let x = 250; let moving = false;
  for (let i = 1; i < xs.length; i++) { const [t0, x0] = xs[i - 1]; const [t1, x1] = xs[i]; if (t >= t0) { const k = er(t, t1 - 0.6, t1); x = lerp(x0, x1, k); moving = k > 0 && k < 1; } }
  const reach: Pose = { torso: 22, head: 10, aL: [70, 80], aR: [95, 95], lL: [-8, -8], lR: [8, 8] };
  const starts = [ws(52), ws(55), ws(60)].filter((v) => v <= t);
  const st0 = starts.length ? starts[starts.length - 1] : -1;
  const ends = [ws(54) + 0.3, ws(58) + 0.6, ws(65) + 0.2];
  const working = st0 > 0 && t < ends[starts.length - 1];
  const wk = working ? er(t, st0, st0 + 0.3) : 0;
  const pose = moving ? walkPose(t * 9, 0.8) : mixP(STAND, reach, wk * (0.7 + 0.3 * Math.sin(t * 8)));
  const mood = knot > 0 ? mixM(mixM(NEUTRAL, SAD, knot), HAPPY, calm) : working ? FIRM : NEUTRAL;
  return (
    <g>
      <Badge t={t} a={a} n="2" />
      <g opacity={app}>
        <Cama x={50} y={FLOOR} w={300} mess={1 - bedOk} t={t} />
        <Comoda x={480} y={FLOOR} open={dr} ok={drOk} />
        <Cadeira x={760} y={FLOOR} pile={pile} />
        <path d="M930,1180 L920,1100 L990,1100 L980,1180 Z" {...ST} />
      </g>
      <Fig x={x} y={FLOOR - HIP_H} pose={pose} mood={mood} flip={false} blink={blinkAt(t, 2.1)} />
      {knot > 0 && <Nuvem x={x} y={FLOOR - 420} r={80} k={0.5 + 0.5 * knot} t={t} o={knot} calm={calm} />}
    </g>
  );
};

// ------------------------------------------------------------------ cena 3: um hábito ruim
const Icone: React.FC<{ k: number; x: number; y: number; o: number; s?: number }> = ({ k, x, y, o, s = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} opacity={o}>
    {k === 0 && <Celular x={0} y={0} s={0.8} />}
    {k === 1 && <g><path d="M-30,30 L-24,-20 L24,-20 L30,30 Z M-20,-20 L-26,-46 M-4,-20 L-6,-50 M12,-20 L16,-48" {...ST} /></g>}
    {k === 2 && <g><rect x={-44} y={-30} width={88} height={60} rx={6} {...ST} /><path d="M-14,-44 L0,-30 L14,-44" {...ST} /></g>}
    {k === 3 && <g><path d="M-46,10 Q-46,-26 -20,-26 L20,-26 Q46,-26 46,10 Q46,30 30,26 L18,10 L-18,10 L-30,26 Q-46,30 -46,10 Z" {...ST} /><circle cx={22} cy={-8} r={4} fill={WHITE} /><path d="M-26,-8 h16 M-18,-16 v16" {...ST} /></g>}
    {k === 4 && <g><path d="M-26,-34 L26,-34 L22,34 L-22,34 Z M-26,-20 L26,-20" {...ST} /></g>}
  </g>
);
const Cena3: React.FC<{ t: number }> = ({ t }) => {
  const a = T_S3;
  const iconsIn = (i: number) => er(t, ws(77) + i * 0.12, ws(77) + i * 0.12 + 0.25);
  const one = er(t, ws(81), ws(81) + 0.4);
  const iconsOut = er(t, ws(86) - 0.2, ws(86) + 0.2);
  const scroll = er(t, ws(86), ws(86) + 0.3) * (1 - er(t, ws(93) - 0.1, ws(93) + 0.3));
  const walkOn = er(t, ws(93), ws(93) + 0.3) * (1 - er(t, ws(97) - 0.2, ws(97) + 0.2));
  const will = er(t, ws(97), ws(97) + 0.3);
  const drain = er(t, ws(97) + 0.2, ws(100) + 0.4);
  const away = er(t, ws(101), ws(104) + 0.3);
  const holdPose: Pose = { torso: 4, head: 22, aL: [40, 150], aR: [30, 150], lL: [-5, -5], lR: [5, 5] };
  let pose = STAND; let x = 540; let mood: Mood = NEUTRAL;
  if (scroll > 0.01) { pose = mixP(STAND, holdPose, scroll); mood = mixM(NEUTRAL, TIRED, scroll); }
  if (walkOn > 0.01) { pose = walkPose(t * 8, 0.9); mood = HAPPY; x = 540; }
  if (will > 0.01 && walkOn < 0.01) { pose = STAND; mood = mixM(NEUTRAL, TIRED, drain); }
  if (away > 0.01) { const mv = away > 0 && away < 1; pose = mv ? walkPose(t * 9, 0.9) : STAND; x = lerp(540, 330, away); mood = mixM(TIRED, HAPPY, away); }
  const hand = handOf(pose, "R");
  const phoneInHand = scroll > 0.05;
  const phoneAway = away;
  const timer = er(t, ws(93), ws(96) + 0.5);
  return (
    <g>
      <Badge t={t} a={a} n="3" />
      <g opacity={(1 - iconsOut)}>
        {[0, 1, 2, 3, 4].map((k) => {
          const x0 = 540 + (k - 2) * 150;
          const keep = k === 0;
          const o = iconsIn(k) * (keep ? 1 : 1 - one * 0.85);
          return <Icone key={k} k={k} x={lerp(x0, keep ? 540 : x0, one)} y={680} o={o} s={keep ? 1 + 0.35 * one : 1} />;
        })}
        {one > 0 && <circle cx={540} cy={680} r={78} fill="none" stroke={RED} strokeWidth={6} opacity={one} strokeDasharray={500} strokeDashoffset={500 * (1 - one)} />}
      </g>
      {/* relógio de 10 minutos de caminhada */}
      {walkOn > 0.01 && (
        <g transform="translate(540,640)" opacity={walkOn}>
          <circle r={86} {...ST} />
          <circle r={86} fill="none" stroke={GOLD} strokeWidth={10} strokeDasharray={540} strokeDashoffset={540 * (1 - timer)} transform="rotate(-90)" strokeLinecap="round" />
          <text y={18} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={50} fill={WHITE}>{`${Math.floor(timer * 10)}`.padStart(2, "0")}:00</text>
          <text y={-112} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={34} fill={GOLD}>caminhada</text>
        </g>
      )}
      {/* barra de força de vontade */}
      {will > 0.01 && (
        <g transform="translate(540,660)" opacity={will * (1 - er(t, ws(104), ws(104) + 0.5) * 0.6)}>
          <text y={-40} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={34} letterSpacing={4} fill={WHITE}>FORÇA DE VONTADE</text>
          <rect x={-200} y={-14} width={400} height={36} rx={18} {...ST} />
          <rect x={-192} y={-6} width={384 * (1 - 0.88 * drain)} height={20} rx={10} fill={drain > 0.7 ? RED : GOLD} />
        </g>
      )}
      {/* chão andando na caminhada */}
      {walkOn > 0.01 && Array.from({ length: 8 }, (_, i) => { const xx = ((i * 150 - t * 260) % 1200 + 1200) % 1200 - 60; return <line key={i} x1={xx} y1={FLOOR + 1} x2={xx + 50} y2={FLOOR + 1} stroke={GOLD} strokeWidth={4} opacity={0.5 * walkOn} />; })}
      {/* porta e mesinha para onde vai o celular */}
      <g opacity={er(t, ws(101) - 0.4, ws(101))}>
        <rect x={760} y={FLOOR - 250} width={110} height={250} {...ST} />
        <circle cx={850} cy={FLOOR - 125} r={5} fill={WHITE} />
        <path d="M900,1180 L900,1110 L980,1110 L980,1180" {...ST} />
      </g>
      <Fig x={x} y={FLOOR - HIP_H} pose={pose} mood={mood} flip={away > 0.01 && away < 1} blink={blinkAt(t, 0.7)} />
      {phoneInHand && phoneAway < 0.01 && <Celular x={x + hand[0] - 6} y={FLOOR - HIP_H + hand[1] - 20} s={0.7} glow={scroll} scroll={t * 1.4} />}
      {phoneAway > 0.01 && <Celular x={lerp(560, 940, phoneAway)} y={lerp(FLOOR - 250, FLOOR - 98, phoneAway) - Math.sin(phoneAway * Math.PI) * 140} s={0.55} o={1} />}
      {phoneAway > 0.6 && (
        <g opacity={er(t, ws(104), ws(104) + 0.4)}>
          <path d={`M${x + 70},${FLOOR + 40} L880,${FLOOR + 40}`} stroke={GOLD} strokeWidth={4} strokeDasharray="10 12" />
          <path d={`M${x + 84},${FLOOR + 28} L${x + 70},${FLOOR + 40} L${x + 84},${FLOOR + 52} M866,${FLOOR + 28} L880,${FLOOR + 40} L866,${FLOOR + 52}`} stroke={GOLD} strokeWidth={4} fill="none" />
        </g>
      )}
    </g>
  );
};

// ------------------------------------------------------------------ cena 4: uma promessa
const Cena4: React.FC<{ t: number }> = ({ t }) => {
  const a = T_S4;
  const promise = er(t, ws(109), ws(111) + 0.3);
  const small = er(t, ws(118), ws(120) + 0.3);
  const days = (i: number) => er(t, ws(122) + i * 0.1, ws(122) + i * 0.1 + 0.12);
  const push = t >= ws(125) - 0.2 && t < ws(127) - 0.1;
  const read = t >= ws(127) - 0.1 && t < ws(129) - 0.1;
  const shrug = t >= ws(129) - 0.1 && t < ws(131) - 0.1;
  const trust = er(t, ws(131), ws(135) + 0.4);
  let pose: Pose = STAND; let rot = 0; let y = FLOOR - HIP_H; let x = 540; let mood: Mood = NEUTRAL;
  const handChest: Pose = { torso: 0, head: -4, aL: [-8, -4], aR: [-30, -150], lL: [-6, -6], lR: [6, 6] };
  if (promise > 0 && t < ws(118)) { pose = mixP(STAND, handChest, promise); mood = mixM(NEUTRAL, FIRM, promise); }
  if (t >= ws(118) && !push) { const holdOut: Pose = { torso: 0, head: 8, aL: [-8, -4], aR: [70, 120], lL: [-6, -6], lR: [6, 6] }; pose = mixP(handChest, holdOut, small); mood = HAPPY; }
  let reps = 0;
  if (push) {
    const k = clamp01((t - ws(125) + 0.2) / (ws(127) - ws(125) + 0.1));
    reps = Math.min(10, Math.floor(k * 10.99));
    const b = (Math.sin(k * Math.PI * 2 * 10 - Math.PI / 2) + 1) / 2; // 0 em cima, 1 embaixo
    rot = lerp(62, 72, b); x = 500; y = lerp(FLOOR - 82, FLOOR - 54, b);
    const ua = lerp(62, 12, b), fa = lerp(62, 92, b);
    pose = { torso: 0, head: 0, aL: [ua, fa], aR: [ua + 4, fa + 4], lL: [0, 0], lR: [3, 3] };
    mood = FIRM;
  }
  if (read) { pose = { torso: 0, head: 22, aL: [30, 150], aR: [40, 160], lL: [-6, -6], lR: [6, 6] }; mood = { smile: 0.5, brow: 0, eye: 0.6 }; }
  if (shrug) { const k = er(t, ws(129) - 0.1, ws(129) + 0.2); pose = mixP(STAND, { torso: 0, head: 8, aL: [-60, -150], aR: [60, 150], lL: [-6, -6], lR: [6, 6] }, k); mood = { smile: 0.6, brow: 0.6, eye: 1 }; }
  if (trust > 0) { pose = mixP(STAND, { torso: -3, head: -6, aL: [-14, -6], aR: [14, 6], lL: [-8, -8], lR: [8, 8] }, trust); mood = mixM(NEUTRAL, HAPPY, trust); }
  const hand = handOf(pose, "R");
  return (
    <g>
      <Badge t={t} a={a} n="4" />
      <g opacity={er(t, a + 0.9, a + 1.3)} transform="translate(330,640)">{Array.from({ length: 7 }, (_, i) => <Check key={i} x={i * 70} y={0} on={days(i)} />)}</g>
      {/* aura de confiança */}
      {trust > 0 && <circle cx={540} cy={FLOOR - 240} r={190 + 8 * Math.sin(t * 3)} fill={GOLD} opacity={0.16 * trust} filter="url(#glow20)" />}
      <Fig x={x} y={y} rot={rot} pose={pose} mood={mood} glow={1 + trust} blink={blinkAt(t, 1.9)} />
      {/* promessa: brilho no peito */}
      {promise > 0 && t < ws(118) && <circle cx={540 + 6} cy={FLOOR - HIP_H - 95} r={18} fill={GOLD2} opacity={promise * (0.7 + 0.3 * Math.sin(t * 6))} filter="url(#glow8)" />}
      {/* coisa pequena: quadradinho dourado na mão */}
      {t >= ws(118) && !push && !read && !shrug && trust < 0.01 && <rect x={540 + hand[0] - 14} y={FLOOR - HIP_H + hand[1] - 34} width={28} height={28} rx={6} fill={GOLD} opacity={small} filter="url(#glow4)" />}
      {push && <text x={700} y={FLOOR - 230} fontFamily={INTER} fontWeight={800} fontSize={86} fill={GOLD}>{reps}</text>}
      {read && (
        <g transform={`translate(${540 + hand[0] - 6},${FLOOR - HIP_H + hand[1] - 40})`}>
          <path d="M-60,-40 L0,-30 L60,-40 L60,30 L0,40 L-60,30 Z M0,-30 L0,40" {...ST} fill={BG} />
          <path d={`M0,-30 Q${30 - 60 * ((t * 1.5) % 1)},-44 ${60 - 120 * ((t * 1.5) % 1)},-40`} stroke={GOLD2} strokeWidth={3} fill="none" />
          <text x={0} y={-62} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={44} fill={GOLD}>2</text>
        </g>
      )}
      {shrug && <text x={540} y={FLOOR - 470} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={70} fill={GOLD} opacity={er(t, ws(129), ws(129) + 0.3)}>?</text>}
    </g>
  );
};

// ------------------------------------------------------------------ cenas 5/6: 30 dias
const Cena5: React.FC<{ t: number }> = ({ t }) => {
  const a = T_S5;
  const fill = (i: number) => er(t, a + 0.15 + i * 0.045, a + 0.3 + i * 0.045);
  const xOn = er(t, ws(143), ws(143) + 0.3);
  const icons = [er(t, ws(146), ws(146) + 0.3), er(t, ws(149), ws(149) + 0.3), er(t, ws(154), ws(154) + 0.3)];
  const last = er(t, ws(158) + 0.5, ws(165) + 0.2); // o 30º quadradinho chega
  const fill2 = (i: number) => (i === 29 ? last : i === 28 ? er(t, ws(158), ws(158) + 0.4) : fill(i));
  const walkOn = er(t, ws(170), ws(170) + 0.3);
  const err = xOn * (1 - er(t, ws(144), ws(144) + 0.3));
  const proud = er(t, ws(144), ws(144) + 0.5);
  let pose = mixP(STAND, { torso: 0, head: 14, aL: [-10, -4], aR: [10, 4], lL: [-6, -6], lR: [6, 6] }, err);
  pose = mixP(pose, { torso: -2, head: -6, aL: [-30, -60], aR: [30, 60], lL: [-8, -8], lR: [8, 8] }, proud * (1 - walkOn));
  const x = 540 + walkOn * (t - ws(170)) * 0;
  if (walkOn > 0.01) pose = walkPose(t * 8, walkOn);
  const mood = err > 0.1 ? mixM(NEUTRAL, SAD, err) : mixM(NEUTRAL, HAPPY, proud);
  const cell = 50, gap = cell * 0.22, gw = 7 * cell + 6 * gap;
  const ix = (k: number) => [{ x: 820, y: 560 }, { x: 820, y: 650 }, { x: 820, y: 740 }][k];
  return (
    <g>
            <Grade30 x={540 - gw / 2 - 30} y={520} cell={cell} fill={fill2} xIdx={9} xOn={xOn} />
      {/* ícones: dorme na hora, acha as coisas, cumpre */}
      <g opacity={icons[0]} transform={`translate(${ix(0).x},${ix(0).y}) scale(0.55)`}><path d="M10,-34 A36,36 0 1 0 10,34 A28,28 0 1 1 10,-34 Z" fill={WHITE} /></g>
      <g opacity={icons[1]} transform={`translate(${ix(1).x},${ix(1).y})`}><circle cx={-8} cy={0} r={13} {...ST} /><path d="M5,0 L28,0 M20,0 L20,10 M27,0 L27,8" {...ST} /></g>
      <g opacity={icons[2]} transform={`translate(${ix(2).x},${ix(2).y})`}><Check x={0} y={0} on={icons[2]} s={0.9} /></g>
      {/* trilha de quadradinhos quando "não pode parar" */}
      {walkOn > 0.01 && Array.from({ length: 9 }, (_, i) => { const xx = ((i * 120 - t * 220) % 1080 + 1080) % 1080; return <rect key={i} x={xx} y={FLOOR + 14} width={34} height={34} rx={7} fill={GOLD} opacity={0.55 * walkOn} />; })}
      <Fig x={x} y={FLOOR - HIP_H} pose={pose} mood={mood} glow={1 + proud * 0.6} blink={blinkAt(t, 0.2)} />
    </g>
  );
};

// ------------------------------------------------------------------ título em cima
const TITLES: { a: number; l1: string; l2: string }[] = [
  { a: 0, l1: "Como arrumar a vida", l2: "em 30 dias" },
  { a: ws(7), l1: "Uma semana", l2: "de cada vez" },
  { a: T_S1 + 1.0, l1: "Semana 1", l2: "O sono" },
  { a: T_S2 + 1.0, l1: "Semana 2", l2: "O quarto" },
  { a: T_S3 + 1.0, l1: "Semana 3", l2: "Um hábito ruim" },
  { a: T_S4 + 1.0, l1: "Semana 4", l2: "Uma promessa" },
  { a: T_S5, l1: "30 dias", l2: "" },
  { a: ws(166), l1: "Não precisa ser perfeito.", l2: "Só não pode parar." },
];
const Titulo: React.FC<{ t: number }> = ({ t }) => {
  let i = -1;
  TITLES.forEach((x, k) => { if (t >= x.a - 0.05) i = k; });
  if (i < 0 || t > CARD_T) return null;
  const T0 = TITLES[i];
  const nextA = i + 1 < TITLES.length ? TITLES[i + 1].a : CARD_T;
  // some antes do badge da semana seguinte
  const hide = [T_S1, T_S2, T_S3, T_S4].find((s) => s > T0.a && s < nextA + 0.01);
  const out = hide ? 1 - er(t, hide - 0.25, hide) : 1;
  const inn = er(t, T0.a - 0.05, T0.a + 0.3);
  const l2 = er(t, T0.a + 0.15, T0.a + 0.5);
  return (
    <div style={{ position: "absolute", top: 318, left: 120, width: 840, textAlign: "center", opacity: inn * out }}>
      <div style={{ fontFamily: INTER, fontWeight: 800, fontSize: 64, color: WHITE, transform: `translateY(${(1 - inn) * 14}px)` }}>{T0.l1}</div>
      {T0.l2 && <div style={{ display: "inline-block", marginTop: 10, fontFamily: INTER, fontWeight: 800, fontSize: 58, color: GOLD, textShadow: `0 0 22px rgba(232,176,75,0.45)`, opacity: l2, transform: `scale(${0.9 + 0.1 * l2})` }}>{T0.l2}</div>}
    </div>
  );
};

// ------------------------------------------------------------------ progresso (canto) e legenda (embaixo)
const Progresso: React.FC<{ t: number }> = ({ t }) => {
  if (t < T_S1 + 1 || t >= T_S5 - 0.2) return null;
  const wk = t < T_S2 ? 1 : t < T_S3 ? 2 : t < T_S4 ? 3 : 4;
  const s0 = [T_S1, T_S2, T_S3, T_S4][wk - 1] + 1, s1 = [T_S2, T_S3, T_S4, T_S5][wk - 1];
  const done = (wk - 1) * 7 + Math.floor(er(t, s0, s1 - 0.3) * 7);
  return (
    <g transform="translate(818,300)" opacity={er(t, T_S1 + 1, T_S1 + 1.4) * (1 - er(t, T_S5 - 0.5, T_S5 - 0.2))}>
      {Array.from({ length: 28 }, (_, i) => <rect key={i} x={(i % 7) * 17} y={Math.floor(i / 7) * 17} width={13} height={13} rx={3} fill={i < done ? GOLD : "none"} stroke={i < done ? GOLD : "#3f4455"} strokeWidth={2} />)}
    </g>
  );
};
const KEY = /^(30|trinta|semana|quarta|sono|mesma|hora|todo|santo|dia|celular|cama|quatro|nada|quarto|gaveta|cadeira|bagunçada|hábito|ruim|só|cinco|feed|dez|caminhada|cansa|longe|promessa|pequena|flexões|páginas|confiar|erra|dorme|coisas|prometeu|cumprido|quadradinho|perfeito|parar)$/i;
const GROUPS: [number, number][] = (() => {
  const g: [number, number][] = [];
  let s = 0, n = 0;
  for (let i = 0; i < W.length; i++) {
    n++;
    const w = W[i].w;
    if (/[.?!:]$/.test(w) || (/,$/.test(w) && n >= 3) || n >= 6 || i === W.length - 1) { g.push([s, i]); s = i + 1; n = 0; }
  }
  return g;
})();
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  let gi = -1;
  GROUPS.forEach(([s], i) => { if (t >= ws(s) - 0.1) gi = i; });
  if (gi < 0 || t > CARD_T - 0.2) return null;
  const [s, e] = GROUPS[gi];
  const words = Array.from({ length: e - s + 1 }, (_, k) => ({ i: s + k, txt: W[s + k].w.replace(/^trinta$/i, "30").replace(/^trinta(\W)/i, "30$1") }));
  const gin = er(t, ws(s) - 0.1, ws(s) + 0.08);
  return (
    <div style={{ position: "absolute", top: 1290, left: 120, width: 840, textAlign: "center", opacity: gin }}>
      <div style={{ fontFamily: INTER, fontSize: 52, lineHeight: 1.25, color: WHITE }}>
        {words.map((w) => {
          const on = er(t, W[w.i].s - 0.06, W[w.i].s + 0.06);
          const key = KEY.test(w.txt.replace(/[.,!?:]/g, ""));
          return <span key={w.i} style={{ display: "inline-block", marginRight: 13, opacity: 0.28 + 0.72 * on, fontWeight: 800, color: key && on > 0.5 ? GOLD : on > 0.5 ? WHITE : MUTED }}>{w.txt}</span>;
        })}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ composição
const STARS = Array.from({ length: 70 }, (_, i) => [rnd(i) * 1080, 120 + rnd(i + 80) * 980, 0.6 + rnd(i + 160) * 1.6, rnd(i + 240)]);
export const VidaTrintaDias: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const scenes = [<Cena0 t={t} />, <Cena1 t={t} />, <Cena2 t={t} />, <Cena3 t={t} />, <Cena4 t={t} />, <Cena5 t={t} />];
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920">
          <defs>
            <filter id="glow4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={4} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <filter id="glow8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={8} /></filter>
            <filter id="glow20" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation={26} /></filter>
            <linearGradient id="chao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#11131c" /><stop offset="1" stopColor="#090a10" /></linearGradient>
          </defs>
          {STARS.map(([x, y, r, p], i) => <circle key={i} cx={x} cy={y} r={r} fill={WHITE} opacity={0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t * 1.3 + p * 9))} />)}
          {/* faixa do chão/legenda */}
          <rect x={0} y={FLOOR} width={1080} height={380} fill="url(#chao)" />
          <line x1={0} y1={FLOOR} x2={1080} y2={FLOOR} stroke="#2a2e3c" strokeWidth={3} />
          {scenes.map((s, i) => {
            const v = vis(t, i);
            if (v <= 0.001) return null;
            return <g key={i} opacity={v}>{s}</g>;
          })}
          <Progresso t={t} />
        </svg>
      </AbsoluteFill>
      <Titulo t={t} />
      <Legenda t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 228, left: 508, width: 64, opacity: 0.7, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
