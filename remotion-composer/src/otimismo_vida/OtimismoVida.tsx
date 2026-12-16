import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// Plano explicado — "Otimismo": narração Voz 2, uma cena ilustrada por frase (escuro e dourado), legenda em cima.
export const FPS = 30;
const D = "otimismo_vida";
const INTER = "InterOV";
const GOLD = "#e8b04b";
const GOLD2 = "#ffd27a";
const WHITE = "#f4f1ea";
const MUTED = "#8b93a7";
const CARD = "rgba(22,26,38,0.92)";
const LINE = "rgba(255,255,255,0.10)";
const BG = "#07090f";

const W: { w: string; s: number; e: number }[] = (PAL as any).words;
const ws = (i: number) => W[i].s;
const CARD_T = W[W.length - 1].e + 0.9;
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
const star = (x: number, y: number, r: number) => Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + (k * Math.PI) / 5; const rr = k % 2 ? r * 0.45 : r; return `${x + Math.cos(a) * rr},${y + Math.sin(a) * rr}`; }).join(" ");

// ------------------------------------------------------------------ cenas (índices das palavras)
const SC = [
  [0, ws(19)], // ampulheta cinza
  [ws(19), ws(32)], // coração
  [ws(32), ws(73)], // óculos no campo
  [ws(73), ws(79)], // superpoder
  [ws(79), ws(95)], // ícones
  [ws(95), ws(110)], // estudo 70 mil
  [ws(110), ws(129)], // mundo
  [ws(129), CARD_T + 0.2], // ampulheta dourada + críticas
];
const XF = 0.3;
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

// ------------------------------------------------------------------ ampulheta
// k = quanto de areia já caiu (0..1); gold = areia dourada (0..1)
const Ampulheta: React.FC<{ t: number; k: number; gold: number; cx?: number; cy?: number; s?: number; flow?: number; sparkle?: number }> = ({ t, k, gold, cx = 540, cy = 1000, s = 1, flow = 1, sparkle = 0 }) => {
  const sandTop = gold > 0.5 ? "url(#sandGold)" : "url(#sandGrey)";
  const top = 1 - k;
  // bulbo de cima: y de -330 (topo) a -20 (gargalo); de baixo: 20 a 330
  const bulb = (dir: number) => `M-210,${dir * 330} C-210,${dir * 150} -30,${dir * 70} -14,${dir * 10} L14,${dir * 10} C30,${dir * 70} 210,${dir * 150} 210,${dir * 330} Z`;
  const yTop = -20 - 300 * top; // superfície da areia de cima
  const yBot = 330 - 290 * Math.pow(k, 0.85); // topo do monte de baixo
  return (
    <g transform={`translate(${cx},${cy}) scale(${s})`}>
      <ellipse cx={0} cy={395} rx={300} ry={26} fill="rgba(0,0,0,0.5)" />
      <defs>
        <clipPath id="bTop"><path d={bulb(-1)} /></clipPath>
        <clipPath id="bBot"><path d={bulb(1)} /></clipPath>
      </defs>
      {/* areia de cima */}
      <g clipPath="url(#bTop)">
        {top > 0.01 && <path d={`M-230,${yTop} Q0,${yTop + 30} 230,${yTop} L230,0 L-230,0 Z`} fill={sandTop} />}
        {sparkle > 0 && Array.from({ length: 26 }, (_, i) => {
          const x = (rnd(i) - 0.5) * 300, y = -300 + rnd(i + 7) * 250;
          return <circle key={i} cx={x} cy={y + Math.sin(t * 2 + i) * 10} r={3 + rnd(i + 3) * 4} fill={GOLD2} opacity={sparkle * (0.4 + 0.6 * Math.abs(Math.sin(t * 3 + i)))} />;
        })}
      </g>
      {/* fio de areia */}
      {flow > 0 && top > 0.01 && <rect x={-3} y={-12} width={6} height={yBot + 12} fill={gold > 0.5 ? GOLD : "#a9a9a9"} opacity={0.9 * flow} />}
      {/* areia de baixo */}
      <g clipPath="url(#bBot)">
        <path d={`M-230,335 L-230,330 Q-120,${330 - (330 - yBot) * 0.25} 0,${yBot} Q120,${330 - (330 - yBot) * 0.25} 230,330 L230,335 Z`} fill={gold > 0.5 ? "url(#sandGold)" : "url(#sandGrey)"} />
      </g>
      {/* vidro */}
      {[-1, 1].map((d) => <path key={d} d={bulb(d)} fill="rgba(200,220,255,0.06)" stroke="rgba(230,240,255,0.55)" strokeWidth={4} />)}
      <path d="M-150,-290 C-170,-200 -120,-130 -70,-90" stroke="rgba(255,255,255,0.35)" strokeWidth={10} fill="none" strokeLinecap="round" />
      <path d="M-150,290 C-170,200 -120,130 -70,90" stroke="rgba(255,255,255,0.25)" strokeWidth={8} fill="none" strokeLinecap="round" />
      {/* moldura */}
      {[-1, 1].map((d) => <rect key={d} x={-260} y={d > 0 ? 330 : -360} width={520} height={30} rx={8} fill="url(#wood)" />)}
      {[-1, 1].map((d) => <rect key={d} x={d * 238 - 9} y={-335} width={18} height={670} rx={6} fill="url(#wood)" />)}
    </g>
  );
};

