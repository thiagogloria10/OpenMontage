import React, { useEffect, useState } from "react";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import { AbsoluteFill, Audio, Freeze, Img, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// ==================================================================
// "101 GOLPES" — feito em código
// Boneco martela a pedra 100 vezes sem rachar; por dentro ela estava quebrando;
// o golpe 101 parte a pedra. Textos em português.
// Coordenadas da cena em 1080×1920; o grupo é reduzido
// para caber na área segura dos Reels (x 120–960).
// ==================================================================
const D = "martelo";
export const TOTAL = 14.6;
const GOLD = "#f2b84b";
const BARLOW = "'Barlow Condensed', sans-serif";
const INTER = "'InterM', Inter, sans-serif";
const MONO = "'JBM', 'JetBrains Mono', monospace";

const clampO = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ramp = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], clampO);
const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const er = (t: number, a: number, b: number) => ease(ramp(t, a, b));
type Pt = [number, number];
const mixP = (a: Pt, b: Pt, k: number): Pt => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const rnd = (i: number) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

// ------------------------------------------------------------------ linha do tempo
const T = {
  hit1: 0.5,
  hit2: 1.5,
  fastA: 1.62, // começa a sequência rápida
  fastB: 5.85, // golpe 100
  tired: 6.25, // para, cansado, apoiado no martelo
  scanA: 6.75, // linha de varredura desce pela pedra
  scanB: 7.45,
  getUp: 8.45, // levanta e prepara o golpe 101
  hit101: 9.85,
  cap3: 10.3,
  cap4: 11.85,
};
// golpes rápidos: cada vez mais rápidos, depois desaceleram
const FAST: number[] = (() => {
  const a: number[] = [];
  let t = 1.95;
  while (t < 4.75) { a.push(t); t += 0.27; }
  a.push(5.05, 5.42, T.fastB);
  return a;
})();
const HITS = [T.hit1, T.hit2, ...FAST];
const COUNT: [number, number][] = [[0, 0], [T.hit1, 1], [T.hit2, 2], [1.98, 3], [2.0, 11], [2.5, 26], [3.0, 40], [3.5, 55], [4.0, 70], [4.5, 85], [5.0, 95], [5.42, 99], [T.fastB, 100]];
const countAt = (t: number) => {
  if (t >= T.hit101) return 101;
  for (let i = COUNT.length - 1; i >= 0; i--) {
    if (t >= COUNT[i][0]) {
      if (i === COUNT.length - 1) return COUNT[i][1];
      const [t0, c0] = COUNT[i], [t1, c1] = COUNT[i + 1];
      if (c1 - c0 <= 1) return c0;
      return Math.floor(lerp(c0, c1, (t - t0) / (t1 - t0)));
    }
  }
  return 0;
};

