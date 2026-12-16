// Zonas — animação 2D em linhas de luz: o boneco sai da zona de conforto, passa pelo medo,
// aprende, cresce, pega a meta; a zona de conforto cresce e aparece um novo medo e uma nova meta.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

export const FPS = 30;
const CARD_T = 12;
export const TOTAL = CARD_T + CARTAO_DUR;
const D = "zonas_conforto";
const BG = "#050608";
const GOLD = "#f2bf55";
const RED = "#e0412f";
const WHITE = "#f4f1ea";
const BARLOW = "'Barlow Condensed', sans-serif";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (u: number) => { const x = clamp01(u); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));

// ------------------------------------------------------------------ mundo
const R_FEAR = 1.7, R_LEARN = 2.3, R_GROW = 2.9, R_NEW = 5.0, R_NEWFEAR = 6.1;
const STEP_X = [3.05, 3.15, 3.25], STEP_H = 0.11, PLAT = 0.33;
const ground = (x: number) => STEP_X.reduce((h, sx) => h + STEP_H * ease((x - sx + 0.03) / 0.06), 0);

// ------------------------------------------------------------------ boneco
const LT = 0.13, LS = 0.13, TOR = 0.2, LU = 0.11, LF = 0.11, HEAD = 0.065;
const STRIDE = 4 * (LT + LS) * Math.sin(0.4);
type Pose = { tor: number; th: [number, number]; sh: [number, number]; ua: [number, number]; fa: [number, number]; hd: number };
const mixP = (a: Pose, b: Pose, k: number): Pose => ({
  tor: lerp(a.tor, b.tor, k), hd: lerp(a.hd, b.hd, k),
  th: [lerp(a.th[0], b.th[0], k), lerp(a.th[1], b.th[1], k)], sh: [lerp(a.sh[0], b.sh[0], k), lerp(a.sh[1], b.sh[1], k)],
  ua: [lerp(a.ua[0], b.ua[0], k), lerp(a.ua[1], b.ua[1], k)], fa: [lerp(a.fa[0], b.fa[0], k), lerp(a.fa[1], b.fa[1], k)],
});
const STAND: Pose = { tor: 0.04, th: [0.06, -0.05], sh: [0.06, -0.05], ua: [0.12, -0.1], fa: [0.3, 0.05], hd: 0 };
const PUSH: Pose = { tor: 0.5, th: [0.45, -0.5], sh: [0.05, -0.55], ua: [1.35, 1.3], fa: [1.7, 1.6], hd: -0.15 };
const COVER: Pose = { tor: -0.14, th: [0.2, -0.12], sh: [-0.15, -0.3], ua: [0.55, 0.45], fa: [2.75, 2.65], hd: 0.25 };
const CRAWL: Pose = { tor: 1.42, th: [0.08, -0.05], sh: [-1.5, -1.55], ua: [-0.15, 0.1], fa: [0.15, 0.35], hd: 0.3 };
const KNEEL: Pose = { tor: 0.25, th: [1.3, 0.04], sh: [0.02, -1.5], ua: [0.6, 0.2], fa: [0.2, 0.3], hd: 0.1 };
const REACH: Pose = { tor: -0.06, th: [0.06, -0.05], sh: [0.06, -0.05], ua: [Math.PI - 0.12, Math.PI + 0.14], fa: [Math.PI - 0.05, Math.PI + 0.1], hd: -0.35 };
const walkPose = (x: number, a = 0.4, holdUp = false): Pose => {
  const ph = (x / STRIDE) * Math.PI * 2;
  const th: [number, number] = [0, 0], sh: [number, number] = [0, 0], ua: [number, number] = [0, 0], fa: [number, number] = [0, 0];
  for (let i = 0; i < 2; i++) {
    const f = ph + i * Math.PI;
    th[i] = a * Math.sin(f);
    sh[i] = th[i] - 0.75 * Math.max(0, Math.cos(f));
    ua[i] = -0.55 * th[i] + 0.05; fa[i] = ua[i] + 0.35;
  }
  if (holdUp) { ua[0] = Math.PI - 0.22; fa[0] = Math.PI - 0.08; }
  return { tor: 0.07, th, sh, ua, fa, hd: 0 };
};