// ------------------------------------------------------------------ 1. ampulheta cinza
const Cena1: React.FC<{ t: number }> = ({ t }) => {
  const k = 0.15 + 0.8 * er(t, 0.2, ws(8) + 0.6);
  const zoom = 1 + 0.12 * er(t, ws(8), ws(8) + 0.8);
  const gold = t > ws(16) ? 1 : 0; // "como se resolve": a areia fica dourada
  const glow = er(t, ws(16), ws(18) + 0.4);
  return (
    <g>
      <circle cx={540} cy={1000} r={420} fill={`rgba(232,176,75,${0.2 * glow})`} filter="url(#blur40)" />
      <Ampulheta t={t} k={gold ? lerp(k, 0.3, glow) : k} gold={gold} s={zoom} flow={1} />
    </g>
  );
};

// ------------------------------------------------------------------ 2. coração
const heartPath = "M0,120 C-40,80 -200,0 -200,-110 C-200,-190 -130,-230 -70,-230 C-30,-230 -8,-205 0,-180 C8,-205 30,-230 70,-230 C130,-230 200,-190 200,-110 C200,0 40,80 0,120 Z";
const Cena2: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(19), stress = ws(23), imun = ws(24), enc = ws(28);
  const rate = lerp(1.6, 4.5, er(t, stress - 0.2, stress + 0.4));
  const beat = Math.pow(Math.abs(Math.sin(t * rate * Math.PI / 2)), 8);
  const dim = er(t, enc, enc + 0.6);
  const crack = er(t, enc + 0.1, enc + 0.5);
  const s = (1 + 0.07 * beat * (1 - dim)) * back(t, a - 0.1, 0.5);
  return (
    <g>
      <circle cx={540} cy={1000} r={380} fill={`rgba(200,40,50,${0.28 * (1 - dim * 0.7) * (0.6 + 0.4 * beat)})`} filter="url(#blur40)" />
      {/* células de defesa em volta: somem quando a imunidade cai */}
      {Array.from({ length: 16 }, (_, i) => {
        const ang = (i / 16) * Math.PI * 2 + t * 0.6;
        const fall = er(t, imun + i * 0.05, imun + 0.5 + i * 0.05);
        const r = 330 + 20 * Math.sin(t * 2 + i) + fall * 200;
        return <circle key={i} cx={540 + Math.cos(ang) * r} cy={1000 + Math.sin(ang) * r * 0.9} r={14} fill="#eef3ff" opacity={(1 - fall) * 0.9} />;
      })}
      <g transform={`translate(540,1040) scale(${s * 1.35})`}>
        <path d={heartPath} fill="url(#heartG)" opacity={1 - 0.45 * dim} />
        <path d="M-120,-170 C-160,-150 -170,-100 -150,-70" stroke="rgba(255,255,255,0.45)" strokeWidth={12} fill="none" strokeLinecap="round" />
        {crack > 0 && <path d="M10,-185 L-25,-120 L25,-70 L-20,-10 L15,50" stroke="#1a0606" strokeWidth={9} fill="none" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - crack} />}
      </g>
      {/* "encurta a sua vida": ampulheta pequena com areia acabando */}
      {dim > 0 && <g opacity={dim}><Ampulheta t={t} k={0.6 + 0.38 * er(t, enc, enc + 1.2)} gold={0} cx={860} cy={1330} s={0.32} /></g>}
    </g>
  );
};