// ------------------------------------------------------------------ poses do boneco
type Pose = { hip: Pt; neck: Pt; hands: Pt; a: number; hd: Pt };
const UPR: Pt = [0.12, -1];
const P: Record<string, Pose> = {
  wind: { hip: [258, 1150], neck: [246, 995], hands: [262, 928], a: -172, hd: UPR },
  deep: { hip: [255, 1152], neck: [238, 998], hands: [240, 948], a: -192, hd: [-0.05, -1] },
  up: { hip: [266, 1148], neck: [264, 992], hands: [272, 866], a: -96, hd: UPR },
  hit: { hip: [290, 1156], neck: [326, 1006], hands: [346, 966], a: -22, hd: [0.45, -1] },
  recoil: { hip: [280, 1152], neck: [305, 1000], hands: [318, 900], a: -76, hd: [0.3, -1] },
  back: { hip: [265, 1150], neck: [262, 995], hands: [276, 900], a: -140, hd: UPR },
  tired: { hip: [292, 1168], neck: [338, 1048], hands: [352, 1102], a: 88, hd: [0.75, -0.66] },
  tired2: { hip: [292, 1171], neck: [340, 1056], hands: [352, 1104], a: 88, hd: [0.82, -0.58] },
  stand: { hip: [272, 1150], neck: [285, 995], hands: [340, 1100], a: 86, hd: [0.25, -1] },
  bigWind: { hip: [250, 1152], neck: [230, 1000], hands: [222, 960], a: -202, hd: [-0.1, -1] },
  bigUp: { hip: [268, 1146], neck: [268, 990], hands: [278, 846], a: -92, hd: UPR },
  bigHit: { hip: [298, 1160], neck: [340, 1012], hands: [352, 968], a: -20, hd: [0.5, -1] },
  final: { hip: [262, 1150], neck: [262, 993], hands: [270, 984], a: -118, hd: [0.08, -1] },
};
// keyframes (tempo, pose)
const KEYS: [number, string][] = (() => {
  const k: [number, string][] = [[0, "wind"], [0.12, "deep"], [0.32, "up"], [T.hit1, "hit"], [0.62, "recoil"], [0.8, "back"], [1.0, "wind"], [1.12, "deep"], [1.32, "up"], [T.hit2, "hit"], [1.6, "recoil"]];
  let prev = T.hit2;
  for (const h of FAST) {
    const p = Math.min(h - prev, 0.45);
    k.push([h - p * 0.62, "back"], [h - p * 0.3, "up"], [h, "hit"], [h + Math.min(0.08, p * 0.25), "recoil"]);
    prev = h;
  }
  k.push([T.fastB + 0.2, "back"], [T.tired, "tired"]);
  for (let tt = T.tired + 0.55; tt < T.getUp; tt += 0.55) k.push([tt, (Math.round((tt - T.tired) / 0.55) % 2 ? "tired2" : "tired")]);
  k.push([T.getUp, "tired"], [T.getUp + 0.35, "stand"], [T.getUp + 0.75, "bigWind"], [T.hit101 - 0.3, "bigUp"], [T.hit101, "bigHit"], [T.hit101 + 0.35, "bigHit"], [T.hit101 + 0.9, "final"], [TOTAL + 1, "final"]);
  return k.sort((a, b) => a[0] - b[0]);
})();
const poseAt = (t: number): Pose => {
  let i = 0;
  while (i < KEYS.length - 2 && t >= KEYS[i + 1][0]) i++;
  const [t0, n0] = KEYS[i], [t1, n1] = KEYS[i + 1];
  const k = ease(Math.max(0, Math.min(1, (t - t0) / Math.max(1e-6, t1 - t0))));
  const a = P[n0], b = P[n1];
  return { hip: mixP(a.hip, b.hip, k), neck: mixP(a.neck, b.neck, k), hands: mixP(a.hands, b.hands, k), a: lerp(a.a, b.a, k), hd: mixP(a.hd, b.hd, k) };
};

// IK de dois segmentos
const ik = (s: Pt, e: Pt, l1: number, l2: number, side: number): Pt => {
  const dx = e[0] - s[0], dy = e[1] - s[1];
  let d = Math.hypot(dx, dy) || 1;
  const dd = Math.min(d, l1 + l2 - 0.5);
  const a = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd))));
  const base = Math.atan2(dy, dx) + a * side;
  return [s[0] + Math.cos(base) * l1, s[1] + Math.sin(base) * l1];
};