// trajeto: posição x e pose a cada instante
const figAt = (t: number): { x: number; p: Pose; shake: number } => {
  if (t < 1.8) {
    const x = lerp(0.6, 0.93, er(t, 0.2, 1.8));
    return { x, p: mixP(STAND, PUSH, er(t, 0, 0.35)), shake: 0.006 * er(t, 0.3, 0.6) };
  }
  if (t < 2.4) {
    const x = lerp(0.93, 1.42, (t - 1.8) / 0.6 * 0.85 + 0.15 * er(t, 1.8, 2.4));
    return { x, p: mixP(PUSH, walkPose(x), er(t, 1.8, 2.1)), shake: 0 };
  }
  if (t < 3.2) {
    const x = 1.42;
    return { x, p: mixP(walkPose(x), COVER, er(t, 2.4, 2.62)), shake: 0.007 };
  }
  if (t < 3.6) {
    const x = lerp(1.42, 1.74, (t - 3.2) / 0.4);
    return { x, p: mixP(COVER, walkPose(x, 0.32), er(t, 3.2, 3.36)), shake: 0 };
  }
  if (t < 3.85) {
    const x = lerp(1.74, 1.82, er(t, 3.6, 3.85));
    return { x, p: mixP(walkPose(1.74, 0.32), CRAWL, er(t, 3.6, 3.85)), shake: 0 };
  }
  if (t < 4.3) {
    const x = lerp(1.82, 2.0, (t - 3.85) / 0.45);
    const c = Math.sin((t - 3.85) * 14);
    const p = { ...CRAWL, ua: [CRAWL.ua[0] + 0.25 * c, CRAWL.ua[1] - 0.25 * c] as [number, number], th: [CRAWL.th[0] - 0.12 * c, CRAWL.th[1] + 0.12 * c] as [number, number] };
    return { x, p, shake: 0 };
  }
  if (t < 4.9) {
    const x = lerp(2.0, 2.05, er(t, 4.3, 4.9));
    const p = t < 4.6 ? mixP(CRAWL, KNEEL, er(t, 4.3, 4.6)) : mixP(KNEEL, STAND, er(t, 4.6, 4.9));
    return { x, p, shake: 0 };
  }
  if (t < 6.9) {
    const x = lerp(2.05, 3.6, (t - 4.9) / 2.0);
    return { x, p: mixP(STAND, walkPose(x, 0.44), er(t, 4.9, 5.1)), shake: 0 };
  }
  if (t < 7.3) {
    const u = (t - 6.9) / 0.4, x = 3.6 + 0.6 * (u * (2 - u) * 0.5 + u * 0.5);
    return { x, p: mixP(walkPose(x, 0.44), STAND, er(t, 7.1, 7.3)), shake: 0 };
  }
  if (t < 10.4) {
    return { x: 4.2, p: mixP(STAND, REACH, er(t, 7.3, 7.6)), shake: 0 };
  }
  const x = lerp(4.2, 4.85, (t - 10.4) / 1.6);
  return { x, p: mixP(REACH, walkPose(x, 0.36, true), er(t, 10.4, 10.65)), shake: 0 };
};

type V = [number, number];
const joints = (x: number, p: Pose, t: number, shake: number) => {
  const jx = shake * Math.sin(t * 61), jt = shake * 3 * Math.sin(t * 47);
  const legH = (i: number) => LT * Math.cos(p.th[i]) + LS * Math.cos(p.sh[i]);
  const hy = ground(x) + Math.max(legH(0), legH(1));
  const H: V = [x + jx, hy];
  const tor = p.tor + jt;
  const knee = (i: number): V => [H[0] + LT * Math.sin(p.th[i]), H[1] - LT * Math.cos(p.th[i])];
  const foot = (i: number): V => { const k = knee(i); return [k[0] + LS * Math.sin(p.sh[i]), k[1] - LS * Math.cos(p.sh[i])]; };
  const N: V = [H[0] + TOR * Math.sin(tor), H[1] + TOR * Math.cos(tor)];
  const ha = tor + p.hd;
  const head: V = [N[0] + (0.03 + HEAD) * Math.sin(ha), N[1] + (0.03 + HEAD) * Math.cos(ha)];
  const S: V = [N[0] - 0.02 * Math.sin(tor), N[1] - 0.02 * Math.cos(tor)];
  const elbow = (i: number): V => [S[0] + LU * Math.sin(p.ua[i]), S[1] - LU * Math.cos(p.ua[i])];
  const hand = (i: number): V => { const e = elbow(i); return [e[0] + LF * Math.sin(p.fa[i]), e[1] - LF * Math.cos(p.fa[i])]; };
  return { H, N, head, S, knee, foot, elbow, hand };
};