// ------------------------------------------------------------------ campo ao entardecer
const Campo: React.FC<{ t: number; warm: number }> = ({ t, warm }) => (
  <g>
    <rect x={-100} y={-100} width={1280} height={2120} fill="url(#sky)" />
    <circle cx={540} cy={1170} r={lerp(120, 170, warm)} fill={GOLD2} opacity={0.5 + 0.4 * warm} filter="url(#blur20)" />
    {[0, 1, 2, 3, 4].map((i) => {
      const x = ((i * 260 + t * 14) % 1400) - 200, y = 560 + (i % 3) * 70;
      return <g key={i} opacity={0.35}><ellipse cx={x} cy={y} rx={120} ry={34} fill="#3a3550" /><ellipse cx={x + 60} cy={y - 18} rx={70} ry={30} fill="#3a3550" /></g>;
    })}
    <path d="M0,1250 C220,1150 420,1210 600,1180 C780,1150 920,1200 1080,1160 L1080,2020 L0,2020 Z" fill="#1d1810" />
    <path d="M0,1330 C260,1260 520,1330 760,1290 C900,1270 1000,1290 1080,1280 L1080,2020 L0,2020 Z" fill="#120f0a" />
    <path d="M0,1250 C220,1150 420,1210 600,1180 C780,1150 920,1200 1080,1160" stroke={`rgba(232,176,75,${0.35 + 0.4 * warm})`} strokeWidth={3} fill="none" />
    {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={rnd(i) * 1080} cy={1260 + rnd(i + 40) * 330} r={2 + rnd(i + 80) * 3} fill={GOLD2} opacity={(0.25 + 0.5 * warm) * (0.5 + 0.5 * Math.sin(t * 2 + i))} />)}
  </g>
);
const Trofeu: React.FC<{ x: number; y: number; s: number; shine?: number }> = ({ x, y, s, shine = 0 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`}>
    {shine > 0 && <circle cx={0} cy={-120} r={230} fill={`rgba(255,210,122,${0.35 * shine})`} filter="url(#blur40)" />}
    <path d="M-130,-250 L130,-250 C130,-110 70,-40 0,-30 C-70,-40 -130,-110 -130,-250 Z" fill="url(#goldG)" />
    <path d="M-130,-220 C-210,-220 -210,-110 -110,-100 M130,-220 C210,-220 210,-110 110,-100" stroke="url(#goldG)" strokeWidth={20} fill="none" />
    <rect x={-18} y={-34} width={36} height={80} fill="url(#goldG)" />
    <rect x={-80} y={40} width={160} height={30} rx={6} fill="url(#goldG)" />
    <rect x={-110} y={66} width={220} height={42} rx={8} fill="#3a2a14" />
    <path d="M-80,-235 C-85,-170 -60,-110 -30,-80" stroke="rgba(255,255,255,0.5)" strokeWidth={10} fill="none" strokeLinecap="round" />
  </g>
);

// ------------------------------------------------------------------ 3. óculos
const LENS = [[310, 960], [770, 960]] as const;
const lensPath = (cx: number, cy: number) => `M${cx - 190},${cy - 130} h380 a40,40 0 0 1 40,40 v170 a70,70 0 0 1 -70,70 h-300 a70,70 0 0 1 -70,-70 v-170 a40,40 0 0 1 40,-40 Z`;
const Cena3: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(32), fr = ws(40), certo = ws(52), def = ws(60), cego = ws(63);
  const on = back(t, a, 0.5);
  const grey = er(t, fr - 0.2, fr + 0.4);
  const troph = back(t, certo, 0.6);
  const crack = er(t, def, def + 0.4);
  const blind = er(t, cego, cego + 0.6);
  return (
    <g>
      <Campo t={t} warm={0.4} />
      {troph > 0 && <Trofeu x={540} y={1170} s={1.0 * troph} />}
      <g transform={`translate(0,${(1 - on) * -500})`}>
        <defs>
          {LENS.map(([cx, cy], i) => <clipPath key={i} id={`lens${i}`}><path d={lensPath(cx, cy)} /></clipPath>)}
        </defs>
        {LENS.map(([cx, cy], i) => (
          <g key={i} clipPath={`url(#lens${i})`}>
            <rect x={cx - 240} y={cy - 160} width={480} height={330} fill={`rgba(90,95,110,${0.55 * grey})`} />
            {/* nuvem e chuva dentro da lente */}
            {grey > 0 && Array.from({ length: 5 }, (_, k) => <ellipse key={k} cx={cx - 140 + k * 70} cy={cy - 80 + (k % 2) * 20} rx={70} ry={38} fill={`rgba(60,64,78,${0.9 * grey})`} />)}
            {grey > 0 && Array.from({ length: 22 }, (_, k) => { const x = cx - 200 + rnd(k + i * 50) * 400, y = cy - 40 + ((t * 420 + rnd(k + 9) * 300) % 230); return <line key={k} x1={x} y1={y} x2={x - 6} y2={y + 22} stroke="rgba(190,200,220,0.6)" strokeWidth={3} opacity={grey} />; })}
            {crack > 0 && i === 1 && <path d={`M${cx - 20},${cy - 120} l40,60 l-50,40 l50,50 l-40,60`} stroke="#ff4b4b" strokeWidth={10} fill="none" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - crack} filter="url(#glowR)" />}
            <rect x={cx - 240} y={cy - 160} width={480} height={330} fill={`rgba(5,5,8,${0.96 * blind})`} />
            <path d={`M${cx - 150},${cy - 100} l60,-10`} stroke="rgba(255,255,255,0.35)" strokeWidth={10} strokeLinecap="round" />
          </g>
        ))}
        {LENS.map(([cx, cy], i) => <path key={i} d={lensPath(cx, cy)} fill="none" stroke="#0c0d11" strokeWidth={30} />)}
        <path d="M500,930 Q540,895 580,930" stroke="#0c0d11" strokeWidth={26} fill="none" />
        <rect x={40} y={900} width={70} height={22} rx={10} fill="#0c0d11" />
        <rect x={970} y={900} width={70} height={22} rx={10} fill="#0c0d11" />
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ 4. superpoder
const Cena4: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(73), sp = ws(78);
  const off = er(t, a - 0.1, a + 0.6);
  const shine = er(t, ws(75), sp + 0.3);
  return (
    <g>
      <Campo t={t} warm={0.4 + 0.6 * shine} />
      <g transform={`translate(540,1170) scale(${1 + 0.25 * shine}) translate(-540,-1170)`}><Trofeu x={540} y={1170} s={1} shine={shine} /></g>
      {/* óculos escuros saindo */}
      <g opacity={1 - off} transform={`translate(0,${-off * 700}) rotate(${off * -8},540,960)`}>
        {LENS.map(([cx, cy], i) => <path key={i} d={lensPath(cx, cy)} fill="#050508" stroke="#0c0d11" strokeWidth={30} />)}
        <path d="M500,930 Q540,895 580,930" stroke="#0c0d11" strokeWidth={26} fill="none" />
      </g>
      {/* luzes douradas subindo */}
      {Array.from({ length: 26 }, (_, i) => {
        const t0 = a + 0.2 + rnd(i) * 1.2;
        if (t < t0) return null;
        const u = (t - t0) / 3;
        const x = 120 + rnd(i + 5) * 840 + Math.sin(t * 2 + i) * 20, y = 1500 - u * 1100;
        return (
          <g key={i} opacity={clamp01(1.2 - u)}>
            <line x1={x} y1={y + 46} x2={x + Math.sin(t * 3 + i) * 8} y2={y + 110} stroke="rgba(255,220,150,0.5)" strokeWidth={2} />
            <ellipse cx={x} cy={y} rx={30} ry={38} fill={i % 3 === 0 ? GOLD2 : i % 3 === 1 ? GOLD : "#f3c46a"} />
            <ellipse cx={x - 9} cy={y - 12} rx={7} ry={11} fill="rgba(255,255,255,0.5)" />
          </g>
        );
      })}
    </g>
  );
};

