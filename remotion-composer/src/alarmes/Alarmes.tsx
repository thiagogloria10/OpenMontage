import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// ==================================================================
// "ALARMES" — desenhado em código
// + cena extra "NA MANHÃ SEGUINTE": acorda no 1º alarme e se arruma para trabalhar.
// Tudo em SVG, áudio próprio (efeitos sintetizados em sfx.py).
// ==================================================================
const D = "alarmes";
export const TOTAL = 33.5;
const GOLD = "#E8B84A";
const INK = "#15151a";
const HEAD = "#f7efc6";
const BARLOW = "'Barlow Condensed', sans-serif";
const INTER = "Inter, sans-serif";

const clampO = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ramp = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clampO);
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const er = (t: number, a: number, b: number) => ease(ramp(t, a, b));
const pulse = (t: number, a: number, b: number) => (t >= a && t < b ? 1 : 0);
type Pt = [number, number];
const mixP = (a: Pt, b: Pt, k: number): Pt => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];

// ------------------------------------------------------------------ linha do tempo
const T = {
  phone: 0.75, // close do celular com os alarmes
  wideNight: 2.5, // quarto à noite, larga o celular e dorme
  fadeN: 3.3, // escurece
  morning: 5.9, // manhã: sonecas 6:45 … 7:45
  dim: 11.9,
  close: 13.5, // close: dormindo feliz, 8:59, pânico
  shock: 16.9,
  jump: 19.3,
  card: 20.1, // NA MANHÃ SEGUINTE
  dawn: 21.8, // 5:30 — acorda no primeiro alarme
  corner: 24.4, // se arrumando
  end: 29.5, // frase final
};
const SNOOZE = ["6:45", "7:00", "7:15", "7:30", "7:45"];
const snoozeAt = (i: number) => T.morning + 1.2 * i;

// ------------------------------------------------------------------ rosto
type Expr = "smug" | "sleep" | "groggy" | "open" | "shock" | "happy" | "calm";
const Face: React.FC<{ x: number; y: number; r: number; e: Expr; look?: Pt; t: number }> = ({ x, y, r, e, look = [0, 0], t }) => {
  const ex = r * 0.34, ey = -r * 0.1, er_ = r * 0.3;
  const eyes = [-1, 1].map((s) => [x + s * ex + look[0] * r * 0.12, y + ey + look[1] * r * 0.08] as Pt);
  const sw = r * 0.08;
  const eye = (p: Pt, i: number) => {
    if (e === "sleep" || e === "calm") {
      return <path key={i} d={`M${p[0] - er_ * 0.85} ${p[1]} Q ${p[0]} ${p[1] + er_ * (e === "sleep" ? 0.75 : 0.55)} ${p[0] + er_ * 0.85} ${p[1]}`} stroke={INK} strokeWidth={sw} fill="none" strokeLinecap="round" />;
    }
    if (e === "groggy" && i === 0) {
      return <path key={i} d={`M${p[0] - er_ * 0.8} ${p[1]} L ${p[0] + er_ * 0.8} ${p[1] + 2}`} stroke={INK} strokeWidth={sw} strokeLinecap="round" />;
    }
    const big = e === "shock" ? 1.3 : e === "happy" ? 1.0 : 1;
    const rr = er_ * big;
    const pr = e === "shock" ? rr * 0.22 : rr * 0.42;
    const lid = e === "smug" ? 0.55 : e === "groggy" ? 0.5 : 0;
    const px = p[0] + look[0] * rr * 0.4, py = p[1] + look[1] * rr * 0.35 + (lid ? rr * 0.25 : 0);
    const id = `lid${i}${Math.round(x)}${Math.round(y)}`;
    return (
      <g key={i}>
        <circle cx={p[0]} cy={p[1]} r={rr} fill="#fff" stroke={INK} strokeWidth={sw} />
        <clipPath id={id}><circle cx={p[0]} cy={p[1]} r={rr - sw / 2} /></clipPath>
        <circle cx={px} cy={py} r={pr} fill={INK} clipPath={`url(#${id})`} />
        {e === "shock" && <circle cx={p[0]} cy={p[1]} r={rr * 0.62} fill="none" stroke={INK} strokeWidth={sw * 0.5} opacity={0.5} />}
        {lid > 0 && (
          <g clipPath={`url(#${id})`}>
            <rect x={p[0] - rr} y={p[1] - rr} width={rr * 2} height={rr * 2 * lid} fill={HEAD} />
            <line x1={p[0] - rr} y1={p[1] - rr + rr * 2 * lid} x2={p[0] + rr} y2={p[1] - rr + rr * 2 * lid} stroke={INK} strokeWidth={sw} />
          </g>
        )}
      </g>
    );
  };
  const my = y + r * 0.45;
  let mouth: React.ReactNode = null;
  if (e === "smug") mouth = <path d={`M${x - r * 0.05} ${my} q ${r * 0.18} ${-r * 0.02} ${r * 0.3} ${-r * 0.1}`} stroke={INK} strokeWidth={sw} fill="none" strokeLinecap="round" />;
  else if (e === "sleep" || e === "calm" || e === "happy") mouth = <path d={`M${x - r * 0.2} ${my - r * 0.05} Q ${x} ${my + r * (e === "happy" ? 0.22 : 0.14)} ${x + r * 0.2} ${my - r * 0.05}`} stroke={INK} strokeWidth={sw} fill={e === "happy" ? "#fff" : "none"} strokeLinecap="round" />;
  else if (e === "groggy" || e === "open") mouth = <line x1={x - r * 0.12} y1={my} x2={x + r * 0.12} y2={my} stroke={INK} strokeWidth={sw} strokeLinecap="round" />;
  else if (e === "shock") mouth = <ellipse cx={x + look[0] * r * 0.1} cy={my + r * 0.05} rx={r * 0.17} ry={r * 0.22 + Math.sin(t * 40) * r * 0.015} fill={INK} />;
  const brows =
    e === "smug" ? (
      <g stroke={INK} strokeWidth={sw} strokeLinecap="round" fill="none">
        <path d={`M${eyes[0][0] - er_} ${eyes[0][1] - er_ * 1.25} q ${er_} ${-er_ * 0.25} ${er_ * 1.9} ${er_ * 0.15}`} />
        <path d={`M${eyes[1][0] - er_ * 0.9} ${eyes[1][1] - er_ * 1.7} q ${er_} ${-er_ * 0.6} ${er_ * 1.8} ${er_ * 0.1}`} />
      </g>
    ) : e === "shock" ? (
      <g stroke={INK} strokeWidth={sw} strokeLinecap="round" fill="none">
        {eyes.map((p, i) => <path key={i} d={`M${p[0] - er_} ${p[1] - er_ * 1.85} q ${er_} ${-er_ * 0.6} ${er_ * 2} 0`} />)}
      </g>
    ) : null;
  return (
    <g>
      {eyes.map(eye)}
      {brows}
      {mouth}
    </g>
  );
};
const Head: React.FC<{ x: number; y: number; r: number; e: Expr; look?: Pt; t: number; blank?: boolean }> = (p) => (
  <g>
    <circle cx={p.x} cy={p.y} r={p.r} fill={HEAD} stroke={INK} strokeWidth={p.r * 0.11} />
    {!p.blank && <Face {...p} />}
  </g>
);