const Figure: React.FC<{ J: ReturnType<typeof joints> }> = ({ J }) => {
  const P = (v: V) => `${v[0]},${-v[1]}`;
  const limb = (a: V, b: V, c: V) => `M${P(a)} L${P(b)} L${P(c)}`;
  const parts = (i: number) => [limb(J.H, J.knee(i), J.foot(i)), limb(J.S, J.elbow(i), J.hand(i))];
  const body = `M${P(J.H)} L${P(J.N)}`;
  const draw = (stroke: string, w: number, op: number, filter?: string) => (
    <g stroke={stroke} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={op} filter={filter}>
      {parts(1).map((d, k) => <path key={`b${k}`} d={d} opacity={0.72} />)}
      <path d={body} />
      {parts(0).map((d, k) => <path key={`f${k}`} d={d} />)}
      <circle cx={J.head[0]} cy={-J.head[1]} r={HEAD} fill={stroke} stroke="none" />
    </g>
  );
  return (
    <g>
      {draw(GOLD, 0.085, 0.55, "url(#blurFig)")}
      {draw(WHITE, 0.045, 1)}
    </g>
  );
};

// ------------------------------------------------------------------ peças
const arcPath = (r: number) => `M${-r},0 A${r},${r} 0 0 1 ${r},0`;
const Star: React.FC<{ x: number; y: number; r: number; op: number; glow: number }> = ({ x, y, r, op, glow }) => {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    return `${x + rr * Math.cos(a)},${-y + rr * Math.sin(a)}`;
  }).join(" ");
  return (
    <g opacity={op}>
      <circle cx={x} cy={-y} r={r * 4.2 * glow} fill="url(#starGlow)" />
      <polygon points={pts} fill={GOLD} stroke="#fff3c9" strokeWidth={r * 0.12} filter="url(#blurSoft)" opacity={0.9} />
      <polygon points={pts} fill="#ffd773" />
    </g>
  );
};
const ArcLabel: React.FC<{ id: string; r: number; text: string; color: string; at: number; op: number; size?: number }> = ({ id, r, text, color, at, op, size = 0.095 }) => (
  <g opacity={op}>
    <path id={id} d={arcPath(r + 0.035)} fill="none" />
    <text fill={color} fontFamily={BARLOW} fontWeight={700} fontSize={size} letterSpacing={size * 0.32}>
      <textPath href={`#${id}`} startOffset={`${at * 100}%`} textAnchor="middle">{text}</textPath>
    </text>
  </g>
);