// ------------------------------------------------------------------ 5. ícones
const Icone: React.FC<{ x: number; y: number; p: number; kind: number; t: number; label: string }> = ({ x, y, p, kind, t, label }) => {
  if (p <= 0) return null;
  const fl = 1 + 0.06 * Math.sin(t * 9);
  return (
    <g transform={`translate(${x},${y}) scale(${p})`}>
      <circle r={150} fill="rgba(232,176,75,0.18)" filter="url(#blur20)" />
      {kind === 0 && <g><path d="M0,-110 L95,-75 C95,10 60,75 0,110 C-60,75 -95,10 -95,-75 Z" fill="url(#goldG)" /><path d="M-40,0 l30,32 l55,-62" stroke="#2a1d06" strokeWidth={16} fill="none" strokeLinecap="round" strokeLinejoin="round" /></g>}
      {kind === 1 && <g transform={`scale(1,${fl})`}><path d="M0,110 C-70,110 -95,60 -85,10 C-75,-40 -30,-50 -20,-110 C30,-70 20,-30 40,-40 C60,-60 55,-80 50,-90 C100,-40 95,40 70,80 C55,100 30,110 0,110 Z" fill="url(#fire)" /><path d="M0,105 C-35,105 -45,75 -40,50 C-30,20 0,10 5,-20 C30,10 45,40 40,70 C35,95 20,105 0,105 Z" fill={GOLD2} /></g>}
      {kind === 2 && <g><circle cy={-30} r={78} fill={GOLD2} /><circle cy={-30} r={100} fill="rgba(255,210,122,0.35)" /><rect x={-36} y={45} width={72} height={20} rx={6} fill="#9aa0ad" /><rect x={-30} y={68} width={60} height={18} rx={6} fill="#7c818c" /><path d="M-20,-10 q20,-40 40,0" stroke="#a5741f" strokeWidth={6} fill="none" /></g>}
      {kind === 3 && <g transform={`translate(0,${-12 * Math.abs(Math.sin(t * 4))})`}><path d="M0,-115 L95,-10 L40,-10 L40,105 L-40,105 L-40,-10 L-95,-10 Z" fill="url(#goldG)" /></g>}
      <text y={175} fill={WHITE} fontFamily={INTER} fontWeight={800} fontSize={34} textAnchor="middle">{label}</text>
    </g>
  );
};
const Cena5: React.FC<{ t: number }> = ({ t }) => (
  <g>
    <Icone x={320} y={830} p={back(t, ws(83) - 0.15)} kind={0} t={t} label="imunidade" />
    <Icone x={760} y={830} p={back(t, ws(85) - 0.15)} kind={1} t={t} label="motivação" />
    <Icone x={320} y={1250} p={back(t, ws(87) - 0.15)} kind={2} t={t} label="criatividade" />
    <Icone x={760} y={1250} p={back(t, ws(92) - 0.15)} kind={3} t={t} label="levantar" />
  </g>
);

