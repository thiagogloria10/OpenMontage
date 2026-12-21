import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// Plano explicado — "1% por dia": linhas de luz no preto (branco + dourado), perspectiva leve,
// narração Voz 2 frase a frase, legenda palavra a palavra embaixo, águia em cima, cartão final.
export const FPS = 30;
const D = "um_por_cento";
const INTER = "InterUpc";
const GOLD = "#e8b04b";
const GOLD2 = "#ffd27a";
const WHITE = "#f4f1ea";
const MUTED = "#6f7586";
const RED = "#ff5a5f";
const BG = "#050507";

const W: { w: string; s: number; e: number }[] = (PAL as any).words;
const ws = (i: number) => W[i].s;
const we = (i: number) => W[i].e;
const CARD_T = W[W.length - 1].e + 1.6;
export const TOTAL = CARD_T + CARTAO_DUR;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const lin = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
const pop = (t: number, a: number, d = 0.35) => {
  const x = clamp01((t - a) / d); const c1 = 1.70158, c3 = c1 + 1;
  return x <= 0 ? 0 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const br = (v: number, dec = 2) => v.toFixed(dec).replace(".", ",");

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; })
      .then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};

// ------------------------------------------------------------------ cenas (início de cada uma)
const SC = [0, ws(15), ws(20), ws(29), ws(34), ws(48), ws(55), ws(61), ws(67), ws(82), CARD_T + 0.3];
const XF = 0.32;
const vis = (t: number, i: number) => {
  const a = SC[i], b = SC[i + 1];
  const fi = i === 0 ? 1 : er(t, a - XF / 2, a + XF / 2);
  const fo = i === SC.length - 2 ? 1 - er(t, CARD_T - 0.2, CARD_T + 0.2) : 1 - er(t, b - XF / 2, b + XF / 2);
  return Math.min(fi, fo);
};