const FEET: [Pt, Pt] = [[224, 1314], [312, 1314]];
const HANDLE = 215;
const Figure: React.FC<{ p: Pose; warm: number; ghosts?: Pose[] }> = ({ p, warm, ghosts }) => {
  const W1 = warm > 0 ? `rgb(${lerp(250, 246, warm)},${lerp(250, 232, warm)},${lerp(250, 204, warm)})` : "#fafafa";
  const W2 = `rgb(${lerp(190, 196, warm)},${lerp(192, 178, warm)},${lerp(196, 150, warm)})`;
  const sh: Pt = [p.neck[0], p.neck[1] + 14];
  const ar = (p.a * Math.PI) / 180;
  const dir: Pt = [Math.cos(ar), Math.sin(ar)];
  const hand2: Pt = [p.hands[0] - dir[0] * 26, p.hands[1] - dir[1] * 26];
  const elbow = (h: Pt) => {
    const e1 = ik(sh, h, 74, 74, 1), e2 = ik(sh, h, 74, 74, -1);
    return e1[1] > e2[1] ? e1 : e2;
  };
  const knee = (f: Pt) => {
    const k1 = ik(p.hip, f, 90, 90, 1), k2 = ik(p.hip, f, 90, 90, -1);
    return k1[0] > k2[0] ? k1 : k2;
  };
  const hl = (d: string, c: string, w: number) => <path d={d} stroke={c} strokeWidth={w} fill="none" strokeLinecap="round" strokeLinejoin="round" />;
  const limb = (a: Pt, b: Pt, c: Pt) => `M${a[0]} ${a[1]} L ${b[0]} ${b[1]} L ${c[0]} ${c[1]}`;
  const head: Pt = (() => { const L = Math.hypot(p.hd[0], p.hd[1]) || 1; return [p.neck[0] + (p.hd[0] / L) * 40, p.neck[1] + (p.hd[1] / L) * 40]; })();
  const kB = knee(FEET[0]), kF = knee(FEET[1]);
  const eB = elbow(hand2), eF = elbow(p.hands);
  return (
    <g>
      {/* rastros do martelo (golpes rápidos) */}
      {ghosts?.map((g, i) => <Hammer key={i} hands={g.hands} a={g.a} op={0.28 - i * 0.08} warm={warm} />)}
      {hl(limb(p.hip, kB, FEET[0]), W2, 27)}
      {hl(limb(sh, eB, hand2), W2, 24)}
      <ellipse cx={FEET[0][0] + 6} cy={FEET[0][1]} rx={17} ry={11} fill={W2} />
      {hl(`M${p.hip[0]} ${p.hip[1]} L ${p.neck[0]} ${p.neck[1]}`, W1, 30)}
      {hl(limb(p.hip, kF, FEET[1]), W1, 27)}
      <ellipse cx={FEET[1][0] + 6} cy={FEET[1][1]} rx={17} ry={11} fill={W1} />
      <circle cx={head[0]} cy={head[1]} r={31} fill={W1} />
      <Hammer hands={p.hands} a={p.a} op={1} warm={warm} />
      {hl(limb(sh, eF, p.hands), W1, 24)}
    </g>
  );
};
const Hammer: React.FC<{ hands: Pt; a: number; op: number; warm: number }> = ({ hands, a, op, warm }) => {
  const ar = (a * Math.PI) / 180;
  const d: Pt = [Math.cos(ar), Math.sin(ar)];
  const b: Pt = [hands[0] - d[0] * 40, hands[1] - d[1] * 40];
  const e: Pt = [hands[0] + d[0] * HANDLE, hands[1] + d[1] * HANDLE];
  return (
    <g opacity={op}>
      <path d={`M${b[0]} ${b[1]} L ${e[0]} ${e[1]}`} stroke="#9a7148" strokeWidth={13} strokeLinecap="round" />
      <path d={`M${b[0]} ${b[1]} L ${e[0]} ${e[1]}`} stroke="#c4955f" strokeWidth={5} strokeLinecap="round" opacity={0.6} />
      <g transform={`translate(${e[0]},${e[1]}) rotate(${a + 90})`}>
        <rect x={-38} y={-24} width={76} height={48} rx={4} fill="url(#aco)" />
        <rect x={-38} y={-24} width={76} height={12} rx={3} fill="#fff" opacity={0.35 + warm * 0.2} />
        <rect x={20} y={-24} width={18} height={48} rx={3} fill="#6f757e" opacity={0.6} />
      </g>
    </g>
  );
};

// ------------------------------------------------------------------ pedra
const STONE = "M500 1333 C 458 1300 448 1205 452 1125 C 458 1010 560 880 680 810 C 760 765 860 750 942 772 C 1022 795 1058 880 1058 990 C 1058 1110 1050 1240 1012 1318 C 1004 1330 994 1334 982 1334 Z";
const CRACK: Pt[] = (() => {
  const base: Pt[] = [[566, 884], [588, 925], [604, 968], [632, 1010], [646, 1052], [676, 1090], [692, 1132], [712, 1170], [706, 1214], [724, 1256], [732, 1296], [738, 1332]];
  const out: Pt[] = [];
  for (let i = 0; i < base.length - 1; i++) {
    const [a, b] = [base[i], base[i + 1]];
    for (let j = 0; j < 4; j++) {
      const k = j / 4;
      const nx = -(b[1] - a[1]), ny = b[0] - a[0], L = Math.hypot(nx, ny);
      const jit = (rnd(i * 9 + j) - 0.5) * 10 * (j ? 1 : 0);
      out.push([lerp(a[0], b[0], k) + (nx / L) * jit, lerp(a[1], b[1], k) + (ny / L) * jit]);
    }
  }
  out.push(base[base.length - 1]);
  return out;
})();
const crackLine = CRACK.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(" ");
const gash = (w: number) => {
  const n = CRACK.length;
  const L: Pt[] = [], R: Pt[] = [];
  CRACK.forEach((q, i) => {
    const a = CRACK[Math.max(0, i - 1)], b = CRACK[Math.min(n - 1, i + 1)];
    const nx = -(b[1] - a[1]), ny = b[0] - a[0], l = Math.hypot(nx, ny) || 1;
    const s = i / (n - 1);
    const ww = w * (s < 0.08 ? s / 0.08 : 1 - s * 0.78) * (0.8 + rnd(i * 3.1) * 0.4);
    L.push([q[0] + (nx / l) * ww, q[1] + (ny / l) * ww]);
    R.push([q[0] - (nx / l) * ww * 0.45, q[1] - (ny / l) * ww * 0.45]);
  });
  return [...L, ...R.reverse()].map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(" ") + " Z";
};