// ------------------------------------------------------------------ 6. estudo
const Cena6: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(95), n70 = ws(98), bars = ws(101), p15 = ws(106);
  const cnt = Math.round(70000 * er(t, a + 0.3, n70 + 0.6));
  const dots = er(t, a, n70 + 0.4);
  const showBars = er(t, bars - 0.3, bars + 0.1);
  const gb = er(t, bars, p15 + 0.2);
  const plus = back(t, p15, 0.5);
  return (
    <g>
      <g opacity={1 - 0.75 * showBars}>
        {Array.from({ length: 22 * 30 }, (_, i) => {
          const c = i % 22, r = Math.floor(i / 22);
          const x = 60 + c * 45, y = 520 + r * 45;
          const on = rnd(i) < dots;
          if (!on) return null;
          return <g key={i} opacity={0.55}><circle cx={x} cy={y - 8} r={7} fill="#9fb0d0" /><path d={`M${x - 11},${y + 14} q11,-18 22,0 Z`} fill="#9fb0d0" /></g>;
        })}
      </g>
      <g transform={`translate(540,${lerp(980, 720, showBars)})`}>
        <rect x={-290} y={-80} width={580} height={160} rx={30} fill={CARD} stroke={LINE} strokeWidth={2} />
        <text x={-20} y={30} fill={WHITE} fontFamily={INTER} fontWeight={800} fontSize={92} textAnchor="end">{cnt.toLocaleString("pt-BR")}</text>
        <text x={0} y={26} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={40}>pessoas</text>
      </g>
      {showBars > 0 && (
        <g opacity={showBars}>
          <rect x={140} y={880} width={800} height={460} rx={26} fill={CARD} stroke={LINE} strokeWidth={2} />
          <text x={180} y={960} fill={MUTED} fontFamily={INTER} fontWeight={800} fontSize={30}>Os mais pessimistas</text>
          <rect x={180} y={985} width={720} height={60} rx={30} fill="rgba(255,255,255,0.06)" />
          <rect x={180} y={985} width={lerp(60, 560, gb)} height={60} rx={30} fill="#7d8494" />
          <text x={180} y={1130} fill={GOLD} fontFamily={INTER} fontWeight={800} fontSize={30}>Os mais otimistas</text>
          <rect x={180} y={1155} width={720} height={60} rx={30} fill="rgba(255,255,255,0.06)" />
          <rect x={180} y={1155} width={lerp(60, 560, gb) + 140 * plus} height={60} rx={30} fill="url(#goldH)" />
          {plus > 0 && <text x={900} y={1300} fill={GOLD2} fontFamily={INTER} fontWeight={800} fontSize={72 * Math.max(0.01, plus)} textAnchor="end">+15%</text>}
        </g>
      )}
    </g>
  );
};