// ------------------------------------------------------------------ peças
const Phone: React.FC<{ x: number; y: number; rot?: number; s?: number; ring?: number; t: number }> = ({ x, y, rot = 0, s = 1, ring = 0, t }) => {
  const sh = ring > 0 ? Math.sin(t * 90) * 2.5 : 0;
  return (
    <g transform={`translate(${x + sh},${y}) rotate(${rot}) scale(${s})`}>
      {ring > 0 && (
        <g opacity={ring}>
          <circle r={70} fill="#dff2ff" opacity={0.25} />
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            return <line key={i} x1={Math.cos(a) * 34} y1={Math.sin(a) * 34} x2={Math.cos(a) * (50 + 6 * Math.sin(t * 30))} y2={Math.sin(a) * (50 + 6 * Math.sin(t * 30))} stroke="#fff" strokeWidth={4} strokeLinecap="round" />;
          })}
        </g>
      )}
      <rect x={-16} y={-27} width={32} height={54} rx={6} fill={INK} stroke="#000" strokeWidth={2} />
      <rect x={-12.5} y={-23} width={25} height={46} rx={3} fill={ring > 0 ? "#eaf7ff" : "#23232b"} />
    </g>
  );
};

// braço: ombro → mão, cotovelo dobrado para o lado "bend"
const Arm: React.FC<{ s: Pt; h: Pt; color?: string; w?: number; bend?: number }> = ({ s, h, color = "#6f82b5", w = 13, bend = 1 }) => {
  const mx = (s[0] + h[0]) / 2, my = (s[1] + h[1]) / 2;
  const dx = h[0] - s[0], dy = h[1] - s[1];
  const L = Math.hypot(dx, dy) || 1;
  const k = (Math.max(0, 60 - L * 0.25) + 6) * bend;
  const e: Pt = [mx - (dy / L) * k, my + (dx / L) * k];
  const d = `M${s[0]} ${s[1]} Q ${e[0]} ${e[1]} ${h[0]} ${h[1]}`;
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} stroke={INK} strokeWidth={w + 9} />
      <path d={d} stroke={color} strokeWidth={w} />
      <circle cx={h[0]} cy={h[1]} r={w * 0.85} fill={INK} />
    </g>
  );
};

