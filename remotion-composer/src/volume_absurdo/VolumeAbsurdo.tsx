import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// Plano explicado — "Volume absurdo": narração Voz 2, uma cena-infográfico por frase, legenda em cima.
export const FPS = 30;
const CARD_T = 41.2; // encerramento padrão (logo + nome + @)
export const TOTAL = CARD_T + CARTAO_DUR;
const D = "volume_absurdo";
const INTER = "InterVA";
const BARLOW = "BarlowVA";
const GOLD = "#e8b04b";
const GOLD2 = "#ffd27a";
const WHITE = "#f4f1ea";
const MUTED = "#8b93a7";
const CARD = "rgba(22,26,38,0.92)";
const LINE = "rgba(255,255,255,0.10)";
const RED = "#e5484d";
const GREEN = "#3ecf6e";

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
const W: { w: string; s: number; e: number }[] = (PAL as any).words;
const ws = (i: number) => W[i].s;

// ------------------------------------------------------------------ cenas
const SC = [
  [0, ws(9)], // basquete
  [ws(9), ws(17)], // cérebro
  [ws(17), ws(38)], // academia 66 dias
  [ws(38), ws(47)], // currículos + telefone
  [ws(47), ws(58)], // ligações
  [ws(58), ws(77)], // "não" que dói
  [ws(77), ws(85)], // posts
  [ws(85), ws(105)], // cientista
  [ws(105), ws(126)], // semana em escada
  [ws(126), TOTAL], // cérebro final
];
const XF = 0.3;
const vis = (t: number, i: number) => {
  const [a, b] = SC[i];
  if (b - a < 0.05) return 0; // cena removida (cientista)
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
      new FontFace(BARLOW, `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};

const Card: React.FC<{ x: number; y: number; w: number; h: number; title?: string; right?: string; children?: React.ReactNode; glow?: number }> = ({ x, y, w, h, title, right, children, glow = 0 }) => (
  <g>
    <rect x={x} y={y} width={w} height={h} rx={26} fill={CARD} stroke={glow > 0 ? `rgba(232,176,75,${0.25 + 0.5 * glow})` : LINE} strokeWidth={2} />
    {title && <text x={x + 30} y={y + 46} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={22} letterSpacing={2}>{title}</text>}
    {right && <text x={x + w - 30} y={y + 48} fill={GOLD} fontFamily={INTER} fontWeight={800} fontSize={28} textAnchor="end">{right}</text>}
    {children}
  </g>
);

// ------------------------------------------------------------------ 1. basquete
const PILE: [number, number][] = (() => {
  const out: [number, number][] = [];
  const r = 21;
  for (let row = 0; row < 9; row++) {
    const n = 22 - row * 2;
    const y = 1395 - r - row * r * 1.7;
    for (let k = 0; k < n; k++) {
      const c = k % 2 === 0 ? k / 2 : -(k + 1) / 2;
      out.push([540 + c * r * 2.05 + (row % 2) * r, y]);
    }
  }
  return out;
})();
const NB = 150;
const BALL = Array.from({ length: NB }, (_, i) => {
  const t0 = 0.15 + 2.55 * Math.pow(i / NB, 0.8);
  const fromX = 80 + rnd(i) * 920;
  const inn = i % 3 === 0;
  return { t0, fromX, inn, hx: 540 + (inn ? (rnd(i + 9) - 0.5) * 30 : (rnd(i + 9) < 0.5 ? -1 : 1) * (70 + rnd(i + 3) * 60)), slot: PILE[Math.min(PILE.length - 1, i)] };
});
const Ball: React.FC<{ x: number; y: number; r?: number; op?: number; rot?: number }> = ({ x, y, r = 21, op = 1, rot = 0 }) => (
  <g transform={`translate(${x},${y}) rotate(${rot})`} opacity={op}>
    <circle r={r} fill="url(#ballG)" />
    <path d={`M${-r},0 H${r} M0,${-r} V${r}`} stroke="#4a2008" strokeWidth={1.6} opacity={0.7} />
    <path d={`M${-r * 0.7},${-r * 0.7} Q0,0 ${-r * 0.7},${r * 0.7} M${r * 0.7},${-r * 0.7} Q0,0 ${r * 0.7},${r * 0.7}`} stroke="#4a2008" strokeWidth={1.4} fill="none" opacity={0.6} />
  </g>
);
const Basquete: React.FC<{ t: number }> = ({ t }) => {
  const HY = 900;
  let tries = 0, ins = 0;
  const balls: React.ReactNode[] = [];
  const pileBalls: React.ReactNode[] = [];
  BALL.forEach((b, i) => {
    if (t < b.t0) return;
    tries++;
    const u = (t - b.t0) / 0.55;
    if (u < 1) {
      const x = lerp(b.fromX, b.hx, u);
      const y = lerp(1750, HY - 40, u) - Math.sin(u * Math.PI) * 420;
      balls.push(<Ball key={i} x={x} y={y} rot={u * 300} />);
      return;
    }
    const v = (t - b.t0 - 0.55) / 0.5;
    if (b.inn && v > 0.15) ins++;
    if (v < 1) {
      const sx = b.inn ? b.hx : b.hx + (b.hx > 540 ? 60 : -60) * v;
      const x = lerp(sx, b.slot[0], v * v);
      const y = lerp(HY - 40, b.slot[1], v * v) - (b.inn ? 0 : Math.sin(v * Math.PI) * 120);
      balls.push(<Ball key={i} x={x} y={y} rot={300 + v * 200} />);
      return;
    }
    pileBalls.push(<Ball key={i} x={b.slot[0]} y={b.slot[1]} rot={i * 37} />);
  });
  const glow = er(t, 2.7, 3.1);
  return (
    <g>
      <defs>
        <radialGradient id="ballG" cx="35%" cy="30%" r="75%"><stop offset="0" stopColor="#ffb065" /><stop offset="0.55" stopColor="#e0702a" /><stop offset="1" stopColor="#8a3a10" /></radialGradient>
      </defs>
      <ellipse cx={540} cy={1400} rx={520} ry={40} fill="rgba(232,176,75,0.10)" />
      <line x1={40} x2={1040} y1={1398} y2={1398} stroke="rgba(232,176,75,0.25)" strokeWidth={2} />
      {/* placar */}
      {[["TENTATIVAS", tries, 380], ["CESTAS", ins, 700]].map(([l, v, x]) => (
        <g key={l as string}>
          <rect x={(x as number) - 125} y={560} width={250} height={110} rx={20} fill={CARD} stroke={LINE} strokeWidth={2} />
          <text x={x as number} y={598} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={20} letterSpacing={2} textAnchor="middle">{l}</text>
          <text x={x as number} y={652} fill={l === "CESTAS" ? GOLD : WHITE} fontFamily={INTER} fontWeight={800} fontSize={48} textAnchor="middle">{v as number}</text>
        </g>
      ))}
      {/* tabela */}
      <rect x={360} y={710} width={360} height={240} rx={14} fill="rgba(255,255,255,0.04)" stroke={`rgba(244,241,234,${0.5 + 0.4 * glow})`} strokeWidth={5} />
      <rect x={470} y={790} width={140} height={110} rx={6} fill="none" stroke={glow > 0 ? GOLD : "rgba(244,241,234,0.6)"} strokeWidth={4} />
      {pileBalls}
      {/* aro e rede */}
      <g>
        {Array.from({ length: 9 }, (_, k) => <line key={k} x1={470 + k * 17.5} y1={HY} x2={492 + k * 12} y2={HY + 95} stroke="rgba(244,241,234,0.75)" strokeWidth={2.5} />)}
        {[0, 1, 2].map((k) => <line key={k} x1={476 + k * 8} x2={604 - k * 8} y1={HY + 30 + k * 30} y2={HY + 30 + k * 30} stroke="rgba(244,241,234,0.5)" strokeWidth={2} />)}
        <ellipse cx={540} cy={HY} rx={74} ry={14} fill="none" stroke="#ff7a2a" strokeWidth={7} />
      </g>
      {balls}
    </g>
  );
};

// ------------------------------------------------------------------ 2/10. cérebro
const BRAIN_N = 70;
const brainR = (a: number) => 1 + 0.05 * Math.sin(a * 7) + 0.035 * Math.sin(a * 13 + 1) + 0.03 * Math.cos(a * 4);
const NODES = Array.from({ length: BRAIN_N }, (_, i) => {
  const a = rnd(i) * Math.PI * 2, r = Math.sqrt(rnd(i + 50)) * 0.92;
  const k = brainR(a);
  return [540 + Math.cos(a) * 380 * r * k, 960 + Math.sin(a) * 280 * r * k] as [number, number];
});
const EDGES: [number, number][] = [];
NODES.forEach((p, i) => NODES.forEach((q, j) => { if (j > i && Math.hypot(p[0] - q[0], p[1] - q[1]) < 125) EDGES.push([i, j]); }));
const brainPath = (() => {
  let d = "";
  for (let k = 0; k <= 120; k++) {
    const a = (k / 120) * Math.PI * 2;
    const r = brainR(a) * 1.04;
    d += `${k ? "L" : "M"}${(540 + Math.cos(a) * 400 * r).toFixed(1)},${(960 + Math.sin(a) * 295 * r).toFixed(1)}`;
  }
  return d + "Z";
})();
const Cerebro: React.FC<{ t: number; t0: number; gold: number; strong?: boolean; dashT?: number }> = ({ t, t0, gold, strong, dashT }) => {
  const p = er(t, t0 + 0.2, t0 + 1.4);
  const ARC = "M300,1040 C420,820 660,820 790,960";
  const pulse = 0.5 + 0.5 * Math.sin(t * 5);
  const reveal = er(t, t0, t0 + 0.8);
  return (
    <g opacity={reveal}>
      <path d={brainPath} fill="rgba(80,130,220,0.06)" stroke="rgba(130,175,255,0.55)" strokeWidth={3} />
      <path d="M540,680 C520,780 560,860 535,960 C515,1050 560,1140 540,1240" fill="none" stroke="rgba(130,175,255,0.35)" strokeWidth={2.5} />
      {EDGES.map(([i, j], k) => <line key={k} x1={NODES[i][0]} y1={NODES[i][1]} x2={NODES[j][0]} y2={NODES[j][1]} stroke="rgba(140,180,255,0.22)" strokeWidth={1.4} />)}
      {NODES.map((n, i) => <circle key={i} cx={n[0]} cy={n[1]} r={3 + (i % 3)} fill="rgba(190,215,255,0.85)" opacity={0.5 + 0.5 * Math.sin(t * 3 + i)} />)}
      {/* caminho que fica forte com a repetição */}
      <path d={ARC} fill="none" stroke={gold > 0.5 ? GOLD : "#8fc0ff"} strokeWidth={strong ? 34 : 18} strokeLinecap="round" opacity={0.25 * p} filter="url(#blur12)" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
      <path d={ARC} fill="none" stroke={gold > 0.5 ? GOLD2 : "#cfe3ff"} strokeWidth={strong ? 14 + 3 * pulse : 7} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />
      {p > 0.02 && <circle cx={300} cy={1040} r={strong ? 18 : 12} fill={gold > 0.5 ? GOLD2 : "#e6f0ff"} />}
      {p > 0.98 && <circle cx={790} cy={960} r={(strong ? 18 : 12) + 3 * pulse} fill={gold > 0.5 ? GOLD2 : "#e6f0ff"} />}
      {dashT !== undefined && t > dashT && (
        <g opacity={er(t, dashT, dashT + 0.4) * (1 - 0.6 * er(t, dashT + 1.0, dashT + 1.8))}>
          <path d="M330,1120 C460,1230 650,1220 780,1080" fill="none" stroke="rgba(200,210,230,0.55)" strokeWidth={6} strokeDasharray="4 18" strokeLinecap="round" />
          <text x={555} y={1265} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={26} letterSpacing={3} textAnchor="middle">SÓ PLANEJADO</text>
        </g>
      )}
      {strong && <text x={545} y={815} fill={GOLD} fontFamily={INTER} fontWeight={800} fontSize={26} letterSpacing={3} textAnchor="middle" opacity={p}>REPETIDO</text>}
    </g>
  );
};

// ------------------------------------------------------------------ 3. academia
const Academia: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(17), full = ws(36);
  const n = Math.round(66 * Math.pow(er(t, a + 0.5, full), 1.25));
  const lift = Math.abs(Math.sin((t - a) * 3.2)) * 26;
  const g = n / 66;
  const COLS = 11, CW = 66;
  const gx = 540 - (COLS * CW) / 2;
  const badge = back(t, full, 0.5);
  return (
    <g>
      {/* halter */}
      <g transform={`translate(540,${720 - lift})`}>
        <ellipse cx={0} cy={0} rx={320} ry={70} fill={`rgba(232,176,75,${0.18 * g})`} filter="url(#blur12)" />
        <rect x={-220} y={-9} width={440} height={18} rx={9} fill="#5c6170" />
        {[-1, 1].map((s) => (
          <g key={s}>
            <rect x={s * 150 - 18 - (s > 0 ? 0 : 0)} y={-80} width={36} height={160} rx={8} fill={g > 0.5 ? "#3a3220" : "#2a2e3a"} stroke={g > 0.5 ? GOLD : "#555b6b"} strokeWidth={3} />
            <rect x={s * 192 - 15} y={-62} width={30} height={124} rx={7} fill={g > 0.5 ? "#3a3220" : "#2a2e3a"} stroke={g > 0.5 ? GOLD : "#555b6b"} strokeWidth={3} />
            <rect x={s * 228 - 10} y={-26} width={20} height={52} rx={5} fill="#5c6170" />
          </g>
        ))}
      </g>
      <Card x={gx - 30} y={860} w={COLS * CW + 60} h={520} title="DIAS SEGUIDOS" right={`${n} / 66`} glow={g}>
        {Array.from({ length: 66 }, (_, i) => {
          const c = i % COLS, r = Math.floor(i / COLS);
          const on = i < n;
          const x = gx + c * CW, y = 940 + r * CW;
          const pop = on ? back(t, a + 0.5 + (full - a - 0.5) * Math.pow((i + 1) / 66, 1 / 1.25), 0.25) : 0;
          return (
            <g key={i}>
              <rect x={x + 5} y={y + 5} width={CW - 10} height={CW - 10} rx={9} fill={on ? GOLD : "rgba(255,255,255,0.05)"} stroke={on ? GOLD2 : LINE} strokeWidth={2} transform={on ? `translate(${x + CW / 2},${y + CW / 2}) scale(${0.6 + 0.4 * pop}) translate(${-(x + CW / 2)},${-(y + CW / 2)})` : undefined} />
              {on && <path d={`M${x + 20},${y + 34} l9,9 l18,-20`} stroke="#2a1d06" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" opacity={pop} />}
            </g>
          );
        })}
        {badge > 0 && (
          <g transform={`translate(540,1140) scale(${badge})`}>
            <rect x={-200} y={-80} width={400} height={160} rx={30} fill="rgba(18,14,6,0.88)" stroke={GOLD} strokeWidth={4} />
            <text x={-10} y={34} fill={GOLD2} fontFamily={INTER} fontWeight={800} fontSize={110} textAnchor="end">66</text>
            <text x={5} y={30} fill={GOLD} fontFamily={INTER} fontWeight={800} fontSize={58}>dias</text>
          </g>
        )}
      </Card>
    </g>
  );
};

// ------------------------------------------------------------------ 4. currículos + telefone
const Curriculos: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(38), ring = ws(44) + 0.1;
  const N = 46;
  const sent = Math.round(130 * er(t, a + 0.2, ring));
  const papers: React.ReactNode[] = [];
  for (let i = 0; i < N; i++) {
    const t0 = a + 0.15 + (ring - a - 0.3) * Math.pow(i / N, 0.85);
    if (t < t0) continue;
    const u = clamp01((t - t0) / 0.45);
    const side = rnd(i) < 0.5 ? -1 : 1;
    const fx = 540 + side * (500 + rnd(i + 2) * 200), fy = 500 + rnd(i + 4) * 500;
    const tx = 540 + (rnd(i + 6) - 0.5) * 120, ty = 1330 - i * 11;
    const x = lerp(fx, tx, ease(u)), y = lerp(fy, ty, ease(u)) - Math.sin(u * Math.PI) * 120;
    const rot = lerp(side * 160, (rnd(i + 8) - 0.5) * 16, ease(u));
    papers.push(
      <g key={i} transform={`translate(${x},${y}) rotate(${rot})`}>
        <rect x={-95} y={-125} width={190} height={250} rx={6} fill="#ecebe6" stroke="#b9b6ad" strokeWidth={1.5} />
        <rect x={-75} y={-105} width={42} height={42} rx={21} fill="#c9c6bd" />
        {[0, 1, 2, 3, 4, 5].map((k) => <rect key={k} x={-75} y={-45 + k * 24} width={k % 3 === 0 ? 150 : 110 + (k * 13) % 40} height={8} rx={4} fill={k === 0 ? GOLD : "#cfccc3"} />)}
        <rect x={-25} y={-100} width={80} height={10} rx={5} fill="#a9a69d" />
      </g>,
    );
  }
  const ph = back(t, ring, 0.5);
  const shake = t > ring ? Math.sin(t * 60) * 4 * (0.5 + 0.5 * Math.sin(t * 6)) : 0;
  return (
    <g>
      <g transform={`translate(540,600)`}>
        <rect x={-190} y={-55} width={380} height={110} rx={20} fill={CARD} stroke={LINE} strokeWidth={2} />
        <text y={-14} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={20} letterSpacing={2} textAnchor="middle">CURRÍCULOS ENVIADOS</text>
        <text y={36} fill={GOLD} fontFamily={INTER} fontWeight={800} fontSize={46} textAnchor="middle">{sent}</text>
      </g>
      <g opacity={1 - 0.65 * ph}>{papers}</g>
      {ph > 0 && (
        <g transform={`translate(${540 + shake},1010) scale(${ph})`}>
          {[0, 1, 2].map((k) => { const r = ((t * 1.4 + k / 3) % 1); return <circle key={k} r={230 + r * 160} fill="none" stroke={GREEN} strokeWidth={3} opacity={0.5 * (1 - r)} />; })}
          <rect x={-170} y={-330} width={340} height={660} rx={48} fill="#0d1016" stroke="#3a3f4c" strokeWidth={6} />
          <rect x={-55} y={-312} width={110} height={26} rx={13} fill="#000" />
          <text y={-220} fill={MUTED} fontFamily={INTER} fontWeight={600} fontSize={26} textAnchor="middle">Chamada recebida</text>
          <circle cy={-100} r={62} fill={GREEN} />
          <circle cy={-118} r={22} fill="#0d1016" /><path d="M-38,-62 Q0,-110 38,-62 Z" fill="#0d1016" />
          <text y={20} fill={WHITE} fontFamily={INTER} fontWeight={800} fontSize={46} textAnchor="middle">Entrevista</text>
          <text y={64} fill={MUTED} fontFamily={INTER} fontWeight={600} fontSize={26} textAnchor="middle">terça · 10:00</text>
          <circle cx={-80} cy={220} r={44} fill={RED} />
          <circle cx={80} cy={220} r={44 + 4 * Math.sin(t * 10)} fill={GREEN} />
        </g>
      )}
    </g>
  );
};

// ------------------------------------------------------------------ 5. ligações
const Person: React.FC<{ x: number; y: number; state: number; cur: boolean; t: number }> = ({ x, y, state, cur, t }) => {
  const col = state === 1 ? RED : state === 2 ? GREEN : "#5a6072";
  return (
    <g transform={`translate(${x},${y})`}>
      {cur && <circle r={52 + 4 * Math.sin(t * 14)} fill="none" stroke={GOLD} strokeWidth={4} />}
      <circle r={42} fill={state === 0 ? "rgba(255,255,255,0.05)" : state === 1 ? "rgba(229,72,77,0.18)" : "rgba(62,207,110,0.25)"} stroke={col} strokeWidth={3} />
      <circle cy={-10} r={13} fill={col} />
      <path d="M-24,26 Q0,-6 24,26 Z" fill={col} />
      {state === 1 && <path d="M18,18 l20,20 M38,18 l-20,20" stroke={RED} strokeWidth={6} strokeLinecap="round" />}
    </g>
  );
};
const Ligacoes: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(47), sim = ws(57);
  const N = 20;
  const prog = (t - a - 0.25) / (sim - a - 0.45);
  const done = Math.floor(clamp01(prog) * (N - 1) + (prog > 0 ? 1 : 0));
  const yes = t > sim;
  const sb = back(t, sim, 0.45);
  return (
    <g>
      <Card x={140} y={640} w={800} h={700} title="LIGAÇÕES" right={`${Math.min(N, done + (yes ? 1 : 0))}`}>
        {Array.from({ length: N }, (_, i) => {
          const c = i % 5, r = Math.floor(i / 5);
          const st = i === N - 1 ? (yes ? 2 : 0) : i < done ? 1 : 0;
          return <Person key={i} x={240 + c * 150} y={760 + r * 150} state={st} cur={!yes && i === Math.min(done, N - 1) && prog > 0} t={t} />;
        })}
      </Card>
      {sb > 0 && (
        <g transform={`translate(840,1296) scale(${sb})`}>
          <rect x={-80} y={-40} width={160} height={80} rx={40} fill={GREEN} />
          <text y={16} fill="#062b14" fontFamily={INTER} fontWeight={800} fontSize={44} textAnchor="middle">SIM!</text>
        </g>
      )}
    </g>
  );
};

// ------------------------------------------------------------------ 6. o "não" que dói
const Nao: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(58), b1 = ws(60), v20 = ws(66), curve = ws(70);
  const N = 20;
  const shown = Math.round(N * er(t, b1 - 0.1, v20 + 0.2));
  const H = 380, X0 = 200, BW = 680 / N;
  const hgt = (i: number) => H * (1 / Math.pow(i + 1, 0.95));
  const big = back(t, a, 0.4);
  const shrink = er(t, b1, v20 + 0.3);
  let d = "";
  for (let i = 0; i < N; i++) d += `${i ? "L" : "M"}${X0 + i * BW + BW / 2},${1320 - hgt(i) - 8}`;
  const cv = er(t, curve, curve + 1.0);
  return (
    <g>
      <g transform={`translate(540,${760}) scale(${big * lerp(1.25, 0.7, shrink)})`} opacity={lerp(1, 0.55, shrink)}>
        <rect x={-150} y={-70} width={300} height={140} rx={30} fill={RED} transform="rotate(-4)" />
        <text y={34} fill={WHITE} fontFamily={INTER} fontWeight={800} fontSize={100} textAnchor="middle" transform="rotate(-4)">NÃO</text>
      </g>
      <Card x={140} y={880} w={800} h={520} title="QUANTO DÓI CADA “NÃO”">
        <line x1={X0 - 10} x2={X0 + 690} y1={1322} y2={1322} stroke={LINE} strokeWidth={2} />
        {Array.from({ length: shown }, (_, i) => (
          <rect key={i} x={X0 + i * BW + 4} y={1320 - hgt(i)} width={BW - 8} height={hgt(i)} rx={4} fill={RED} opacity={1 - i * 0.02} />
        ))}
        <text x={X0} y={1370} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={24}>nº 1</text>
        {shown >= N && <text x={X0 + 690} y={1370} fill={WHITE} fontFamily={INTER} fontWeight={800} fontSize={24} textAnchor="end">nº 20</text>}
        {t > v20 && <circle cx={X0 + (N - 1) * BW + BW / 2} cy={1320 - hgt(N - 1) - 4} r={22 * back(t, v20, 0.4)} fill="none" stroke={GOLD} strokeWidth={4} />}
        {cv > 0 && <path d={d} fill="none" stroke={GOLD} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - cv} />}
      </Card>
    </g>
  );
};

// ------------------------------------------------------------------ 7. posts
const POSTS = [312, 1100, 487, 905, 2300, 640, 1400, 802000, 733];
const fmtN = (v: number) => (v >= 1000000 ? `${(v / 1e6).toFixed(1).replace(".", ",")} mi` : v >= 10000 ? `${Math.round(v / 1000)} mil` : v >= 1000 ? `${(v / 1000).toFixed(1).replace(".", ",")} mil` : `${Math.round(v)}`);
const Posts: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(77), boom = ws(83);
  const hues = ["#3b4a73", "#5b3f63", "#3d5e55", "#6a5636", "#4a3e6e", "#355a6e", "#6b4a3a", "#2f5a3e", "#5a3b52"];
  const bk = back(t, boom, 0.5);
  return (
    <Card x={160} y={620} w={760} h={780} title="SEUS POSTS">
      {POSTS.map((v, i) => {
        const c = i % 3, r = Math.floor(i / 3);
        const t0 = a + 0.1 + i * 0.16;
        if (t < t0) return null;
        const p = back(t, t0, 0.35);
        const hit = i === 7;
        const k = hit ? bk : 0;
        const val = hit ? lerp(640, v, Math.pow(er(t, boom, boom + 0.7), 2)) : v;
        const x = 200 + c * 232, y = 690 + r * 232;
        const s = p * (1 + 0.12 * k);
        return (
          <g key={i} transform={`translate(${x + 106},${y + 106}) scale(${s}) translate(${-106},${-106})`}>
            <rect width={212} height={212} rx={16} fill={hues[i]} stroke={hit && k > 0 ? GOLD : "rgba(255,255,255,0.08)"} strokeWidth={hit ? 6 : 2} />
            <circle cx={106} cy={92} r={34} fill="rgba(255,255,255,0.12)" />
            <path d="M96,76 L124,92 L96,108 Z" fill="rgba(255,255,255,0.55)" />
            <rect x={10} y={164} width={hit && k > 0 ? 150 : 96} height={36} rx={10} fill={hit && k > 0 ? GOLD : "rgba(0,0,0,0.45)"} />
            <text x={22} y={190} fill={hit && k > 0 ? "#2a1d06" : WHITE} fontFamily={INTER} fontWeight={800} fontSize={22}>▶ {fmtN(val)}</text>
          </g>
        );
      })}
    </Card>
  );
};

// ------------------------------------------------------------------ 8. cientista
const SCI = Array.from({ length: 28 }, (_, i) => 60 + rnd(i * 3 + 1) * 150);
const Cientista: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(85), best = ws(93), any = ws(101);
  const N = SCI.length;
  const X0 = 200, BW = 680 / N, BASE = 1300;
  const shown = Math.round(N * er(t, a + 0.2, best - 0.2));
  const hops = [17, 4, 23, 11, 17];
  const hopI = Math.min(hops.length - 1, Math.max(0, Math.floor((t - any + 0.1) / 0.32)));
  const idx = t < any - 0.1 ? 17 : hops[hopI];
  const g = back(t, best, 0.5);
  return (
    <Card x={140} y={700} w={800} h={700} title="A CARREIRA DE UM CIENTISTA">
      {Array.from({ length: shown }, (_, i) => {
        const gold = g > 0 && i === idx;
        const h = gold ? lerp(SCI[i], 470, Math.min(1, g)) : SCI[i];
        return <rect key={i} x={X0 + i * BW + 3} y={BASE - h} width={BW - 6} height={h} rx={3} fill={gold ? GOLD : "#4b6fb8"} opacity={gold ? 1 : 0.85} />;
      })}
      {g > 0 && (() => {
        const x = X0 + idx * BW + BW / 2, y = BASE - lerp(SCI[idx], 470, Math.min(1, g)) - 34;
        const r = 26, pts = Array.from({ length: 10 }, (_, k) => { const ang = -Math.PI / 2 + (k * Math.PI) / 5; const rr = k % 2 ? r * 0.45 : r; return `${x + Math.cos(ang) * rr},${y + Math.sin(ang) * rr}`; }).join(" ");
        return <g><circle cx={x} cy={y} r={44} fill="rgba(232,176,75,0.25)" filter="url(#blur12)" /><polygon points={pts} fill={GOLD2} /></g>;
      })()}
      <line x1={X0 - 10} x2={X0 + 690} y1={BASE + 2} y2={BASE + 2} stroke={LINE} strokeWidth={2} />
      <text x={X0} y={BASE + 50} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={24}>1º trabalho</text>
      <text x={X0 + 680} y={BASE + 50} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={24} textAnchor="end">último</text>
    </Card>
  );
};

// ------------------------------------------------------------------ 9. semana em escada
const DIAS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const Escada: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(105), rep = ws(115), top = ws(125);
  const CW = 108, X0 = 540 - (7 * CW) / 2, BASE = 1380;
  const hh = (i: number) => 120 + i * 85;
  const stepT = (i: number) => rep + ((top - rep) * i) / 6;
  let pos = 0;
  for (let i = 1; i < 7; i++) pos += er(t, stepT(i) - 0.3, stepT(i));
  const k = Math.floor(pos), f = pos - k;
  const cx = (i: number) => X0 + i * CW + CW / 2;
  const fx = lerp(cx(k), cx(Math.min(6, k + 1)), f);
  const fy = lerp(BASE - hh(k), BASE - hh(Math.min(6, k + 1)), f) - Math.sin(f * Math.PI) * 60;
  const figIn = er(t, rep - 0.6, rep - 0.2);
  const star = back(t, a + 0.9, 0.5);
  const win = er(t, top - 0.1, top + 0.4);
  const sx = cx(6), sy = BASE - hh(6) - 80;
  const r = 34 * (1 + 0.25 * win), pts = Array.from({ length: 10 }, (_, q) => { const ang = -Math.PI / 2 + (q * Math.PI) / 5; const rr = q % 2 ? r * 0.45 : r; return `${sx + Math.cos(ang) * rr},${sy + Math.sin(ang) * rr}`; }).join(" ");
  return (
    <g>
      {DIAS.map((d, i) => {
        const p = er(t, a + i * 0.1, a + i * 0.1 + 0.4);
        const lit = pos >= i - 0.05 && t > rep - 0.2;
        const h = hh(i) * p;
        return (
          <g key={d}>
            <rect x={X0 + i * CW + 6} y={BASE - h} width={CW - 12} height={h} rx={8} fill={lit ? "url(#goldCol)" : "url(#darkCol)"} stroke={lit ? GOLD : "rgba(255,255,255,0.12)"} strokeWidth={2} />
            <text x={cx(i)} y={BASE - h + 44} fill={lit ? "#2a1d06" : MUTED} fontFamily={INTER} fontWeight={800} fontSize={24} textAnchor="middle" opacity={p}>{d}</text>
          </g>
        );
      })}
      {star > 0 && <g><circle cx={sx} cy={sy} r={70 + 30 * win} fill={`rgba(232,176,75,${0.25 + 0.3 * win})`} filter="url(#blur12)" /><polygon points={pts} fill={GOLD2} transform={`translate(${sx},${sy}) scale(${star}) translate(${-sx},${-sy})`} /></g>}
      {figIn > 0 && (
        <g opacity={figIn} transform={`translate(${fx},${fy})`}>
          <line x1={0} y1={0} x2={0} y2={-70} stroke={GOLD2} strokeWidth={12} strokeLinecap="round" />
          <circle cx={0} cy={-96} r={24} fill={GOLD2} />
          {win > 0 && <g><line x1={0} y1={-60} x2={-34} y2={-60 - 40 * win} stroke={GOLD2} strokeWidth={9} strokeLinecap="round" /><line x1={0} y1={-60} x2={34} y2={-60 - 40 * win} stroke={GOLD2} strokeWidth={9} strokeLinecap="round" /></g>}
        </g>
      )}
    </g>
  );
};

// ------------------------------------------------------------------ legenda
const GROUPS: [number, number][] = [[0, 7], [8, 8], [9, 16], [17, 23], [24, 29], [30, 37], [38, 40], [41, 46], [47, 51], [52, 57], [58, 64], [65, 68], [69, 76], [77, 84], [85, 90], [91, 97], [98, 104], [105, 113], [114, 119], [120, 125], [126, 135], [136, 140]];
const SHOW: Record<number, string> = { 60: "“não”", 66: "vigésimo,", 136: "Não" };
const KEY = /^(volume|impossível|errado|cérebro|automático|66|dias|currículos|chamar|ligações|sim|dói|nada|repete|decolar|science|melhor|qualquer|momento|repita|vida|bom|planeja|“não”)$/i;
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  let gi = -1;
  GROUPS.forEach(([s], i) => { if (t >= ws(s) - 0.12) gi = i; });
  if (gi < 0) return null;
  const [s, e] = GROUPS[gi];
  const words = Array.from({ length: e - s + 1 }, (_, k) => ({ i: s + k, txt: SHOW[s + k] ?? W[s + k].w })).filter((w) => w.txt);
  const lines: (typeof words)[] = [[]];
  let len = 0;
  for (const w of words) {
    if (len + w.txt.length > 26 && lines[lines.length - 1].length) { lines.push([]); len = 0; }
    lines[lines.length - 1].push(w); len += w.txt.length + 1;
  }
  const gin = er(t, ws(s) - 0.12, ws(s) + 0.1);
  return (
    <div style={{ position: "absolute", top: 320, left: 120, width: 840, textAlign: "center", opacity: gin }}>
      {lines.map((ln, li) => (
        <div key={li} style={{ fontFamily: INTER, fontSize: 54, lineHeight: 1.22, color: WHITE, textShadow: "0 3px 14px rgba(0,0,0,0.7)" }}>
          {ln.map((w) => {
            const on = er(t, W[w.i].s - 0.08, W[w.i].s + 0.06);
            const key = KEY.test(w.txt.replace(/[.,!?]/g, ""));
            return (
              <span key={w.i} style={{ display: "inline-block", marginRight: 14, opacity: 0.12 + 0.88 * on, transform: `translateY(${(1 - on) * 10}px)`, fontWeight: key ? 800 : 600, color: key ? GOLD : WHITE }}>{w.txt}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

// ------------------------------------------------------------------ composição
export const VolumeAbsurdo: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const scenes = [
    <Basquete t={t} />,
    <Cerebro t={t} t0={SC[1][0]} gold={0} />,
    <Academia t={t} />,
    <Curriculos t={t} />,
    <Ligacoes t={t} />,
    <Nao t={t} />,
    <Posts t={t} />,
    <Cientista t={t} />,
    <Escada t={t} />,
    <Cerebro t={t} t0={SC[9][0]} gold={1} strong dashT={ws(136)} />,
  ];
  const warm = Math.max(vis(t, 0), vis(t, 2) * er(t, ws(30), ws(36)), vis(t, 8), vis(t, 9) * 0.8);
  return (
    <AbsoluteFill style={{ background: "#07090f" }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% 55%, rgba(${Math.round(lerp(40, 70, warm))},${Math.round(lerp(52, 52, warm))},${Math.round(lerp(84, 30, warm))},0.9) 0%, rgba(7,9,15,1) 70%)` }} />
      {/* névoa */}
      <AbsoluteFill style={{ opacity: 0.5 }}>
        <svg width={1080} height={1920}>
          <defs><filter id="fog" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={70} /></filter></defs>
          {Array.from({ length: 7 }, (_, i) => <circle key={i} cx={(rnd(i) * 1080 + t * (8 + i * 3)) % 1300 - 110} cy={300 + rnd(i + 20) * 1400} r={180 + rnd(i + 5) * 160} fill="rgba(140,150,180,0.10)" filter="url(#fog)" />)}
        </svg>
      </AbsoluteFill>
      <AbsoluteFill>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920">
          <defs>
            <filter id="blur12" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={12} /></filter>
            <linearGradient id="goldCol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={GOLD2} /><stop offset="1" stopColor="#8a5f1c" /></linearGradient>
            <linearGradient id="darkCol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2a3146" /><stop offset="1" stopColor="#131722" /></linearGradient>
          </defs>
          {scenes.map((s, i) => {
            const v = vis(t, i);
            if (v <= 0.001) return null;
            const [a] = SC[i];
            const zin = i === 0 ? 1 : er(t, a - XF / 2, a + 0.4);
            const sc = 0.94 + 0.06 * zin;
            return <g key={i} opacity={v} transform={`translate(540,1000) scale(${sc}) translate(-540,-1000)`}>{s}</g>;
          })}
        </svg>
      </AbsoluteFill>
      <Legenda t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 236, left: 500, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#07090f" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