// ------------------------------------------------------------------ 7. mundo
const CITIES = Array.from({ length: 90 }, (_, i) => { const a = rnd(i) * Math.PI * 2, r = Math.sqrt(rnd(i + 30)) * 300; return [Math.cos(a) * r, Math.sin(a) * r * 0.95] as [number, number]; });
const Cena7: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(110), mundo = ws(117), alg = ws(123), mel = ws(128);
  const rot = (t - a) * 14;
  const lit = er(t, alg, mel + 0.6);
  const origin: [number, number] = [90, -60];
  return (
    <g transform="translate(540,1000)">
      <circle r={380} fill="rgba(90,140,255,0.12)" filter="url(#blur40)" />
      <defs><clipPath id="globe"><circle r={340} /></clipPath></defs>
      <circle r={340} fill="url(#ocean)" />
      <g clipPath="url(#globe)">
        {Array.from({ length: 7 }, (_, i) => {
          const x = ((i * 190 + rot * 4) % 1330) - 665;
          return <path key={i} d={`M${x},${-200 + (i % 3) * 120} c60,-50 140,-30 170,20 c30,50 -10,120 -80,130 c-70,10 -130,-40 -110,-90 Z`} fill="#24324a" opacity={0.95} />;
        })}
        <circle r={340} fill="url(#nightSide)" />
        {CITIES.map(([x, y], i) => {
          const d = Math.hypot(x - origin[0], y - origin[1]);
          const on = clamp01(lit * 500 / 1 - d) > 0 ? 1 : 0;
          return <circle key={i} cx={x} cy={y} r={3 + rnd(i) * 3} fill={GOLD2} opacity={on * (0.6 + 0.4 * Math.sin(t * 4 + i))} />;
        })}
        {lit > 0 && CITIES.filter(([x, y]) => Math.hypot(x - origin[0], y - origin[1]) < lit * 500).slice(0, 30).map(([x, y], i) => <line key={i} x1={origin[0]} y1={origin[1]} x2={x} y2={y} stroke={GOLD} strokeWidth={1.5} opacity={0.35} />)}
      </g>
      <circle r={340} fill="none" stroke="rgba(150,190,255,0.5)" strokeWidth={4} />
      {t > alg - 0.1 && <g><circle cx={origin[0]} cy={origin[1]} r={50 + 10 * Math.sin(t * 6)} fill="rgba(255,210,122,0.5)" filter="url(#blur20)" /><circle cx={origin[0]} cy={origin[1]} r={12} fill="#fff6dc" /></g>}
      <text y={440} fill={GOLD} fontFamily={INTER} fontWeight={800} fontSize={30} letterSpacing={4} textAnchor="middle" opacity={er(t, mundo, mundo + 0.4)}>O OTIMISMO MOVE O MUNDO</text>
    </g>
  );
};

