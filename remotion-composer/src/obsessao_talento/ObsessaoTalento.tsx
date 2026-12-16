import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// Plano explicado — "Obsessão x Talento": narração Voz 2, bonecos 2D no preto, uma cena por frase, legenda em cima.
export const FPS = 30;
const CARD_T = 48.4;
export const TOTAL = CARD_T + CARTAO_DUR;
const D = "obsessao_talento";
const INTER = "InterOT";
const BARLOW = "BarlowOT";
const BG = "#050608";
const GOLD = "#f0b54a";
const GOLD2 = "#ffd27a";
const WHITE = "#f4f1ea";
const MUTED = "#7d8496";
const RED = "#e5484d";
const LINE = "rgba(255,255,255,0.14)";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const er = (t: number, a: number, b: number) => ease(clamp01((t - a) / (b - a)));
const pop = (t: number, a: number, d = 0.4) => {
  const x = clamp01((t - a) / d);
  const c1 = 1.70158, c3 = c1 + 1;
  return x <= 0 ? 0 : 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const W: { w: string; s: number; e: number }[] = (PAL as any).words;
const ws = (i: number) => W[i].s;

// ------------------------------------------------------------------ cenas
const SC: [number, number][] = [
  [0, ws(8)], [ws(8), ws(18)], [ws(18), ws(26)], [ws(26), ws(34)], [ws(34), ws(47)], [ws(47), ws(60)],
  [ws(60), ws(73)], [ws(73), ws(92)], [ws(92), ws(103)], [ws(103), ws(120)], [ws(120), ws(130)], [ws(130), CARD_T + 1],
];
const XF = 0.3;
const vis = (t: number, i: number) => {
  const [a, b] = SC[i];
  const fi = i === 0 ? 1 : er(t, a - XF / 2, a + XF / 2);
  const fo = i === SC.length - 1 ? 1 : 1 - er(t, b - XF / 2, b + XF / 2);
  return Math.min(fi, fo);
};

// ------------------------------------------------------------------ boneco 2D
const LT = 26, LS = 26, TOR = 42, LU = 23, LF = 22, HEAD = 15;
const STRIDE = 4 * (LT + LS) * Math.sin(0.42);
type Pose = { tor: number; th: [number, number]; sh: [number, number]; ua: [number, number]; fa: [number, number]; hd: number };
const mixP = (a: Pose, b: Pose, k: number): Pose => ({
  tor: lerp(a.tor, b.tor, k), hd: lerp(a.hd, b.hd, k),
  th: [lerp(a.th[0], b.th[0], k), lerp(a.th[1], b.th[1], k)], sh: [lerp(a.sh[0], b.sh[0], k), lerp(a.sh[1], b.sh[1], k)],
  ua: [lerp(a.ua[0], b.ua[0], k), lerp(a.ua[1], b.ua[1], k)], fa: [lerp(a.fa[0], b.fa[0], k), lerp(a.fa[1], b.fa[1], k)],
});
const STAND: Pose = { tor: 0.02, th: [0.07, -0.06], sh: [0.07, -0.06], ua: [0.1, -0.1], fa: [0.18, -0.05], hd: 0 };
const CHEER: Pose = { tor: -0.05, th: [0.12, -0.12], sh: [0.12, -0.12], ua: [Math.PI - 0.45, Math.PI + 0.45], fa: [Math.PI - 0.3, Math.PI + 0.3], hd: -0.2 };
const SIT: Pose = { tor: 0.12, th: [1.5, 1.45], sh: [0.05, 0.0], ua: [0.8, 0.7], fa: [1.55, 1.45], hd: 0.25 };
const SLUMP: Pose = { tor: 0.55, th: [1.25, 1.2], sh: [-0.35, -0.4], ua: [0.35, 0.25], fa: [0.6, 0.5], hd: 0.6 };
const PUSH: Pose = { tor: 0.45, th: [0.4, -0.45], sh: [0.05, -0.5], ua: [1.4, 1.35], fa: [1.65, 1.6], hd: -0.1 };
const SAD: Pose = { tor: 0.12, th: [0.05, -0.05], sh: [0.05, -0.05], ua: [0.05, -0.05], fa: [0.08, -0.02], hd: 0.55 };
const TROPHY: Pose = { tor: -0.04, th: [0.1, -0.1], sh: [0.1, -0.1], ua: [Math.PI - 0.15, 0.2], fa: [Math.PI - 0.05, 0.35], hd: -0.25 };
const walkP = (x: number, a = 0.42, run = false): Pose => {
  const ph = (x / (STRIDE * (a / 0.42))) * Math.PI * 2;
  const th: [number, number] = [0, 0], sh: [number, number] = [0, 0], ua: [number, number] = [0, 0], fa: [number, number] = [0, 0];
  for (let i = 0; i < 2; i++) {
    const f = ph + i * Math.PI;
    th[i] = a * Math.sin(f);
    sh[i] = th[i] - (run ? 1.3 : 0.75) * Math.max(0, Math.cos(f));
    ua[i] = -(run ? 0.9 : 0.55) * th[i] + 0.05; fa[i] = ua[i] + (run ? 1.4 : 0.35);
  }
  return { tor: run ? 0.32 : 0.06, th, sh, ua, fa, hd: run ? -0.15 : 0 };
};
type V = [number, number];
const Person: React.FC<{ x: number; gy: number; s?: number; col: string; p: Pose; glow?: number; op?: number; rot?: number; label?: string; labelCol?: string; lift?: number }> = ({ x, gy, s = 1.5, col, p, glow = 0.6, op = 1, rot = 0, label, labelCol, lift = 0 }) => {
  const legH = (i: number) => LT * Math.cos(p.th[i]) + LS * Math.cos(p.sh[i]);
  const hy = Math.max(legH(0), legH(1)) + lift;
  const H: V = [0, hy];
  const knee = (i: number): V => [H[0] + LT * Math.sin(p.th[i]), H[1] - LT * Math.cos(p.th[i])];
  const foot = (i: number): V => { const k = knee(i); return [k[0] + LS * Math.sin(p.sh[i]), k[1] - LS * Math.cos(p.sh[i])]; };
  const N: V = [TOR * Math.sin(p.tor), hy + TOR * Math.cos(p.tor)];
  const ha = p.tor + p.hd;
  const head: V = [N[0] + (5 + HEAD) * Math.sin(ha), N[1] + (5 + HEAD) * Math.cos(ha)];
  const S: V = [N[0] - 4 * Math.sin(p.tor), N[1] - 4 * Math.cos(p.tor)];
  const elbow = (i: number): V => [S[0] + LU * Math.sin(p.ua[i]), S[1] - LU * Math.cos(p.ua[i])];
  const hand = (i: number): V => { const e = elbow(i); return [e[0] + LF * Math.sin(p.fa[i]), e[1] - LF * Math.cos(p.fa[i])]; };
  const P = (v: V) => `${v[0]},${-v[1]}`;
  const leg = (i: number) => `M${P(H)} L${P(knee(i))} L${P(foot(i))}`;
  const arm = (i: number) => `M${P(S)} L${P(elbow(i))} L${P(hand(i))}`;
  const body = (c: string, k: number, o: number) => (
    <g stroke={c} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={o}>
      <path d={leg(1)} strokeWidth={12 * k} opacity={0.75} />
      <path d={arm(1)} strokeWidth={10 * k} opacity={0.75} />
      <path d={`M${P(H)} L${P(N)}`} strokeWidth={22 * k} />
      <path d={leg(0)} strokeWidth={12 * k} />
      <path d={arm(0)} strokeWidth={10 * k} />
      <circle cx={head[0]} cy={-head[1]} r={HEAD * (k > 1 ? 1.25 : 1)} fill={c} stroke="none" />
    </g>
  );
  return (
    <g opacity={op} transform={`translate(${x},${gy}) rotate(${rot}) scale(${s})`}>
      {glow > 0 && <g filter="url(#blur8)">{body(col, 1.6, 0.45 * glow)}</g>}
      {body(col, 1, 1)}
      {label && (
        <text x={0} y={-head[1] - HEAD - 14} textAnchor="middle" fill={labelCol ?? col} fontFamily={BARLOW} fontWeight={700} fontSize={13} letterSpacing={1.6} transform={`rotate(${-rot})`}>{label}</text>
      )}
    </g>
  );
};

const Ground: React.FC<{ y: number; x1?: number; x2?: number }> = ({ y, x1 = 60, x2 = 1020 }) => (
  <line x1={x1} y1={y} x2={x2} y2={y} stroke="rgba(255,255,255,0.18)" strokeWidth={2} strokeDasharray="10 9" />
);
const Label: React.FC<{ x: number; y: number; text: string; col?: string; size?: number; op?: number; anchor?: "start" | "middle" | "end" }> = ({ x, y, text, col = MUTED, size = 24, op = 1, anchor = "middle" }) => (
  <text x={x} y={y} textAnchor={anchor} fill={col} opacity={op} fontFamily={BARLOW} fontWeight={700} fontSize={size} letterSpacing={size * 0.12}>{text}</text>
);
const Bar: React.FC<{ x: number; y: number; w: number; k: number; col: string; title: string; outline?: string }> = ({ x, y, w, k, col, title, outline }) => (
  <g>
    <Label x={x} y={y - 14} text={title} col={col === WHITE ? MUTED : col} size={22} anchor="start" />
    <rect x={x} y={y} width={w} height={18} rx={9} fill="rgba(255,255,255,0.06)" stroke={outline ?? LINE} strokeWidth={2} />
    {k > 0.005 && <rect x={x} y={y} width={w * k} height={18} rx={9} fill={col} />}
  </g>
);
const Trophy: React.FC<{ x: number; y: number; s: number; op?: number }> = ({ x, y, s, op = 1 }) => (
  <g transform={`translate(${x},${y}) scale(${s})`} opacity={op}>
    <path d="M-22,-30 L22,-30 L18,-2 Q0,14 -18,-2 Z" fill={GOLD} />
    <path d="M-22,-24 Q-38,-22 -30,-8 Q-24,0 -16,-2 M22,-24 Q38,-22 30,-8 Q24,0 16,-2" fill="none" stroke={GOLD} strokeWidth={5} />
    <rect x={-5} y={8} width={10} height={12} fill={GOLD} />
    <rect x={-16} y={20} width={32} height={8} rx={2} fill={GOLD2} />
  </g>
);

// ------------------------------------------------------------------ cenas
const GY = 1230;

const Cena0: React.FC<{ t: number }> = ({ t }) => {
  const zk = er(t, ws(3), ws(4) + 0.2);
  const zz = Array.from({ length: 12 }, (_, i) => `${540 + (i % 2 ? 18 : -18) * (0.6 + 0.4 * rnd(i + Math.floor(t * 12)))},${900 + i * 28}`).join(" ");
  return (
    <g>
      <ellipse cx={330} cy={GY} rx={90} ry={16} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={3} />
      <ellipse cx={750} cy={GY} rx={90 * pop(t, ws(3))} ry={16} fill="none" stroke={GOLD} strokeWidth={3} opacity={pop(t, ws(3))} />
      <Person x={330} gy={GY} s={2} col={WHITE} p={STAND} label="TALENTO" labelCol={WHITE} />
      <Person x={750} gy={GY} s={2} col={GOLD} p={mixP(STAND, { ...STAND, tor: -0.05, hd: -0.1 }, zk)} label="OBSESSÃO" glow={0.4 + 0.6 * zk} />
      {zk > 0 && <polyline points={zz} fill="none" stroke={RED} strokeWidth={4} opacity={zk * (0.7 + 0.3 * Math.sin(t * 30))} filter="url(#glow4)" />}
    </g>
  );
};

const Cena1: React.FC<{ t: number }> = ({ t }) => {
  const gy = 1120;
  const run = er(t, ws(9), ws(12));
  const tx = lerp(230, 790, run);
  const p = run > 0 && run < 1 ? walkP(tx, 0.7, true) : STAND;
  const vk = er(t, ws(12), ws(12) + 0.4);
  const zero = er(t, ws(16), ws(17) + 0.2);
  return (
    <g>
      <Ground y={gy} />
      <line x1={230} y1={gy - 200} x2={230} y2={gy + 8} stroke="rgba(255,255,255,0.35)" strokeWidth={3} />
      <Label x={230} y={gy + 40} text="LARGADA" size={20} />
      <Person x={230} gy={gy} s={1.5} col={GOLD} p={STAND} label="OBSESSÃO" glow={0.4 + 0.5 * zero} />
      <Person x={tx} gy={gy} s={1.5} col={WHITE} p={p} label="TALENTO" />
      {vk > 0 && (
        <g opacity={vk}>
          <path d={`M270,${gy - 260} L270,${gy - 278} L${lerp(270, 750, vk)},${gy - 278} L${lerp(270, 750, vk)},${gy - 260}`} fill="none" stroke={WHITE} strokeWidth={3} />
          <rect x={450} y={gy - 300} width={120} height={36} rx={18} fill={WHITE} />
          <text x={510} y={gy - 275} textAnchor="middle" fill={BG} fontFamily={BARLOW} fontWeight={700} fontSize={22} letterSpacing={2}>VANTAGEM</text>
        </g>
      )}
      <Bar x={220} y={gy + 110} w={640} k={0.85 * er(t, ws(9), ws(12) + 0.3)} col={WHITE} title="TALENTO" />
      <Bar x={220} y={gy + 190} w={640} k={0} col={GOLD} title="OBSESSÃO" outline={zero > 0 ? `rgba(240,181,74,${0.3 + 0.7 * zero * (0.6 + 0.4 * Math.sin(t * 8))})` : LINE} />
      <Label x={880} y={gy + 205} text={zero > 0 ? "0%" : ""} col={GOLD} size={26} anchor="end" op={zero} />
    </g>
  );
};

const Cena2: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = [ws(18), ws(26)];
  const n = Math.min(6, Math.floor(lerp(1, 7, clamp01((t - a) / (b - 0.3 - a)))));
  const run = (t - a) * 420;
  return (
    <g>
      {Array.from({ length: 9 }, (_, i) => {
        const y = 980 + rnd(i) * 230, len = 80 + rnd(i + 3) * 160;
        const x = 1080 - ((run * (0.8 + rnd(i + 7)) + rnd(i + 9) * 1200) % 1300);
        return <line key={i} x1={x} y1={y} x2={x + len} y2={y} stroke="rgba(255,255,255,0.22)" strokeWidth={3} strokeLinecap="round" />;
      })}
      <Ground y={GY} />
      <Person x={540} gy={GY} s={2} col={WHITE} p={walkP(run * 0.6, 0.75, true)} label="TALENTO" />
      <Label x={540} y={640} text="VITÓRIAS" size={26} />
      <text x={540} y={760} textAnchor="middle" fill={GOLD} fontFamily={INTER} fontWeight={800} fontSize={110} transform={`translate(540,720) scale(${1 + 0.12 * (1 - clamp01(((t - a) % 0.5) * 4))}) translate(-540,-720)`}>{n}</text>
      {Array.from({ length: n }, (_, i) => <Trophy key={i} x={540 - (n - 1) * 52 + i * 104} y={860} s={0.9 * pop(t, a + i * ((b - a - 0.3) / 6), 0.35)} />)}
    </g>
  );
};

