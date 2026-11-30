import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// ==================================================================
// "SEGUNDA TODO MUNDO COMEÇA" — tela dividida (Foco no essencial), bonecos palito minimalistas.
// Em cima: o mesmo homem que CONTINUA (luz quente). Embaixo: o que RECOMEÇA (esfria a cada dia perdido).
// Sem áudio (música no Edits). Loop: os últimos 0,6 s já são o começo da cena 1 (t negativo).
// ==================================================================
const TXT = {
  hook: ["SEGUNDA TODO MUNDO COMEÇA.", "SEXTA MOSTRA QUEM CONTINUOU."],
  final: ["MOTIVAÇÃO FAZ VOCÊ COMEÇAR.", "A SEXTA FAZ VOCÊ CHEGAR."],
};
const FONT_DIR = "segunda_todo_mundo";

const GOLD = "#E8B84A";
const WHITE = "#f4f1ea";
const INK = "#23252d";
const SHOE = "#d8503f";
const XGRAY = "#8d929c";
const BARLOW = "'Barlow Condensed', 'DejaVu Sans Condensed', sans-serif";

// blocos: 0 SEG | 1 TER | 2 QUA | 3 QUI | 4 SEX | 5 12 semanas | 6 semana 12 | 7 frase final
const B = [0, 2, 5, 8, 11, 14, 19, 22.5];
const FINAL = 22.5;
const LOOP = 24.4; // daqui até o fim: t' de -0,6 a 0 (emenda com o quadro 0)
export const TOTAL = 25.0;
const Shift = React.createContext(0);

const clamp = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const useT = () => {
  const off = React.useContext(Shift);
  const f0 = useCurrentFrame();
  const { fps } = useVideoConfig();
  const frame = f0 - Math.round(off * fps);
  return { t: frame / fps, frame, fps };
};
const ramp = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clamp);
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const er = (t: number, a: number, b: number) => ease(ramp(t, a, b));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const blockOf = (t: number) => Math.max(0, B.filter((b) => t >= b).length - 1);

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes Barlow"));
  useEffect(() => {
    const faces = [
      new FontFace("Barlow Condensed", `url(${staticFile(`${FONT_DIR}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
      new FontFace("Barlow Condensed", `url(${staticFile(`${FONT_DIR}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" }),
    ];
    Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff))))
      .then(() => continueRender(h))
      .catch(() => continueRender(h));
  }, [h]);
};

// ------------------------------------------------------------------ boneco palito
type V = [number, number];
const D = (a: number): V => [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)]; // 0 baixo, 90 frente, 180 cima
const add = (p: V, a: number, len: number): V => {
  const d = D(a);
  return [p[0] + d[0] * len, p[1] + d[1] * len];
};
const angTo = (a: V, b: V) => (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
type Pose = { x: number; y: number; tr: number; nb?: number; aF: [number, number]; aN: [number, number]; lF: [number, number]; lN: [number, number] };
const P = (x: number, y: number, tr: number, aF: [number, number], aN: [number, number], lF: [number, number], lN: [number, number], nb = 0): Pose => ({ x, y, tr, nb, aF, aN, lF, lN });
const mixPose = (p: Pose, q: Pose, k: number): Pose => ({
  x: lerp(p.x, q.x, k),
  y: lerp(p.y, q.y, k),
  tr: lerp(p.tr, q.tr, k),
  nb: lerp(p.nb || 0, q.nb || 0, k),
  aF: [lerp(p.aF[0], q.aF[0], k), lerp(p.aF[1], q.aF[1], k)],
  aN: [lerp(p.aN[0], q.aN[0], k), lerp(p.aN[1], q.aN[1], k)],
  lF: [lerp(p.lF[0], q.lF[0], k), lerp(p.lF[1], q.lF[1], k)],
  lN: [lerp(p.lN[0], q.lN[0], k), lerp(p.lN[1], q.lN[1], k)],
});
const track = (t: number, keys: [number, Pose][]): Pose => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [a, p] = keys[i];
    const [b, q] = keys[i + 1];
    if (t <= b) return mixPose(p, q, ease((t - a) / (b - a)));
  }
  return keys[keys.length - 1][1];
};
const L = { torso: 108, neck: 12, head: 33, ua: 64, fa: 62, th: 86, sh: 84 };
const FLOOR = 470;
const HIPY = FLOOR - L.th - L.sh - 9; // em pé