// ------------------------------------------------------------------ 8. ampulheta dourada + críticas
const Balao: React.FC<{ x: number; y: number; txt: string; p: number; pop: number; self?: boolean }> = ({ x, y, txt, p, pop, self }) => {
  if (p <= 0 || pop >= 1) return null;
  const w = txt.length * 22 + 60;
  return (
    <g transform={`translate(${x},${y}) scale(${p * (1 + pop * 0.4)})`} opacity={1 - pop}>
      <rect x={-w / 2} y={-42} width={w} height={84} rx={24} fill={self ? "#3a2c12" : "#232836"} stroke={self ? GOLD : "rgba(255,255,255,0.15)"} strokeWidth={3} />
      <path d="M-20,40 l14,26 l16,-26 Z" fill={self ? "#3a2c12" : "#232836"} />
      <text y={14} fill={WHITE} fontFamily={INTER} fontWeight={800} fontSize={38} textAnchor="middle">{txt}</text>
    </g>
  );
};
const Cena8: React.FC<{ t: number }> = ({ t }) => {
  const a = ws(129), acr = ws(139), mel = ws(142), vai = ws(147), crit = ws(153), duv = ws(155), nao = ws(158), voce = ws(160), vale = ws(163);
  const k = 0.2 + 0.5 * er(t, a, CARD_T);
  const sparkle = er(t, acr, mel + 0.4);
  const crit0 = er(t, vai, vai + 0.5) * (1 - er(t, vale - 0.1, vale + 0.3));
  const rays = er(t, vale - 0.1, vale + 0.5);
  const pop = (i: number) => er(t, vale + i * 0.08, vale + 0.3 + i * 0.08);
  return (
    <g>
      <circle cx={540} cy={1000} r={460} fill={`rgba(232,176,75,${0.18 + 0.2 * sparkle + 0.2 * rays})`} filter="url(#blur40)" />
      {rays > 0 && Array.from({ length: 28 }, (_, i) => {
        const ang = (i / 28) * Math.PI * 2 + t * 0.2;
        return <line key={i} x1={540} y1={1000} x2={540 + Math.cos(ang) * 1100} y2={1000 + Math.sin(ang) * 1100} stroke={GOLD} strokeWidth={i % 2 ? 6 : 14} opacity={0.25 * rays} />;
      })}
      <g opacity={1 - 0.3 * crit0}><Ampulheta t={t} k={k} gold={1} sparkle={sparkle} /></g>
      <Balao x={250} y={700} txt="Você?" p={back(t, ws(151) - 0.1)} pop={pop(0)} />
      <Balao x={600} y={820} txt="Isso não vai dar certo" p={back(t, crit - 0.1)} pop={pop(1)} />
      <Balao x={360} y={1260} txt="Nem tenta" p={back(t, duv - 0.1)} pop={pop(2)} />
      <Balao x={700} y={1120} txt="Eu não consigo" p={back(t, voce - 0.1)} pop={pop(3)} self />
    </g>
  );
};