const Cena3: React.FC<{ t: number }> = ({ t }) => {
  const ch = er(t, ws(30), ws(30) + 0.4);
  const crowd = er(t, ws(31), ws(33));
  return (
    <g>
      <defs>
        <linearGradient id="spot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={GOLD2} stopOpacity={0.55} /><stop offset="1" stopColor={GOLD} stopOpacity={0.12} /></linearGradient>
      </defs>
      <path d={`M500,700 L580,700 L700,${GY} L380,${GY} Z`} fill="url(#spot)" opacity={er(t, SC[3][0], SC[3][0] + 0.5)} />
      <ellipse cx={540} cy={GY} rx={160} ry={22} fill={GOLD} opacity={0.35} />
      <Person x={540} gy={GY} s={2} col={WHITE} p={mixP(STAND, CHEER, ch)} label="TALENTO" />
      <Bar x={300} y={600} w={480} k={0.92 * er(t, ws(26), ws(28))} col={WHITE} title="NÍVEL" />
      <Bar x={300} y={680} w={480} k={0.06 * er(t, ws(28), ws(29))} col={WHITE} title="ESFORÇO" />
      {Array.from({ length: 13 }, (_, i) => {
        const k = clamp01(crowd * 1.6 - rnd(i) * 0.6);
        return <Person key={i} x={130 + i * 68} gy={1420 + (i % 2) * 14} s={0.9} col="#8d94a6" p={mixP(STAND, CHEER, k)} glow={0} lift={8 * Math.abs(Math.sin(t * 9 + i)) * k} />;
      })}
    </g>
  );
};