const Stone: React.FC<{ t: number; reveal: number; scanY: number; boom: number; shake: number }> = ({ t, reveal, scanY, boom, shake }) => {
  const sx = Math.sin(t * 90) * shake, sy = Math.cos(t * 77) * shake * 0.6;
  const gw = 62 * er(t, T.hit101, T.hit101 + 0.8);
  const flick = 0.92 + 0.08 * Math.sin(t * 9) * Math.sin(t * 3.7);
  return (
    <g transform={`translate(${sx},${sy})`}>
      <path d={STONE} fill="url(#pedraBase)" />
      <g clipPath="url(#clipPedra)">
        <rect x={430} y={740} width={650} height={600} fill="url(#pedraBase)" filter="url(#rocha)" />
        {/* lado interno revelado pela varredura */}
        {reveal > 0 && (
          <g clipPath="url(#clipScan)">
            <rect x={430} y={740} width={650} height={600} fill="#7d9cc8" opacity={0.22 * (1 - boom)} style={{ mixBlendMode: "screen" }} />
            <path d={crackLine} stroke="#ff8a2a" strokeWidth={10} fill="none" opacity={0.35} filter="url(#blur8)" />
            <path d={crackLine} stroke="#ff9d3c" strokeWidth={3.5} fill="none" strokeLinejoin="round" />
            <path d={crackLine} stroke="#ffe0a0" strokeWidth={1.3} fill="none" strokeLinejoin="round" />
          </g>
        )}
        {/* depois do golpe 101: pedra clareia e aquece */}
        {boom > 0 && <rect x={430} y={740} width={650} height={600} fill="#e9d6b8" opacity={0.26 * boom} style={{ mixBlendMode: "screen" }} />}
        {boom > 0 && <ellipse cx={650} cy={1080} rx={360} ry={330} fill="url(#brasa)" opacity={boom * flick} style={{ mixBlendMode: "screen" }} />}
        {boom > 0 && <path d={gash(gw)} fill="#ff9a30" opacity={0.7 * flick} filter="url(#blur14)" />}
        {boom > 0 && <path d={gash(gw)} fill="url(#fenda)" />}
        {boom > 0 && <path d={gash(gw * 0.45)} fill="#fffaf0" opacity={0.9} filter="url(#blur3)" />}
        {/* sombra interna da borda */}
        <path d={STONE} fill="none" stroke="#000" strokeWidth={60} opacity={0.32} filter="url(#blur20)" />
      </g>
      <path d={STONE} fill="none" stroke="#b9c3d6" strokeWidth={2.5} opacity={0.22 + boom * 0.25} />
      {/* linha da varredura */}
      {scanY > 0 && (
        <g>
          <rect x={445} y={scanY - 9} width={625} height={18} fill="#bfe3ff" opacity={0.35} filter="url(#blur8)" />
          <rect x={445} y={scanY - 1.5} width={625} height={3} fill="#e8f6ff" />
        </g>
      )}
    </g>
  );
};