// ------------------------------------------------------------------ peças
const L = (color = WHITE, w = 4, f = "gw") => ({ stroke: color, strokeWidth: w, fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const, filter: `url(#${f})` });
const T: React.FC<{ x: number; y: number; s: number; c?: string; w?: number; a?: "start" | "middle" | "end"; o?: number; children: React.ReactNode; glow?: boolean }> = ({ x, y, s, c = WHITE, w = 800, a = "middle", o = 1, children, glow = true }) => (
  <text x={x} y={y} fontFamily={INTER} fontWeight={w} fontSize={s} fill={c} textAnchor={a} opacity={o} filter={glow ? "url(#gt)" : undefined}>{children}</text>
);
const Pill: React.FC<{ x: number; y: number; txt: string; c: string; k: number }> = ({ x, y, txt, c, k }) => {
  if (k <= 0) return null;
  const w = txt.length * 17 + 44;
  return (
    <g transform={`translate(${x},${y}) scale(${k})`} opacity={clamp01(k)}>
      <rect x={-w / 2} y={-26} width={w} height={52} rx={26} {...L(c, 3)} />
      <T x={0} y={10} s={28} c={c}>{txt}</T>
    </g>
  );
};
// cubo em arame (projeção oblíqua)
const Cube: React.FC<{ x: number; y: number; s: number; c?: string; o?: number; spin?: number }> = ({ x, y, s, c = WHITE, o = 1, spin = 0 }) => {
  const d = s * 0.38, a = 0.55 + spin;
  const dx = d * Math.cos(a), dy = -d * Math.sin(a);
  const F = [[-s / 2, -s / 2], [s / 2, -s / 2], [s / 2, s / 2], [-s / 2, s / 2]];
  const B = F.map(([u, v]) => [u + dx, v + dy]);
  const p = (q: number[][]) => q.map(([u, v]) => `${x + u},${y + v}`).join(" ");
  return (
    <g opacity={o}>
      <polygon points={p(B)} {...L(c, 2.5)} opacity={0.55} />
      {F.map((f, i) => <line key={i} x1={x + f[0]} y1={y + f[1]} x2={x + B[i][0]} y2={y + B[i][1]} {...L(c, 2.5)} opacity={0.75} />)}
      <polygon points={p(F)} {...L(c, 3.5)} />
    </g>
  );
};
// boneco de linha
const Stick: React.FC<{ x: number; y: number; s?: number; ph?: number; walk?: number; dir?: number; c?: string; o?: number; arms?: number; sad?: number }> = ({ x, y, s = 1, ph = 0, walk = 0, dir = 1, c = GOLD2, o = 1, arms = 0, sad = 0 }) => {
  const sw = Math.sin(ph) * 0.55 * walk;
  const leg = 46, hip = -48, sh = -96;
  const lg = (a: number) => [Math.sin(a) * leg, hip + Math.cos(a) * leg];
  const [l1x, l1y] = lg(sw), [l2x, l2y] = lg(-sw);
  const armA = (k: number) => [Math.sin(-sw * 0.8 * k + arms * 2.4 * k) * 40, sh + 6 + Math.cos(-sw * 0.8 * k + arms * 2.4 * k) * 40];
  const [a1x, a1y] = armA(1), [a2x, a2y] = armA(-1);
  const bob = Math.abs(Math.sin(ph)) * 3 * walk;
  return (
    <g transform={`translate(${x},${y - bob}) scale(${s * dir},${s})`} opacity={o}>
      <line x1={0} y1={hip} x2={l1x} y2={l1y + 0} {...L(c, 4.5, "gg")} />
      <line x1={0} y1={hip} x2={l2x} y2={l2y + 0} {...L(c, 4.5, "gg")} />
      <line x1={0} y1={hip} x2={sad * 6} y2={sh} {...L(c, 4.5, "gg")} />
      <line x1={sad * 6} y1={sh + 6} x2={a1x} y2={a1y} {...L(c, 4.5, "gg")} />
      <line x1={sad * 6} y1={sh + 6} x2={a2x} y2={a2y} {...L(c, 4.5, "gg")} />
      <circle cx={sad * 9} cy={sh - 22 + sad * 4} r={18} {...L(c, 4.5, "gg")} />
    </g>
  );
};
const Bubble: React.FC<{ x: number; y: number; txt: string; k: number; c?: string }> = ({ x, y, txt, k, c = WHITE }) => {
  if (k <= 0) return null;
  const w = txt.length * 19 + 46;
  return (
    <g transform={`translate(${x},${y}) scale(${k})`}>
      <path d={`M${-w / 2},-56 h${w} a14,14 0 0 1 14,14 v34 a14,14 0 0 1 -14,14 h${-w / 2 + 16} l-16,18 l-4,-18 h${-w / 2 + 4} a14,14 0 0 1 -14,-14 v-34 a14,14 0 0 1 14,-14 Z`} {...L(c, 3)} />
      <T x={0} y={-14} s={30} c={c}>{txt}</T>
    </g>
  );
};

// ------------------------------------------------------------------ 1. a curva do +1%
const G = { x0: 170, y0: 1130, w: 740, h: 690 };
const UPMAX = Math.pow(1.01, 365);
const upY = (d: number) => G.y0 - G.h * (Math.pow(1.01, d) - 1) / (UPMAX - 1);
const dnY = (d: number) => G.y0 - G.h * Math.pow(0.99, d);
const dX = (d: number) => G.x0 + (G.w * d) / 365;
const path = (f: (d: number) => number, d1: number, d0 = 0) => {
  let s = ""; const n = Math.max(2, Math.round((d1 - d0) / 2));
  for (let i = 0; i <= n; i++) { const d = d0 + ((d1 - d0) * i) / n; s += `${i ? "L" : "M"}${dX(d).toFixed(1)},${f(d).toFixed(1)} `; }
  return s;
};
const Eixos: React.FC<{ k: number }> = ({ k }) => (
  <g opacity={k}>
    {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1={G.x0} y1={G.y0 - G.h * f} x2={G.x0 + G.w} y2={G.y0 - G.h * f} stroke={WHITE} strokeWidth={1} opacity={0.08} />)}
    <line x1={G.x0} y1={G.y0} x2={G.x0} y2={G.y0 - G.h - 30} {...L(WHITE, 3)} opacity={0.8} />
    <line x1={G.x0} y1={G.y0} x2={G.x0 + G.w + 20} y2={G.y0} {...L(WHITE, 3)} opacity={0.8} />
    <T x={G.x0} y={G.y0 + 48} s={26} c={MUTED} w={600} glow={false}>dia 0</T>
    <T x={G.x0 + G.w} y={G.y0 + 48} s={26} c={MUTED} w={600} glow={false}>dia 365</T>
  </g>
);
const Cena1: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, ws(2) - 0.1, we(14) - 0.1);
  const d = 365 * Math.pow(k, 1.0);
  const v = Math.pow(1.01, d);
  const end = er(t, ws(12) - 0.1, ws(12) + 0.3);
  return (
    <g>
      <Eixos k={er(t, 0, 0.5)} />
      <Pill x={780} y={300} txt="+1% por dia" c={GOLD2} k={pop(t, ws(4))} />
      {d > 0.5 && <path d={path(upY, d)} {...L(GOLD, 6, "gg")} />}
      <circle cx={dX(d)} cy={upY(d)} r={11 + 6 * end * Math.sin(t * 8) ** 2} fill={GOLD2} filter="url(#gg)" />
      <T x={250} y={360} s={110} c={v > 30 ? GOLD2 : WHITE} a="start">{Math.floor(v)}x</T>
      <T x={252} y={410} s={30} c={MUTED} a="start" w={600} glow={false}>melhor que no dia 0</T>
    </g>
  );
};