const Mute: React.FC<{ x: number; y: number; op: number }> = ({ x, y, op }) => (
  <g transform={`translate(${x},${y})`} opacity={op}>
    <path d="M-20,-8 L-8,-8 L6,-20 L6,20 L-8,8 L-20,8 Z" fill="#c9ccd6" />
    <path d="M14,-8 L28,8 M28,-8 L14,8" stroke={RED} strokeWidth={4} strokeLinecap="round" />
  </g>
);
const Cena4: React.FC<{ t: number }> = ({ t }) => {
  const gy = 1260;
  const tv = er(t, ws(38), ws(39));
  const lamp = 0.85 + 0.15 * Math.sin(t * 3);
  return (
    <g>
      <Ground y={gy} />
      {/* luz da luminária */}
      <path d={`M640,1080 L560,${gy - 82} L820,${gy - 82} Z`} fill={GOLD2} opacity={0.18 * lamp} />
      <rect x={520} y={gy - 82} width={330} height={14} rx={4} fill="#2b2f3b" stroke="rgba(255,255,255,0.3)" strokeWidth={2} />
      <line x1={545} y1={gy - 68} x2={545} y2={gy} stroke="rgba(255,255,255,0.3)" strokeWidth={4} />
      <line x1={825} y1={gy - 68} x2={825} y2={gy} stroke="rgba(255,255,255,0.3)" strokeWidth={4} />
      <path d={`M740,${gy - 82} L700,1110 L640,1080`} fill="none" stroke="#c9ccd6" strokeWidth={5} strokeLinecap="round" />
      <path d="M612,1062 L668,1062 L654,1096 L626,1096 Z" fill="#c9ccd6" transform="rotate(25 640 1080)" />
      <rect x={600} y={gy - 104} width={90} height={22} rx={3} fill="#e9e3d2" opacity={0.85} />
      {/* cadeira */}
      <rect x={340} y={gy - 72} width={70} height={10} rx={4} fill="#3a3f4d" />
      <line x1={345} y1={gy - 62} x2={345} y2={gy} stroke="#3a3f4d" strokeWidth={6} />
      <line x1={405} y1={gy - 62} x2={405} y2={gy} stroke="#3a3f4d" strokeWidth={6} />
      <Person x={392} gy={gy - 30} s={1.5} col={GOLD} p={{ ...SIT, ua: [0.85 + 0.15 * Math.sin(t * 7), 0.75], fa: [1.55, 1.45] }} label="OBSESSÃO" glow={0.5} />
      {/* tela com o talento sendo aplaudido */}
      <g opacity={tv} transform={`translate(330,760) scale(${0.85 + 0.15 * tv})`}>
        <rect x={-130} y={-90} width={260} height={170} rx={10} fill="#141822" stroke="rgba(255,255,255,0.35)" strokeWidth={3} />
        <path d="M-20,-80 L20,-80 L55,60 L-55,60 Z" fill={GOLD2} opacity={0.3} />
        <Person x={0} gy={62} s={0.7} col={WHITE} p={CHEER} glow={0} />
      </g>
      <Mute x={220} y={1180} op={er(t, ws(41), ws(41) + 0.3)} />
      {[0, 1, 2].map((i) => <Label key={i} x={360 + i * 34} y={1010} text="?" col={MUTED} size={44} op={pop(t, ws(42) + i * 0.15)} />)}
    </g>
  );
};