const Sparks: React.FC<{ t: number; big?: boolean }> = ({ t, big }) => {
  const n = big ? 34 : 13;
  const life = big ? 0.6 : 0.24;
  const out: React.ReactNode[] = [];
  for (const h of big ? [T.hit101] : HITS) {
    const dt = t - h;
    if (dt < 0 || dt > life) continue;
    const k = dt / life;
    const o: Pt = [556, 884];
    for (let i = 0; i < n; i++) {
      const seed = h * 31 + i;
      const ang = ((-200 + rnd(seed) * 190) * Math.PI) / 180;
      const sp = (big ? 260 : 120) * (0.5 + rnd(seed + 7));
      const r1 = sp * Math.pow(k, 0.55), r0 = Math.max(0, r1 - (big ? 34 : 18));
      out.push(<line key={`${h}-${i}`} x1={o[0] + Math.cos(ang) * r0} y1={o[1] + Math.sin(ang) * r0 + k * k * 40} x2={o[0] + Math.cos(ang) * r1} y2={o[1] + Math.sin(ang) * r1 + k * k * 40} stroke={i % 3 ? "#ffd27a" : "#fff7e0"} strokeWidth={big ? 3.5 : 2.6} strokeLinecap="round" opacity={1 - k} />);
    }
    for (let i = 0; i < (big ? 14 : 5); i++) {
      const seed = h * 17 + i;
      const x = o[0] - 10 - rnd(seed) * 70, y = o[1] + rnd(seed + 3) * 30 + k * k * 220;
      out.push(<circle key={`d${h}-${i}`} cx={x} cy={y} r={2 + rnd(seed + 5) * 3} fill="#8b929c" opacity={1 - k} />);
    }
    if (dt < 0.07) out.push(<circle key={`f${h}`} cx={o[0]} cy={o[1]} r={big ? 90 : 34} fill="#fff3c8" opacity={(1 - dt / 0.07) * 0.8} filter="url(#blur8)" />);
  }
  return <g>{out}</g>;
};

const Rays: React.FC<{ t: number; k: number }> = ({ t, k }) => {
  if (k <= 0) return null;
  const o: Pt = [660, 960];
  const out: React.ReactNode[] = [];
  for (let i = 0; i < 9; i++) {
    const a0 = -152 + i * 15 + Math.sin(t * 0.6 + i) * 2.5;
    const w = 1.6 + rnd(i) * 2.4;
    const L = 1200;
    const p1 = [o[0] + Math.cos(((a0 - w) * Math.PI) / 180) * L, o[1] + Math.sin(((a0 - w) * Math.PI) / 180) * L];
    const p2 = [o[0] + Math.cos(((a0 + w) * Math.PI) / 180) * L, o[1] + Math.sin(((a0 + w) * Math.PI) / 180) * L];
    out.push(<path key={i} d={`M${o[0]} ${o[1]} L ${p1[0]} ${p1[1]} L ${p2[0]} ${p2[1]} Z`} fill="url(#raio)" opacity={k * (0.14 + 0.18 * Math.sin(t * 1.3 + i * 1.7) ** 2)} />);
  }
  return <g filter="url(#blur14)" style={{ mixBlendMode: "screen" }}>{out}</g>;
};

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
      new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace("JBM", `url(${staticFile(`${D}/JetBrainsMono-Bold.ttf`)})`, { weight: "700" }),
      new FontFace("InterM", `url(${staticFile(`${D}/Inter-Bold.otf`)})`, { weight: "700" }),
      new FontFace("InterM", `url(${staticFile(`${D}/Inter-SemiBold.otf`)})`, { weight: "600" }),
      new FontFace("MontK", `url(${staticFile(`${D}/montserrat-latin-900-normal.woff2`)})`, { weight: "900" }),
      new FontFace("PincelK", `url(${staticFile(`${D}/permanent-marker-latin-400-normal.woff2`)})`, { weight: "400" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h]);
};

const CAPS: { a: number; b: number; lines: string[] }[] = [
  { a: 1.9, b: 6.3, lines: ["Nem uma rachadura."] },
  { a: 6.5, b: 9.75, lines: ["Mas por dentro, ela estava quebrando."] },
  { a: T.cap3, b: 11.65, lines: ["Não foi o último golpe", "que a partiu."] },
  { a: T.cap4, b: TOTAL + 1, lines: ["Foram todos os golpes", "antes dele."] },
];