type Face = "smile" | "big" | "flat" | "tired" | "sleep" | "o" | "down";
type StickProps = {
  pose: Pose;
  s?: number;
  dir?: 1 | -1;
  face?: Face;
  tie?: boolean;
  band?: boolean;
  hood?: boolean;
  shoes?: boolean;
  sweat?: number;
  t?: number;
  parts?: "all" | "headArm";
  holdN?: React.ReactNode;
  holdF?: React.ReactNode;
  color?: string;
};
const curve = (a: V, j: V, b: V) => {
  const c: V = [2 * j[0] - (a[0] + b[0]) / 2, 2 * j[1] - (a[1] + b[1]) / 2];
  return `M${a[0]},${a[1]} Q${c[0]},${c[1]} ${b[0]},${b[1]}`;
};
const Stick: React.FC<StickProps> = ({ pose, s = 1, dir = 1, face = "smile", tie, band, hood, shoes = true, sweat = 0, t = 0, parts = "all", holdN, holdF, color = WHITE }) => {
  const hip: V = [0, 0];
  const neck = add(hip, pose.tr, L.torso);
  const sh = add(hip, pose.tr, L.torso - 10);
  const head = add(neck, pose.tr + (pose.nb || 0), L.neck + L.head);
  const arm = (a: [number, number]) => {
    const e = add(sh, a[0], L.ua);
    return [sh, e, add(e, a[1], L.fa)] as V[];
  };
  const leg = (l: [number, number]) => {
    const k = add(hip, l[0], L.th);
    return [hip, k, add(k, l[1], L.sh), l[1]] as [V, V, V, number];
  };
  const far = shade(color, 0.8);
  const SW = 17;
  const limb = (pts: V[], col: string) => <path d={curve(pts[0], pts[1], pts[2])} stroke={col} strokeWidth={SW} fill="none" strokeLinecap="round" />;
  const foot = (lg: [V, V, V, number], col: string) => {
    const end = add(lg[2], lg[3] + 90, 22);
    return shoes ? (
      <path d={`M${lg[2][0] - 4},${lg[2][1]} L${end[0]},${end[1]}`} stroke={SHOE} strokeWidth={15} strokeLinecap="round" />
    ) : (
      <path d={`M${lg[2][0]},${lg[2][1]} L${end[0]},${end[1]}`} stroke={col} strokeWidth={13} strokeLinecap="round" />
    );
  };
  const aF = arm(pose.aF), aN = arm(pose.aN), lF = leg(pose.lF), lN = leg(pose.lN);
  const hx = head[0], hy = head[1];
  const eyeY = hy - 5;
  const faceEl = (() => {
    const e1 = hx + 6, e2 = hx + 20;
    if (face === "sleep")
      return (
        <g stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round">
          <path d={`M${e1 - 5},${eyeY} q5,4 10,0`} />
          <path d={`M${e2 - 5},${eyeY} q5,4 10,0`} />
        </g>
      );
    const eyes =
      face === "tired" || face === "down" ? (
        <g stroke={INK} strokeWidth={4} strokeLinecap="round">
          <line x1={e1 - 5} y1={eyeY + (face === "down" ? 3 : 0)} x2={e1 + 5} y2={eyeY + (face === "down" ? 3 : 0)} />
          <line x1={e2 - 5} y1={eyeY + (face === "down" ? 3 : 0)} x2={e2 + 5} y2={eyeY + (face === "down" ? 3 : 0)} />
        </g>
      ) : (
        <g fill={INK}>
          <circle cx={e1} cy={eyeY} r={4} />
          <circle cx={e2} cy={eyeY} r={4} />
        </g>
      );
    const mouth =
      face === "big" ? (
        <path d={`M${hx + 4},${hy + 8} Q${hx + 14},${hy + 22} ${hx + 25},${hy + 8} Z`} fill={INK} />
      ) : face === "smile" ? (
        <path d={`M${hx + 5},${hy + 9} Q${hx + 14},${hy + 17} ${hx + 24},${hy + 9}`} stroke={INK} strokeWidth={3.5} fill="none" strokeLinecap="round" />
      ) : face === "o" ? (
        <circle cx={hx + 15} cy={hy + 12} r={4.5} fill={INK} />
      ) : face === "sleep" ? null : (
        <line x1={hx + 7} y1={hy + 12} x2={hx + 22} y2={hy + 12 + (face === "tired" || face === "down" ? 2 : 0)} stroke={INK} strokeWidth={3.5} strokeLinecap="round" />
      );
    return (
      <g>
        {eyes}
        {mouth}
      </g>
    );
  })();
  const hand = (pts: V[], col: string) => <circle cx={pts[2][0]} cy={pts[2][1]} r={9} fill={col} />;
  return (
    <g transform={`translate(${pose.x},${pose.y}) scale(${dir * s},${s})`}>
      {parts === "all" && (
        <>
          {limb(aF, far)}
          {hand(aF, far)}
          {holdF && <g transform={`translate(${aF[2][0]},${aF[2][1]})`}>{holdF}</g>}
          {limb(lF, far)}
          {foot(lF, far)}
          <path d={`M${hip[0]},${hip[1]} L${neck[0]},${neck[1]}`} stroke={color} strokeWidth={SW + 3} strokeLinecap="round" />
          {tie && <path d={`M${neck[0] + 4},${neck[1] + 8} l6,30 l-4,10 l-5,-10 z`} fill="#3d4f7a" />}
          {limb(lN, color)}
          {foot(lN, color)}
          <path d={`M${neck[0]},${neck[1]} L${head[0]},${head[1]}`} stroke={color} strokeWidth={SW} strokeLinecap="round" />
        </>
      )}
      {hood && <circle cx={hx - 4} cy={hy - 2} r={L.head + 11} fill="#41546e" />}
      <circle cx={hx} cy={hy} r={L.head} fill={color} />
      {hood && <path d={`M${hx - 30},${hy - 34} A${L.head + 11},${L.head + 11} 0 0 1 ${hx + 34},${hy - 22}`} stroke="#41546e" strokeWidth={9} fill="none" />}
      {band && <path d={`M${hx - 32},${hy - 14} Q${hx},${hy - 24} ${hx + 32},${hy - 14}`} stroke={SHOE} strokeWidth={9} fill="none" strokeLinecap="round" />}
      {faceEl}
      {sweat > 0 && (
        <g fill="#9fd3ff" opacity={sweat}>
          {[0, 1, 2].map((i) => {
            const ph = (t * 1.6 + i / 3) % 1;
            return <path key={i} d={`M${hx - 30 - i * 8},${hy - 20 + ph * 50} q-6,10 0,13 q6,-3 0,-13z`} opacity={1 - ph} />;
          })}
        </g>
      )}
      {limb(aN, color)}
      {hand(aN, color)}
      {holdN && <g transform={`translate(${aN[2][0]},${aN[2][1]})`}>{holdN}</g>}
    </g>
  );
};
function shade(c: string, k = 0.82) {
  const v = [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k));
  return `rgb(${v.join(",")})`;
}

// poses
const STAND = P(0, HIPY, 180, [6, 2], [-6, -2], [4, 0], [-4, 0]);
const ARMS_UP = P(0, HIPY - 4, 180, [160, 170], [200, 190], [4, 0], [-4, 0]);
const HOP = P(0, HIPY - 34, 180, [150, 165], [210, 195], [18, -30], [-10, -40]);
const runPose = (x: number, ph: number, k = 1, lean = 166): Pose => {
  const s = Math.sin(ph);
  const bend = (q: number) => 18 + 78 * Math.pow((1 - q) / 2, 1.3);
  const thF = 12 + 44 * s * k, thN = 12 - 44 * s * k;
  const bob = -9 * Math.abs(Math.cos(ph)) * k;
  return P(x, HIPY + 14 + bob, lean, [42 * s * k - 10, 42 * s * k + 75], [-42 * s * k - 10, -42 * s * k + 75], [thF, thF - bend(s) * k], [thN, thN - bend(-s) * k]);
};
const walkPose = (x: number, ph: number, tired = false): Pose => {
  const s = Math.sin(ph);
  const a = tired ? 14 : 24;
  return P(x, HIPY + 3 - 4 * Math.abs(Math.cos(ph)), tired ? 170 : 178, [-a * s, -a * s + (tired ? 4 : 18)], [a * s, a * s + (tired ? 4 : 18)], [20 * s, 20 * s - 12 - 14 * Math.max(0, -s)], [-20 * s, -20 * s - 12 - 14 * Math.max(0, s)], tired ? 28 : 0);
};
const SIT = (x: number, y: number): Pose => P(x, y, 188, [20, 40], [12, 60], [92, 4], [86, 0]);

// objetos
const Phone: React.FC<{ glow?: number }> = ({ glow = 1 }) => (
  <g>
    <rect x={-10} y={-22} width={22} height={38} rx={5} fill="#1b1d24" />
    <rect x={-7} y={-18} width={16} height={29} rx={3} fill="#7fc4ff" opacity={0.4 + 0.6 * glow} />
  </g>
);
const Beer: React.FC = () => (
  <g>
    <rect x={-9} y={-30} width={18} height={34} rx={5} fill="#8a5a22" />
    <rect x={-4} y={-46} width={8} height={18} rx={3} fill="#8a5a22" />
    <rect x={-9} y={-20} width={18} height={12} fill="#e9dcc0" />
  </g>
);
const Bag: React.FC = () => (
  <g>
    <path d="M-10,-6 q0,-12 10,-12 q10,0 10,12" stroke="#3a2c22" strokeWidth={5} fill="none" />
    <rect x={-30} y={-6} width={60} height={42} rx={6} fill="#5b4433" />
  </g>
);
const Balloon: React.FC<{ text: string; x: number; y: number; at: number; t: number; tail?: "left" | "right"; w?: number }> = ({ text, x, y, at, t, tail = "left", w }) => {
  if (t < at) return null;
  const p = spring({ frame: Math.round((t - at) * 30), fps: 30, config: { damping: 11, stiffness: 220 } });
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `scale(${0.4 + 0.6 * p})`, transformOrigin: tail === "left" ? "10% 100%" : "90% 100%", opacity: Math.min(1, p * 2) }}>
      <div style={{ background: WHITE, color: INK, fontFamily: BARLOW, fontWeight: 700, fontSize: 48, letterSpacing: 1, lineHeight: 1, padding: "14px 24px", borderRadius: 26, whiteSpace: "nowrap", width: w, textAlign: "center", boxShadow: "0 6px 18px rgba(0,0,0,.45)" }}>{text}</div>
      <div style={{ position: "absolute", bottom: -20, [tail === "left" ? "left" : "right"]: 34, width: 0, height: 0, borderLeft: "14px solid transparent", borderRight: "14px solid transparent", borderTop: `24px solid ${WHITE}` } as React.CSSProperties} />
    </div>
  );
};