const Cena5: React.FC<{ t: number }> = ({ t }) => {
  const [a] = SC[5];
  const gyA = 1020, gyB = 1360;
  const xa = 240 + (t - a) * 70;
  const fall = er(t, ws(59), ws(59) + 0.35);
  const xb = 200 + (t - a) * 75;
  const err = fall > 0.3 ? 1 : 0;
  return (
    <g>
      <Ground y={gyA} />
      <Ground y={gyB} />
      <Label x={xa + (fall > 0 ? 40 : 0)} y={gyA - 250} text="ERROS" size={20} />
      <rect x={xa - 40 + (fall > 0 ? 40 : 0)} y={gyA - 238} width={80} height={44} rx={8} fill="#141822" stroke={err ? RED : LINE} strokeWidth={2} />
      <text x={xa + (fall > 0 ? 40 : 0)} y={gyA - 205} textAnchor="middle" fill={err ? RED : WHITE} fontFamily={INTER} fontWeight={800} fontSize={30}>{err}</text>
      <Person x={xa} gy={gyA} s={1.5} col={WHITE} p={mixP(walkP(xa), SAD, fall)} rot={90 * fall} label="TALENTO" />
      {/* rastro de marcas atrás da obsessão */}
      {Array.from({ length: 40 }, (_, i) => {
        const x = 120 + i * 18;
        if (x > xb - 20) return null;
        return <path key={i} d={`M${x},${gyB - 4 - rnd(i) * 10} l${8 + rnd(i + 2) * 10},${-6 + rnd(i + 5) * 12}`} stroke={GOLD} strokeWidth={3} strokeLinecap="round" opacity={0.55 + 0.4 * rnd(i + 9)} />;
      })}
      <path d={`M100,${gyB} L${xb - 20},${gyB}`} stroke={GOLD} strokeWidth={4} opacity={0.6} filter="url(#glow4)" />
      <Person x={xb} gy={gyB} s={1.5} col={GOLD} p={walkP(xb, 0.36)} label="OBSESSÃO" />
    </g>
  );
};