// ------------------------------------------------------------------ câmera
const CAM: [number, number, number, number][] = [
  [0, 1.0, 0.95, 300], [2.6, 1.55, 0.9, 340], [4.6, 2.4, 0.88, 340], [6.6, 3.55, 1.0, 330], [7.9, 4.1, 1.08, 360],
  [9.2, 0.6, 2.9, 100], [10.6, 5.0, 1.45, 200], [12, 5.15, 1.45, 206],
];
const camAt = (t: number) => {
  let i = 0; while (i < CAM.length - 2 && t > CAM[i + 1][0]) i++;
  const [t0, x0, y0, s0] = CAM[i], [t1, x1, y1, s1] = CAM[i + 1];
  const k = er(t, t0, t1);
  const s = Math.exp(lerp(Math.log(s0), Math.log(s1), k));
  // o alvo segue a parte já feita do zoom, para nada sair do quadro no meio
  const kz = Math.abs(Math.log(s1) - Math.log(s0)) > 0.05 ? (Math.log(s) - Math.log(s0)) / (Math.log(s1) - Math.log(s0)) : k;
  return { cx: lerp(x0, x1, kz), cy: lerp(y0, y1, kz), s };
};

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    f7.load().then((f) => { document.fonts.add(f); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

export const ZonasConforto: React.FC = () => {
  useFonts();
  const t = Math.min(useCurrentFrame() / FPS, CARD_T + 0.5);
  const { cx, cy, s } = camAt(t);
  const fig = figAt(t);
  const J = joints(fig.x, fig.p, t, fig.shake);

  // bolha do conforto: empurrada pelas mãos, depois estoura de volta e cresce no fim
  const hand = J.hand(0);
  const hAng = Math.atan2(hand[1], hand[0]), hDist = Math.hypot(hand[0], hand[1]) + 0.02;
  const pushAmt = t < 1.8 ? Math.max(0, hDist - 1) : 0;
  const snap = t >= 1.8 ? 0.3 * Math.exp(-(t - 1.8) * 6) * Math.cos((t - 1.8) * 22) : 0;
  const R = lerp(1, R_NEW, er(t, 8.2, 9.3));
  const domePts: string[] = [];
  for (let i = 0; i <= 90; i++) {
    const a = Math.PI - (i / 90) * Math.PI;
    const g = Math.exp(-Math.pow((a - (t < 1.8 ? hAng : 0.55)) / 0.32, 2));
    const r = R + (pushAmt + snap * (1 - er(t, 8.2, 8.6))) * g;
    domePts.push(`${r * Math.cos(a)},${-r * Math.sin(a)}`);
  }
  const dome = `M${domePts.join(" L")} Z`;

  // zona do medo reage quando ele chega perto
  const near = clamp01(1 - Math.abs(fig.x + 0.15 - R_FEAR) / 0.35) * (t > 2.2 && t < 4.4 ? 1 : 0);
  const fearJit = near * 0.012 * Math.sin(t * 53);
  const oldK = er(t, 8.2, 9.0);
  const oldOp = lerp(1, 0.22, oldK), labOp = 1 - er(t, 8.15, 8.55);
  const fearCol = oldK > 0.5 ? WHITE : RED;

  // meta
  const grab = t > 7.55;
  const hm = J.hand(0), hm2 = J.hand(1);
  const star = grab ? (t < 10.4 ? [(hm[0] + hm2[0]) / 2, (hm[1] + hm2[1]) / 2 + 0.07] : [hm[0], hm[1] + 0.07]) : [4.22, 1.16 + 0.025 * Math.sin(t * 2.2)];
  const pulse = clamp01((t - 7.6) / 0.8);
  const newFearK = er(t, 9.8, 10.7);
  const newStarOp = er(t, 10.2, 10.7);

  const groundY = 960 + cy * s;
  const scene = (
    <g>
      {/* chão, degraus e plataforma */}
      <line x1={-40} y1={0} x2={40} y2={0} stroke="#2e2f35" strokeWidth={0.01} />
      <polygon points={`3.05,0 3.05,${-STEP_H} 3.15,${-STEP_H} 3.15,${-2 * STEP_H} 3.25,${-2 * STEP_H} 3.25,${-PLAT} 12,${-PLAT} 12,0`} fill="#111217" stroke="#3a3b43" strokeWidth={0.008} />
      {/* bolha do conforto */}
      <path d={dome} fill="url(#domeGrad)" stroke="#f6e7c4" strokeWidth={0.014} filter="url(#glow)" />
      {/* zonas */}
      <path d={arcPath(R_FEAR + fearJit)} fill="none" stroke={fearCol} strokeWidth={0.014 + near * 0.01} opacity={oldOp} filter="url(#glow)" />
      <path d={arcPath(R_LEARN)} fill="none" stroke={WHITE} strokeWidth={0.012} opacity={oldOp * 0.85} filter="url(#glow)" />
      <path d={arcPath(R_GROW)} fill="none" stroke={WHITE} strokeWidth={0.012} opacity={oldOp * 0.85} filter="url(#glow)" />
      <ArcLabel id="l0" r={1} text="ZONA DE CONFORTO" color={WHITE} at={0.5} op={labOp * (1 - er(t, 1.7, 2.1))} size={0.08} />
      <ArcLabel id="l1" r={R_FEAR} text="ZONA DO MEDO" color={RED} at={0.63} op={labOp} />
      <ArcLabel id="l2" r={R_LEARN} text="ZONA DE APRENDIZADO" color={WHITE} at={0.62} op={labOp * 0.9} />
      <ArcLabel id="l3" r={R_GROW} text="ZONA DE CRESCIMENTO" color={WHITE} at={0.68} op={labOp * 0.9} />
      <ArcLabel id="l4" r={R_NEW} text="NOVA ZONA DE CONFORTO" color="#f6e7c4" at={0.74} op={er(t, 9.0, 9.5)} size={0.2} />
      {/* novo medo e nova meta */}
      {newFearK > 0 && <path d={arcPath(R_NEWFEAR)} fill="none" stroke={RED} strokeWidth={0.02} pathLength={1} strokeDasharray="1 1" strokeDashoffset={-(1 - newFearK)} filter="url(#glow)" />}
      <ArcLabel id="l5" r={R_NEWFEAR} text="ZONA DO MEDO" color={RED} at={0.79} op={er(t, 10.4, 10.9)} size={0.13} />
      {newStarOp > 0 && <Star x={6.95} y={1.25 + 0.03 * Math.sin(t * 2.4)} r={0.065} op={newStarOp} glow={1 + 0.15 * Math.sin(t * 4)} />}
      {/* boneco e meta */}
      <Figure J={J} />
      {pulse > 0 && pulse < 1 && <circle cx={star[0]} cy={-star[1]} r={0.05 + 0.55 * pulse} fill="none" stroke={GOLD} strokeWidth={0.012} opacity={0.7 * (1 - pulse)} />}
      <Star x={star[0]} y={star[1]} r={0.065} op={1} glow={grab ? 1.3 + 0.4 * (1 - pulse) : 1 + 0.12 * Math.sin(t * 4)} />
    </g>
  );

  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="domeGrad" gradientUnits="userSpaceOnUse" cx={0} cy={0} r={R}>
            <stop offset="0" stopColor="#fff1cf" stopOpacity={0.32} />
            <stop offset="0.65" stopColor="#c9a96a" stopOpacity={0.12} />
            <stop offset="1" stopColor="#f6e7c4" stopOpacity={0.06} />
          </radialGradient>
          <radialGradient id="starGlow">
            <stop offset="0" stopColor="#ffcf66" stopOpacity={0.75} />
            <stop offset="0.4" stopColor="#f2a83a" stopOpacity={0.25} />
            <stop offset="1" stopColor="#f2a83a" stopOpacity={0} />
          </radialGradient>
          <filter id="glow" filterUnits="userSpaceOnUse" x={-40} y={-40} width={80} height={80}>
            <feGaussianBlur stdDeviation={0.022} result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <filter id="blurFig" filterUnits="userSpaceOnUse" x={-40} y={-40} width={80} height={80}><feGaussianBlur stdDeviation={0.03} /></filter>
          <filter id="blurSoft" filterUnits="userSpaceOnUse" x={-40} y={-40} width={80} height={80}><feGaussianBlur stdDeviation={0.015} /></filter>
          <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={BG} stopOpacity={0.35} />
            <stop offset="1" stopColor={BG} stopOpacity={1} />
          </linearGradient>
        </defs>
        <g transform={`translate(${540 - cx * s},${960 + cy * s}) scale(${s})`}>
          {scene}
          <g transform="scale(1,-1)" opacity={0.16}>{scene}</g>
        </g>
        <rect x={0} y={groundY + 1} width={1080} height={Math.max(0, 1920 - groundY)} fill="url(#fade)" />
      </svg>
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 500, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
    </AbsoluteFill>
  );
};