// ------------------------------------------------------------------ cenários (painel 1080 x SH)
const SH = 508;
const Sky: React.FC<{ id: string; night?: boolean; top?: string; bot?: string }> = ({ id, night, top, bot }) => (
  <>
    <defs>
      <linearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={top || (night ? "#141b33" : "#7fa6d6")} />
        <stop offset="1" stopColor={bot || (night ? "#3a3550" : "#f5c98e")} />
      </linearGradient>
    </defs>
    <rect x={0} y={0} width={1080} height={SH} fill={`url(#sky${id})`} />
  </>
);
const Glow: React.FC<{ x: number; y: number; r: number; color: string; o?: number; id: string }> = ({ x, y, r, color, o = 1, id }) => (
  <>
    <defs>
      <radialGradient id={`g${id}`}>
        <stop offset="0" stopColor={color} stopOpacity={0.85 * o} />
        <stop offset="1" stopColor={color} stopOpacity={0} />
      </radialGradient>
    </defs>
    <circle cx={x} cy={y} r={r} fill={`url(#g${id})`} />
  </>
);

// porta de casa (cena 1, cena 7 e volta da corrida na sexta)
const House: React.FC<{ id: string; night?: boolean }> = ({ id, night }) => (
  <g>
    <Sky id={id} night={night} />
    {!night && <Glow id={`${id}sun`} x={900} y={360} r={260} color="#ffd59a" />}
    {!night && <circle cx={900} cy={372} r={46} fill="#ffe2a8" />}
    {night && <circle cx={880} cy={90} r={26} fill="#f1ecd8" />}
    {night && [120, 760, 980, 640, 1010].map((x, i) => <circle key={i} cx={x} cy={40 + ((i * 53) % 120)} r={2.5} fill="#fff" opacity={0.7} />)}
    {/* árvores ao fundo */}
    {[740, 840, 1010].map((x, i) => (
      <g key={i}>
        <rect x={x - 6} y={330} width={12} height={140} fill={night ? "#1d2030" : "#6b5a4a"} />
        <circle cx={x} cy={300 - i * 10} r={70 - i * 6} fill={night ? "#202a3a" : "#7d9a6a"} />
      </g>
    ))}
    {/* fachada */}
    <rect x={40} y={30} width={660} height={FLOOR - 30} fill={night ? "#5b4f4a" : "#e2cdb0"} />
    {Array.from({ length: 13 }, (_, i) => (
      <line key={i} x1={40} x2={700} y1={62 + i * 32} y2={62 + i * 32} stroke={night ? "#4e4440" : "#d2bb9b"} strokeWidth={3} />
    ))}
    <rect x={28} y={18} width={684} height={22} fill={night ? "#3d3532" : "#a6876a"} />
    {/* janela */}
    <rect x={500} y={120} width={150} height={170} fill={night ? "#f2c56e" : "#a9c4dc"} stroke="#8a6c52" strokeWidth={10} />
    <line x1={575} x2={575} y1={120} y2={290} stroke="#8a6c52" strokeWidth={7} />
    <line x1={500} x2={650} y1={205} y2={205} stroke="#8a6c52" strokeWidth={7} />
    {night && <Glow id={`${id}win`} x={575} y={205} r={170} color="#ffc66b" o={0.6} />}
    {/* porta aberta: interior com luz */}
    <rect x={250} y={62} width={176} height={FLOOR - 62} fill="#2a1d15" />
    <defs>
      <linearGradient id={`in${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#f3b766" stopOpacity={night ? 0.95 : 0.75} />
        <stop offset="1" stopColor="#7a4a26" stopOpacity={0.9} />
      </linearGradient>
    </defs>
    <rect x={262} y={74} width={152} height={FLOOR - 74} fill={`url(#in${id})`} />
    <rect x={240} y={52} width={196} height={14} fill="#8a6c52" />
    <rect x={240} y={52} width={12} height={FLOOR - 52} fill="#8a6c52" />
    <rect x={424} y={52} width={12} height={FLOOR - 52} fill="#8a6c52" />
    <path d={`M436,66 L478,82 L478,${FLOOR - 6} L436,${FLOOR}`} fill="#3c6b5e" />
    <circle cx={468} cy={280} r={5} fill="#e7c36a" />
    {/* luminária da parede */}
    <rect x={190} y={150} width={22} height={34} rx={6} fill="#f6d690" />
    <Glow id={`${id}lamp`} x={201} y={168} r={night ? 150 : 70} color="#ffcf7a" o={night ? 0.9 : 0.5} />
    {/* vaso */}
    <path d="M120,470 L132,400 L198,400 L210,470 Z" fill="#b5653e" />
    {[[-24, -60], [0, -84], [22, -62], [-10, -40], [14, -36]].map(([dx, dy], i) => (
      <ellipse key={i} cx={165 + dx} cy={400 + dy} rx={20} ry={34} fill={night ? "#2f4a3a" : "#5f8f55"} transform={`rotate(${dx} ${165 + dx} ${400 + dy})`} />
    ))}
    {/* degrau e calçada */}
    <rect x={226} y={FLOOR - 14} width={226} height={14} fill="#9a8a78" />
    <rect x={0} y={FLOOR} width={1080} height={SH - FLOOR} fill={night ? "#3a3a44" : "#b8a690"} />
    {Array.from({ length: 12 }, (_, i) => (
      <line key={i} x1={i * 100} x2={i * 100 - 20} y1={FLOOR} y2={SH} stroke={night ? "#30303a" : "#a6947e"} strokeWidth={3} />
    ))}
  </g>
);

// rua (corrida): off = distância percorrida em px
const Street: React.FC<{ id: string; off: number; night?: boolean; rain?: number; t: number }> = ({ id, off, night, rain = 0, t }) => {
  const wrap = (x: number, span: number) => ((x % span) + span) % span;
  const dusk = rain > 0;
  return (
    <g>
      <Sky id={id} night={night} top={dusk ? "#46566e" : undefined} bot={dusk ? "#8a8f98" : undefined} />
      {!night && !dusk && <Glow id={`${id}sun`} x={820} y={330} r={240} color="#ffd59a" />}
      {!night && !dusk && <circle cx={820} cy={340} r={40} fill="#ffe2a8" />}
      {night && <circle cx={860} cy={80} r={24} fill="#f1ecd8" />}
      {/* prédios ao fundo (parallax 0,25) */}
      {Array.from({ length: 9 }, (_, i) => {
        const x = wrap(i * 150 - off * 0.25, 1350) - 140;
        const h = 150 + ((i * 67) % 120);
        return (
          <g key={i}>
            <rect x={x} y={FLOOR - 60 - h} width={120} height={h + 60} fill={night ? "#232a40" : dusk ? "#5d6576" : "#c9b6a8"} />
            {Array.from({ length: Math.floor(h / 44) }, (_, j) => (
              <g key={j}>
                <rect x={x + 18} y={FLOOR - 40 - h + j * 44} width={26} height={22} fill={night ? "#f2c56e" : dusk ? "#c9a86a" : "#e8d9c8"} opacity={night || dusk ? ((i + j) % 3 ? 0.9 : 0.2) : 0.8} />
                <rect x={x + 70} y={FLOOR - 40 - h + j * 44} width={26} height={22} fill={night ? "#f2c56e" : dusk ? "#c9a86a" : "#e8d9c8"} opacity={night || dusk ? ((i + j) % 2 ? 0.8 : 0.25) : 0.8} />
              </g>
            ))}
          </g>
        );
      })}
      {/* muro e cerca viva (parallax 0,6) */}
      <rect x={0} y={FLOOR - 70} width={1080} height={70} fill={night ? "#2d3527" : dusk ? "#4a5a48" : "#7e9a64"} />
      {Array.from({ length: 14 }, (_, i) => {
        const x = wrap(i * 90 - off * 0.6, 1260) - 90;
        return <circle key={i} cx={x} cy={FLOOR - 66} r={34} fill={night ? "#2d3527" : dusk ? "#4a5a48" : "#7e9a64"} />;
      })}
      {/* postes e árvores (1:1) */}
      {Array.from({ length: 3 }, (_, i) => {
        const x = wrap(i * 460 - off, 1380) - 120;
        return (
          <g key={i}>
            <rect x={x} y={70} width={10} height={FLOOR - 70} fill={night || dusk ? "#2a2c34" : "#5c5a60"} />
            <path d={`M${x + 5},74 q30,-16 56,0`} stroke={night || dusk ? "#2a2c34" : "#5c5a60"} strokeWidth={8} fill="none" />
            <rect x={x + 46} y={72} width={30} height={12} rx={5} fill={night || dusk ? "#ffd27a" : "#e8e4da"} />
            {(night || dusk) && <Glow id={`${id}p${i}`} x={x + 61} y={110} r={170} color="#ffc66b" o={0.75} />}
            {(night || dusk) && <polygon points={`${x + 50},84 ${x + 72},84 ${x + 140},${FLOOR} ${x - 18},${FLOOR}`} fill="#ffcf7a" opacity={0.12} />}
          </g>
        );
      })}
      {/* calçada */}
      <rect x={0} y={FLOOR} width={1080} height={SH - FLOOR} fill={night ? "#3a3a44" : dusk ? "#5c5f66" : "#bba893"} />
      <rect x={0} y={FLOOR} width={1080} height={6} fill={night ? "#4a4a56" : dusk ? "#6e727a" : "#cdbba6"} />
      {Array.from({ length: 13 }, (_, i) => {
        const x = wrap(i * 100 - off, 1300) - 100;
        return <line key={i} x1={x} x2={x - 24} y1={FLOOR + 6} y2={SH} stroke={night ? "#30303a" : dusk ? "#50535a" : "#a6947e"} strokeWidth={3} />;
      })}
      {rain > 0 && (
        <g>
          {Array.from({ length: 4 }, (_, i) => {
            const x = wrap(i * 320 + 80 - off, 1280) - 100;
            return <ellipse key={`pd${i}`} cx={x} cy={FLOOR + 22} rx={70} ry={8} fill="#9fb3c8" opacity={0.35} />;
          })}
          {Array.from({ length: 70 }, (_, i) => {
            const x0 = (i * 97) % 1160;
            const y0 = ((i * 53 + t * 1400) % (SH + 80)) - 60;
            return <line key={i} x1={x0 - 60} y1={y0} x2={x0 - 72} y2={y0 + 34} stroke="#cfe0f2" strokeWidth={3} opacity={0.55 * rain} />;
          })}
        </g>
      )}
    </g>
  );
};

// quarto (quarta, soneca)
const Bedroom: React.FC<{ id: string; ring: boolean; t: number }> = ({ id, ring, t }) => (
  <g>
    <rect x={0} y={0} width={1080} height={SH} fill="#a99a8a" />
    <rect x={0} y={FLOOR - 40} width={1080} height={SH} fill="#7a6250" />
    {/* janela com amanhecer fraco */}
    <rect x={600} y={60} width={250} height={210} fill="#8fa3bf" stroke="#e4d8c8" strokeWidth={12} />
    <line x1={725} x2={725} y1={60} y2={270} stroke="#e4d8c8" strokeWidth={8} />
    <rect x={580} y={46} width={290} height={16} fill="#6b5446" />
    <path d="M592,62 q20,110 0,220 l-14,0 l0,-220z" fill="#c9b6a0" />
    <path d="M858,62 q-20,110 0,220 l14,0 l0,-220z" fill="#c9b6a0" />
    {/* quadro */}
    <rect x={400} y={110} width={120} height={90} fill="#e9dfcf" stroke="#6b5446" strokeWidth={8} />
    <path d="M410,190 l35,-40 l25,25 l20,-18 l25,33z" fill="#9db08f" />
    {/* criado-mudo + despertador */}
    <rect x={140} y={360} width={140} height={110} rx={6} fill="#8d6a4e" />
    <rect x={152} y={392} width={116} height={6} fill="#6f523c" />
    <circle cx={210} cy={420} r={6} fill="#e7c36a" />
    <g transform={`translate(212,330) rotate(${ring ? Math.sin(t * 70) * 9 : 0})`}>
      <circle cx={-20} cy={-30} r={11} fill="#c8c2b8" />
      <circle cx={20} cy={-30} r={11} fill="#c8c2b8" />
      <circle cx={0} cy={0} r={32} fill="#e8e3da" stroke="#5c5650" strokeWidth={6} />
      <line x1={0} y1={0} x2={0} y2={-19} stroke={INK} strokeWidth={4} strokeLinecap="round" />
      <line x1={0} y1={0} x2={14} y2={4} stroke={INK} strokeWidth={4} strokeLinecap="round" />
    </g>
    {ring && (
      <g stroke="#fff" strokeWidth={5} strokeLinecap="round" opacity={0.9}>
        <path d="M160,290 l-18,-14" />
        <path d="M262,290 l18,-14" />
        <path d="M150,325 l-22,0" />
        <path d="M274,325 l22,0" />
      </g>
    )}
    {/* cama */}
    <rect x={290} y={250} width={26} height={220} rx={8} fill="#6b4a36" />
    <rect x={300} y={360} width={620} height={66} rx={10} fill="#efe9df" />
    <rect x={300} y={420} width={620} height={50} fill="#6b4a36" />
    <rect x={900} y={330} width={22} height={140} rx={8} fill="#6b4a36" />
    <ellipse cx={360} cy={352} rx={58} ry={24} fill="#f7f3ec" />
  </g>
);
const BedBlanket: React.FC = () => <path d="M420,334 Q520,318 640,330 Q780,340 908,346 L912,430 L410,430 Z" fill="#4f6a9a" />;

// sala (quinta e sexta)
const Living: React.FC<{ id: string; tv: number; t: number; night?: boolean }> = ({ id, tv, t, night }) => (
  <g>
    <rect x={0} y={0} width={1080} height={SH} fill={night ? "#4b4440" : "#8f8070"} />
    <rect x={0} y={FLOOR} width={1080} height={SH} fill="#5e4636" />
    {Array.from({ length: 10 }, (_, i) => <line key={i} x1={i * 120} x2={i * 120 + 40} y1={FLOOR} y2={SH} stroke="#4f3a2c" strokeWidth={3} />)}
    {/* porta de entrada */}
    <rect x={120} y={80} width={150} height={FLOOR - 80} fill="#6d5140" stroke="#4b382c" strokeWidth={8} />
    <circle cx={250} cy={290} r={6} fill="#e7c36a" />
    {/* janela à noite */}
    <rect x={380} y={70} width={220} height={150} fill="#1d2440" stroke="#d8ccbb" strokeWidth={10} />
    <circle cx={550} cy={110} r={16} fill="#efe8d0" />
    <line x1={490} x2={490} y1={70} y2={220} stroke="#d8ccbb" strokeWidth={7} />
    {/* luminária */}
    <rect x={318} y={140} width={6} height={250} fill="#3a3330" />
    <path d="M295,140 l52,0 l-10,-40 l-32,0z" fill="#f2d79a" />
    <Glow id={`${id}lamp`} x={321} y={130} r={150} color="#ffcf7a" o={night ? 0.55 : 0.4} />
    {/* sofá */}
    <rect x={370} y={290} width={400} height={110} rx={26} fill="#7a4f45" />
    <rect x={360} y={360} width={420} height={70} rx={18} fill="#8d5d50" />
    <rect x={345} y={330} width={50} height={120} rx={18} fill="#6f463d" />
    <rect x={745} y={330} width={50} height={120} rx={18} fill="#6f463d" />
    <rect x={380} y={430} width={14} height={40} fill="#3a2a22" />
    <rect x={746} y={430} width={14} height={40} fill="#3a2a22" />
    {/* TV */}
    <rect x={820} y={400} width={150} height={70} rx={4} fill="#3a2e28" />
    <rect x={812} y={250} width={166} height={110} rx={6} fill="#15161b" />
    <rect x={820} y={258} width={150} height={94} fill={tv > 0 ? `hsl(${210 + Math.sin(t * 9) * 25},60%,${45 + Math.sin(t * 13) * 12}%)` : "#22242c"} />
    <rect x={888} y={360} width={14} height={40} fill="#15161b" />
    {tv > 0 && <Glow id={`${id}tv`} x={895} y={305} r={320} color="#6fa8ff" o={0.35 * tv} />}
  </g>
);

// parque (semana 12, com o filho)
const Park: React.FC<{ id: string; off: number }> = ({ id, off }) => {
  const wrap = (x: number, span: number) => ((x % span) + span) % span;
  return (
    <g>
      <Sky id={id} top="#8db8e6" bot="#fbe2b0" />
      <Glow id={`${id}sun`} x={820} y={150} r={230} color="#fff0c2" />
      <circle cx={820} cy={150} r={44} fill="#fff1c8" />
      {Array.from({ length: 4 }, (_, i) => {
        const x = wrap(i * 380 - off * 0.2, 1520) - 200;
        return <ellipse key={i} cx={x} cy={FLOOR - 40} rx={260} ry={110} fill="#9cbf7e" />;
      })}
      {Array.from({ length: 6 }, (_, i) => {
        const x = wrap(i * 260 - off * 0.55, 1560) - 180;
        return (
          <g key={i}>
            <rect x={x - 8} y={FLOOR - 170} width={16} height={130} fill="#7a5b44" />
            <circle cx={x} cy={FLOOR - 200} r={70} fill="#6f9e58" />
            <circle cx={x - 40} cy={FLOOR - 170} r={46} fill="#6f9e58" />
            <circle cx={x + 42} cy={FLOOR - 172} r={44} fill="#80ad66" />
          </g>
        );
      })}
      <rect x={0} y={FLOOR - 40} width={1080} height={SH} fill="#8fbc6c" />
      <rect x={0} y={FLOOR - 10} width={1080} height={46} fill="#dcc6a0" />
      {Array.from({ length: 16 }, (_, i) => {
        const x = wrap(i * 80 - off, 1280) - 100;
        return <line key={i} x1={x} x2={x + 10} y1={FLOOR + 40} y2={FLOOR + 30} stroke="#6f9e58" strokeWidth={4} strokeLinecap="round" />;
      })}
    </g>
  );
};

// ------------------------------------------------------------------ calendário (12 semanas)
const weekAt = (t: number) => Math.min(12, Math.floor(interpolate(t, [14.15, 17.6], [2, 12.99], clamp)));
const BOT_WEEK = (w: number): ("v" | "x" | "")[] => {
  if (w === 1) return ["v", "v", "x", "x", "x"];
  if (w === 12) return ["v", "", "", "", ""];
  return w % 4 === 2 ? ["v", "v", "x", "x", "x"] : w % 3 === 0 ? ["x", "x", "x", "x", "x"] : ["v", "x", "x", "x", "x"];
};
const TOP_WEEK = (w: number): ("v" | "x" | "")[] => (w === 12 ? ["v", "", "", "", ""] : ["v", "v", "v", "v", "v"]);
const Mark: React.FC<{ m: "v" | "x" | ""; x: number; y: number; s: number; pop?: number }> = ({ m, x, y, s, pop = 1 }) => {
  if (!m) return null;
  const k = 0.5 + 0.5 * pop;
  return m === "v" ? (
    <path d={`M${x - s * 0.42},${y} l${s * 0.3},${s * 0.32} l${s * 0.55},${-s * 0.62}`} stroke={GOLD} strokeWidth={s * 0.18} fill="none" strokeLinecap="round" strokeLinejoin="round" transform={`translate(${x},${y}) scale(${k}) translate(${-x},${-y})`} />
  ) : (
    <g stroke={XGRAY} strokeWidth={s * 0.15} strokeLinecap="round" transform={`translate(${x},${y}) scale(${k}) translate(${-x},${-y})`}>
      <line x1={x - s * 0.3} y1={y - s * 0.3} x2={x + s * 0.3} y2={y + s * 0.3} />
      <line x1={x + s * 0.3} y1={y - s * 0.3} x2={x - s * 0.3} y2={y + s * 0.3} />
    </g>
  );
};
const Calendar: React.FC<{ top: boolean; t: number }> = ({ top, t }) => {
  const w = weekAt(t);
  const tw = interpolate(t, [14.15, 17.6], [2, 12.99], clamp);
  const slide = w < 12 ? 1 - Math.min(1, (tw - Math.floor(tw)) * 3) : 0;
  const rows: number[] = [];
  for (let i = Math.max(1, w - 5); i <= w; i++) rows.push(i);
  const RH = 62, X0 = 230, CW = 66, Y0 = 92;
  const off = rows.length === 6 ? slide * RH : 0;
  return (
    <g>
      <rect x={0} y={0} width={1080} height={SH} fill={top ? "#2a2119" : "#222631"} />
      <rect x={140} y={70} width={500} height={410} rx={18} fill={top ? "#3a2e22" : "#2e3340"} />
      <clipPath id={`cal${top ? "t" : "b"}`}>
        <rect x={140} y={80} width={500} height={392} />
      </clipPath>
      <g clipPath={`url(#cal${top ? "t" : "b"})`}>
        {rows.map((wk, i) => {
          const y = Y0 + i * RH + off + 26;
          const marks = top ? TOP_WEEK(wk) : BOT_WEEK(wk);
          const full = marks.every((m) => m === "v");
          return (
            <g key={wk}>
              {full && <rect x={X0 - 30} y={y - 28} width={CW * 5 + 6} height={56} rx={12} fill={GOLD} opacity={0.16} />}
              <text x={160} y={y + 14} fontFamily={BARLOW} fontWeight={700} fontSize={40} fill={wk === w ? WHITE : "#b9b2a8"}>
                S{wk}
              </text>
              {marks.map((m, j) => (
                <g key={j}>
                  <rect x={X0 - 24 + j * CW} y={y - 24} width={CW - 12} height={48} rx={8} fill="rgba(255,255,255,.06)" />
                  <Mark m={m} x={X0 + 3 + j * CW} y={y + 2} s={40} />
                </g>
              ))}
            </g>
          );
        })}
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ textos por bloco
const DAY = ["SEGUNDA", "TERÇA", "QUARTA", "QUINTA", "SEXTA", "", "SEMANA 12 · SEG", "SEMANA 12 · SEG"];
const HOUR = ["06:00", "06:00", "06:00", "19:00", "20:00", "", "06:00", "06:00"];
// quando cada ✓/✗ da semana 1 aparece (em cima, embaixo)
const MARK_AT: [number, number][] = [[-99, -99], [3.0, 2.9], [6.4, 6.6], [10.0, 10.2], [12.4, 11.9]];
const W1_TOP: ("v" | "x")[] = ["v", "v", "v", "v", "v"];
const W1_BOT: ("v" | "x")[] = ["v", "v", "x", "x", "x"];

const coolAt = (t: number) => {
  const b = blockOf(t);
  if (t < 0) return 0;
  return [0, 0.12, 0.45, 0.7, 0.85, 1, 1, 1][b];
};

const Strip: React.FC<{ top: boolean; t: number; y: number }> = ({ top, t, y }) => {
  const b = blockOf(t);
  let marks: ("v" | "x" | "")[];
  let pops: number[] = [1, 1, 1, 1, 1];
  if (t >= B[5] && t < B[6]) marks = top ? TOP_WEEK(weekAt(t)) : BOT_WEEK(weekAt(t));
  else if (t >= B[6]) marks = ["v", "", "", "", ""];
  else {
    marks = [0, 1, 2, 3, 4].map((i) => (t >= MARK_AT[i][top ? 0 : 1] ? (top ? W1_TOP[i] : W1_BOT[i]) : ""));
    pops = [0, 1, 2, 3, 4].map((i) => spring({ frame: Math.round((t - MARK_AT[i][top ? 0 : 1]) * 30), fps: 30, config: { damping: 9, stiffness: 260 } }));
  }
  const names = ["SEG", "TER", "QUA", "QUI", "SEX"];
  const BW = 156;
  const active = t < B[5] ? Math.min(b, 4) : -1;
  return (
    <svg style={{ position: "absolute", left: 0, top: y }} width={1080} height={76} viewBox="0 0 1080 76">
      {names.map((n, i) => {
        const x = 122 + i * BW;
        const on = i === active;
        return (
          <g key={n}>
            <rect x={x} y={4} width={BW - 10} height={66} rx={14} fill={on ? "rgba(255,255,255,.16)" : "rgba(255,255,255,.06)"} stroke={on ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.14)"} strokeWidth={3} />
            <text x={x + 14} y={53} fontFamily={BARLOW} fontWeight={700} fontSize={44} fill={WHITE} letterSpacing={1}>
              {n}
            </text>
            <Mark m={marks[i]} x={x + 112} y={38} s={44} pop={pops[i]} />
          </g>
        );
      })}
    </svg>
  );
};

const DayLabel: React.FC<{ t: number; top: boolean }> = ({ t, top }) => {
  const b = blockOf(t);
  const inMontage = t >= B[5] && t < B[6];
  const txt = inMontage ? `SEMANA ${weekAt(t)}` : DAY[t < 0 ? 0 : b];
  let hour = inMontage ? "" : HOUR[t < 0 ? 0 : b];
  if (top && b === 3 && t >= 9.35) hour = "";
  return (
    <>
      <div style={{ position: "absolute", left: 140, top: 14, fontFamily: BARLOW, fontWeight: 700, fontSize: 58, color: WHITE, letterSpacing: 2, lineHeight: 1, textShadow: "0 3px 0 rgba(0,0,0,.45), 0 0 18px rgba(0,0,0,.5)" }}>{txt}</div>
      {hour && (
        <div style={{ position: "absolute", right: 210, top: 16, padding: "2px 14px", background: "rgba(12,12,18,.7)", borderRadius: 10, fontFamily: BARLOW, fontWeight: 700, fontSize: 50, color: WHITE, letterSpacing: 2 }}>{hour}</div>
      )}
    </>
  );
};

// ------------------------------------------------------------------ uma metade
const PH = 590;
const Half: React.FC<{ top: boolean; y: number; hideText?: boolean }> = ({ top, y, hideText }) => {
  const { t } = useT();
  const b = t < 0 ? 0 : blockOf(t);
  const since = t - B[b];
  const strongCut = b === 5 && since < 0.35;
  const cut = t > 0.05 && b > 0 && b !== 7 && !(b === 4) && since < 0.3;
  const flash = cut ? interpolate(since, [0, 0.18], [0.4, 0], clamp) : strongCut ? interpolate(since, [0, 0.3], [0.75, 0], clamp) : 0;
  const pulse = cut ? interpolate(since, [0, 0.25], [1.04, 1], clamp) : strongCut ? interpolate(since, [0, 0.35], [1.1, 1], clamp) : b === 4 ? interpolate(since, [0, 0.12, 0.4], [1.06, 1.06, 1], clamp) : 1;
  const c = top || b === 5 ? 0 : coolAt(t);
  const id = top ? "T" : "B";
  let scene: React.ReactNode = null;
  const balloons: React.ReactNode[] = [];
  let extra: React.ReactNode = null;

  // cena da porta (segunda): tau = tempo local; cool decide o tom
  const doorScene = (tau: number, wk12: boolean) => {
    const keys: [number, Pose][] = [
      [-0.6, walkPose(250, 0)],
      [-0.3, walkPose(300, Math.PI / 2)],
      [0, walkPose(350, Math.PI)],
      [0.3, { ...STAND, x: 410 }],
      [0.5, { ...STAND, x: 420 }],
      [0.75, { ...ARMS_UP, x: 420 }],
      [0.95, { ...HOP, x: 425 }],
      [1.15, { ...ARMS_UP, x: 430 }],
      [1.4, { ...STAND, x: 440 }],
    ];
    let pose = track(tau, keys);
    if (tau > -0.6 && tau < 0) pose = walkPose(lerp(250, 350, (tau + 0.6) / 0.6), ((tau + 0.6) / 0.6) * Math.PI * 1.0 + 0.0);
    if (tau >= 1.4 && wk12) pose = track(((tau - 1.4) % 1.6), [[0, { ...STAND, x: 440 }], [0.35, P(440, HIPY, 180, [8, 4], [150, 200], [4, 0], [-4, 0])], [0.7, { ...STAND, x: 440 }], [1.6, { ...STAND, x: 440 }]]);
    else if (tau >= 1.4) pose = runPose(440 + (tau - 1.4) * 160, (tau - 1.4) * Math.PI * 2 * 1.5, Math.min(1, (tau - 1.4) * 2));
    return (
      <g>
        <House id={`${id}h`} />
        <Stick pose={pose} face={tau > 0.5 && tau < 1.4 ? "big" : "smile"} t={t} />
      </g>
    );
  };

  if (b === 0 || (b >= 6 && !top)) {
    const wk12 = b >= 6;
    const tau = wk12 ? t - B[6] : t;
    scene = doorScene(tau, wk12);
    if (wk12 && t < FINAL) balloons.push(<Balloon key="ag" text="AGORA VAI" x={560} y={120} at={B[6] + 0.55} t={t} />);
  } else if (b === 1) {
    // terça: corrida. Embaixo para no meio para olhar o celular (o cenário para junto)
    const STOP0 = 3.25, STOP1 = 3.7;
    let dist: number, pose: Pose, hold: React.ReactNode = null, face: Face = "smile";
    const tau = t - B[1];
    const v = 620;
    if (top || t < STOP0) {
      dist = tau * v;
      pose = runPose(470, tau * Math.PI * 2 * 1.45);
    } else {
      const k = er(t, STOP0, STOP1);
      dist = (STOP0 - B[1]) * v + v * 0.22 * k;
      const ph = (STOP0 - B[1]) * Math.PI * 2 * 1.45;
      const lookPhone = P(470, HIPY, 176, [20, 160], [-6, -2], [4, 0], [-4, 0], 22);
      pose = mixPose(runPose(470, ph), lookPhone, k);
      if (t > STOP1 - 0.1) {
        hold = <Phone glow={1} />;
        face = "down";
      }
      if (t > 4.2) balloons.push(null);
    }
    scene = (
      <g>
        <Street id={`${id}s`} off={dist} t={t} />
        <Stick pose={pose} face={face} t={t} holdF={hold} band />
        {!top && t > STOP1 && (
          <g opacity={0.9}>
            <Glow id={`${id}ph`} x={560} y={180} r={70} color="#7fc4ff" o={0.6} />
          </g>
        )}
      </g>
    );
  } else if (b === 2) {
    const tau = t - B[2];
    if (top) {
      // quarta: chovendo, corre de capuz
      scene = (
        <g>
          <Street id={`${id}r`} off={tau * 600} rain={1} t={t} />
          <Stick pose={runPose(480, tau * Math.PI * 2 * 1.45)} face="smile" hood t={t} />
        </g>
      );
    } else {
      // quarta: soneca. Corpo reto sob o cobertor, só a cabeça no travesseiro
      const SLAP = 5.75;
      const ring = t < SLAP || (t > 7.4 && t < 7.9);
      const LIE: Pose = { ...P(468, 352, 270, [60, 80], [60, 80], [90, 90], [90, 90]), nb: -44 };
      const shoulder = add([LIE.x, LIE.y], 270, L.torso - 10);
      const target: V = [240, 318];
      const reach = angTo(shoulder, target);
      const k = t < 5.2 ? 0 : t < SLAP ? er(t, 5.2, SLAP) : 1 - er(t, SLAP + 0.15, SLAP + 0.6);
      const pose: Pose = { ...LIE, aN: [lerp(60, reach, k), lerp(80, reach, k)] };
      scene = (
        <g>
          <Bedroom id={`${id}bd`} ring={ring} t={t} />
          <Stick pose={pose} face={t > SLAP + 0.4 ? "sleep" : "tired"} shoes={false} t={t} parts="all" />
          <BedBlanket />
          <Stick pose={pose} face={t > SLAP + 0.4 ? "sleep" : "tired"} shoes={false} t={t} parts="headArm" />
          {t > SLAP + 0.8 && [0, 1, 2].map((i) => {
            const ph = ((t - SLAP) * 0.7 + i / 3) % 1;
            return (
              <text key={i} x={400 + ph * 60} y={250 - ph * 90} fontFamily={BARLOW} fontWeight={700} fontSize={34 + ph * 16} fill={WHITE} opacity={1 - ph}>
                z
              </text>
            );
          })}
        </g>
      );
      balloons.push(<Balloon key="am" text="AMANHÃ EU COMPENSO" x={430} y={96} at={SLAP + 0.35} t={t} />);
    }
  } else if (b === 3) {
    const tau = t - B[3];
    const arrive = (x0: number, x1: number) => (tau < 0.9 ? walkPose(lerp(x0, x1, tau / 0.9), tau * Math.PI * 2 * 1.1, true) : null);
    if (top) {
      // quinta: chega cansado, troca de roupa (puf) e faz 15 min de corrida
      const CHANGE = 8.95, OUT = 9.35;
      if (t < OUT) {
        const p = arrive(160, 470) || mixPose({ ...STAND, x: 470, nb: 26, tr: 172 }, { ...ARMS_UP, x: 470 }, er(t, CHANGE, CHANGE + 0.3));
        const changed = t > CHANGE + 0.15;
        scene = (
          <g>
            <Living id={`${id}lv`} tv={0} t={t} />
            {t < 8.85 ? <Stick pose={p} face="tired" tie t={t} holdN={<Bag />} /> : <Stick pose={p} face={changed ? "smile" : "tired"} tie={!changed} band={changed} t={t} />}
            {t >= 8.85 && <g transform="translate(560,470)"><Bag /></g>}
            {t > CHANGE && t < CHANGE + 0.4 && (
              <g opacity={1 - ramp(t, CHANGE + 0.1, CHANGE + 0.4)}>
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <circle key={i} cx={470 + Math.cos(i) * 90} cy={260 + Math.sin(i * 1.7) * 110} r={40 + ramp(t, CHANGE, CHANGE + 0.4) * 30} fill="#f4f1ea" opacity={0.75} />
                ))}
              </g>
            )}
          </g>
        );
      } else {
        const tt = t - OUT;
        scene = (
          <g>
            <Street id={`${id}n`} off={tt * 600} night t={t} />
            <Stick pose={runPose(470, tt * Math.PI * 2 * 1.45)} face="smile" band t={t} />
          </g>
        );
        const mins = Math.min(15, Math.floor(interpolate(t, [OUT + 0.1, 10.7], [0, 15], clamp)));
        extra = (
          <div style={{ position: "absolute", right: 210, top: 16, padding: "2px 18px", background: WHITE, borderRadius: 12, fontFamily: BARLOW, fontWeight: 700, fontSize: 52, color: INK, letterSpacing: 2 }}>{mins} MIN</div>
        );
      }
    } else {
      // quinta: chega cansado, sofá e série
      const p =
        arrive(160, 440) ||
        track(tau, [
          [0.9, { ...STAND, x: 440, nb: 26, tr: 172 }],
          [1.25, P(520, HIPY - 20, 200, [30, 30], [20, 30], [40, 10], [30, 10], 10)],
          [1.55, SIT(560, 382)],
        ]);
      const sitting = tau > 1.4;
      scene = (
        <g>
          <Living id={`${id}lv`} tv={tau > 1.2 ? 1 : 0} t={t} night />
          {tau < 0.85 ? <Stick pose={p} face="tired" tie t={t} holdN={<Bag />} /> : <Stick pose={p} face={sitting ? "flat" : "tired"} tie t={t} />}
          {tau >= 0.85 && <g transform="translate(330,470)"><Bag /></g>}
        </g>
      );
    }
  } else if (b === 4) {
    const tau = t - B[4];
    if (top) {
      // sexta: volta da corrida suado, sorrindo
      const keys: [number, Pose][] = [
        [0, walkPose(800, 0)],
        [1.6, walkPose(470, 0)],
      ];
      let pose = track(tau, keys);
      if (tau < 1.6) pose = walkPose(lerp(800, 470, tau / 1.6), tau * Math.PI * 2 * 1.2);
      else pose = track(tau, [[1.6, { ...STAND, x: 470 }], [1.9, P(470, HIPY, 180, [-150, -200], [-6, -2], [4, 0], [-4, 0])], [2.4, P(470, HIPY, 180, [150, 165], [-6, -2], [4, 0], [-4, 0])]]);
      scene = (
        <g>
          <House id={`${id}hn`} night />
          <Stick pose={pose} dir={-1} face={tau > 1.6 ? "big" : "smile"} band sweat={1} t={t} />
        </g>
      );
    } else {
      // sexta: sofá, cerveja e celular — "SEXTA NÃO CONTA" (batida parada ~11 s)
      const pose: Pose = { ...SIT(560, 382), aN: [60, 175], aF: [40, 150], nb: 10 };
      scene = (
        <g>
          <Living id={`${id}lv2`} tv={0.5} t={t} night />
          <Stick pose={pose} face="flat" t={t} holdN={<Phone />} holdF={<Beer />} />
        </g>
      );
      balloons.push(<Balloon key="sx" text="SEXTA NÃO CONTA" x={540} y={90} at={B[4] + 0.05} t={t} />);
    }
  } else if (b === 5) {
    // 12 semanas: calendário passa rápido
    const tau = t - B[5];
    const fast = 1.45 + tau * 0.25;
    scene = (
      <g>
        <Calendar top={top} t={t} />
        {top ? (
          <g>
            <clipPath id="runclipT">
              <rect x={660} y={70} width={260} height={410} rx={18} />
            </clipPath>
            <g clipPath="url(#runclipT)">
              <rect x={660} y={70} width={260} height={410} fill="#3a2e22" />
              {Array.from({ length: 8 }, (_, i) => {
                const x = 660 + ((((i * 70 - tau * 900) % 560) + 560) % 560) - 40;
                return <line key={i} x1={x} x2={x + 36} y1={140 + ((i * 47) % 220)} y2={140 + ((i * 47) % 220)} stroke="#f4f1ea" strokeOpacity={0.35} strokeWidth={6} strokeLinecap="round" />;
              })}
              <rect x={660} y={440} width={260} height={40} fill="#5a4632" />
              <g transform="translate(790,440) scale(0.78) translate(-470,-470)">
                <Stick pose={runPose(470, tau * Math.PI * 2 * fast, 1.1, 162)} face="big" band t={t} />
              </g>
            </g>
          </g>
        ) : (
          <g>
            <rect x={660} y={70} width={240} height={410} rx={18} fill="#2e3340" />
            <g transform="translate(780,460) scale(0.62) translate(-560,-470)">
              <rect x={400} y={330} width={320} height={100} rx={24} fill="#5c4a48" />
              <Stick pose={{ ...SIT(560, 382), aN: [60, 175], nb: 14 }} face="flat" t={t} holdN={<Phone />} />
            </g>
          </g>
        )}
      </g>
    );
  } else if (b >= 6 && top) {
    // semana 12: no parque com o filho, os dois sem parar
    const tau = t - B[6];
    scene = (
      <g>
        <Park id={`${id}pk`} off={tau * 560} />
        <Stick pose={runPose(560, tau * Math.PI * 2 * 1.35, 0.9)} face="big" band t={t} />
        <g transform="translate(380,470) scale(0.6) translate(-380,-470)">
          <Stick pose={runPose(380, tau * Math.PI * 2 * 2.0 + 1.3)} face="big" t={t} />
        </g>
      </g>
    );
  }

  const grade = top ? "saturate(1.05)" : `saturate(${1 - 0.72 * c}) brightness(${1 - 0.16 * c}) contrast(${1 - 0.05 * c})`;
  return (
    <div style={{ position: "absolute", left: 0, top: y, width: 1080, height: PH }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: SH, overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, transform: `scale(${pulse})`, filter: grade }}>
          <svg width={1080} height={SH} viewBox={`0 0 1080 ${SH}`}>
            {scene}
          </svg>
        </div>
        {!top && c > 0 && <div style={{ position: "absolute", inset: 0, background: "#3d6cb3", mixBlendMode: "soft-light", opacity: 0.85 * c }} />}
        {!top && c > 0 && <div style={{ position: "absolute", inset: 0, background: "#2a3d63", opacity: 0.16 * c }} />}
        {top && <div style={{ position: "absolute", inset: 0, background: "#ffb45a", mixBlendMode: "soft-light", opacity: 0.35 }} />}
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,.55) 0%, rgba(0,0,0,0) 22%)" }} />
        <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: flash }} />
        {!hideText && balloons}
        {!hideText && <DayLabel t={t} top={top} />}
        {!hideText && extra}
      </div>
      {!hideText && <Strip top={top} t={t} y={SH + 6} />}
    </div>
  );
};