const Wall: React.FC<{ x: number; gy: number; h?: number; cracks?: number; glow?: number; label?: boolean }> = ({ x, gy, h = 540, cracks = 0, glow = 0, label = true }) => (
  <g>
    <rect x={x} y={gy - h} width={110} height={h} fill="#1b1f2a" stroke="rgba(255,255,255,0.3)" strokeWidth={3} />
    {Array.from({ length: Math.floor(h / 40) }, (_, i) => <line key={i} x1={x} y1={gy - i * 40} x2={x + 110} y2={gy - i * 40} stroke="rgba(255,255,255,0.07)" strokeWidth={2} />)}
    {Array.from({ length: Math.round(cracks * 14) }, (_, i) => {
      const y0 = gy - 40 - rnd(i * 3) * (h - 80);
      let d = `M${x + 10 + rnd(i) * 30},${y0}`;
      for (let k = 1; k < 5; k++) d += ` L${x + 10 + rnd(i + k * 7) * 90},${y0 + (rnd(i * 5 + k) - 0.5) * 120}`;
      return <path key={i} d={d} fill="none" stroke={glow > 0 ? GOLD2 : RED} strokeWidth={3} opacity={0.75} filter="url(#glow4)" />;
    })}
    {glow > 0 && <rect x={x} y={gy - h} width={110} height={h} fill={GOLD} opacity={0.12 * glow} />}
    {label && <g><rect x={x + 5} y={gy - h / 2 - 16} width={100} height={30} rx={4} fill={WHITE} /><text x={x + 55} y={gy - h / 2 + 5} textAnchor="middle" fill={BG} fontFamily={BARLOW} fontWeight={700} fontSize={18} letterSpacing={1.5}>OBSTÁCULO</text></g>}
  </g>
);

const Cena6: React.FC<{ t: number }> = ({ t }) => {
  const [a] = SC[6];
  const run = er(t, a, ws(64) + 0.3);
  const x = lerp(180, 640, run);
  const en = 1 - 0.4 * er(t, ws(69), ws(69) + 0.4) - 0.4 * er(t, ws(70), ws(70) + 0.4) - 0.2 * er(t, ws(72), ws(72) + 0.3);
  const sit = er(t, ws(72), ws(72) + 0.5);
  const q = pop(t, ws(69));
  const p = run < 1 ? walkP(x, 0.7, true) : mixP(mixP(STAND, SAD, er(t, ws(70), ws(70) + 0.4)), SLUMP, sit);
  return (
    <g>
      <Ground y={GY} />
      <Wall x={790} gy={GY} />
      <Bar x={200} y={640} w={560} k={en * er(t, ws(66), ws(67))} col={en < 0.35 ? RED : WHITE} title="ENERGIA" />
      <Person x={x} gy={GY} s={1.8} col={WHITE} p={p} label="TALENTO" />
      {q > 0 && sit < 0.5 && <Label x={x + 10} y={GY - 300} text="?" col={WHITE} size={56} op={q * (1 - sit * 2)} />}
      {sit > 0 && <g opacity={sit}><rect x={x - 24} y={GY - 260} width={14} height={44} rx={3} fill={WHITE} /><rect x={x + 6} y={GY - 260} width={14} height={44} rx={3} fill={WHITE} /></g>}
    </g>
  );
};