// ------------------------------------------------------------------ legenda
const SHOW: Record<number, string> = { 106: "15%", 107: "" };
const KEY = /^(pessimista|anos|vida|literalmente|ciência|resolve|estresse|imunidade|encurta|cérebro|fracasso|bom|pior|certo|defeito|cego|otimismo|superpoder|motivação|criatividade|levantar|70|mil|otimistas|15%|mundo|avanço|melhor|otimista|merece|vir|criticar|duvidar|deles|vale|demais)$/i;
const GROUPS: [number, number][] = (() => {
  const g: [number, number][] = [];
  let s = 0, n = 0;
  for (let i = 0; i < W.length; i++) {
    n++;
    const w = W[i].w;
    if (/[.?!]$/.test(w) || (/,$/.test(w) && n >= 3) || n >= 7 || i === W.length - 1) { g.push([s, i]); s = i + 1; n = 0; }
  }
  return g;
})();
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  let gi = -1;
  GROUPS.forEach(([s], i) => { if (t >= ws(s) - 0.12) gi = i; });
  if (gi < 0 || t > CARD_T - 0.1) return null;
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
        <div key={li} style={{ fontFamily: INTER, fontSize: 54, lineHeight: 1.22, color: WHITE, textShadow: "0 3px 14px rgba(0,0,0,0.8)" }}>
          {ln.map((w) => {
            const on = er(t, W[w.i].s - 0.08, W[w.i].s + 0.06);
            const key = KEY.test(w.txt.replace(/[.,!?]/g, ""));
            return <span key={w.i} style={{ display: "inline-block", marginRight: 14, opacity: 0.12 + 0.88 * on, transform: `translateY(${(1 - on) * 10}px)`, fontWeight: key ? 800 : 600, color: key ? GOLD : WHITE }}>{w.txt}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

// ------------------------------------------------------------------ composição
export const OtimismoVida: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const scenes = [<Cena1 t={t} />, <Cena2 t={t} />, <Cena3 t={t} />, <Cena4 t={t} />, <Cena5 t={t} />, <Cena6 t={t} />, <Cena7 t={t} />, <Cena8 t={t} />];
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 55%, rgba(40,44,64,0.9) 0%, rgba(7,9,15,1) 70%)" }} />
      <AbsoluteFill>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920">
          <defs>
            <filter id="blur20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={20} /></filter>
            <filter id="blur40" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={50} /></filter>
            <filter id="glowR" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={4} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <linearGradient id="sandGrey" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9c9c9" /><stop offset="1" stopColor="#7f7f7f" /></linearGradient>
            <linearGradient id="sandGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={GOLD2} /><stop offset="1" stopColor="#b07a25" /></linearGradient>
            <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7a5230" /><stop offset="1" stopColor="#3e2814" /></linearGradient>
            <radialGradient id="heartG" cx="35%" cy="30%" r="80%"><stop offset="0" stopColor="#ff7a7a" /><stop offset="0.5" stopColor="#d6283a" /><stop offset="1" stopColor="#6e0d18" /></radialGradient>
            <linearGradient id="goldG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff0c2" /><stop offset="0.4" stopColor={GOLD2} /><stop offset="1" stopColor="#a8701d" /></linearGradient>
            <linearGradient id="goldH" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#b07a25" /><stop offset="1" stopColor={GOLD2} /></linearGradient>
            <linearGradient id="fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#ff8a1a" /><stop offset="1" stopColor="#ffcf4a" /></linearGradient>
            <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#07090f" /><stop offset="0.3" stopColor="#141426" /><stop offset="0.5" stopColor="#3a2a3a" /><stop offset="0.6" stopColor="#a8682a" /><stop offset="0.66" stopColor="#e8a24b" /></linearGradient>
            <radialGradient id="ocean" cx="40%" cy="35%" r="75%"><stop offset="0" stopColor="#2b5aa8" /><stop offset="1" stopColor="#0b1a3a" /></radialGradient>
            <linearGradient id="nightSide" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="rgba(0,0,0,0)" /><stop offset="0.45" stopColor="rgba(3,5,12,0.2)" /><stop offset="0.7" stopColor="rgba(3,5,12,0.85)" /></linearGradient>
          </defs>
          {scenes.map((s, i) => {
            const v = vis(t, i);
            if (v <= 0.001) return null;
            const [a] = SC[i];
            const zin = i === 0 ? 1 : er(t, a - XF / 2, a + 0.4);
            const sc = 0.95 + 0.05 * zin;
            return <g key={i} opacity={v} transform={`translate(540,1000) scale(${sc}) translate(-540,-1000)`}>{s}</g>;
          })}
        </svg>
      </AbsoluteFill>
      {/* faixa escura em cima para a legenda ler bem sobre o céu */}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(7,9,15,0.85) 0%, rgba(7,9,15,0.5) 22%, rgba(7,9,15,0) 32%)" }} />
      <Legenda t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 236, left: 500, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
