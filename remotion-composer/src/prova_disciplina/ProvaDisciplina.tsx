import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// "A prova": a Disciplina (boneco branco) recebe a prova — REPROVADO. Os colegas riem, ele cai de joelhos.
// 30 dias estudando no quarto (dia e noite, sol e chuva, o colega de quarto no celular e depois dormindo),
// a lista de revisão toda marcada, a prova final resolvida — APROVADO. No fim, na sala, ele mostra a folha.
export const FPS = 30;
const D = "prova_disciplina";
const INTER = "InterPD";
export const END_T = 34.6;
export const CARD_T = 34.6;
export const TOTAL = CARD_T + CARTAO_DUR;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const fs = [800, 600].map((w) => new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-${w}-normal.woff2`)})`, { weight: String(w) }));
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

// ------------------------------------------------------------------ boneco 2D (traço grosso com contorno)
type Pt = [number, number];
type Pose = { neck: Pt; head: Pt; eR: Pt; hR: Pt; eL: Pt; hL: Pt; kR: Pt; fR: Pt; kL: Pt; fL: Pt };
const KEYS: (keyof Pose)[] = ["neck", "head", "eR", "hR", "eL", "hL", "kR", "fR", "kL", "fL"];
const mixP = (a: Pose, b: Pose, k: number): Pose => { const o: any = {}; for (const key of KEYS) o[key] = [lerp(a[key][0], b[key][0], k), lerp(a[key][1], b[key][1], k)]; return o; };
const off = (p: Pose, d: Partial<Record<keyof Pose, Pt>>): Pose => { const o: any = { ...p }; for (const k in d) { const v = (d as any)[k]; o[k] = [p[k as keyof Pose][0] + v[0], p[k as keyof Pose][1] + v[1]]; } return o; };
const STAND: Pose = { neck: [0, -205], head: [0, -282], eR: [34, -110], hR: [40, -14], eL: [-34, -110], hL: [-40, -14], kR: [18, 165], fR: [22, 328], kL: [-18, 165], fL: [-22, 328] };
const SIT: Pose = { neck: [22, -198], head: [32, -274], eR: [92, -112], hR: [178, -96], eL: [80, -116], hL: [168, -110], kR: [160, 4], fR: [160, 168], kL: [150, 10], fL: [146, 170] };
const SITD: Pose = { ...SIT, eR: [100, -120], hR: [186, -126], eL: [88, -122], hL: [176, -130] };
const KNEEL: Pose = { neck: [150, -55], head: [222, -30], eR: [118, 30], hR: [150, 120], eL: [100, 20], hL: [130, 118], kR: [40, 118], fR: [-120, 128], kL: [20, 118], fL: [-140, 126] };
const COL = { white: ["#f6f4ef", "#1a2130"], teacher: ["#d9dde4", "#1a2130"], grey: ["#6d7482", "#232a38"], dark: ["#30363f", "#101319"] };
type Ex = "neutro" | "feliz" | "triste" | "choro" | "riso" | "foco" | "cansado" | "surpreso" | "orgulho" | "ansioso";
const FaceSvg: React.FC<{ x: number; y: number; r: number; dir: number; f: Ex; ink: string; t: number }> = ({ x, y, r, dir, f, ink, t }) => {
  const u = r / 60, cx = x + 12 * u * dir;
  const ex = 19 * u, ey = -6 * u;
  const blink = f !== "choro" && f !== "riso" && (t * 0.7 + x * 0.013) % 3.1 < 0.1;
  const eye = (sx: number) => {
    const X0 = cx + sx * ex, Y0 = y + ey;
    if (f === "riso" || f === "orgulho") return <path d={`M${X0 - 9 * u} ${Y0 + 3 * u} Q${X0} ${Y0 - 9 * u} ${X0 + 9 * u} ${Y0 + 3 * u}`} stroke={ink} strokeWidth={5 * u} fill="none" strokeLinecap="round" />;
    if (blink || f === "cansado") return <path d={`M${X0 - 9 * u} ${Y0 + 2 * u} L${X0 + 9 * u} ${Y0 + 2 * u}`} stroke={ink} strokeWidth={5 * u} strokeLinecap="round" />;
    if (f === "choro") return <path d={`M${X0 - 9 * u} ${Y0} Q${X0} ${Y0 + 8 * u} ${X0 + 9 * u} ${Y0}`} stroke={ink} strokeWidth={5 * u} fill="none" strokeLinecap="round" />;
    const ry = f === "surpreso" ? 11 : f === "foco" ? 7 : 9;
    return <ellipse cx={X0 + 2 * u * dir} cy={Y0} rx={(f === "surpreso" ? 8 : 6.5) * u} ry={ry * u} fill={ink} />;
  };
  const brow = (sx: number) => {
    const X0 = cx + sx * ex, Y0 = y + ey - 18 * u;
    const tilt = f === "triste" || f === "choro" || f === "ansioso" ? -7 : f === "foco" ? 6 : f === "surpreso" ? 0 : f === "cansado" ? -3 : 0;
    const lift = f === "surpreso" ? -6 : 0;
    return <path d={`M${X0 - 10 * u} ${Y0 + lift + tilt * u * (sx < 0 ? 1 : -1) * 0.5 * -1} L${X0 + 10 * u} ${Y0 + lift - tilt * u * (sx < 0 ? 1 : -1) * 0.5 * -1}`} stroke={ink} strokeWidth={4.5 * u} strokeLinecap="round" />;
  };
  const my = y + 22 * u, mx = cx + 2 * u * dir;
  let mouth: React.ReactNode;
  if (f === "riso") mouth = <path d={`M${mx - 18 * u} ${my - 4 * u} Q${mx} ${my + 22 * u} ${mx + 18 * u} ${my - 4 * u} Z`} fill={ink} />;
  else if (f === "surpreso") mouth = <ellipse cx={mx} cy={my + 2 * u} rx={8 * u} ry={11 * u} fill={ink} />;
  else if (f === "feliz" || f === "orgulho") mouth = <path d={`M${mx - 16 * u} ${my - 2 * u} Q${mx} ${my + 14 * u} ${mx + 16 * u} ${my - 2 * u}`} stroke={ink} strokeWidth={5 * u} fill="none" strokeLinecap="round" />;
  else if (f === "triste" || f === "choro") mouth = <path d={`M${mx - 14 * u} ${my + 8 * u} Q${mx} ${my - 6 * u} ${mx + 14 * u} ${my + 8 * u}`} stroke={ink} strokeWidth={5 * u} fill="none" strokeLinecap="round" />;
  else if (f === "foco") mouth = <path d={`M${mx - 10 * u} ${my + 2 * u} L${mx + 8 * u} ${my}`} stroke={ink} strokeWidth={5 * u} strokeLinecap="round" />;
  else if (f === "ansioso") mouth = <path d={`M${mx - 12 * u} ${my + 3 * u} q6 ${-5 * u} 12 0 t12 0`} stroke={ink} strokeWidth={4.5 * u} fill="none" strokeLinecap="round" />;
  else if (f === "cansado") mouth = <path d={`M${mx - 10 * u} ${my + 4 * u} L${mx + 10 * u} ${my + 4 * u}`} stroke={ink} strokeWidth={5 * u} strokeLinecap="round" />;
  else mouth = <path d={`M${mx - 11 * u} ${my} Q${mx} ${my + 6 * u} ${mx + 11 * u} ${my}`} stroke={ink} strokeWidth={5 * u} fill="none" strokeLinecap="round" />;
  const tear = f === "choro" ? (t * 1.6) % 1 : -1;
  return (
    <g>
      {brow(-1)}{brow(1)}{eye(-1)}{eye(1)}{mouth}
      {(f === "orgulho" || f === "riso" || f === "feliz") && [-1, 1].map((k) => <ellipse key={k} cx={cx + k * 30 * u} cy={y + 12 * u} rx={8 * u} ry={5 * u} fill="#ff8f8f" opacity={0.35} />)}
      {tear >= 0 && [-1, 1].map((k) => <path key={k} d={`M${cx + k * ex} ${y + ey + 8 * u + tear * 40 * u} q${-5 * u} ${9 * u} 0 ${13 * u} q${5 * u} ${-4 * u} 0 ${-13 * u}`} fill="#7fc4ff" opacity={1 - tear} />)}
      {f === "ansioso" && <path d={`M${cx + 40 * u * dir} ${y - 30 * u} q${-5 * u} ${9 * u} 0 ${13 * u} q${5 * u} ${-4 * u} 0 ${-13 * u}`} fill="#7fc4ff" />}
    </g>
  );
};
const handW = (at: Pt, p: Pose, s: number, dir: number, k: keyof Pose): Pt => [at[0] + p[k][0] * s * dir, at[1] + p[k][1] * s];
const Fig: React.FC<{ at: Pt; p: Pose; s?: number; c?: keyof typeof COL; dir?: number; w?: number; o?: number; headR?: number; f?: Ex; t?: number }> = ({ at, p, s = 1, c = "white", dir = 1, w = 34, o = 1, headR = 60, f = "neutro", t = 0 }) => {
  const [fill, line] = COL[c];
  const X = (q: Pt): Pt => [at[0] + q[0] * s * dir, at[1] + q[1] * s];
  const hip = X([0, 0]), nk = X(p.neck), sh = X([p.neck[0] * 0.92, p.neck[1] + 14]);
  const path = (pts: Pt[]) => "M" + pts.map((q) => q.join(" ")).join(" L");
  const limbs = [path([hip, X(p.kL), X(p.fL)]), path([X(p.fL), [X(p.fL)[0] + 30 * s * dir, X(p.fL)[1]]]), path([sh, X(p.eL), X(p.hL)]), path([hip, nk]), path([hip, X(p.kR), X(p.fR)]), path([X(p.fR), [X(p.fR)[0] + 30 * s * dir, X(p.fR)[1]]]), path([sh, X(p.eR), X(p.hR)])];
  const hd = X(p.head);
  return (
    <g opacity={o}>
      <ellipse cx={hip[0]} cy={Math.max(X(p.fL)[1], X(p.fR)[1]) + 6 * s} rx={95 * s} ry={14 * s} fill="#000" opacity={0.25} />
      {limbs.map((d, i) => <path key={`o${i}`} d={d} stroke={line} strokeWidth={(w + 9) * s} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
      {limbs.map((d, i) => <path key={`f${i}`} d={d} stroke={fill} strokeWidth={w * s} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
      <circle cx={hd[0]} cy={hd[1]} r={headR * s} fill={fill} stroke={line} strokeWidth={5 * s} />
      <ellipse cx={hd[0] - 26 * s * dir} cy={hd[1] - 30 * s} rx={12 * s} ry={7 * s} fill="#fff" opacity={c === "white" ? 0.5 : 0.12} />
      <FaceSvg x={hd[0]} y={hd[1]} r={headR * s} dir={dir} f={f} ink={c === "dark" ? "#8d96a6" : c === "grey" ? "#1b2130" : "#1a2130"} t={t} />
    </g>
  );
};
const Tag: React.FC<{ x: number; y: number; o?: number }> = ({ x, y, o = 1 }) => <text x={x} y={y} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={26} letterSpacing={2} fill="#eef2f7" opacity={o} style={{ paintOrder: "stroke" }} stroke="#0e1420" strokeWidth={5}>DISCIPLINA</text>;
const Paper: React.FC<{ x: number; y: number; w?: number; r?: number; stamp?: "fail" | "ok" | null }> = ({ x, y, w = 70, r = 0, stamp }) => (
  <g transform={`translate(${x} ${y}) rotate(${r})`}>
    <rect x={-w / 2} y={-w * 0.65} width={w} height={w * 1.3} rx={3} fill="#f4f1ea" stroke="#1a2130" strokeWidth={3} />
    {[0, 1, 2].map((i) => <rect key={i} x={-w * 0.36} y={-w * 0.48 + i * w * 0.14} width={w * (i ? 0.5 : 0.72)} height={w * 0.045} fill="#7b8494" />)}
    {stamp && <g transform={`rotate(-12) translate(0 ${w * 0.25})`}><rect x={-w * 0.38} y={-w * 0.12} width={w * 0.76} height={w * 0.24} rx={3} fill="none" stroke={stamp === "fail" ? "#d23c3c" : "#2a9d5c"} strokeWidth={3} /><text x={0} y={w * 0.07} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={w * 0.17} fill={stamp === "fail" ? "#d23c3c" : "#2a9d5c"}>{stamp === "fail" ? "REPROVADO" : "APROVADO"}</text></g>}
  </g>
);

// ------------------------------------------------------------------ cenários
const FLOOR = 1300;
const Classroom: React.FC<{ board: string; t: number; dim?: number; eq?: boolean }> = ({ board, t, dim = 0, eq }) => (
  <g>
    <defs>
      <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#202b3e" /><stop offset="1" stopColor="#2c3a52" /></linearGradient>
      <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#253148" /><stop offset="1" stopColor="#0f1520" /></linearGradient>
      <radialGradient id="vig" cx="0.5" cy="0.45" r="0.7"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.65" /></radialGradient>
    </defs>
    <rect width={1080} height={1920} fill="#0d121c" />
    <rect y={180} width={1080} height={FLOOR - 180 - 150} fill="url(#wall)" />
    <rect y={FLOOR - 150} width={1080} height={700} fill="url(#floorG)" />
    {Array.from({ length: 9 }, (_, i) => <line key={i} x1={540 + (i - 4) * 120} y1={FLOOR - 150} x2={540 + (i - 4) * 320} y2={1630} stroke="#3a4762" strokeWidth={2} opacity={0.5} />)}
    {[0, 1, 2, 3].map((i) => <line key={`h${i}`} x1={0} x2={1080} y1={FLOOR - 150 + [40, 110, 210, 340][i]} y2={FLOOR - 150 + [40, 110, 210, 340][i]} stroke="#3a4762" strokeWidth={2} opacity={0.4} />)}
    <rect y={FLOOR - 160} width={1080} height={12} fill="#3b4964" />
    {/* luzes do teto */}
    {[140, 940].map((x) => <rect key={x} x={x - 90} y={196} width={180} height={10} rx={5} fill="#dfe8f5" opacity={0.85} />)}
    {/* janela à esquerda */}
    <rect x={-10} y={360} width={95} height={560} fill="#4f6f8f" stroke="#c4cfdc" strokeWidth={8} />
    <rect x={-10} y={360} width={95} height={560} fill="#9fc2dc" opacity={0.35} />
    <line x1={-10} y1={640} x2={85} y2={640} stroke="#c4cfdc" strokeWidth={6} />
    {/* quadro */}
    <rect x={150} y={330} width={780} height={420} rx={8} fill="#c6ced9" />
    <rect x={166} y={346} width={748} height={388} rx={4} fill="#1d3a37" />
    <rect x={166} y={346} width={748} height={388} rx={4} fill="url(#chalk)" opacity={0.3} />
    {board && <text x={540} y={555} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={board.length > 12 ? 60 : 74} fill="#eef3f0">{board}</text>}
    {board && <rect x={380} y={585} width={320} height={4} rx={2} fill="#eef3f0" opacity={0.7} />}
    {eq && <g fill="#9bb8b0" opacity={0.7} fontFamily={INTER} fontWeight={600} fontSize={30}><text x={200} y={410}>x² − 5x + 6 = 0</text><text x={226} y={452}>(x − 2)(x − 3)</text><path d="M720 470 L860 470 L720 380 Z" fill="none" stroke="#9bb8b0" strokeWidth={3} /></g>}
    <rect x={260} y={734} width={560} height={14} rx={4} fill="#aab4c2" />
    {/* relógio */}
    <g transform="translate(990 380)"><circle r={44} fill="#f1f3f6" stroke="#2a3346" strokeWidth={7} /><line x1={0} y1={0} x2={0} y2={-28} stroke="#222" strokeWidth={5} strokeLinecap="round" transform={`rotate(${t * 12})`} /><line x1={0} y1={0} x2={20} y2={0} stroke="#222" strokeWidth={5} strokeLinecap="round" transform={`rotate(${t})`} /></g>
    {/* porta à direita */}
    <rect x={985} y={560} width={110} height={590} fill="#2a3750" stroke="#8a97ab" strokeWidth={5} />
    <rect x={1000} y={600} width={40} height={130} fill="#465673" />
    {dim > 0 && <rect width={1080} height={1920} fill="#05070c" opacity={dim} />}
  </g>
);
const Vignette: React.FC = () => <><defs><radialGradient id="vg" cx="0.5" cy="0.45" r="0.75"><stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.7" /></radialGradient></defs><rect width={1080} height={1920} fill="url(#vg)" /></>;

const Desk: React.FC<{ x: number; y: number; w?: number }> = ({ x, y, w = 260 }) => (
  <g><rect x={x - w / 2} y={y} width={w} height={22} rx={4} fill="#3a4a66" stroke="#141a26" strokeWidth={4} />
    <line x1={x - w / 2 + 16} y1={y + 20} x2={x - w / 2 + 16} y2={y + 190} stroke="#141a26" strokeWidth={9} /><line x1={x + w / 2 - 16} y1={y + 20} x2={x + w / 2 - 16} y2={y + 190} stroke="#141a26" strokeWidth={9} /></g>
);
const Chair: React.FC<{ x: number; y: number; dir?: number }> = ({ x, y, dir = 1 }) => (
  <g stroke="#141a26" strokeWidth={9} strokeLinecap="round" fill="none"><line x1={x - 70 * dir} y1={y} x2={x + 60 * dir} y2={y} /><line x1={x - 70 * dir} y1={y} x2={x - 70 * dir} y2={y - 190} /><line x1={x - 60 * dir} y1={y} x2={x - 60 * dir} y2={y + 160} /><line x1={x + 50 * dir} y1={y} x2={x + 50 * dir} y2={y + 160} /></g>
);

// ------------------------------------------------------------------ cenas
const HA: React.FC<{ t: number; pts: Pt[] }> = ({ t, pts }) => <>{pts.map(([x, y], i) => { const a = (t * 2 + i * 0.37) % 1; return <text key={i} x={x + Math.sin(i * 3) * 20} y={y - a * 60} fontFamily={INTER} fontWeight={800} fontSize={30} fill="#c9d1de" opacity={Math.sin(a * Math.PI) * 0.8}>HA</text>; })}</>;
const laughPose = (t: number, i: number, point: boolean): Pose => {
  const b = Math.sin(t * 14 + i) * 8;
  return off(STAND, { neck: [-30, b * 0.3], head: [-42, b * 0.3], eR: point ? [70, -60] : [20, -60], hR: point ? [150, -110 + b] : [10, -30], eL: [-10, -60], hL: [10, -20 + b], kR: [10, 0], kL: [-10, 0] });
};

const Scene1: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, 0.3, 1.2);
  const heroX = lerp(760, 680, k);
  const give = er(t, 0.4, 1.0), back = er(t, 1.3, 1.9);
  const reach = er(t, 0.55, 1.0) * (1 - back);
  const hero = off(STAND, { eR: [50 * reach + 20 * back, -60 * reach - 30 * back], hR: [150 * reach + 60 * back, -110 * reach - 120 * back], eL: [-10, 0] });
  return (
    <g>
      <Classroom board="DIA DO RESULTADO" t={t} />
      <Desk x={260} y={1000} w={300} />
      <rect x={170} y={960} width={70} height={40} fill="#e8e4da" stroke="#1a2130" strokeWidth={3} />
      <Chair x={240} y={1040} />
      {(() => { const ext = give * (1 - er(t, 1.1, 1.5)); const tp = off(SITD, { eR: [20 + 60 * ext, 10 - 20 * ext], hR: [60 + 150 * ext, -10 - 40 * ext] }); const TH = handW([240, 1035], tp, 0.95, 1, "hR"); const HH = handW([heroX, FLOOR - 335], hero, 1, -1, "hR");
        const handed = t > 1.05; const P0 = handed ? HH : TH;
        return <>
          <Fig at={[240, 1035]} p={tp} c="teacher" s={0.95} f={give > 0.3 && back < 0.5 ? "feliz" : "neutro"} t={t} />
          <Fig at={[heroX, FLOOR - 335]} p={hero} dir={-1} f={t < 1.05 ? "ansioso" : "neutro"} t={t} />
          <Paper x={P0[0] + (handed ? -6 : 18)} y={P0[1] - 26} w={80} r={handed ? -6 : 4} />
        </>; })()}
      <Tag x={heroX} y={FLOOR - 670} />
      <Vignette />
    </g>
  );
};

const CloseBg: React.FC = () => (
  <g>
    <rect width={1080} height={1920} fill="#1d2636" />
    {Array.from({ length: 12 }, (_, i) => <line key={i} x1={0} y1={300 + i * 120} x2={1080} y2={260 + i * 120} stroke="#26324a" strokeWidth={3} />)}
    <g transform="translate(900 420) rotate(18)"><rect x={-14} y={-210} width={28} height={380} fill="#f2c94c" stroke="#1a2130" strokeWidth={4} /><path d="M-14 170 L0 220 L14 170 Z" fill="#e8c9a0" stroke="#1a2130" strokeWidth={4} /><rect x={-14} y={-240} width={28} height={36} fill="#e07a7a" stroke="#1a2130" strokeWidth={4} /></g>
    <g transform="translate(960 1360) rotate(14)"><rect x={-26} y={-60} width={52} height={120} rx={8} fill="#e9eef5" stroke="#1a2130" strokeWidth={4} /><rect x={-26} y={-60} width={52} height={40} rx={6} fill="#4a7bd0" stroke="#1a2130" strokeWidth={4} /></g>
    <rect x={60} y={420} width={30} height={90} rx={4} fill="#d65a5a" transform="rotate(-20 75 465)" />
  </g>
);
const Hand: React.FC<{ x: number; y: number; r: number; flip?: boolean }> = ({ x, y, r, flip }) => (
  <g transform={`translate(${x} ${y}) rotate(${r}) scale(${flip ? -1 : 1} 1)`}>
    <path d="M-60 400 L-60 40 Q-60 -40 0 -40 Q60 -40 60 40 L60 400 Z" fill="#f4f1ea" stroke="#1a2130" strokeWidth={6} />
    <path d="M-30 60 Q0 40 30 60" stroke="#c9c4ba" strokeWidth={5} fill="none" />
  </g>
);
const Sheet: React.FC<{ title: string; sub: string; children?: React.ReactNode; r?: number }> = ({ title, sub, children, r = -3 }) => (
  <g transform={`translate(540 960) rotate(${r})`}>
    <rect x={-320} y={-430} width={640} height={860} rx={8} fill="#000" opacity={0.35} transform="translate(14 18)" />
    <rect x={-320} y={-430} width={640} height={860} rx={8} fill="#f5f2ea" stroke="#1a2130" strokeWidth={5} />
    <circle cx={-250} cy={-340} r={34} fill="#1e2a3e" /><path d="M-272 -344 L-250 -356 L-228 -344 L-250 -332 Z M-262 -338 L-262 -326 Q-250 -318 -238 -326 L-238 -338" fill="#f5f2ea" />
    <text x={-196} y={-344} fontFamily={INTER} fontWeight={800} fontSize={40} fill="#1a2130">{title}</text>
    <text x={-196} y={-310} fontFamily={INTER} fontWeight={600} fontSize={22} fill="#7b8494">{sub}</text>
    <rect x={-270} y={-282} width={540} height={4} fill="#1a2130" />
    {children}
  </g>
);
const Stamp: React.FC<{ t: number; t0: number; ok: boolean }> = ({ t, t0, ok }) => {
  const down = er(t, t0, t0 + 0.25), up = er(t, t0 + 0.45, t0 + 0.8);
  const y = lerp(-900, 90, down) - up * 1000;
  const mark = t > t0 + 0.3;
  const pop = 1 + 0.25 * (1 - er(t, t0 + 0.3, t0 + 0.5));
  const c = ok ? "#24a05c" : "#d23c3c";
  return (
    <>
      {mark && <g transform={`translate(0 140) rotate(-6) scale(${pop})`}><rect x={-210} y={-62} width={420} height={124} rx={10} fill="none" stroke={c} strokeWidth={12} /><text x={0} y={30} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={ok ? 78 : 70} fill={c} letterSpacing={2}>{ok ? "APROVADO" : "REPROVADO"}</text></g>}
      {up < 1 && <g transform={`translate(0 ${y}) rotate(-8)`}><rect x={-200} y={-70} width={400} height={140} rx={24} fill="#1d222c" stroke="#0b0e14" strokeWidth={6} /><rect x={-185} y={-30} width={370} height={60} rx={10} fill={c} opacity={0.6} /><circle r={50} fill="#262c38" stroke="#0b0e14" strokeWidth={6} /><circle r={24} fill={c} /></g>}
    </>
  );
};
const ResultSheet: React.FC<{ t: number; t0: number; ok: boolean; title: string; sub: string }> = ({ t, t0, ok, title, sub }) => (
  <g>
    <CloseBg />
    <g transform={`translate(0 ${lerp(60, 0, er(t, t0 - 0.5, t0 - 0.1))})`}>
      <Sheet title={title} sub={sub}>
        <text x={-260} y={-200} fontFamily={INTER} fontWeight={600} fontSize={30} fill="#5b6474">Aluno</text><text x={260} y={-200} textAnchor="end" fontFamily={INTER} fontWeight={800} fontSize={30} fill="#1a2130">DISCIPLINA</text>
        <rect x={-260} y={-180} width={520} height={2} fill="#d4cfc4" />
        <text x={-260} y={-130} fontFamily={INTER} fontWeight={600} fontSize={30} fill="#5b6474">Matéria</text><text x={260} y={-130} textAnchor="end" fontFamily={INTER} fontWeight={800} fontSize={30} fill="#1a2130">Matemática</text>
        <rect x={-260} y={-110} width={520} height={2} fill="#d4cfc4" />
        <text x={0} y={-40} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={22} letterSpacing={4} fill="#9aa1ad">RESULTADO</text>
        <Stamp t={t} t0={t0} ok={ok} />
        {Array.from({ length: 30 }, (_, i) => <rect key={i} x={-260 + i * 7} y={330} width={i % 3 ? 3 : 5} height={44} fill="#2a3040" />)}
        <path d="M120 360 q20 -40 40 0 t40 -10 q20 -20 50 5" stroke="#1a2130" strokeWidth={4} fill="none" />
      </Sheet>
    </g>
    <Hand x={150} y={1400} r={-42} /><Hand x={930} y={1400} r={42} flip />
    <Vignette />
  </g>
);

const Scene3: React.FC<{ t: number }> = ({ t }) => {
  const droop = er(t, 4.6, 5.6);
  const drop = er(t, 5.0, 5.5);
  const hero = off(STAND, { neck: [10 * droop, 30 * droop], head: [30 * droop, 60 * droop], eR: [10, 40 * droop], hR: [40 - 30 * droop, 20 + 40 * droop], kR: [10 * droop, 0], kL: [10 * droop, 0] });
  const mates: [number, number, number, boolean][] = [[150, 0.75, 1, true], [280, 0.7, 1, true], [400, 0.65, 1, false], [700, 0.65, -1, true], [830, 0.72, -1, false], [950, 0.78, -1, true]];
  return (
    <g>
      <Classroom board="" t={t} eq />
      {mates.map(([x, s, dir, pt], i) => <Fig key={i} at={[x, FLOOR - 335 * s + (i % 2) * 30]} p={laughPose(t, i, pt)} s={s} c="grey" dir={dir} f="riso" t={t} />)}
      <Fig at={[540, FLOOR - 335 * 0.85]} p={hero} s={0.85} f={droop > 0.4 ? "choro" : "triste"} t={t} />
      {(() => { const H = handW([540, FLOOR - 335 * 0.85], hero, 0.85, 1, "hR"); return t < 5.0 ? <Paper x={H[0] + 8} y={H[1] - 24} w={70} r={6} stamp="fail" /> : <Paper x={lerp(H[0] + 8, 650, drop)} y={lerp(H[1] - 24, FLOOR - 10, drop)} w={70} r={6 + drop * 74} stamp="fail" />; })()}
      <Tag x={540 + 20 * droop} y={FLOOR - 600 + 50 * droop} />
      <HA t={t} pts={[[230, 900], [380, 860], [720, 880], [860, 900], [600, 820]]} />
      <Vignette />
    </g>
  );
};
const Scene4: React.FC<{ t: number }> = ({ t }) => {
  const k = er(t, 6.0, 6.6);
  const p = mixP(off(STAND, { head: [30, 60], neck: [10, 30] }), KNEEL, k);
  const sob = Math.sin(t * 9) * 4 * k;
  return (
    <g>
      <rect width={1080} height={1920} fill="#0b0f17" />
      <g opacity={0.45}><Classroom board="" t={t} dim={0.6} eq /></g>
      {[[90, -1], [260, 1], [820, -1], [990, 1]].map(([x, d], i) => <Fig key={i} at={[x, 980 + (i % 2) * 40]} p={laughPose(t, i, true)} s={1.25} c="dark" dir={d} o={0.9} f="riso" t={t} />)}
      <Fig at={[470, 1235 + sob]} p={off(p, { head: [0, sob] })} s={1.05} f="choro" t={t} />
      <Paper x={720} y={1390} w={110} r={84} stamp="fail" />
      <Tag x={560} y={1010} />
      <HA t={t} pts={[[140, 640], [300, 600], [780, 620], [930, 660]]} />
      <Vignette />
    </g>
  );
};

// ------------------------------------------------------------------ quarto: 30 dias
const STEPS: [number, string][] = [[1, "09:30"], [3, "13:00"], [4, "16:45"], [6, "20:15"], [7, "00:00"], [9, "03:30"], [10, "07:00"], [12, "10:45"], [13, "14:15"], [15, "18:00"], [16, "21:30"], [18, "01:00"], [19, "04:45"], [21, "08:15"], [22, "12:00"], [24, "15:30"], [25, "19:00"], [27, "22:45"], [28, "02:15"], [30, "06:00"]];
const Room: React.FC<{ t: number }> = ({ t }) => {
  const i = Math.min(STEPS.length - 1, Math.floor((t - 7.53) / 0.5));
  const [day, hh] = STEPS[i];
  const hour = parseInt(hh);
  const isDay = hour >= 6 && hour < 18;
  const rain = day >= 13 && day <= 21;
  const write = Math.sin(t * 16) * 6;
  const tired = !isDay && i % 2 === 1;
  const hero = tired ? { ...off(SITD, { neck: [10, 10], head: [20, 16], hR: [write * 0.5, 0] }), eL: [118, -122] as Pt, hL: [72, -205] as Pt } : off(SITD, { hR: [write, 0], head: [6, 8] });
  const books = Math.min(9, 1 + Math.floor(day / 3));
  const phone = day < 11;
  return (
    <g>
      <rect width={1080} height={1920} fill="#0d121c" />
      <rect y={180} width={1080} height={1080} fill="url(#wall)" />
      <rect y={1260} width={1080} height={700} fill="url(#floorG)" />
      {/* janela */}
      <rect x={160} y={420} width={760} height={420} fill={isDay ? (rain ? "#3e4e66" : "#7fb8e8") : "#0e1a33"} stroke="#c4cfdc" strokeWidth={12} />
      {isDay && !rain && <>{[[290, 520], [620, 500], [800, 560]].map(([x, y], j) => <g key={j} fill="#fff" opacity={0.95}><ellipse cx={x + (t * 8) % 40} cy={y} rx={70} ry={26} /><ellipse cx={x + 40 + (t * 8) % 40} cy={y - 18} rx={46} ry={26} /></g>)}<circle cx={lerp(260, 760, (hour - 6) / 12)} cy={560 - Math.sin(((hour - 6) / 12) * Math.PI) * 60} r={34} fill="#fff6cf" /></>}
      {!isDay && <>{Array.from({ length: 26 }, (_, j) => <circle key={j} cx={180 + ((j * 97) % 720)} cy={440 + ((j * 53) % 220)} r={2.5} fill="#fff" opacity={0.7} />)}{!rain && <circle cx={680} cy={530} r={30} fill="#f4f0dc" />}</>}
      {/* prédios */}
      {Array.from({ length: 12 }, (_, j) => { const w = 50 + (j * 23) % 40, h = 60 + (j * 41) % 90; return <g key={j}><rect x={170 + j * 64} y={830 - h} width={w} height={h} fill={isDay ? "#4f7a88" : "#16203a"} />{!isDay && <rect x={180 + j * 64} y={840 - h} width={8} height={10} fill="#ffd27a" />}</g>; })}
      <rect x={160} y={760} width={760} height={80} fill={isDay ? "#3f6f5e" : "#0f1a2c"} opacity={0.9} />
      {rain && Array.from({ length: 50 }, (_, j) => { const x = 170 + ((j * 59) % 740), y = 430 + (((j * 37) + t * 900) % 400); return <line key={j} x1={x} y1={y} x2={x - 8} y2={y + 30} stroke="#aac4e6" strokeWidth={2} opacity={0.6} />; })}
      <line x1={540} y1={420} x2={540} y2={840} stroke="#c4cfdc" strokeWidth={10} />
      <rect x={140} y={840} width={800} height={20} fill="#c4cfdc" />
      {/* cama e colega */}
      <rect x={-20} y={1120} width={420} height={110} rx={12} fill="#2b3a5c" stroke="#121826" strokeWidth={6} />
      <rect x={-20} y={1040} width={40} height={200} fill="#1b2438" />
      <path d={`M90 1120 Q200 ${phone ? 1010 : 1050} 380 1120 Z`} fill="#24345a" stroke="#121826" strokeWidth={5} />
      <circle cx={70} cy={phone ? 1060 : 1090} r={42} fill="#9aa1ad" stroke="#232a38" strokeWidth={5} />
      {phone ? <g><rect x={110} y={1005} width={30} height={52} rx={6} fill="#5aa8ff" stroke="#122" strokeWidth={3} /><ellipse cx={125} cy={1030} rx={60} ry={40} fill="#5aa8ff" opacity={0.18} /><text x={120} y={975} fontSize={30} fill="#ff6b8a">♥</text></g>
        : <text x={110} y={1030 - ((t * 30) % 30)} fontFamily={INTER} fontWeight={800} fontSize={30} fill="#c9d1de" opacity={0.8}>z z</text>}
      {/* mesa, luminária e livros */}
      <Chair x={560} y={1120} />
      <Desk x={800} y={1010} w={360} />
      {Array.from({ length: books }, (_, j) => <rect key={j} x={900 + (j % 2) * 6} y={990 - j * 18} width={110} height={16} rx={2} fill={["#c9584b", "#4a7bd0", "#e2b04a", "#5aa58a"][j % 4]} stroke="#121826" strokeWidth={3} />)}
      <g stroke="#cdd5e2" strokeWidth={9} strokeLinecap="round" fill="none"><line x1={960} y1={1008} x2={930} y2={880} /><line x1={930} y1={880} x2={850} y2={850} /></g>
      <path d="M820 830 L880 850 L860 880 Z" fill="#cdd5e2" stroke="#121826" strokeWidth={4} />
      <path d="M850 870 L700 1010 L960 1010 Z" fill="#ffe7a6" opacity={0.22} />
      <rect x={700} y={996} width={130} height={12} fill="#f4f1ea" />
      <Fig at={[560, 1115]} p={hero} f={tired ? "cansado" : "foco"} t={t} />
      <Tag x={600} y={800} />
      {/* relógio-cartão */}
      <g transform="translate(830 280)"><rect x={-120} y={-52} width={240} height={104} rx={16} fill="#0f1522" stroke="#c4cfdc" strokeWidth={4} />
        <circle cx={-72} cy={0} r={26} fill="#f1f3f6" stroke="#2a3346" strokeWidth={4} /><line x1={-72} y1={0} x2={-72} y2={-16} stroke="#222" strokeWidth={4} transform={`rotate(${hour * 30} -72 0)`} />
        <text x={-30} y={-6} fontFamily={INTER} fontWeight={800} fontSize={32} fill="#fff">DIA {day}</text>
        <text x={-30} y={30} fontFamily={INTER} fontWeight={600} fontSize={26} fill="#c9d1de">{hh}</text></g>
      <Vignette />
    </g>
  );
};

// ------------------------------------------------------------------ lista de revisão
const CHECK = ["Anotações cap. 1–3", "Fórmulas principais", "Provas antigas (5x)", "Pontos fracos", "Simulado final"];
const CK_T = [17.95, 18.45, 18.95, 19.45, 19.95];
const Checklist: React.FC<{ t: number }> = ({ t }) => {
  const cur = Math.min(4, Math.max(0, CK_T.filter((a) => t > a - 0.35).length - 1));
  const hx = -200, hy = -180 + cur * 100;
  const moving = t < 20.2;
  return (
    <g>
      <CloseBg />
      <g transform="translate(540 960) rotate(-4)">
        <rect x={-320} y={-430} width={640} height={860} rx={8} fill="#000" opacity={0.35} transform="translate(14 18)" />
        <rect x={-320} y={-430} width={640} height={860} rx={8} fill="#f5f2ea" stroke="#1a2130" strokeWidth={5} />
        {Array.from({ length: 14 }, (_, i) => <ellipse key={i} cx={-320} cy={-390 + i * 60} rx={20} ry={10} fill="none" stroke="#3a4250" strokeWidth={6} />)}
        <text x={-250} y={-320} fontFamily={INTER} fontWeight={800} fontSize={42} fill="#1a2130">LISTA DE REVISÃO</text>
        <rect x={-250} y={-290} width={500} height={4} fill="#1a2130" />
        {CHECK.map((c, i) => { const on = t > CK_T[i]; const k = er(t, CK_T[i], CK_T[i] + 0.2); return (
          <g key={i} transform={`translate(-250 ${-200 + i * 100})`}>
            <rect x={0} y={-30} width={44} height={44} rx={6} fill="none" stroke="#7b8494" strokeWidth={4} />
            {on && <path d="M6 -8 L20 8 L52 -40" fill="none" stroke="#24a05c" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={90} strokeDashoffset={90 * (1 - k)} />}
            <text x={70} y={4} fontFamily={INTER} fontWeight={600} fontSize={34} fill={on ? "#1a2130" : "#7b8494"}>{c}</text>
            <rect x={0} y={34} width={500} height={2} fill="#e0dbd0" />
          </g>); })}
        {moving && <g transform={`translate(${hx + Math.sin(t * 20) * 4} ${hy})`}>
          <g transform="rotate(-35)"><rect x={-12} y={-20} width={24} height={300} fill="#f2c94c" stroke="#1a2130" strokeWidth={4} /><path d="M-12 -20 L0 -60 L12 -20 Z" fill="#e8c9a0" stroke="#1a2130" strokeWidth={4} /></g>
          <Hand x={-30} y={60} r={-50} />
        </g>}
      </g>
      <Vignette />
    </g>
  );
};

// ------------------------------------------------------------------ prova final
const ExamRoom: React.FC<{ t: number }> = ({ t }) => {
  const rows: [number, number, number][] = [[300, 880, 0.5], [780, 880, 0.5], [230, 1000, 0.6], [850, 1000, 0.6], [160, 1150, 0.72], [920, 1150, 0.72]];
  const w = (i: number) => off(SITD, { hR: [Math.sin(t * 15 + i) * 5, 0], head: [10, 20], neck: [6, 10] });
  return (
    <g>
      <Classroom board="PROVA FINAL" t={t} />
      {rows.map(([x, y, s], i) => <g key={i}><Desk x={x + (x > 540 ? -1 : 1) * 150 * s} y={y - 108 * s} w={190 * s} /><rect x={x + (x > 540 ? -1 : 1) * 180 * s - 30 * s} y={y - 118 * s} width={60 * s} height={10 * s} fill="#e8e4da" /><Fig at={[x, y]} p={w(i)} s={s} c="grey" dir={x > 540 ? -1 : 1} f={i % 2 ? "foco" : "ansioso"} t={t} /></g>)}
      <Chair x={470} y={1250} />
      <Desk x={680} y={1138} w={260} />
      <rect x={590} y={1124} width={140} height={14} fill="#f4f1ea" stroke="#1a2130" strokeWidth={2} />
      <Fig at={[470, 1245]} p={off(SITD, { hR: [Math.sin(t * 18) * 6, 0], head: [12, 20], neck: [6, 10] })} s={0.85} f="foco" t={t} />
      <Tag x={500} y={960} />
      <Vignette />
    </g>
  );
};
const EQ = ["x² − 2x − 3x + 6 = 0", "x(x − 2) − 3(x − 2) = 0", "(x − 2)(x − 3) = 0", "x = 2, 3"];
const EQ_T = [23.5, 24.15, 24.75, 25.3];
const ExamSheet: React.FC<{ t: number }> = ({ t }) => {
  const cur = Math.max(0, EQ_T.filter((a) => t >= a).length - 1);
  const k = clamp01((t - EQ_T[cur]) / 0.55);
  const lineW = [470, 510, 400, 180];
  const hx = -260 + lineW[cur] * k, hy = -40 + cur * 90;
  return (
    <g>
      <CloseBg />
      <Sheet title="PROVA FINAL" sub="Matemática" r={-2}>
        <text x={-260} y={-220} fontFamily={INTER} fontWeight={600} fontSize={30} fill="#5b6474">Resolva para x</text>
        <text x={-260} y={-160} fontFamily={INTER} fontWeight={800} fontSize={40} fill="#1a2130">x² − 5x + 6 = 0</text>
        {Array.from({ length: 7 }, (_, i) => <rect key={i} x={-260} y={-30 + i * 90} width={520} height={2} fill="#e0dbd0" />)}
        <defs>{EQ.map((_, i) => <clipPath key={i} id={`eqc${i}`}><rect x={-270} y={-110 + i * 90} width={i < cur ? 700 : i === cur ? 10 + lineW[i] * k : 0} height={90} /></clipPath>)}</defs>
        {EQ.map((e, i) => <text key={i} clipPath={`url(#eqc${i})`} x={-260} y={-50 + i * 90} fontFamily={INTER} fontWeight={600} fontStyle="italic" fontSize={i === 3 ? 52 : 44} fill="#23304a">{e}</text>)}
        {t > 25.6 && <rect x={-272} y={177} width={210} height={78} rx={6} fill="none" stroke="#23304a" strokeWidth={4} strokeDasharray={600} strokeDashoffset={600 * (1 - er(t, 25.6, 25.85))} />}
        {t < 25.85 && <g transform={`translate(${hx} ${hy})`}><g transform="rotate(-35)"><rect x={-12} y={-20} width={24} height={300} fill="#f2c94c" stroke="#1a2130" strokeWidth={4} /><path d="M-12 -20 L0 -60 L12 -20 Z" fill="#e8c9a0" stroke="#1a2130" strokeWidth={4} /></g><Hand x={-20} y={70} r={-50} /></g>}
      </Sheet>
      <Vignette />
    </g>
  );
};

// ------------------------------------------------------------------ final
const Final: React.FC<{ t: number }> = ({ t }) => {
  const lift = er(t, 31.0, 31.6) * (1 - er(t, 33.2, 33.8));
  const hero = off(STAND, { eR: [50, -100 - 60 * lift], hR: [130, -150 - 150 * lift], eL: [-10, 0] });
  const mates: [number, number, number][] = [[110, 0.72, 1], [240, 0.66, 1], [360, 0.6, 1], [730, 0.6, -1], [850, 0.66, -1], [970, 0.72, -1]];
  const wow = (i: number): Pose => off(STAND, { neck: [-20, 0], head: [-30, 0], eR: [40, -150], hR: [20, -230 + Math.sin(t * 5 + i) * 6], eL: [-50, -150], hL: [-30, -230], kR: [10, 0] });
  const tx = er(t, 29.6, 30.1), tx2 = er(t, 30.1, 30.6);
  return (
    <g>
      <Classroom board="" t={t} eq />
      {mates.map(([x, s, d], i) => <Fig key={i} at={[x, FLOOR - 335 * s + (i % 2) * 24]} p={i % 2 ? wow(i) : off(STAND, { neck: [-14, 0], head: [-20, 0], eR: [40, -90], hR: [30, -170], eL: [-10, -60], hL: [10, -20] })} s={s} c="grey" dir={d} f="surpreso" t={t} />)}
      <Fig at={[520, FLOOR - 335 * 0.85]} p={hero} s={0.85} f="orgulho" t={t} />
      {(() => { const H = handW([520, FLOOR - 335 * 0.85], hero, 0.85, 1, "hR"); return <Paper x={H[0] + 10} y={H[1] - 50} w={110} r={-6} stamp="ok" />; })()}
      <Tag x={520} y={FLOOR - 640} />
      <text x={540} y={180} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={58} fill="#fff" opacity={tx}>A disciplina nunca trai</text>
      <text x={540} y={248} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={58} fill="#f2c04a" opacity={tx2}>quem confia nela.</text>
      <Vignette />
    </g>
  );
};

export const ProvaDisciplina: React.FC = () => {
  const ok = useFonts();
  const t = useCurrentFrame() / FPS;
  const fade = er(t, END_T - 0.5, END_T);
  let scene: React.ReactNode = null;
  if (t < 2.1) scene = <g transform="translate(0 150)"><Scene1 t={t} /></g>;
  else if (t < 3.77) scene = <ResultSheet t={t} t0={2.55} ok={false} title="RESULTADO DA PROVA" sub="Avaliação da turma" />;
  else if (t < 6.0) scene = <g transform="translate(0 150)"><Scene3 t={t} /></g>;
  else if (t < 7.53) scene = <g transform="translate(0 150)"><Scene4 t={t} /></g>;
  else if (t < 17.53) scene = <g transform="translate(0 150)"><Room t={t} /></g>;
  else if (t < 20.43) scene = <Checklist t={t} />;
  else if (t < 23.37) scene = <g transform="translate(0 150)"><ExamRoom t={t} /></g>;
  else if (t < 25.87) scene = <ExamSheet t={t} />;
  else if (t < 29.2) scene = <ResultSheet t={t} t0={26.4} ok title="RESULTADO FINAL" sub="Prova final" />;
  else scene = <g transform="translate(0 150)"><Final t={t} /></g>;
  return (
    <AbsoluteFill style={{ background: "#0d121c" }}>
      {ok && t < END_T && (
        <svg width={1080} height={1920} viewBox="0 0 1080 1920">
          <defs>
            <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#202b3e" /><stop offset="1" stopColor="#2c3a52" /></linearGradient>
            <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#253148" /><stop offset="1" stopColor="#0f1520" /></linearGradient>
            <pattern id="chalk" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M0 40 L40 0" stroke="#fff" strokeWidth={1} opacity={0.15} /></pattern>
          </defs>
          {scene}
        </svg>
      )}
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