// tronco (camisa) do pescoço ao quadril
const Torso: React.FC<{ n: Pt; hp: Pt; color: string; tie?: boolean; w?: number }> = ({ n, hp, color, tie, w = 52 }) => {
  const dx = hp[0] - n[0], dy = hp[1] - n[1];
  const L = Math.hypot(dx, dy) || 1;
  const px = -dy / L, py = dx / L;
  const ux = dx / L, uy = dy / L;
  // corpo arredondado (ombros redondos, cintura levemente mais fina, quadril redondo)
  const loc: Pt[] = [[0, -0.2 * w], [0.8 * w, -0.08 * w], [1.05 * w, 0.4 * w], [0.92 * w, L * 0.55], [0.9 * w, L * 0.95], [0.45 * w, L + 0.25 * w], [-0.45 * w, L + 0.25 * w], [-0.9 * w, L * 0.95], [-0.92 * w, L * 0.55], [-1.05 * w, 0.4 * w], [-0.8 * w, -0.08 * w]];
  const g: Pt[] = loc.map(([v, u]) => [n[0] + ux * u + px * v, n[1] + uy * u + py * v]);
  let d = `M${(g[g.length - 1][0] + g[0][0]) / 2} ${(g[g.length - 1][1] + g[0][1]) / 2}`;
  g.forEach((q, i) => { const r = g[(i + 1) % g.length]; d += ` Q ${q[0]} ${q[1]} ${(q[0] + r[0]) / 2} ${(q[1] + r[1]) / 2}`; });
  return (
    <g>
      <path d={d + " Z"} fill={color} stroke={INK} strokeWidth={7} strokeLinejoin="round" />
      {tie && (
        <g>
          <path d={`M${n[0] - 14} ${n[1] + 2} L ${n[0]} ${n[1] + 18} L ${n[0] + 14} ${n[1] + 2} Z`} fill={GOLD} stroke={INK} strokeWidth={4} />
          <path d={`M${n[0] - 8} ${n[1] + 18} L ${n[0] + 8} ${n[1] + 18} L ${n[0] + 13} ${n[1] + 120} L ${n[0]} ${n[1] + 138} L ${n[0] - 13} ${n[1] + 120} Z`} fill={GOLD} stroke={INK} strokeWidth={4} strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
};

// ------------------------------------------------------------------ quarto (reto e simétrico, mundo 1080×1920)
type Mode = { night: number; dawn: number };
const WALL_Y = 1180;

const Window: React.FC<{ m: Mode }> = ({ m }) => {
  const sky1 = m.night > 0.5 ? "#0f1838" : m.dawn > 0.5 ? "#f2a37a" : "#9fd0ee";
  const sky2 = m.night > 0.5 ? "#26315e" : m.dawn > 0.5 ? "#f6d3a0" : "#d5ecf8";
  const lit = m.night > 0.5 || m.dawn > 0.5;
  const X = 420, Y = 250, W = 440, H = 490;
  return (
    <g>
      <defs>
        <linearGradient id={`sky${m.night}${m.dawn}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky1} />
          <stop offset="1" stopColor={sky2} />
        </linearGradient>
        <clipPath id="win"><rect x={X} y={Y} width={W} height={H} /></clipPath>
      </defs>
      <rect x={X - 20} y={Y - 20} width={W + 40} height={H + 40} fill="#ece7dd" stroke={INK} strokeWidth={6} />
      <g clipPath="url(#win)">
        <rect x={X} y={Y} width={W} height={H} fill={`url(#sky${m.night}${m.dawn})`} />
        {m.night > 0.5 && [[460, 300], [520, 420], [600, 290], [700, 450], [820, 310], [470, 500], [800, 520]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3} fill="#fff" opacity={0.8} />)}
        <path d={`M${X} 560 L500 500 L580 550 L640 480 L720 545 L790 495 L${X + W} 550 L${X + W} ${Y + H} L${X} ${Y + H} Z`} fill={m.night > 0.5 ? "#1c2850" : m.dawn > 0.5 ? "#b88a9c" : "#89a8cc"} />
        <path d={`M${X} 620 Q 480 590 540 610 Q 640 580 740 610 Q 800 590 ${X + W} 610 L${X + W} ${Y + H} L${X} ${Y + H} Z`} fill={m.night > 0.5 ? "#16233f" : "#6f9a62"} />
        {[[440, 640, 80, 90], [545, 655, 70, 75], [665, 635, 80, 100], [770, 650, 75, 85]].map(([x, y, w, h], i) => (
          <g key={i}>
            <rect x={x} y={y} width={w} height={h} fill={m.night > 0.5 ? "#2a3150" : "#e9dccb"} stroke={INK} strokeWidth={3} />
            <path d={`M${x - 6} ${y} L${x + w / 2} ${y - 30} L${x + w + 6} ${y} Z`} fill={m.night > 0.5 ? "#3b2a3a" : "#a8564a"} stroke={INK} strokeWidth={3} />
            {[0, 1].map((j) => <rect key={j} x={x + 10 + j * (w - 34)} y={y + 20} width={14} height={18} fill={lit ? "#ffcf6a" : "#9cc4dc"} stroke={INK} strokeWidth={2} />)}
          </g>
        ))}
      </g>
      <line x1={640} y1={Y} x2={640} y2={Y + H} stroke="#ece7dd" strokeWidth={18} />
      <line x1={640} y1={Y} x2={640} y2={Y + H} stroke={INK} strokeWidth={3} />
      <line x1={X} y1={Y + H / 2} x2={X + W} y2={Y + H / 2} stroke="#ece7dd" strokeWidth={14} />
      <line x1={X} y1={Y + H / 2} x2={X + W} y2={Y + H / 2} stroke={INK} strokeWidth={3} />
      <rect x={X - 40} y={Y + H + 20} width={W + 80} height={30} fill="#ece7dd" stroke={INK} strokeWidth={5} />
    </g>
  );
};

const Curtain: React.FC<{ x: number; w: number }> = ({ x, w }) => (
  <g>
    <path d={`M${x} 205 L${x + w} 205 L ${x + w} 900 Q ${x + w / 2} 915 ${x} 900 Z`} fill="#3d62a2" stroke={INK} strokeWidth={6} strokeLinejoin="round" />
    {[0.25, 0.5, 0.75].map((k, i) => <line key={i} x1={x + w * k} y1={215} x2={x + w * k} y2={895} stroke="#2a4a84" strokeWidth={8} />)}
  </g>
);

const Room: React.FC<{ m: Mode }> = ({ m }) => (
  <g>
    <rect x={-400} y={-400} width={1900} height={WALL_Y + 400} fill="#d8cfbf" />
    {[...Array(9)].map((_, i) => <line key={i} x1={-400} y1={80 + i * 120} x2={1500} y2={80 + i * 120} stroke="#cfc5b3" strokeWidth={2} />)}
    {/* quadro do violão */}
    <g>
      <rect x={80} y={380} width={200} height={220} fill="#b5652b" stroke={INK} strokeWidth={6} />
      <rect x={100} y={400} width={160} height={180} fill="#f1ece0" stroke={INK} strokeWidth={3} />
      <rect x={118} y={418} width={124} height={144} fill="#a9c6dc" stroke={INK} strokeWidth={3} />
      <circle cx={142} cy={442} r={11} fill="#f4f1ea" />
      <path d="M118 530 Q 160 505 190 525 Q 220 510 242 528 L242 562 L118 562 Z" fill="#8fb0c8" />
      <g transform="translate(182,500) rotate(38) scale(0.85)">
        <rect x={-6} y={-95} width={12} height={70} fill="#7a4a24" stroke={INK} strokeWidth={3} />
        <rect x={-10} y={-108} width={20} height={16} rx={3} fill="#5a3618" stroke={INK} strokeWidth={3} />
        <ellipse cx={0} cy={-8} rx={26} ry={24} fill="#d9822b" stroke={INK} strokeWidth={4} />
        <ellipse cx={0} cy={28} rx={33} ry={30} fill="#d9822b" stroke={INK} strokeWidth={4} />
        <circle cx={0} cy={4} r={8} fill={INK} />
      </g>
    </g>
    <Window m={m} />
    <line x1={300} y1={200} x2={980} y2={200} stroke="#4a4a52" strokeWidth={10} strokeLinecap="round" />
    <circle cx={300} cy={200} r={12} fill="#4a4a52" stroke={INK} strokeWidth={3} />
    <circle cx={980} cy={200} r={12} fill="#4a4a52" stroke={INK} strokeWidth={3} />
    <Curtain x={320} w={110} />
    <Curtain x={850} w={110} />
    {/* rodapé e chão (tábuas simétricas) */}
    <rect x={-400} y={WALL_Y} width={1900} height={1000} fill="#c99a68" />
    {[...Array(15)].map((_, i) => <line key={i} x1={540 + (i - 7) * 150} y1={WALL_Y} x2={540 + (i - 7) * 300} y2={2100} stroke="#a97c4e" strokeWidth={4} />)}
    <rect x={-400} y={WALL_Y - 22} width={1900} height={24} fill="#efe9de" stroke={INK} strokeWidth={4} />
    <path d="M200 1470 L880 1470 L960 1640 L120 1640 Z" fill="#7091bd" stroke={INK} strokeWidth={5} strokeLinejoin="round" />
    <path d="M232 1492 L848 1492 L912 1618 L168 1618 Z" fill="none" stroke="#a8bfdc" strokeWidth={10} strokeLinejoin="round" />
  </g>
);

const BedPost: React.FC<{ x: number; top: number; w: number }> = ({ x, top, w }) => (
  <g>
    <rect x={x - w / 2} y={top} width={w} height={1395 - top} rx={6} fill="#b8652a" stroke={INK} strokeWidth={7} />
    <rect x={x - w / 2 - 8} y={top - 8} width={w + 16} height={22} rx={6} fill="#a65a24" stroke={INK} strokeWidth={5} />
    <circle cx={x} cy={top - 34} r={w * 0.55} fill="#c96a2c" stroke={INK} strokeWidth={6} />
    <circle cx={x - 8} cy={top - 44} r={7} fill="#e08a4e" />
  </g>
);
const Headboard: React.FC = () => (
  <g>
    {/* cabeceira alta (esquerda) */}
    <path d="M110 1240 L110 880 Q 150 820 190 880 L190 1240 Z" fill="#b8652a" stroke={INK} strokeWidth={7} strokeLinejoin="round" />
    <BedPost x={150} top={850} w={56} />
  </g>
);
const Pillow: React.FC<{ dent?: number }> = () => (
  <g>
    <rect x={190} y={962} width={210} height={98} rx={44} fill="#a9c8c4" stroke={INK} strokeWidth={6} />
    <path d="M225 990 Q 290 980 350 990 M 240 1035 Q 300 1042 360 1035" stroke="#7fa6a2" strokeWidth={5} fill="none" />
  </g>
);
const Mattress: React.FC = () => (
  <rect x={180} y={1030} width={790} height={58} fill="#5f7fbb" stroke={INK} strokeWidth={6} />
);
const BedFront: React.FC = () => (
  <g strokeLinejoin="round">
    <rect x={180} y={1088} width={790} height={74} fill="#4a68a2" stroke={INK} strokeWidth={6} />
    <rect x={165} y={1162} width={820} height={56} fill="#b8652a" stroke={INK} strokeWidth={6} />
    <line x1={170} y1={1176} x2={980} y2={1176} stroke="#d6884c" strokeWidth={5} />
    <rect x={215} y={1218} width={40} height={175} fill="#9a5222" stroke={INK} strokeWidth={5} />
    <rect x={895} y={1218} width={40} height={175} fill="#9a5222" stroke={INK} strokeWidth={5} />
    {/* pé da cama (direita) */}
    <path d="M950 1240 L950 1000 Q 985 960 1020 1000 L1020 1240 Z" fill="#b8652a" stroke={INK} strokeWidth={7} />
    <BedPost x={985} top={980} w={54} />
  </g>
);

const Nightstand: React.FC = () => (
  <g transform="translate(-100,-118)">
    <rect x={-60} y={1250} width={220} height={250} fill="#e9c47c" stroke={INK} strokeWidth={6} />
    <rect x={-60} y={1236} width={232} height={24} fill="#f0cf8c" stroke={INK} strokeWidth={5} />
    {[0, 1].map((i) => (
      <g key={i}>
        <rect x={-40} y={1280 + i * 105} width={180} height={88} fill="#f4efe4" stroke={INK} strokeWidth={5} />
        <line x1={40} y1={1320 + i * 105} x2={110} y2={1320 + i * 105} stroke={INK} strokeWidth={7} strokeLinecap="round" />
      </g>
    ))}
    <rect x={-50} y={1500} width={20} height={24} fill="#c9a060" stroke={INK} strokeWidth={4} />
    <rect x={130} y={1500} width={20} height={24} fill="#c9a060" stroke={INK} strokeWidth={4} />
    <rect x={90} y={1180} width={60} height={58} rx={6} fill="#d9d2c4" stroke={INK} strokeWidth={5} />
    {[[-40, -70], [-10, -95], [25, -80], [50, -55], [-55, -35]].map(([dx, dy], i) => (
      <path key={i} d={`M120 1185 Q ${120 + dx * 0.4} ${1185 + dy * 0.6} ${120 + dx} ${1185 + dy}`} stroke="#3e7a3a" strokeWidth={5} fill="none" />
    ))}
    {[[-40, -70], [-10, -95], [25, -80], [50, -55], [-55, -35]].map(([dx, dy], i) => (
      <ellipse key={i} cx={120 + dx} cy={1185 + dy} rx={16} ry={10} transform={`rotate(${dx > 0 ? -30 : 30},${120 + dx},${1185 + dy})`} fill="#5fa055" stroke={INK} strokeWidth={4} />
    ))}
  </g>
);

// cobertor reto sobre a cama: k = 0 deitado, 1 sentado (desce até a cintura); thrown = jogado depois do pulo
const Blanket: React.FC<{ k?: number; thrown?: number; breath?: number; neat?: number }> = ({ k = 0, thrown = 0, breath = 0 }) => {
  const dy = k * 45;
  const b = breath * 5;
  const tx = thrown * 140;
  return (
    <g strokeLinejoin="round" transform={`translate(${tx},0)`}>
      <path
        d={`M372 ${1040 + dy} Q 384 ${972 + dy - b} 450 ${964 + dy - b} Q 560 ${956 - b} 690 ${970 - b} Q 780 ${1000 - b} 840 ${982} Q 900 970 960 ${990} Q 985 1000 985 1040 L 990 1190 Q 940 1205 890 1192 Q 830 1206 770 1192 Q 700 1206 630 1192 Q 560 1206 490 1192 Q 420 1206 372 1192 Z`}
        fill="#55555d"
        stroke={INK}
        strokeWidth={7}
      />
      <g stroke="#3a3a41" strokeWidth={6} fill="none" strokeLinecap="round">
        <path d="M470 1050 Q 520 1070 580 1060" />
        <path d="M680 1040 Q 740 1060 800 1045" />
        <path d="M520 1130 L 520 1185 M 700 1120 L 700 1185 M 880 1110 L 880 1185" />
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ cenas na cama
const HEAD0: Pt = [318, 958];
const PHONE_BED: Pt = [245, 1068];
type BedState = {
  head: Pt;
  e: Expr;
  look?: Pt;
  hand?: Pt | null; // mão visível (fora do cobertor)
  phone: { p: Pt; rot: number; ring: number; inHand: boolean } | null;
  sit?: number;
  breath?: number;
  thrown?: number;
  gone?: boolean;
  shake?: number;
  blank?: boolean;
};
const Bed: React.FC<{ s: BedState; m: Mode; t: number }> = ({ s, m, t }) => {
  const sit = s.sit ?? 0;
  const neck: Pt = [s.head[0] + 8, s.head[1] + 60];
  const hip: Pt = [lerp(460, 440, sit), 1050];
  const shoulder: Pt = mixP([372, 970], [neck[0] + 38, neck[1] + 24], sit);
  const shk = s.shake ? Math.sin(t * 70) * s.shake : 0;
  return (
    <g>
      <Room m={m} />
      <Headboard />
      <Mattress />
      <Pillow />
      {s.phone && !s.phone.inHand && <Phone x={s.phone.p[0]} y={s.phone.p[1]} rot={s.phone.rot} ring={s.phone.ring} t={t} s={1} />}
      {!s.gone && <Torso n={mixP([s.head[0] + 46, s.head[1] + 40], neck, sit)} hp={mixP([s.head[0] + 290, s.head[1] + 72], hip, sit)} color="#6f82b5" w={lerp(38, 41, sit)} />}
      <Blanket k={sit} breath={s.breath ?? 0} thrown={s.thrown ?? 0} />
      {!s.gone && (
        <g transform={`translate(${shk},0)`}>
          <Head x={s.head[0]} y={s.head[1]} r={62} e={s.e} look={s.look} t={t} blank={s.blank} />
          {s.hand && <Arm s={shoulder} h={s.hand} />}
          {s.phone && s.phone.inHand && <Phone x={s.phone.p[0]} y={s.phone.p[1]} rot={s.phone.rot} ring={s.phone.ring} t={t} s={1.15} />}
        </g>
      )}
      <BedFront />
      <Nightstand />
    </g>
  );
};

// overlay de noite/amanhecer (multiplica as cores do quarto)
const Tint: React.FC<{ m: Mode }> = ({ m }) => (
  <g>
    {m.night > 0 && <rect x={-500} y={-500} width={2200} height={3000} fill="#5a6aa0" opacity={m.night} style={{ mixBlendMode: "multiply" }} />}
    {m.dawn > 0 && <rect x={-500} y={-500} width={2200} height={3000} fill="#c99a9a" opacity={m.dawn * 0.75} style={{ mixBlendMode: "multiply" }} />}
    {m.night > 0.5 && (
      <g>
        <circle cx={770} cy={340} r={30} fill="#fff6d8" />
        <circle cx={770} cy={340} r={54} fill="#fff6d8" opacity={0.15} />
      </g>
    )}
  </g>
);

// ------------------------------------------------------------------ cena do celular (close)
const ROWS = [
  { h: "05:30", sub: "Uma vez", a: 0.85, b: 1.0 },
  { h: "06:00", sub: "Uma vez", a: 1.1, b: 1.25 },
  { h: "06:30", sub: "Todo dia", a: 1.35, b: 1.5 },
  { h: "07:00", sub: "Uma vez", a: 1.62, b: 1.77 },
  { h: "08:00", sub: "Uma vez", a: 1.92, b: 2.07 },
];
const PhoneClose: React.FC<{ t: number }> = ({ t }) => {
  const X = 330, Y = 470, W = 420, Hh = 860;
  // dedo: vai ao botão de cada alarme
  const keys: [number, Pt][] = [[0.75, [980, 1750]]];
  ROWS.forEach((r, i) => {
    const ty = Y + 168 + i * 124 + 50;
    keys.push([r.b - 0.1, [X + W - 62, ty + 20]]);
    keys.push([r.b + 0.08, [X + W - 62, ty + 20]]);
  });
  keys.push([2.5, [1000, 1500]]);
  let f: Pt = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const k = ease(ramp(t, keys[i - 1][0], keys[i][0]));
      f = mixP(keys[i - 1][1], keys[i][1], k);
      break;
    }
    f = keys[i][1];
  }
  const press = Math.max(0, ...ROWS.map((r) => (t >= r.b - 0.04 && t < r.b + 0.08 ? 1 : 0)));
  return (
    <g>
      <rect x={-200} y={-200} width={1480} height={2400} fill="#505056" />
      {/* mão esquerda segurando */}
      <path d="M-60 1900 L-60 1250 Q 120 1120 300 1060 Q 340 1050 340 1100 L 360 1340 Q 330 1500 260 1600 Q 160 1800 120 1900 Z" fill="#050507" />
      <ellipse cx={330} cy={1150} rx={46} ry={90} transform="rotate(-25,330,1150)" fill="#050507" />
      <g filter="url(#sombra)">
        <rect x={X} y={Y} width={W} height={Hh} rx={52} fill="#1a1a20" stroke="#5a5a66" strokeWidth={5} />
        <rect x={X + 16} y={Y + 16} width={W - 32} height={Hh - 32} rx={40} fill="#101015" />
        <rect x={X + W / 2 - 50} y={Y + 32} width={100} height={22} rx={11} fill="#000" />
        <text x={X + 46} y={Y + 128} fontFamily={INTER} fontWeight={700} fontSize={44} fill="#fff">Alarme</text>
        <circle cx={X + W - 66} cy={Y + 113} r={24} fill="#2f7bf6" />
        <text x={X + W - 66} y={Y + 126} fontFamily={INTER} fontWeight={700} fontSize={38} fill="#fff" textAnchor="middle">+</text>
        {ROWS.map((r, i) => {
          const ap = ramp(t, r.a, r.a + 0.12);
          if (ap <= 0) return null;
          const on = ramp(t, r.b, r.b + 0.08);
          const y = Y + 168 + i * 124;
          return (
            <g key={i} opacity={ap} transform={`translate(0,${(1 - ap) * 20})`}>
              <rect x={X + 34} y={y} width={W - 68} height={108} rx={20} fill="#26262f" />
              <text x={X + 58} y={y + 60} fontFamily={INTER} fontWeight={600} fontSize={46} fill="#fff">{r.h}</text>
              <text x={X + 60} y={y + 90} fontFamily={INTER} fontWeight={500} fontSize={20} fill="#9a9aa8">{r.sub}</text>
              <rect x={X + W - 128} y={y + 32} width={86} height={46} rx={23} fill={on > 0.5 ? "#2f7bf6" : "#55555f"} />
              <circle cx={X + W - 105 + on * 40} cy={y + 55} r={18} fill="#fff" />
            </g>
          );
        })}
      </g>
      {/* dedos da mão esquerda do lado direito */}
      {[0, 1, 2].map((i) => <ellipse key={i} cx={X + W + 18} cy={Y + 560 + i * 95} rx={48} ry={44} fill="#050507" />)}
      {/* indicador da mão direita */}
      <g transform={`translate(${f[0]},${f[1]}) scale(${1 - press * 0.06})`}>
        <path d="M0 0 L 150 300" stroke="#050507" strokeWidth={84} strokeLinecap="round" />
        <ellipse cx={250} cy={470} rx={210} ry={220} fill="#050507" />
        <ellipse cx={120} cy={330} rx={70} ry={60} fill="#050507" />
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ canto do quarto (se arrumando)
const Corner: React.FC<{ t: number; lt: number }> = ({ t, lt }) => {
  const FEET = 1360;
  // posições
  const xK: [number, number][] = [[0, 430], [1.5, 430], [1.75, 560], [2.9, 560], [3.6, 800], [4.4, 1010]];
  let x = xK[0][1];
  for (let i = 1; i < xK.length; i++) { if (lt <= xK[i][0]) { x = lerp(xK[i - 1][1], xK[i][1], ramp(lt, xK[i - 1][0], xK[i][0])); break; } x = xK[i][1]; }
  const walking = (lt > 1.5 && lt < 1.75) || (lt > 2.9 && lt < 4.4);
  const ph = lt * 13;
  const work = lt >= 0.45;
  const pop = Math.max(0, 1 - Math.abs(lt - 0.45) / 0.18);
  const hipY = FEET - 270 - (walking ? Math.abs(Math.cos(ph)) * 6 : 0);
  const neckY = hipY - 215;
  const hy = neckY - 58;
  const shirt = work ? "#f4f1ea" : "#6f82b5";
  const pants = work ? "#2c2f3d" : "#6f82b5";
  const shL: Pt = [x - 33, neckY + 22], shR: Pt = [x + 33, neckY + 22];
  // mãos
  let hl: Pt = [x - 54, hipY + 8], hr: Pt = [x + 54, hipY + 8];
  if (walking) { const s = Math.sin(ph); hl = [x - 52 - 24 * s, hipY + 2]; hr = [x + 52 + 24 * s, hipY + 2]; }
  if (lt > 0.6 && lt < 1.45) { const w = Math.sin(lt * 16) * 6; hr = [x + 8 + w, neckY + 30]; hl = [x - 16, neckY + 40]; } // ajeita a gravata
  const mugUp = lt > 1.9 && lt < 2.85;
  const drink = er(lt, 2.05, 2.25) * (1 - er(lt, 2.6, 2.8));
  if (mugUp) hr = mixP([x + 58, hipY - 40], [x + 28, hy + 30], drink);
  const bag = lt >= 3.45;
  if (bag) hl = walking ? [x - 52 - 24 * Math.sin(ph), hipY + 2] : [x - 54, hipY + 8];
  const doorOpen = er(lt, 3.55, 3.85) * (1 - er(lt, 4.75, 5.05));
  const fade = 1 - ramp(lt, 4.15, 4.4);
  const face: Expr = lt < 0.4 ? "calm" : lt > 1.9 && lt < 2.85 && drink > 0.5 ? "calm" : "happy";
  const look: Pt = lt > 0.5 && lt < 1.5 ? [-1, 0] : walking ? [1, 0] : [0.3, 0];
  const legs = (side: number) => {
    const s = walking ? Math.sin(ph) * side : 0;
    const hp: Pt = [x + side * 18, hipY];
    const ft: Pt = [x + side * 26 + s * 46, FEET - Math.max(0, s) * 14];
    const kn: Pt = [(hp[0] + ft[0]) / 2 + 6, (hp[1] + ft[1]) / 2];
    const d = `M${hp[0]} ${hp[1]} Q ${kn[0]} ${kn[1]} ${ft[0]} ${ft[1]}`;
    return (
      <g key={side}>
        <path d={d} stroke={INK} strokeWidth={40} fill="none" strokeLinecap="round" />
        <path d={d} stroke={pants} strokeWidth={30} fill="none" strokeLinecap="round" />
        <ellipse cx={ft[0] + 14} cy={ft[1] + 4} rx={30} ry={13} fill={work ? "#141418" : "#f4f1ea"} stroke={INK} strokeWidth={5} />
      </g>
    );
  };
  return (
    <g>
      <rect x={-200} y={-200} width={1480} height={1560} fill="#ddd4c3" />
      {[...Array(11)].map((_, i) => <line key={i} x1={-200} y1={80 + i * 120} x2={1300} y2={80 + i * 120} stroke="#d2c8b6" strokeWidth={2} />)}
      <rect x={-200} y={1340} width={1480} height={800} fill="#c99a68" />
      {[...Array(12)].map((_, i) => <line key={i} x1={-200 + i * 130} y1={1340} x2={-420 + i * 160} y2={2100} stroke="#a97c4e" strokeWidth={4} />)}
      <rect x={-200} y={1320} width={1480} height={24} fill="#efe9de" stroke={INK} strokeWidth={4} />
      {/* luz do sol entrando */}
      <path d="M-200 300 L 300 300 L 700 1340 L 100 1340 Z" fill="#fff1c8" opacity={0.25} />
      {/* espelho */}
      <rect x={120} y={560} width={200} height={640} rx={14} fill="#b5652b" stroke={INK} strokeWidth={6} />
      <rect x={140} y={580} width={160} height={600} rx={8} fill="#cfe4ee" stroke={INK} strokeWidth={3} />
      <path d="M160 640 L 230 600 M 160 720 L 290 640" stroke="#fff" strokeWidth={10} opacity={0.7} strokeLinecap="round" />
      {/* mesinha com a caneca */}
      <rect x={600} y={1150} width={150} height={20} fill="#b5652b" stroke={INK} strokeWidth={5} />
      <rect x={615} y={1170} width={14} height={170} fill="#9a5222" stroke={INK} strokeWidth={4} />
      <rect x={721} y={1170} width={14} height={170} fill="#9a5222" stroke={INK} strokeWidth={4} />
      {!mugUp && <g transform="translate(675,1118)"><rect x={-20} y={-14} width={40} height={46} rx={6} fill="#f4f1ea" stroke={INK} strokeWidth={5} /><path d="M20 -2 q 18 0 18 14 q 0 14 -18 14" stroke={INK} strokeWidth={5} fill="none" /></g>}
      {!mugUp && [0, 1].map((i) => <path key={i} d={`M${665 + i * 18} 1092 q -10 -20 0 -40 q 10 -20 0 -40`} stroke="#fff" strokeWidth={5} fill="none" opacity={0.5 + 0.3 * Math.sin(t * 4 + i)} />)}
      {/* porta */}
      <rect x={880} y={520} width={300} height={820} fill={doorOpen > 0.01 ? "#fff3cf" : "#9a5222"} stroke={INK} strokeWidth={6} />
      {doorOpen > 0.01 && <rect x={880} y={520} width={300} height={820} fill="#ffffff" opacity={0.6 * doorOpen} />}
      <g transform={`translate(886,526) scale(${1 - doorOpen * 0.82},1)`}>
        <rect x={0} y={0} width={288} height={808} fill="#b8652a" stroke={INK} strokeWidth={6} />
        <rect x={34} y={40} width={220} height={320} fill="none" stroke="#8a4a1e" strokeWidth={6} />
        <rect x={34} y={420} width={220} height={340} fill="none" stroke="#8a4a1e" strokeWidth={6} />
        <circle cx={250} cy={420} r={14} fill={GOLD} stroke={INK} strokeWidth={4} />
      </g>
      {/* maleta encostada até ele pegar */}
      {!bag && <g transform="translate(830,1290)"><rect x={-45} y={-34} width={90} height={70} rx={8} fill="#7a4a24" stroke={INK} strokeWidth={5} /><path d="M-18 -34 q 0 -22 18 -22 q 18 0 18 22" stroke={INK} strokeWidth={6} fill="none" /></g>}
      {/* personagem */}
      <g opacity={fade}>
        {legs(-1)}
        {legs(1)}
        <Torso n={[x, neckY]} hp={[x, hipY]} color={shirt} tie={work} w={40} />
        <Arm s={shL} h={hl} color={shirt} w={15} bend={1} />
        <Arm s={shR} h={hr} color={shirt} w={15} bend={-1} />
        <Head x={x} y={hy} r={66} e={face} look={look} t={t} />
        {mugUp && <g transform={`translate(${hr[0] + 6},${hr[1] - 6})`}><rect x={-20} y={-14} width={40} height={46} rx={6} fill="#f4f1ea" stroke={INK} strokeWidth={5} /></g>}
        {bag && <g transform={`translate(${hl[0]},${hl[1] + 44})`}><rect x={-45} y={-34} width={90} height={70} rx={8} fill="#7a4a24" stroke={INK} strokeWidth={5} /><path d="M-18 -34 q 0 -22 18 -22 q 18 0 18 22" stroke={INK} strokeWidth={6} fill="none" /></g>}
      </g>
      {/* brilho da troca de roupa */}
      {pop > 0 && (
        <g opacity={pop}>
          <circle cx={x} cy={neckY + 80} r={150 * (1.4 - pop * 0.4)} fill={GOLD} opacity={0.35} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (i / 8) * Math.PI * 2;
            return <path key={i} d={`M${x + Math.cos(a) * 120} ${neckY + 80 + Math.sin(a) * 160} l 0 -22 l 6 16 l 16 6 l -16 6 l -6 16 l -6 -16 l -16 -6 l 16 -6 z`} fill="#fff" />;
          })}
        </g>
      )}
    </g>
  );
};

// ------------------------------------------------------------------ montagem das cenas
type Cam = { cx: number; cy: number; z: number };
const sceneBed = (t: number): { s: BedState; m: Mode; cam: Cam } | null => {
  // 0 — close à noite, mexendo no celular com cara de "deixa comigo"
  if (t < T.phone) {
    return {
      s: { head: HEAD0, e: "smug", look: [1, 0.3], hand: [410, 985], phone: { p: [425, 950], rot: -18, ring: 0, inHand: true } },
      m: { night: 1, dawn: 0 },
      cam: { cx: 380, cy: 1000, z: lerp(2.35, 2.45, t / T.phone) },
    };
  }
  // 2 — quarto à noite: larga o celular, fecha os olhos
  if (t >= T.wideNight && t < T.morning) {
    const lt = t - T.wideNight;
    const put = er(lt, 0.0, 0.45);
    const hand = mixP([410, 985], [PHONE_BED[0] + 10, PHONE_BED[1] - 6], put);
    const back = er(lt, 0.55, 0.8);
    return {
      s: {
        head: HEAD0,
        e: lt < 0.6 ? "smug" : "sleep",
        look: [lerp(1, -1, put), 0.4],
        hand: back < 1 ? mixP(hand, [392, 1012], back) : null,
        phone: put < 1 ? { p: mixP([425, 950], PHONE_BED, put), rot: lerp(-18, -78, put), ring: 0, inHand: true } : { p: PHONE_BED, rot: -78, ring: 0, inHand: false },
        breath: Math.sin(t * 2.2),
      },
      m: { night: 1, dawn: 0 },
      cam: { cx: 565, cy: 1000, z: 1.18 },
    };
  }
  // 3 — manhã: sonecas
  if (t >= T.morning && t < T.close) {
    let ring = 0, reach = 0, lift = 0, groggy = false;
    SNOOZE.forEach((_, i) => {
      const a = snoozeAt(i);
      if (t >= a && t < a + 1.2) {
        const lt = t - a;
        ring = lt > 0.1 && lt < 0.78 ? 1 : 0;
        reach = er(lt, 0.4, 0.7) * (1 - er(lt, 0.82, 1.08));
        lift = er(lt, 0.3, 0.55) * (1 - er(lt, 0.85, 1.1));
        groggy = lt > 0.35 && lt < 0.95;
      }
    });
    const head: Pt = [HEAD0[0] - lift * 10, HEAD0[1] - lift * 22];
    return {
      s: {
        head,
        e: groggy ? "groggy" : "sleep",
        look: [-1, 0.5],
        hand: reach > 0.02 ? mixP([392, 1012], [PHONE_BED[0] + 12, PHONE_BED[1] - 4], reach) : null,
        phone: { p: PHONE_BED, rot: -78, ring, inHand: false },
        breath: Math.sin(t * 2.2),
      },
      m: { night: 0, dawn: 0 },
      cam: { cx: 565, cy: 1000, z: 1.18 },
    };
  }
  // 4 — close de dia: dormindo feliz → olha o celular → 8:59 → pula da cama
  if (t >= T.close && t < T.card) {
    const lt = t - T.close;
    const wake = lt > 1.9;
    const reach = er(lt, 2.0, 2.45);
    const bring = er(lt, 2.6, 3.2);
    const gone = t >= T.jump + 0.12;
    const jumpK = er(t, T.jump, T.jump + 0.12);
    let hand: Pt | null = null;
    let phone: BedState["phone"] = { p: PHONE_BED, rot: -78, ring: 0, inHand: false };
    if (reach > 0) {
      hand = mixP([392, 1012], [PHONE_BED[0] + 12, PHONE_BED[1] - 4], reach);
      if (reach >= 1) {
        hand = mixP([PHONE_BED[0] + 12, PHONE_BED[1] - 4], [415, 955], bring);
        phone = { p: mixP(PHONE_BED, [428, 925], bring), rot: lerp(-78, -12, bring), ring: 0, inHand: true };
      }
    }
    const shocked = t >= T.shock;
    const head: Pt = shocked ? [HEAD0[0] + jumpK * 200, HEAD0[1] - 18 - jumpK * 300] : HEAD0;
    return {
      s: {
        head,
        e: shocked ? "shock" : wake ? (bring > 0.5 ? "open" : "groggy") : "sleep",
        look: shocked ? [0.6, -0.1] : bring > 0.5 ? [0.8, -0.2] : wake ? [-0.9, 0.6] : [0, 0],
        hand: gone ? null : hand,
        phone: gone ? null : phone,
        breath: wake ? 0 : Math.sin(t * 2.2),
        thrown: gone ? 1 : 0,
        gone,
        shake: shocked && !gone ? 2.5 : 0,
      },
      m: { night: 0, dawn: 0 },
      cam: { cx: 400, cy: 1000, z: 1.9 + (shocked ? Math.min(0.12, (t - T.shock) * 0.4) : 0) },
    };
  }
  // 6 — NA MANHÃ SEGUINTE: 5:30, acorda no primeiro alarme
  if (t >= T.dawn && t < T.corner) {
    const lt = t - T.dawn;
    const ring = lt > 0.2 && lt < 0.95 ? 1 : 0;
    const reach = er(lt, 0.55, 0.8);
    const off = lt >= 0.95;
    const sit = er(lt, 1.25, 1.8);
    const stretch = er(lt, 1.9, 2.25);
    let hand: Pt | null = null;
    let phone: BedState["phone"] = { p: PHONE_BED, rot: -78, ring, inHand: false };
    if (reach > 0 && lt < 1.25) hand = mixP([392, 1012], [PHONE_BED[0] + 12, PHONE_BED[1] - 4], reach) as Pt;
    if (lt >= 1.1 && lt < 1.3) hand = mixP([PHONE_BED[0] + 12, PHONE_BED[1] - 4], [392, 1012], er(lt, 1.1, 1.3));
    const head: Pt = mixP(HEAD0, [420, 830], sit);
    if (sit > 0.05) hand = mixP([head[0] + 90, head[1] + 150], [head[0] + 70, head[1] - 110], stretch);
    return {
      s: { head, e: lt < 0.45 ? "sleep" : "happy", look: lt < 1.2 ? [-1, 0.4] : [0.3, 0], hand, phone: { ...phone, ring: off ? 0 : ring }, sit },
      m: { night: 0, dawn: 1 - er(lt, 1.0, 2.6) * 0.55 },
      cam: { cx: 565, cy: 1000, z: 1.18 },
    };
  }
  return null;
};

// ------------------------------------------------------------------ textos
const TimeLabel: React.FC<{ txt: string; k: number; y?: number }> = ({ txt, k, y = 470 }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: y, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 92, color: "#fff", WebkitTextStroke: "14px #111", paintOrder: "stroke fill", transform: `scale(${0.7 + 0.3 * Math.min(1, k * 1.6)})`, opacity: Math.min(1, k * 3) }}>
    {txt}
  </div>
);

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h]);
};