// ------------------------------------------------------------------ 2. não é motivação, é conta
const Cena2: React.FC<{ t: number }> = ({ t }) => {
  const a = pop(t, SC[1] + 0.05);
  const fl = 1 + 0.05 * Math.sin(t * 9) + 0.03 * Math.sin(t * 15);
  const sh = er(t, ws(18) - 0.15, ws(18) + 0.3);
  const strike = er(t, ws(17) + 0.2, ws(17) + 0.55);
  const eq = er(t, ws(19) - 0.1, ws(19) + 0.5);
  const flame = "M0,-150 C40,-90 95,-40 95,25 C95,85 52,120 0,120 C-52,120 -95,85 -95,25 C-95,-40 -40,-90 0,-150 Z M0,-30 C20,0 42,25 42,55 C42,85 22,100 0,100 C-22,100 -42,85 -42,55 C-42,25 -20,0 0,-30 Z";
  return (
    <g>
      <g transform={`translate(540,${lerp(640, 560, sh)}) scale(${a * lerp(1, 0.55, sh)},${a * lerp(1, 0.55, sh) * fl})`} opacity={lerp(1, 0.35, sh)}>
        <path d={flame} {...L(WHITE, 4)} />
      </g>
      <g opacity={a * lerp(1, 0.5, sh)}>
        <T x={540} y={lerp(830, 690, sh)} s={44} c={WHITE} w={600}>motivação</T>
        {strike > 0.01 && <line x1={400} y1={lerp(815, 675, sh)} x2={400 + 280 * strike} y2={lerp(815, 675, sh)} {...L(RED, 5, "gr")} />}
      </g>
      <g opacity={eq} transform={`translate(0,${(1 - eq) * 30})`}>
        <T x={540} y={900} s={54} c={GOLD2}>1,01 × 1,01 × 1,01 × …</T>
        <T x={540} y={975} s={34} c={MUTED} w={600} glow={false}>é só multiplicar</T>
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ 3. 1,01 elevado a 365
const Cena3: React.FC<{ t: number }> = ({ t }) => {
  const k = Math.pow(er(t, ws(20) + 0.1, ws(28) - 0.05), 1.15);
  const d = Math.round(365 * k);
  const v = Math.pow(1.01, d);
  const fin = d >= 365;
  const pulse = fin ? 1 + 0.06 * Math.sin(clamp01((t - ws(28)) / 0.4) * Math.PI) : 1;
  const fr = er(t, SC[2], SC[2] + 0.45);
  const N = 365, C = 19, S = 32, X0 = 540 - (C - 1) * S / 2, Y0 = 620;
  return (
    <g>
      <g transform={`translate(540,450) scale(${pulse})`}>
        <T x={0} y={0} s={120} c={fin ? GOLD2 : WHITE}>{fin ? "37,8" : br(v)}</T>
      </g>
      <T x={540} y={505} s={30} c={MUTED} w={600} glow={false}>{`dia ${d}`}</T>
      <rect x={X0 - 40} y={Y0 - 40} width={(C - 1) * S + 80} height={(Math.ceil(N / C) - 1) * S + 80} rx={18} {...L(WHITE, 3.5)} opacity={fr} />
      {Array.from({ length: N }, (_, i) => {
        const on = i < d;
        return <circle key={i} cx={X0 + (i % C) * S} cy={Y0 + Math.floor(i / C) * S} r={on ? 5 : 2.2} fill={on ? (fin ? GOLD2 : WHITE) : "#2a2c35"} opacity={fr} />;
      })}
    </g>
  );
};

// ------------------------------------------------------------------ 4. o contrário também vale
const Cena4: React.FC<{ t: number }> = ({ t }) => {
  const m = er(t, ws(31), ws(33) + 0.2);
  const cy = 700;
  const up = (d: number) => cy - 460 * (Math.pow(1.01, d) - 1) / (UPMAX - 1);
  const dn = (d: number) => cy + 460 * (1 - Math.pow(0.99, d)) / (1 - Math.pow(0.99, 365));
  const mix = (d: number) => lerp(up(d), dn(d), m);
  const p = (f: (d: number) => number) => { let s = ""; for (let i = 0; i <= 120; i++) { const d = (365 * i) / 120; s += `${i ? "L" : "M"}${dX(d).toFixed(1)},${f(d).toFixed(1)} `; } return s; };
  const col = m < 0.5 ? GOLD : RED;
  return (
    <g>
      <line x1={G.x0} y1={cy} x2={G.x0 + G.w} y2={cy} stroke={WHITE} strokeWidth={2} opacity={0.2} strokeDasharray="8 10" />
      <path d={p(up)} {...L(GOLD, 4, "gg")} opacity={0.35 + 0.65 * (1 - m)} />
      <path d={p(mix)} {...L(col, 6, m < 0.5 ? "gg" : "gr")} opacity={0.4 + 0.6 * m} />
      <circle cx={G.x0} cy={cy} r={10} fill={WHITE} filter="url(#gw)" />
      <T x={dX(365) - 10} y={up(365) - 30} s={40} c={GOLD2} a="end" o={1 - m * 0.4}>+1%</T>
      <T x={dX(365) - 10} y={dn(365) + 60} s={40} c={RED} a="end" o={m}>−1%</T>
    </g>
  );
};

// ------------------------------------------------------------------ 5. -1% por dia
const Cena5: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, ws(36), ws(47) + 0.1);
  const d = 365 * k;
  const v = Math.pow(0.99, d);
  const fin = t > ws(47) - 0.05;
  const side = 210 * Math.sqrt(v);
  return (
    <g>
      <Eixos k={er(t, SC[4], SC[4] + 0.4)} />
      <Pill x={300} y={300} txt="−1% por dia" c={RED} k={pop(t, ws(37))} />
      <T x={860} y={380} s={100} c={fin ? RED : WHITE} a="end">{br(v)}</T>
      <path d={path(dnY, Math.max(1, d))} {...L(RED, 6, "gr")} />
      <circle cx={dX(d)} cy={dnY(d)} r={10} fill={RED} filter="url(#gr)" />
      <Cube x={720} y={600} s={side} c={fin ? RED : WHITE} spin={t * 0.15} />
    </g>
  );
};