const Cena7: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SC[7];
  const per = 0.95;
  const u = ((t - a) % per) / per;
  const runK = clamp01(u / 0.4), fallK = clamp01((u - 0.4) / 0.15), upK = clamp01((u - 0.7) / 0.3);
  const x = lerp(520, 700, runK) - 40 * fallK;
  const lying = fallK * (1 - upK);
  const p = u < 0.4 ? walkP(x, 0.7, true) : mixP(STAND, PUSH, 1 - upK);
  const learn = er(t, ws(82), ws(91));
  const falls = Math.round(100 * er(t, a, ws(80)));
  const cells = 100;
  return (
    <g>
      <Ground y={GY} />
      <Wall x={790} gy={GY} cracks={clamp01((t - a) / (b - a)) * 1.2} />
      <Person x={150} gy={GY} s={1.0} col="#6f7587" p={SLUMP} glow={0} label="TALENTO" labelCol={MUTED} />
      <Person x={x} gy={GY} s={1.8} col={GOLD} p={p} rot={-80 * lying} label="OBSESSÃO" />
      <Label x={540} y={600} text={learn > 0 ? "APRENDIZADO" : "QUEDAS"} col={learn > 0 ? GOLD : RED} size={24} />
      <text x={540} y={680} textAnchor="middle" fill={learn > 0 ? GOLD : RED} fontFamily={INTER} fontWeight={800} fontSize={66}>{learn > 0 ? Math.round(100 * learn) : falls}</text>
      {Array.from({ length: cells }, (_, i) => {
        const cx = 330 + (i % 10) * 46, cy = 720 + Math.floor(i / 10) * 30;
        const on = i < falls;
        const gold = i < Math.round(100 * learn);
        if (!on) return <circle key={i} cx={cx} cy={cy} r={3} fill="rgba(255,255,255,0.12)" />;
        return gold ? <circle key={i} cx={cx} cy={cy} r={8} fill={GOLD} /> : <path key={i} d={`M${cx - 7},${cy - 7} L${cx + 7},${cy + 7} M${cx + 7},${cy - 7} L${cx - 7},${cy + 7}`} stroke={RED} strokeWidth={3} />;
      })}
    </g>
  );
};

const Cena8: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SC[8];
  const cal = 1 - er(t, ws(95) - 0.3, ws(95));
  const mes = Math.min(12, 1 + Math.floor(clamp01((t - a) / (ws(95) - 0.3 - a)) * 12));
  const k2 = er(t, ws(95) - 0.2, ws(95) + 0.2);
  const tries = Math.round(lerp(130, 194, clamp01((t - ws(95)) / (b - ws(95)))));
  const u = ((t - a) % 0.7) / 0.7;
  return (
    <g>
      <g opacity={cal} transform={`translate(540,1000) scale(${1 + 0.05 * (1 - cal)})`}>
        <rect x={-120} y={-130} width={240} height={250} rx={18} fill="#1b1f2a" stroke="rgba(255,255,255,0.35)" strokeWidth={3} />
        <rect x={-120} y={-130} width={240} height={60} rx={18} fill={GOLD} />
        <rect x={-120} y={-90} width={240} height={20} fill={GOLD} />
        <text x={0} y={-88} textAnchor="middle" fill={BG} fontFamily={BARLOW} fontWeight={700} fontSize={30} letterSpacing={4}>MÊS</text>
        <text x={0} y={70} textAnchor="middle" fill={WHITE} fontFamily={INTER} fontWeight={800} fontSize={120}>{mes}</text>
      </g>
      {k2 > 0 && (
        <g opacity={k2}>
          <Ground y={GY} />
          <Wall x={790} gy={GY} cracks={1.3} glow={er(t, ws(97), b)} label={false} />
          <ellipse cx={720} cy={GY - 120} rx={110} ry={160} fill={GOLD} opacity={0.12 + 0.06 * Math.sin(t * 6)} filter="url(#blur30)" />
          <Person x={lerp(700, 735, Math.sin(u * Math.PI))} gy={GY} s={1.8} col={GOLD} p={PUSH} label="OBSESSÃO" />
          <Person x={150} gy={GY} s={1.0} col="#6f7587" p={SLUMP} glow={0} />
          <Label x={540} y={640} text="TENTATIVAS" col={MUTED} size={26} />
          <text x={540} y={740} textAnchor="middle" fill={GOLD} fontFamily={INTER} fontWeight={800} fontSize={96}>{tries}</text>
        </g>
      )}
    </g>
  );
};