export const Martelo: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const p = poseAt(t);
  const fast = t > T.fastA && t < T.fastB + 0.15;
  const ghosts = fast ? [poseAt(t - 0.035), poseAt(t - 0.07), poseAt(t - 0.105)] : t > T.hit101 - 0.3 && t < T.hit101 ? [poseAt(t - 0.04), poseAt(t - 0.08)] : undefined;
  const boom = er(t, T.hit101, T.hit101 + 0.45);
  const reveal = t >= T.scanA ? 1 : 0;
  const scanY = t >= T.scanA && t <= T.scanB + 0.08 ? lerp(752, 1336, ramp(t, T.scanA, T.scanB)) : 0;
  const revealY = t >= T.scanA ? lerp(752, 1336, ramp(t, T.scanA, T.scanB)) : 0;
  const shakeK = Math.max(0, 1 - (t - T.hit101) / 0.45);
  const shake = t >= T.hit101 ? 9 * shakeK : HITS.some((h) => t >= h && t < h + 0.06) ? 2.2 : 0;
  const count = countAt(t);
  const gold = ramp(t, T.hit101 + 0.25, T.hit101 + 0.4);
  const numPop = t >= T.hit101 ? 1 + 0.18 * Math.max(0, 1 - (t - T.hit101) / 0.25) : HITS.some((h) => t >= h && t < h + 0.08) && t < 1.7 ? 1.08 : 1;
  const flash = t >= T.hit101 && t < T.hit101 + 0.12 ? 1 - (t - T.hit101) / 0.12 : 0;

  // escala da cena para caber na área segura
  const S = 0.83;
  const tx = 120 - 40 * S, ty = 1332 - 1332 * S;

  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="pedraBase" cx="0.38" cy="0.3" r="0.85">
            <stop offset="0" stopColor="#5c626f" />
            <stop offset="0.55" stopColor="#363a43" />
            <stop offset="1" stopColor="#16181c" />
          </radialGradient>
          <filter id="rocha" x="0" y="0" width="100%" height="100%">
            <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves={5} seed={7} result="n" />
            <feDiffuseLighting in="n" surfaceScale={3.2} lightingColor="#ffffff" result="l">
              <feDistantLight azimuth={225} elevation={52} />
            </feDiffuseLighting>
            <feComposite in="SourceGraphic" in2="l" operator="arithmetic" k1={1.35} k2={0} k3={0} k4={0} />
          </filter>
          <clipPath id="clipPedra"><path d={STONE} /></clipPath>
          <clipPath id="clipScan"><rect x={400} y={700} width={720} height={Math.max(0, revealY - 700)} /></clipPath>
          <linearGradient id="aco" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e3e7ec" />
            <stop offset="1" stopColor="#8f959e" />
          </linearGradient>
          <linearGradient id="fenda" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#ff9b2e" />
            <stop offset="0.5" stopColor="#ffe6a8" />
            <stop offset="1" stopColor="#ffb347" />
          </linearGradient>
          <radialGradient id="brasa" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffb860" stopOpacity={0.55} />
            <stop offset="1" stopColor="#ff8a2a" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="raio" gradientUnits="userSpaceOnUse" x1="660" y1="960" x2="660" y2="0">
            <stop offset="0" stopColor="#ffd28a" stopOpacity={0.9} />
            <stop offset="1" stopColor="#ffb050" stopOpacity={0} />
          </linearGradient>
          <radialGradient id="chaoLuz" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ff9d3c" stopOpacity={0.55} />
            <stop offset="1" stopColor="#ff9d3c" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="ceu" cx="0.6" cy="0.45" r="0.6">
            <stop offset="0" stopColor="#3a2410" stopOpacity={0.9} />
            <stop offset="1" stopColor="#000" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="chao" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#17181d" />
            <stop offset="0.35" stopColor="#0d0e11" />
            <stop offset="1" stopColor="#050506" />
          </linearGradient>
          <filter id="blur3" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={3} /></filter>
          <filter id="blur8" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={8} /></filter>
          <filter id="blur14" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={14} /></filter>
          <filter id="blur20" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={20} /></filter>
        </defs>

        {/* fundo quente depois do golpe 101 */}
        {boom > 0 && <rect x={0} y={0} width={1080} height={1920} fill="url(#ceu)" opacity={boom} />}
        <g transform={`translate(${tx},${ty}) scale(${S})`}>
          <Rays t={t} k={er(t, T.hit101 + 0.05, T.hit101 + 0.9)} />
        </g>
        {/* chão */}
        <rect x={0} y={1332} width={1080} height={600} fill="url(#chao)" />
        <rect x={0} y={1332} width={1080} height={2} fill="#2a2c33" />
        {boom > 0 && <ellipse cx={tx + 700 * S} cy={1338} rx={420} ry={60} fill="url(#chaoLuz)" opacity={boom} />}

        <g transform={`translate(${tx},${ty}) scale(${S})`}>
          {/* sombra no chão */}
          <ellipse cx={760} cy={1334} rx={320} ry={16} fill="#000" opacity={0.6} />
          <ellipse cx={268} cy={1318} rx={90} ry={9} fill="#000" opacity={0.5} />
          <Stone t={t} reveal={reveal} scanY={scanY} boom={boom} shake={shake} />
          <Figure p={p} warm={boom} ghosts={ghosts} />
          <Sparks t={t} />
          <Sparks t={t} big />
        </g>
      </svg>

      {/* contador */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 338, textAlign: "center" }}>
        <div style={{ fontFamily: MONO, fontWeight: 700, fontSize: 92, lineHeight: "100px", color: gold > 0 ? `rgb(${lerp(250, 242, gold)},${lerp(250, 184, gold)},${lerp(250, 75, gold)})` : "#fafafa", textShadow: gold > 0 ? `0 0 ${30 * gold}px rgba(242,184,75,${0.6 * gold})` : "none", transform: `scale(${numPop})` }}>{count}</div>
        <div style={{ fontFamily: INTER, fontWeight: 600, fontSize: 26, letterSpacing: 9, color: "#9b9ea6", marginTop: 6, paddingLeft: 9 }}>{count === 1 ? "GOLPE" : "GOLPES"}</div>
      </div>

      {/* legendas */}
      {CAPS.map((c, i) => {
        const o = ramp(t, c.a, c.a + 0.3) * (1 - ramp(t, c.b - 0.25, c.b));
        if (o <= 0) return null;
        return (
          <div key={i} style={{ position: "absolute", left: 120, width: 840, top: c.lines.length > 1 ? 1420 : 1446, textAlign: "center", fontFamily: INTER, fontWeight: 700, fontSize: 44, lineHeight: "54px", color: "#f4f4f4", opacity: o, transform: `translateY(${(1 - o) * 10}px)` }}>
            {c.lines.map((l, j) => <div key={j}>{l}</div>)}
          </div>
        );
      })}

      {flash > 0 && <AbsoluteFill style={{ background: "#fff6dc", opacity: flash * 0.7 }} />}

    </AbsoluteFill>
  );
};