// ------------------------------------------------------------------ 6. 1% não aparece
const Cena6: React.FC<{ t: number }> = ({ t }) => {
  const a = pop(t, SC[5] + 0.05);
  const mv = er(t, ws(51), ws(53) + 0.2);
  const lx = lerp(330, 750, mv), ly = 560 + Math.sin(mv * Math.PI) * -40;
  const q = er(t, ws(53), ws(54) + 0.2);
  return (
    <g opacity={a}>
      <ellipse cx={540} cy={990} rx={420} ry={40} fill={WHITE} opacity={0.05} filter="url(#gl)" />
      <Cube x={330} y={820} s={230} spin={t * 0.1} />
      <Cube x={750} y={820} s={230 * 1.01} c={WHITE} spin={t * 0.1} />
      <T x={540} y={845} s={80} c={WHITE}>=</T>
      <T x={330} y={1010} s={34} c={MUTED} w={600} glow={false}>hoje</T>
      <T x={750} y={1010} s={34} c={MUTED} w={600} glow={false}>amanhã</T>
      <g transform={`translate(${lx},${ly})`}>
        <circle r={70} {...L(GOLD2, 5, "gg")} />
        <line x1={50} y1={50} x2={95} y2={95} {...L(GOLD2, 8, "gg")} />
        <T x={0} y={12} s={34} c={GOLD2}>+1%</T>
      </g>
      <T x={750} y={460} s={56} c={WHITE} o={q}>?</T>
    </g>
  );
};