// ------------------------------------------------------------------ raiz
const TOPY = 346, GAP = 10;
const Split: React.FC<{ final?: number }> = ({ final = 0 }) => (
  <AbsoluteFill>
    <div style={{ position: "absolute", top: 226, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 54, lineHeight: 1.0, letterSpacing: 2 }}>
      <div style={{ color: WHITE }}>{TXT.hook[0]}</div>
      <div style={{ color: GOLD }}>{TXT.hook[1]}</div>
    </div>
    <Half top y={TOPY} hideText={final > 0} />
    <div style={{ position: "absolute", left: 120, right: 120, top: TOPY + PH + GAP / 2 - 2, height: 4, background: "rgba(244,241,234,.35)" }} />
    <Half top={false} y={TOPY + PH + GAP} hideText={final > 0} />
    {final > 0 && <FinalPhrase k={final} />}
  </AbsoluteFill>
);
const FinalPhrase: React.FC<{ k: number }> = ({ k }) => {
  const { t } = useT();
  const p1 = spring({ frame: Math.round((t - FINAL) * 30), fps: 30, config: { damping: 14, stiffness: 180 } });
  const p2 = spring({ frame: Math.round((t - FINAL - 0.45) * 30), fps: 30, config: { damping: 14, stiffness: 180 } });
  return (
    <div style={{ position: "absolute", left: 110, right: 110, top: TOPY + PH - 120, padding: "34px 20px", background: "rgba(10,10,14,.86)", borderRadius: 26, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 68, lineHeight: 1.08, letterSpacing: 2 }}>
      <div style={{ color: WHITE, opacity: Math.min(1, p1 * 1.5), transform: `translateY(${(1 - p1) * 16}px)` }}>{TXT.final[0]}</div>
      <div style={{ color: GOLD, opacity: Math.min(1, p2 * 1.5), transform: `translateY(${(1 - p2) * 16}px)` }}>{TXT.final[1]}</div>
    </div>
  );
};
export const Segunda: React.FC = () => {
  useFonts();
  const { t } = useT();
  return (
    <AbsoluteFill style={{ background: "#0b0b10" }}>
      {t < LOOP && <Split final={t >= FINAL ? 1 : 0} />}
      {t >= LOOP && (
        <Shift.Provider value={TOTAL}>
          <Split />
        </Shift.Provider>
      )}
    </AbsoluteFill>
  );
};