const Cena9: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SC[9];
  const X0 = 210, Y0 = 1330, WW = 680, HH = 640;
  const p = lerp(0, 0.62, er(t, a + 0.2, ws(110))) + 0.38 * er(t, ws(111), b - 0.3);
  const fw = (x: number) => 0.58 * (1 - Math.exp(-4 * x)) / (1 - Math.exp(-4));
  const fg = (x: number) => 0.95 * Math.pow(x, 2.4);
  const path = (f: (x: number) => number) => Array.from({ length: 61 }, (_, i) => { const x = (i / 60) * p; return `${X0 + x * WW},${Y0 - f(x) * HH}`; }).join(" ");
  let xc = 0.5; for (let i = 0; i < 40; i++) { const d = fw(xc) - fg(xc); xc += d * 0.5; }
  const ck = pop(t, ws(110), 0.5);
  return (
    <g>
      <rect x={X0 - 60} y={Y0 - HH - 70} width={WW + 110} height={HH + 140} rx={24} fill="rgba(20,24,34,0.9)" stroke={LINE} strokeWidth={2} />
      {Array.from({ length: 6 }, (_, i) => <line key={i} x1={X0} y1={Y0 - (i * HH) / 5} x2={X0 + WW} y2={Y0 - (i * HH) / 5} stroke="rgba(255,255,255,0.05)" strokeWidth={2} />)}
      <line x1={X0} y1={Y0} x2={X0 + WW} y2={Y0} stroke="rgba(255,255,255,0.4)" strokeWidth={3} />
      <line x1={X0} y1={Y0} x2={X0} y2={Y0 - HH} stroke="rgba(255,255,255,0.4)" strokeWidth={3} />
      <Label x={X0} y={Y0 - HH - 20} text="NÍVEL" anchor="start" size={22} />
      <Label x={X0 + WW} y={Y0 + 40} text="TEMPO" anchor="end" size={22} />
      <circle cx={X0 + 30} cy={Y0 - HH + 30} r={7} fill={WHITE} /><Label x={X0 + 46} y={Y0 - HH + 38} text="TALENTO" col={WHITE} anchor="start" size={22} />
      <circle cx={X0 + 30} cy={Y0 - HH + 66} r={7} fill={GOLD} /><Label x={X0 + 46} y={Y0 - HH + 74} text="OBSESSÃO" col={GOLD} anchor="start" size={22} />
      <polyline points={path(fw)} fill="none" stroke={WHITE} strokeWidth={6} strokeLinecap="round" />
      <polyline points={path(fg)} fill="none" stroke={GOLD} strokeWidth={7} strokeLinecap="round" filter="url(#glow4)" />
      <circle cx={X0 + p * WW} cy={Y0 - fw(p) * HH} r={10} fill={WHITE} />
      <circle cx={X0 + p * WW} cy={Y0 - fg(p) * HH} r={11} fill={GOLD2} />
      {ck > 0 && <circle cx={X0 + xc * WW} cy={Y0 - fw(xc) * HH} r={44 * ck} fill="none" stroke={GOLD2} strokeWidth={4} opacity={1 - 0.5 * er(t, ws(112), ws(114))} />}
      {p > 0.98 && <line x1={X0 + WW} y1={Y0 - fw(1) * HH} x2={X0 + WW} y2={Y0 - fg(1) * HH} stroke={GOLD2} strokeWidth={3} strokeDasharray="8 8" opacity={er(t, b - 0.4, b)} />}
    </g>
  );
};

const Cena10: React.FC<{ t: number }> = ({ t }) => {
  const [a, b] = SC[10];
  const sweep = er(t, ws(125), ws(129));
  const ox = lerp(-60, 860, sweep);
  return (
    <g>
      <Ground y={GY} />
      <line x1={180} y1={GY - 90} x2={180} y2={GY} stroke="rgba(255,255,255,0.4)" strokeWidth={4} />
      <rect x={120} y={GY + 20} width={120} height={34} rx={6} fill={WHITE} /><text x={180} y={GY + 44} textAnchor="middle" fill={BG} fontFamily={BARLOW} fontWeight={700} fontSize={20} letterSpacing={2}>COMEÇAR</text>
      <line x1={900} y1={GY - 260} x2={900} y2={GY} stroke={GOLD} strokeWidth={5} opacity={er(t, ws(125), ws(126))} />
      <path d={`M900,${GY - 260} L980,${GY - 235} L900,${GY - 210} Z`} fill={GOLD} opacity={er(t, ws(125), ws(126))} />
      <g opacity={er(t, ws(125), ws(126))}><rect x={840} y={GY + 20} width={120} height={34} rx={6} fill={GOLD} /><text x={900} y={GY + 44} textAnchor="middle" fill={BG} fontFamily={BARLOW} fontWeight={700} fontSize={20} letterSpacing={2}>CHEGAR</text></g>
      <Person x={290} gy={GY} s={1.8} col={WHITE} p={mixP(walkP(290 + (t - a) * 40), STAND, er(t, ws(124), ws(125)))} label="TALENTO" />
      {sweep > 0 && sweep < 1 && Array.from({ length: 4 }, (_, i) => {
        const cx = ox - 60 - i * 90;
        return <path key={i} d={`M${cx - 30},${GY - 230} L${cx + 30},${GY - 115} L${cx - 30},${GY} L${cx + 10},${GY} L${cx + 70},${GY - 115} L${cx + 10},${GY - 230} Z`} fill={GOLD} opacity={0.35 - i * 0.07} />;
      })}
      {sweep > 0 && <Person x={ox} gy={GY} s={1.8} col={GOLD} p={sweep < 1 ? walkP(ox, 0.8, true) : CHEER} label="OBSESSÃO" />}
    </g>
  );
};