// ==================================================================
// Versão final: abertura + cena + águia de marca d'água + cartão final da Foco
// ==================================================================
export const INTRO = 1.0;
export const TOTAL_FOCO = INTRO + TOTAL + CARTAO_DUR;

// abertura: um fio de luz dourada na horizontal no meio e as duas metades pretas se abrem para cima e para baixo
const Abertura: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const fio = ramp(t, 0.05, 0.3);
  const abre = er(t, 0.3, 0.95);
  const meia = 960 * (1 - abre);
  const brilho = fio * (1 - ramp(t, 0.55, 0.95));
  const linha = (pos: React.CSSProperties, o: number) => (
    <div style={{ position: "absolute", left: 540 - 540 * fio, width: 1080 * fio, height: 6, background: "#ffe1a0", opacity: o, boxShadow: `0 0 30px 10px rgba(242,184,75,${0.6 * o})`, ...pos }} />
  );
  return (
    <AbsoluteFill>
      <Freeze frame={0}><Martelo /></Freeze>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: meia, background: "#000" }} />
      <div style={{ position: "absolute", left: 0, bottom: 0, width: 1080, height: meia, background: "#000" }} />
      {linha({ top: meia - 3 }, brilho)}
      {linha({ bottom: meia - 3 }, brilho * ramp(t, 0.3, 0.4))}
    </AbsoluteFill>
  );
};

export const MarteloFoco: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const naCena = t >= INTRO && t < INTRO + TOTAL;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile(`${D}/audio_foco.wav`)} />
      <Sequence durationInFrames={Math.round(INTRO * fps)}><Abertura /></Sequence>
      <Sequence from={Math.round(INTRO * fps)} durationInFrames={Math.round(TOTAL * fps)}><Martelo /></Sequence>
      {naCena && (
        <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 140, top: 240, width: 56, opacity: 0.8 * ramp(t, INTRO, INTRO + 0.3), filter: "drop-shadow(0 2px 6px rgba(0,0,0,.5))" }} />
      )}
      <Sequence from={Math.round((INTRO + TOTAL) * fps)}><CartaoFoco /></Sequence>
    </AbsoluteFill>
  );
};