// ------------------------------------------------------------------ 7. um treino
const Cena7: React.FC<{ t: number }> = ({ t }) => {
  const a = pop(t, SC[6] + 0.05);
  const r = t * 1.6;
  const lift = Math.sin(clamp01((t - ws(56)) / 0.9) * Math.PI) * 70;
  const disc = (x: number, h: number) => <ellipse cx={x} cy={0} rx={Math.max(4, Math.abs(Math.cos(r)) * h * 0.5)} ry={h} {...L(WHITE, 4)} />;
  const no = er(t, ws(57), ws(57) + 0.3);
  return (
    <g opacity={a}>
      <g transform={`translate(540,${720 - lift})`}>
        <line x1={-210} y1={0} x2={210} y2={0} {...L(WHITE, 6)} />
        {disc(-190, 90)}{disc(-160, 72)}{disc(190, 90)}{disc(160, 72)}
        <line x1={-40} y1={-14} x2={-40} y2={14} {...L(WHITE, 3)} />
        <line x1={40} y1={-14} x2={40} y2={14} {...L(WHITE, 3)} />
      </g>
      <T x={540} y={470} s={44} c={GOLD2}>1 treino</T>
      <g opacity={no} transform={`translate(540,960)`}>
        <T x={0} y={0} s={40} c={WHITE} w={600}>corpo: +0,0%</T>
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ 8. uma página
const Cena8: React.FC<{ t: number }> = ({ t }) => {
  const a = pop(t, SC[7] + 0.05);
  const f = er(t, ws(62) + 0.05, ws(63) + 0.25);
  const sx = Math.cos(f * Math.PI);
  const lines = (x0: number) => Array.from({ length: 7 }, (_, i) => <line key={i} x1={x0 + 30} y1={600 + i * 44} x2={x0 + 200} y2={600 + i * 44} {...L(WHITE, 3)} opacity={0.7} />);
  const no = er(t, ws(64), ws(64) + 0.3);
  return (
    <g opacity={a}>
      <rect x={300} y={560} width={240} height={340} rx={8} {...L(WHITE, 4)} />
      <rect x={540} y={560} width={240} height={340} rx={8} {...L(WHITE, 4)} />
      {lines(300)}{lines(540)}
      <g transform={`translate(540,0) scale(${sx},1)`} opacity={f > 0 && f < 1 ? 1 : 0}>
        <rect x={0} y={560} width={240} height={340} rx={8} {...L(GOLD2, 4, "gg")} fill={BG} />
      </g>
      <T x={540} y={470} s={44} c={GOLD2}>1 página</T>
      <T x={540} y={990} s={40} c={WHITE} w={600} o={no}>cabeça: +0,0%</T>
    </g>
  );
};

// ------------------------------------------------------------------ 9. a parte plana da curva
const CV = (u: number) => [100 + 1000 * u, 1110 - 900 * Math.pow(u, 4.2)] as [number, number];
const QUIT = 0.5;
const Cena9: React.FC<{ t: number }> = ({ t }) => {
  const zoomOut = er(t, ws(78) - 0.1, ws(81) + 0.3);
  const s = lerp(1.55, 0.92, zoomOut), cx = lerp(420, 560, zoomOut), cy = lerp(1050, 760, zoomOut);
  const walkK = er(t, SC[8], ws(72) - 0.1);
  const back = er(t, ws(74), ws(77) + 0.2);
  const u = lerp(0.05, QUIT, walkK) - back * 0.4;
  const [px, py] = CV(u);
  const moving = (walkK > 0 && walkK < 1) || (back > 0 && back < 1) ? 1 : 0;
  const quitK = pop(t, ws(72));
  const glowUp = zoomOut;
  const pAll = Array.from({ length: 121 }, (_, i) => CV(i / 120));
  const d1 = pAll.filter((_, i) => i / 120 <= QUIT).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const d2 = pAll.filter((_, i) => i / 120 >= QUIT).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [qx, qy] = CV(QUIT);
  return (
    <g transform={`translate(540,760) scale(${s}) translate(${-cx},${-cy})`}>
      <path d={d1} {...L(WHITE, 5 / s)} />
      <path d={d2} {...L(lerp(0.0, 1, glowUp) > 0.5 ? GOLD : WHITE, (5 + 2 * glowUp) / s, "gg")} />
      <line x1={qx} y1={qy + 20} x2={qx} y2={qy - 220} stroke={WHITE} strokeWidth={2 / s} strokeDasharray={`${8 / s} ${10 / s}`} opacity={0.35 * quitK} />
      <Stick x={px} y={py} s={1.55 / s} ph={t * 9} walk={moving} dir={back > 0.02 ? -1 : 1} c={back > 0 ? WHITE : GOLD2} o={1 - 0.5 * back} sad={back} />
      <g transform={`translate(${qx},${qy - 300 / s}) scale(${1 / s * 1.25})`}><Bubble x={0} y={0} txt="desisti" k={quitK * (1 - er(t, ws(77), ws(78)))} /></g>
      <g transform={`translate(${CV(0.9)[0] - 40},${CV(0.9)[1] - 40}) scale(${1 / s * 1.2})`} opacity={glowUp}>
        <T x={0} y={0} s={40} c={GOLD2} a="end">a curva sobe aqui</T>
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ 10. a escada
const NB = 11;
const BAR = (i: number) => ({ x: 150 + i * 70, h: 60 + 560 * (Math.pow(1.22, i) - 1) / (Math.pow(1.22, NB - 1) - 1) });
const BASE = 1140;
const STEPS = [ws(83), ws(84), ws(86), ws(88), ws(89), ws(91), ws(92), we(92) + 0.4, we(92) + 0.9];
const Cena10: React.FC<{ t: number }> = ({ t }) => {
  let st = 0; STEPS.forEach((s) => { if (t > s) st++; });
  const frac = st < STEPS.length ? clamp01((t - (STEPS[st - 1] ?? SC[9])) / 0.35) : 1;
  const i0 = Math.max(0, st - 1), i1 = Math.min(NB - 1, st);
  const prog = st === 0 ? 0 : i0 + ease(frac) * (i1 - i0);
  const bi = Math.floor(prog), bk = prog - bi;
  const b0 = BAR(bi), b1 = BAR(Math.min(NB - 1, bi + 1));
  const fx = lerp(b0.x + 30, b1.x + 30, bk), fy = lerp(BASE - b0.h, BASE - b1.h, bk) - Math.sin(bk * Math.PI) * 50;
  const dx = 26, dy = -20;
  const a = er(t, SC[9], SC[9] + 0.5);
  return (
    <g opacity={a}>
      {Array.from({ length: NB }, (_, i) => {
        const b = BAR(i), lit = i <= prog + 0.01;
        const c = lit ? GOLD : WHITE, f = lit ? "gg" : "gw";
        const y = BASE - b.h;
        return (
          <g key={i} opacity={lit ? 1 : 0.55}>
            <rect x={b.x} y={y} width={60} height={b.h} {...L(c, 3, f)} />
            <polygon points={`${b.x},${y} ${b.x + dx},${y + dy} ${b.x + 60 + dx},${y + dy} ${b.x + 60},${y}`} {...L(c, 2.5, f)} />
            <line x1={b.x + 60 + dx} y1={y + dy} x2={b.x + 60 + dx} y2={BASE + dy} {...L(c, 2, f)} opacity={0.6} />
          </g>
        );
      })}
      <Stick x={fx} y={fy} s={0.8} ph={t * 10} walk={frac < 1 ? 1 : 0} c={GOLD2} arms={st >= STEPS.length - 1 ? er(t, STEPS[STEPS.length - 1], STEPS[STEPS.length - 1] + 0.3) : 0} />
      <T x={900} y={330} s={44} c={GOLD2} a="end">{`dia ${Math.max(1, st)}`}</T>
      <T x={900} y={375} s={28} c={MUTED} a="end" w={600} glow={false}>+1% de novo</T>
    </g>
  );
};

// ------------------------------------------------------------------ legenda
const KEY = /^(1%|37|37,8|conta|1,01|365|aparece|desiste|subir|amanhã|melhora|melhor)$/i;
const BADK = /^(piora|0,03|nada)$/i;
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
  const words = Array.from({ length: e - s + 1 }, (_, k) => ({ i: s + k, txt: W[s + k].w }));
  const gin = er(t, ws(s) - 0.1, ws(s) + 0.08);
  return (
    <div style={{ position: "absolute", top: 1360, left: 120, width: 840, textAlign: "center", opacity: gin }}>
      <div style={{ fontFamily: INTER, fontSize: 54, lineHeight: 1.25, color: WHITE }}>
        {words.map((w) => {
          const on = er(t, W[w.i].s - 0.06, W[w.i].s + 0.06);
          const raw = w.txt.replace(/[.,!?:]+$/g, "");
          const col = on > 0.5 ? (KEY.test(raw) ? GOLD : BADK.test(raw) ? RED : WHITE) : MUTED;
          return <span key={w.i} style={{ display: "inline-block", marginRight: 13, opacity: 0.3 + 0.7 * on, fontWeight: 800, color: col }}>{w.txt}</span>;
        })}
      </div>
    </div>
  );
};

// ------------------------------------------------------------------ composição
// perspectiva leve por cena (o plano das linhas fica inclinado, como uma vitrine 3D)
const TILT: [number, number][] = [[8, -10], [0, 0], [10, 8], [6, -8], [8, 10], [12, 0], [0, -14], [6, 10], [10, -6], [10, 12]];
export const UmPorCento: React.FC = () => {
  useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const scenes = [Cena1, Cena2, Cena3, Cena4, Cena5, Cena6, Cena7, Cena8, Cena9, Cena10];
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 42%, #14151c 0%, #050507 62%)" }} />
      {scenes.map((S, i) => {
        const v = vis(t, i);
        if (v <= 0.001) return null;
        const loc = t - SC[i];
        const [rx, ry] = TILT[i];
        const drift = Math.sin(loc * 0.6) * 2;
        const sc = 0.96 + 0.04 * v + 0.012 * loc;
        return (
          <AbsoluteFill key={i} style={{ opacity: v, transform: `perspective(1900px) rotateX(${rx * 0.6}deg) rotateY(${(ry + drift) * 0.6}deg) scale(${sc})`, transformOrigin: "50% 40%" }}>
            <svg width={1080} height={1920} viewBox="0 0 1080 1920">
              <defs>
                <filter id="gw" filterUnits="userSpaceOnUse" x={-2000} y={-2000} width={6000} height={6000}><feGaussianBlur stdDeviation={5} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                <filter id="gg" filterUnits="userSpaceOnUse" x={-2000} y={-2000} width={6000} height={6000}><feGaussianBlur stdDeviation={8} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                <filter id="gr" filterUnits="userSpaceOnUse" x={-2000} y={-2000} width={6000} height={6000}><feGaussianBlur stdDeviation={7} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                <filter id="gt" filterUnits="userSpaceOnUse" x={-2000} y={-2000} width={6000} height={6000}><feGaussianBlur stdDeviation={6} result="b" /><feComponentTransfer in="b" result="b2"><feFuncA type="linear" slope={0.7} /></feComponentTransfer><feMerge><feMergeNode in="b2" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
                <filter id="gl" filterUnits="userSpaceOnUse" x={-2000} y={-2000} width={6000} height={6000}><feGaussianBlur stdDeviation={30} /></filter>
              </defs>
              <S t={t} />
            </svg>
          </AbsoluteFill>
        );
      })}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(5,5,7,.85) 0%, rgba(5,5,7,0) 13%, rgba(5,5,7,0) 66%, rgba(5,5,7,.9) 72%, rgba(5,5,7,.95) 100%)" }} />
      <Legenda t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 228, left: 508, width: 64, opacity: 0.7, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: 1 - er(t, 0, 0.4) }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