const Cena11: React.FC<{ t: number }> = ({ t }) => {
  const gy = 1300;
  const jump = er(t, ws(135), ws(135) + 0.6);
  const win = er(t, ws(139) - 0.2, ws(139) + 0.3);
  const ox = lerp(1000, 540, jump), oy = gy - 150 - Math.sin(jump * Math.PI) * 220 * (1 - jump * 0.2);
  const slump = er(t, ws(136), ws(137) + 0.3);
  const ped = (x: number, h: number, n: string) => (
    <g><rect x={x - 80} y={gy - h} width={160} height={h} fill="#1b1f2a" stroke="rgba(255,255,255,0.35)" strokeWidth={3} /><text x={x} y={gy - h / 2 + 18} textAnchor="middle" fill={WHITE} fontFamily={INTER} fontWeight={800} fontSize={48}>{n}</text></g>
  );
  return (
    <g>
      {win > 0 && <ellipse cx={540} cy={gy - 300} rx={260} ry={300} fill={GOLD} opacity={0.18 * win} filter="url(#blur30)" />}
      <Ground y={gy} />
      {ped(380, 100, "2")}
      {ped(540, 150, "1")}
      {ped(700, 70, "3")}
      <Person x={380} gy={gy - 100} s={1.6} col={WHITE} p={mixP(STAND, SAD, slump)} label="O MAIS CAPAZ" />
      {jump > 0 && <Person x={ox} gy={jump < 1 ? oy : gy - 150} s={1.6} col={GOLD} p={jump < 1 ? CHEER : mixP(CHEER, TROPHY, win)} label={win > 0 ? undefined : "OBSESSÃO"} glow={1} />}
      {win > 0 && <Trophy x={540 + 6} y={gy - 150 - 260} s={1.3 * pop(t, ws(139) - 0.2)} />}
      {win > 0 && Array.from({ length: 46 }, (_, i) => {
        const ang = rnd(i) * Math.PI * 2, sp = 200 + rnd(i + 3) * 380, u = clamp01((t - ws(139) + 0.2) / 2.2);
        const x = 540 + Math.cos(ang) * sp * u, y = gy - 400 + Math.sin(ang) * sp * u + 260 * u * u;
        return <circle key={i} cx={x} cy={y} r={3 + rnd(i + 5) * 4} fill={i % 3 ? GOLD2 : RED} opacity={1 - u} />;
      })}
    </g>
  );
};

// ------------------------------------------------------------------ legenda
const GROUPS: [number, number][] = [[0, 7], [8, 12], [13, 17], [18, 23], [24, 29], [30, 33], [34, 39], [40, 41], [42, 46], [47, 52], [53, 59], [60, 66], [67, 72], [73, 80], [81, 85], [86, 91], [92, 94], [95, 102], [103, 110], [111, 119], [120, 124], [125, 129], [130, 134], [135, 139]];
const KEY_G = /^(obsessão|zero|sozinha|cem|repete|chegar|parar)$/i;
const KEY_W = /^(talento|frente|imbatível|percebe|falhar|obstáculo|para|cruzam|alcançar|começar|capaz)$/i;
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  let gi = -1;
  GROUPS.forEach(([s], i) => { if (t >= ws(s) - 0.12) gi = i; });
  if (gi < 0 || t > CARD_T) return null;
  const [s, e] = GROUPS[gi];
  const words = Array.from({ length: e - s + 1 }, (_, k) => ({ i: s + k, txt: W[s + k].w }));
  const lines: (typeof words)[] = [[]];
  let len = 0;
  for (const w of words) {
    if (len + w.txt.length > 26 && lines[lines.length - 1].length) { lines.push([]); len = 0; }
    lines[lines.length - 1].push(w); len += w.txt.length + 1;
  }
  const gin = er(t, ws(s) - 0.12, ws(s) + 0.1);
  return (
    <div style={{ position: "absolute", top: 330, left: 120, width: 840, textAlign: "center", opacity: gin }}>
      {lines.map((ln, li) => (
        <div key={li} style={{ fontFamily: INTER, fontSize: 52, lineHeight: 1.24, color: WHITE, textShadow: "0 3px 14px rgba(0,0,0,0.7)" }}>
          {ln.map((w) => {
            const on = er(t, W[w.i].s - 0.08, W[w.i].s + 0.06);
            const bare = w.txt.replace(/[.,!?]/g, "");
            const g = KEY_G.test(bare), k = KEY_W.test(bare);
            return <span key={w.i} style={{ display: "inline-block", marginRight: 13, opacity: 0.14 + 0.86 * on, transform: `translateY(${(1 - on) * 10}px)`, fontWeight: g || k ? 800 : 600, color: g ? GOLD : WHITE }}>{w.txt}</span>;
          })}
        </div>
      ))}
    </div>
  );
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

export const ObsessaoTalento: React.FC = () => {
  useFonts();
  const t = useCurrentFrame() / FPS;
  const scenes = [Cena0, Cena1, Cena2, Cena3, Cena4, Cena5, Cena6, Cena7, Cena8, Cena9, Cena10, Cena11];
  return (
    <AbsoluteFill style={{ background: BG }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 58%, rgba(40,36,30,0.55) 0%, rgba(5,6,8,1) 65%)" }} />
      <AbsoluteFill>
        <svg width={1080} height={1920} viewBox="0 0 1080 1920">
          <defs>
            <filter id="blur8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={6} /></filter>
            <filter id="blur30" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={30} /></filter>
            <filter id="glow4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={4} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          </defs>
          {scenes.map((S, i) => {
            const v = vis(t, i);
            if (v <= 0.001) return null;
            const [a] = SC[i];
            const zin = i === 0 ? 1 : er(t, a - XF / 2, a + 0.4);
            const sc = 0.95 + 0.05 * zin;
            return <g key={i} opacity={v} transform={`translate(540,1000) scale(${sc}) translate(-540,-1000)`}><S t={t} /></g>;
          })}
        </svg>
      </AbsoluteFill>
      <Legenda t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 236, left: 500, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