export const Alarmes: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  let body: React.ReactNode = null;
  let cam: Cam = { cx: 540, cy: 960, z: 1 };
  let black = 0;
  let label: { txt: string; k: number } | null = null;
  let labelY = 470;

  const bed = sceneBed(t);
  if (t >= T.phone && t < T.wideNight) {
    body = <PhoneClose t={t} />;
  } else if (bed) {
    cam = bed.cam;
    body = (
      <g>
        <Bed s={bed.s} m={bed.m} t={t} />
        <Tint m={bed.m} />
        {t >= T.jump && t < T.jump + 0.6 && (() => {
          const k = ramp(t, T.jump, T.jump + 0.6);
          return (
            <g opacity={1 - k}>
              {[[-60, 20], [0, -30], [60, 0], [-20, 50], [90, 40]].map(([dx, dy], i) => (
                <circle key={i} cx={350 + dx * (1 + k)} cy={960 + dy * (1 + k)} r={36 + 30 * k} fill="#f4f1ea" stroke={INK} strokeWidth={5} />
              ))}
              {[0, 1, 2, 3].map((i) => (
                <line key={i} x1={470 + i * 30} y1={930 - i * 10} x2={620 + i * 40 + k * 120} y2={660 - i * 30 - k * 200} stroke={INK} strokeWidth={6} strokeLinecap="round" />
              ))}
            </g>
          );
        })()}
      </g>
    );
    if (t >= T.fadeN && t < T.morning) black = er(t, T.fadeN, T.morning - 0.3);
    if (t >= T.dim && t < T.close) black = er(t, T.dim, T.close - 0.05) * 0.85;
    if (t >= T.morning && t < T.close) {
      SNOOZE.forEach((s, i) => { const a = snoozeAt(i); if (t >= a && t < a + 1.15) label = { txt: s, k: t - a }; });
    }
    if (t >= T.shock && t < T.jump + 0.1) label = { txt: "8:59", k: t - T.shock };
    if (t >= T.dawn && t < T.corner) label = { txt: "5:30", k: t - T.dawn };
  } else if (t >= T.corner) {
    const lt = t - T.corner;
    body = <Corner t={t} lt={lt} />;
    const fx = lt < 1.5 ? 470 : lt < 1.75 ? lerp(470, 560, ramp(lt, 1.5, 1.75)) : lt < 2.9 ? 560 : lerp(560, 760, er(lt, 2.9, 4.0));
    cam = { cx: fx, cy: 1010, z: 1.5 + lt * 0.01 };
    labelY = 300;
    if (lt < 1.6) label = { txt: "5:35", k: lt };
    else if (lt < 2.95) label = { txt: "5:50", k: lt - 1.6 };
    else label = { txt: "6:10", k: lt - 2.95 };
  }
  const vw = 1080 / cam.z, vh = 1920 / cam.z;
  const flash = [T.wideNight, T.close, T.dawn, T.corner, T.phone].some((a) => t >= a && t < a + 0.1) ? 0.18 : 0;
  // cartão escrito
  const card = t >= T.card && t < T.dawn;
  const lc = t - T.card;
  const TXT1 = "NA MANHÃ", TXT2 = "SEGUINTE...";
  const typed = Math.floor(Math.max(0, lc - 0.1) / 0.06);
  const cardOut = 1 - ramp(lc, 1.5, 1.7);

  return (
    <AbsoluteFill style={{ background: "#0b0b0f" }}>
      <Audio src={staticFile(`${D}/sfx.wav`)} />
      {!card && (
        <svg width={1080} height={1920} viewBox={`${cam.cx - vw / 2} ${cam.cy - vh / 2} ${vw} ${vh}`} style={{ position: "absolute", inset: 0 }}>
          <defs>
            <filter id="sombra" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx={0} dy={18} stdDeviation={22} floodOpacity={0.45} /></filter>
          </defs>
          {body}
        </svg>
      )}
      {!card && <AbsoluteFill style={{ background: "#000", opacity: black }} />}
      {!card && <AbsoluteFill style={{ background: "#fff", opacity: flash * 0.5 }} />}
      {label && !card && <TimeLabel txt={(label as { txt: string; k: number }).txt} k={(label as { txt: string; k: number }).k} y={labelY} />}
      {card && (
        <AbsoluteFill style={{ background: "#0b0b0f", justifyContent: "center", alignItems: "center", opacity: cardOut }}>
          <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 132, lineHeight: 1.0, letterSpacing: 3, textAlign: "center", marginTop: -120 }}>
            <div style={{ color: "#f4f1ea" }}>{TXT1.slice(0, typed)}<span style={{ opacity: 0 }}>{TXT1.slice(typed)}</span></div>
            <div style={{ color: GOLD }}>{TXT2.slice(0, Math.max(0, typed - TXT1.length))}<span style={{ opacity: 0 }}>{TXT2.slice(Math.max(0, typed - TXT1.length))}</span></div>
          </div>
        </AbsoluteFill>
      )}
      {t >= T.end && (() => {
        const le = t - T.end;
        const a = ramp(le, 0, 0.35);
        const p1 = er(le, 0.2, 0.55), p2 = er(le, 1.45, 1.75);
        const pop2 = 1 + 0.12 * Math.max(0, 1 - Math.abs(le - 1.62) / 0.18);
        return (
          <AbsoluteFill style={{ background: "#0b0b0f", opacity: a, justifyContent: "center", alignItems: "center" }}>
            <div style={{ width: 840, fontFamily: BARLOW, fontWeight: 700, textAlign: "center", lineHeight: 1.02, marginTop: -140 }}>
              <div style={{ color: "#f4f1ea", fontSize: 100, letterSpacing: 2, opacity: p1, transform: `translateY(${(1 - p1) * 30}px)` }}>VOCÊ NÃO PRECISA<br />DE 5 ALARMES.</div>
              <div style={{ height: 50 }} />
              <div style={{ color: "#f4f1ea", fontSize: 100, letterSpacing: 2, opacity: p2, transform: `translateY(${(1 - p2) * 30}px)` }}>PRECISA DE</div>
              <div style={{ color: GOLD, fontSize: 150, letterSpacing: 3, opacity: p2, transform: `scale(${pop2})` }}>1 DECISÃO.</div>
            </div>
          </AbsoluteFill>
        );
      })()}
      {/* assinatura da marca */}
      <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,0) 0%, rgba(0,0,0,0) 72%, rgba(0,0,0,.45) 82%, rgba(0,0,0,.6) 100%)" }} />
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
