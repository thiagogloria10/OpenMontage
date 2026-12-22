import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import { Fig, P, Pose, lowest, mixPose, runPose, climbPose, Joints } from "./fig";

// Cinco animações curtas de pictograma: boneco branco chapado no fundo preto, texto branco pequeno em cima.
export const FPS = 30;
const D = "pictos";
const BG = "#000";
const W = 1080, H = 1920;
const RED = "#e3241c";
const LADDER = "#d0673f";
const cl = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const io = Easing.inOut(Easing.cubic);
const iv = (t: number, a: number, b: number, x = 0, y = 1, e: (n: number) => number = io) => interpolate(t, [a, b], [x, y], { ...cl, easing: e });
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace("MontP", `url(${staticFile(`${D}/montserrat-latin-500-normal.woff2`)})`, { weight: "500" }),
      new FontFace("MontP", `url(${staticFile(`${D}/montserrat-latin-600-normal.woff2`)})`, { weight: "600" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h]);
};
const Txt: React.FC<{ y: number; o: number; children: React.ReactNode; size?: number; x?: number; align?: "center" | "left"; style?: React.CSSProperties }> = ({ y, o, children, size = 40, x, align = "center", style }) => (
  <div style={{ position: "absolute", top: y, left: align === "center" ? 0 : x, width: align === "center" ? W : 900, textAlign: align, fontFamily: "MontP", fontWeight: 500, fontSize: size, color: "#fff", opacity: o, lineHeight: 1.2, ...style }}>{children}</div>
);
const Shell: React.FC<{ dur: number; audio: string; children: (t: number) => React.ReactNode }> = ({ dur, audio, children }) => {
  useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  return (
    <AbsoluteFill style={{ background: BG }}>
      {t < dur && children(t)}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(dur * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/${audio}`)} />
    </AbsoluteFill>
  );
};
// câmera: ponto do mundo (cx,cy) aparece no centro da tela (540,960) com escala s
const cam = (cx: number, cy: number, s: number) => `translate(540 960) scale(${s}) translate(${-cx} ${-cy})`;

// ------------------------------------------------------------------ objetos
const Ladder: React.FC<{ x1: number; y1: number; x2: number; y2: number; w: number; step?: number; color?: string }> = ({ x1, y1, x2, y2, w, step = 34, color = LADDER }) => {
  const L = Math.hypot(x2 - x1, y2 - y1), n = Math.floor(L / step);
  const ux = (x2 - x1) / L, uy = (y2 - y1) / L, px = -uy, py = ux;
  const lw = w * 0.11;
  return (
    <g stroke={color} strokeWidth={lw} strokeLinecap="butt">
      <line x1={x1} y1={y1} x2={x2} y2={y2} />
      <line x1={x1 + px * w} y1={y1 + py * w} x2={x2 + px * w} y2={y2 + py * w} />
      {Array.from({ length: n }, (_, i) => { const d = (i + 0.6) * step; return <line key={i} x1={x1 + ux * d} y1={y1 + uy * d} x2={x1 + ux * d + px * w} y2={y1 + uy * d + py * w} strokeWidth={lw * 0.8} />; })}
    </g>
  );
};
const Trophy: React.FC<{ x: number; y: number; s: number }> = ({ x, y, s }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill="#fff">
    <path d="M-1.1 -2.6 L1.1 -2.6 L0.95 -1.2 Q0.8 -0.4 0 -0.3 Q-0.8 -0.4 -0.95 -1.2 Z" />
    <path d="M-1.05 -2.3 Q-1.9 -2.3 -1.6 -1.6 Q-1.4 -1.2 -0.9 -1.1" fill="none" stroke="#fff" strokeWidth={0.22} />
    <path d="M1.05 -2.3 Q1.9 -2.3 1.6 -1.6 Q1.4 -1.2 0.9 -1.1" fill="none" stroke="#fff" strokeWidth={0.22} />
    <rect x={-0.16} y={-0.35} width={0.32} height={0.5} />
    <rect x={-0.55} y={0.1} width={1.1} height={0.28} />
  </g>
);
const Steam: React.FC<{ x: number; y: number; s: number; t: number; color?: string }> = ({ x, y, s, t, color = "#000" }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke={color} strokeWidth={0.16} fill="none" strokeLinecap="round">
    {[-0.5, 0, 0.5].map((dx, i) => { const o = Math.sin(t * 6 + i) * 0.12; return <path key={i} d={`M${dx} 0 q${0.25 + o} -0.3 0 -0.6 q${-0.25 - o} -0.3 0 -0.6`} />; })}
  </g>
);
const SpeedLines: React.FC<{ x: number; y: number; s: number; o?: number }> = ({ x, y, s, o = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} stroke="#fff" strokeWidth={0.12} strokeLinecap="round" opacity={o}>
    <line x1={0} y1={0} x2={-2.6} y2={0} /><line x1={-0.4} y1={0.45} x2={-2.2} y2={0.45} /><line x1={-0.2} y1={-0.45} x2={-1.8} y2={-0.45} />
  </g>
);
// boneco no chão: x = centro, floor = y do chão
const OnFloor: React.FC<{ p: Pose; x: number; floor: number; u: number; flip?: boolean; color?: string; rot?: number; extra?: (j: Joints) => React.ReactNode }> = ({ p, x, floor, u, flip, color, rot = 0, extra }) => (
  <Fig p={p} x={x} y={floor - lowest(p, flip ? -rot : rot) * u} u={u} flip={flip} rot={rot} color={color} extra={extra} />
);

// ================================================================== 1. O que as pessoas veem
export const DUR1 = 9.0;
const F0 = 1690, FH = 330, WL = -228, WR = 1306;
const floorY = (k: number) => F0 + k * FH;
const Predio: React.FC<{ t: number }> = ({ t }) => {
  const u = 30;
  const tx = iv(t, 3.6, 4.4, 0, 1, Easing.linear);
  const rep = (sp: number, off = 0) => 0.5 - 0.5 * Math.cos((t * sp + off) * Math.PI * 2);
  const runP = (off: number) => runPose(t * 1.6 + off);
  const items: React.ReactNode[] = [];
  // andares: linha cinza clara, escadas inclinadas alternando lados
  for (let k = 1; k <= 9; k++) {
    const y = floorY(k);
    const left = k % 2 === 0;
    items.push(<line key={`f${k}`} x1={left ? WL + 150 : WL} y1={y} x2={left ? WR : WR - 150} y2={y} stroke="#cfcfcf" strokeWidth={7} />);
    if (k < 9) {
      const lx = left ? WL + 20 : WR - 140;
      items.push(<Ladder key={`l${k}`} x1={lx + (left ? 0 : 120)} y1={floorY(k + 1)} x2={lx + (left ? 70 : 50)} y2={y + 6} w={left ? 62 : -62} step={30} />);
    }
  }
  const fy = (k: number) => floorY(k) - 4;
  const add = (n: React.ReactNode) => items.push(n);
  // andar 1 (com o letreiro)
  add(<OnFloor key="a1" p={P.stand} x={280} floor={fy(1)} u={u} rot={-90} />);
  add(<g key="a2"><OnFloor p={mixPose(P.benchDown, P.benchUp, rep(0.9))} x={940} floor={fy(1) - 70} u={u} rot={-90} extra={(j) => <circle cx={j.ha[0][0]} cy={j.ha[0][1]} r={0.75} fill="#fff" />} /><rect x={880} y={fy(1) - 72} width={170} height={16} fill="#fff" /><rect x={890} y={fy(1) - 60} width={14} height={60} fill="#fff" /><rect x={1030} y={fy(1) - 60} width={14} height={60} fill="#fff" /></g>);
  // andar 2
  add(<OnFloor key="b1" p={mixPose(P.punch, { ...P.punch, arms: [[40, 150], [90, 90]] }, rep(1.4))} x={110} floor={fy(2)} u={u} />);
  add(<OnFloor key="b2" p={P.sitHeadHands} x={560} floor={fy(2)} u={u} />);
  add(<Fig key="b3" p={climbPose(t * 0.9)} x={WR - 95} y={fy(2) - 150 - rep(0.45) * 40} u={u} flip />);
  // andar 3
  add(<OnFloor key="c1" p={P.vomit} x={300} floor={fy(3)} u={u} />);
  add(<g key="c2"><OnFloor p={runP(0)} x={1000} floor={fy(3)} u={u} /><SpeedLines x={930} y={fy(3) - 200} s={u * 0.9} /></g>);
  // andar 4
  add(<OnFloor key="d1" p={mixPose(P.plankUp, P.plankDown, rep(1.2))} x={300} floor={fy(4)} u={u} />);
  add(<OnFloor key="d2" p={mixPose(P.kick, { ...P.kick, legs: [[60, 40], [-8, -8]] }, rep(0.8))} x={760} floor={fy(4)} u={u} />);
  // andar 5: grupo vermelho zombando de um sozinho
  add(<Fig key="e0" p={climbPose(t * 0.9 + 0.3)} x={WL + 95} y={fy(5) - 150 - rep(0.45, 0.3) * 40} u={u} />);
  add(<OnFloor key="e1" p={P.hipsHands} x={470} floor={fy(5)} u={u} color={RED} />);
  add(<OnFloor key="e2" p={P.point} x={570} floor={fy(5)} u={u} color={RED} />);
  add(<OnFloor key="e3" p={mixPose(P.laughBent, { ...P.laughBent, tor: 38 }, rep(2))} x={680} floor={fy(5)} u={u} color={RED} />);
  add(<OnFloor key="e4" p={P.sad} x={920} floor={fy(5)} u={u} flip />);
  // andar 6
  add(<OnFloor key="g1" p={P.sitHug} x={300} floor={fy(6)} u={u} />);
  add(<g key="g2"><OnFloor p={runP(0.4)} x={900} floor={fy(6)} u={u} /><SpeedLines x={830} y={fy(6) - 200} s={u * 0.9} /></g>);
  // andar 7
  add(<g key="h1"><OnFloor p={P.bentKnees} x={300} floor={fy(7)} u={u} /><Steam x={390} y={fy(7) - 175} s={u} t={t} color="#fff" /></g>);
  add(<g key="h2"><OnFloor p={mixPose(P.benchDown, P.benchUp, rep(0.9, 0.5))} x={940} floor={fy(7) - 70} u={u} rot={-90} extra={(j) => <circle cx={j.ha[0][0]} cy={j.ha[0][1]} r={0.75} fill="#fff" />} /><rect x={880} y={fy(7) - 72} width={170} height={16} fill="#fff" /><rect x={890} y={fy(7) - 60} width={14} height={60} fill="#fff" /><rect x={1030} y={fy(7) - 60} width={14} height={60} fill="#fff" /></g>);
  // andar 8
  add(<OnFloor key="i1" p={mixPose(P.plankUp, P.plankDown, rep(1.2, 0.4))} x={250} floor={fy(8)} u={u} />);
  add(<OnFloor key="i2" p={P.sad} x={640} floor={fy(8)} u={u} />);
  add(<OnFloor key="i3" p={P.point} x={850} floor={fy(8)} u={u} color={RED} flip />);
  add(<OnFloor key="i4" p={P.hipsHands} x={960} floor={fy(8)} u={u} color={RED} flip />);
  // andar 9
  add(<OnFloor key="j1" p={P.sitHeadHands} x={200} floor={fy(9)} u={u} />);
  add(<g key="j2"><OnFloor p={runP(0.7)} x={800} floor={fy(9)} u={u} /><SpeedLines x={730} y={fy(9) - 200} s={u * 0.9} /></g>);
  return (
    <g>
      {/* sótão: teto, parede, piso até a escada */}
      <line x1={WL} y1={1360} x2={640} y2={1360} stroke="#cfcfcf" strokeWidth={7} />
      <line x1={WL} y1={1360} x2={WL} y2={floorY(10)} stroke="#cfcfcf" strokeWidth={7} />
      <line x1={WR} y1={F0} x2={WR} y2={floorY(10)} stroke="#cfcfcf" strokeWidth={7} />
      <line x1={-1400} y1={F0} x2={645} y2={F0} stroke="#9a9a9a" strokeWidth={8} />
      <line x1={810} y1={F0} x2={WR} y2={F0} stroke="#cfcfcf" strokeWidth={7} />
      <OnFloor p={P.sitHug} x={-60} floor={F0 - 4} u={u} />
      <text opacity={tx} x={540} y={F0 + 105} textAnchor="middle" fill="#fff" fontFamily="MontP" fontWeight={500} fontSize={70}>O que as pessoas não veem</text>
      {items}
    </g>
  );
};
export const Vistos: React.FC = () => (
  <Shell dur={DUR1} audio="m1.wav">
    {(t) => {
      const s = t < 4.3 ? 1 : lerp(1, 0.44, iv(t, 4.3, 6.4));
      const cy = t < 2.3 ? lerp(960, 1000, t / 2.3) : lerp(1000, 2574, iv(t, 2.3, 6.4));
      const fade = 1 - iv(t, 8.4, 9.0, 0, 1, Easing.linear);
      const u = 35;
      const fv = P.victory;
      const lowV = lowest(fv);
      return (
        <AbsoluteFill style={{ opacity: Math.min(fade, iv(t, 0, 0.25)) }}>
          <svg width={W} height={H}>
            <g transform={cam(540, cy, s)}>
              {/* escada do pódio até o prédio */}
              <Ladder x1={655} y1={1195} x2={655} y2={F0 + 2} w={150} step={50} />
              <Predio t={t} />
              {/* pódio */}
              <rect x={225} y={1125} width={591} height={70} fill="#fff" />
              {[["2", 225], ["1", 422], ["3", 619]].map(([n, x]) => (
                <g key={n as string}>
                  <rect x={(x as number) + 3} y={960} width={191} height={165} fill="#fff" />
                  <text x={(x as number) + 98} y={1092} textAnchor="middle" fontFamily="MontP" fontWeight={500} fontSize={120} fill="#000">{n}</text>
                </g>
              ))}
              <Fig p={{ ...fv, arms: [[fv.arms[0][0] + Math.sin(t * 2) * 4, fv.arms[0][1]], fv.arms[1]] }} x={720} y={960 - lowV * u} u={u}
                extra={(j) => (<g>
                  <Trophy x={j.ha[1][0]} y={j.ha[1][1] - 0.2} s={0.95} />
                  <path d={`M${j.sh[0] - 0.45} ${j.sh[1] + 0.05} L${j.sh[0] + 0.05} ${j.sh[1] + 1.0} L${j.sh[0] + 0.5} ${j.sh[1] + 0.05}`} stroke="#000" strokeWidth={0.13} fill="none" />
                  <circle cx={j.sh[0] + 0.05} cy={j.sh[1] + 1.15} r={0.22} fill="none" stroke="#000" strokeWidth={0.12} />
                </g>)} />
            </g>
          </svg>
          <Txt y={330} o={1 - iv(t, 2.7, 3.3, 0, 1, Easing.linear)}>O que as pessoas veem</Txt>
        </AbsoluteFill>
      );
    }}
  </Shell>
);

// ================================================================== 2. Um dia ruim
export const DUR2 = 7.9;
const RED_PTS: [number, number][] = [[-250, 200], [-160, 260], [-60, 560], [60, 640], [110, 800], [300, 880], [470, 935], [610, 935], [760, 1150], [790, 1250], [880, 1280], [900, 1360], [1050, 1470], [1080, 1560], [1250, 1640], [1400, 1750]];
const zig = (a: [number, number], b: [number, number], n: number, seed: number): [number, number][] => {
  const out: [number, number][] = [];
  for (let i = 1; i <= n; i++) {
    const k = i / n;
    const back = i % 2 === 0 && i < n ? 0.35 + 0.25 * Math.abs(Math.sin(i * 12.9898 + seed)) : 0;
    const x = lerp(a[0], b[0], k) - back * ((b[0] - a[0]) / n) * 0.1;
    const y = lerp(a[1], b[1], k) + back * ((a[1] - b[1]) / n) * 1.1;
    out.push([x, y]);
  }
  return out;
};
const GREEN_L: [number, number][] = [[-2302, 3035], ...zig([-2302, 3035], [-250, 200], 12, 1)];
const GREEN_R: [number, number][] = [[1400, 1750], ...zig([1400, 1750], [4500, -1900], 16, 7)];
const poly = (p: [number, number][]) => p.map((q) => q.join(",")).join(" ");
export const DiaRuim: React.FC = () => (
  <Shell dur={DUR2} audio="m2.wav">
    {(t) => {
      const k = iv(t, 3.0, 5.1);
      const s = Math.exp(lerp(Math.log(1), Math.log(0.19), k));
      const cy = lerp(963, 1554, k);
      const fade = 1 - iv(t, 7.4, 7.9, 0, 1, Easing.linear);
      const lineIn = iv(t, 0, 0.5, 0, 1, Easing.linear);
      const u = 15;
      const fig = P.bentKnees;
      const breath = Math.sin(t * 3) * 2;
      return (
        <AbsoluteFill style={{ opacity: fade }}>
          <svg width={W} height={H}>
            <defs>
              <radialGradient id="glow"><stop offset="0" stopColor="#fff" stopOpacity={0.95} /><stop offset="0.35" stopColor="#ddd" stopOpacity={0.55} /><stop offset="1" stopColor="#fff" stopOpacity={0} /></radialGradient>
            </defs>
            <g transform={cam(540, cy, s)}>
              <circle cx={540} cy={880} r={175} fill="url(#glow)" opacity={lineIn} />
              <polyline points={poly(GREEN_L)} fill="none" stroke="#3fbf2a" strokeWidth={12} strokeLinejoin="round" />
              <polyline points={poly(GREEN_R)} fill="none" stroke="#3fbf2a" strokeWidth={12} strokeLinejoin="round" />
              <polyline points={poly(RED_PTS)} fill="none" stroke={RED} strokeWidth={12} strokeLinejoin="round" opacity={0.35 + 0.65 * lineIn} />
              <Fig p={{ ...fig, tor: fig.tor + breath }} x={540} y={935 - lowest(fig) * u} u={u} color="#000"
                extra={(j) => <Steam x={j.head[0] + 0.3} y={j.head[1] - 1.3} s={0.9} t={t} />} />
            </g>
          </svg>
          <Txt y={385} o={iv(t, 0.1, 0.5, 0, 1, Easing.linear)}>Um dia ruim...</Txt>
          <Txt y={470} o={iv(t, 3.35, 3.7, 0, 1, Easing.linear)}>Não é uma vida ruim</Txt>
        </AbsoluteFill>
      );
    }}
  </Shell>
);

// ================================================================== 3. E se eu vencer?
export const DUR3 = 8.5;
const GROUND = 1110;
const Bed: React.FC = () => (
  <g>
    <rect x={180} y={995} width={14} height={GROUND - 995} fill="#7a4a2a" rx={4} />
    <rect x={458} y={1030} width={14} height={GROUND - 1030} fill="#7a4a2a" rx={4} />
    <rect x={186} y={1050} width={280} height={22} fill="#7a4a2a" />
    <rect x={194} y={1030} width={268} height={22} fill="#e9eef2" rx={6} />
    <rect x={250} y={1018} width={212} height={36} fill="#ee5a43" rx={8} />
    <ellipse cx={232} cy={1018} rx={34} ry={14} fill="#f0b23c" transform="rotate(-25 232 1018)" />
  </g>
);
const Door: React.FC<{ k: number }> = ({ k }) => {
  // k = quanto abriu (0..1): a folha gira pela dobradiça da direita e vem para a frente (fica estreita e inclinada)
  const x0 = 900, x1 = 1060, y0 = 820, y1 = GROUND;
  if (k <= 0.01) return (
    <g>
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="#8b5530" />
      <g fill="none" stroke="#6e4022" strokeWidth={5}>
        <rect x={x0 + 22} y={y0 + 22} width={x1 - x0 - 44} height={110} rx={3} />
        <rect x={x0 + 22} y={y0 + 160} width={x1 - x0 - 44} height={110} rx={3} />
      </g>
      <circle cx={x0 + 18} cy={980} r={6} fill="#e8b84a" />
    </g>
  );
  const wv = (x1 - x0) * (1 - 0.68 * k);
  const drop = 34 * k;
  return (
    <g>
      <rect x={x0 - 12} y={y0 - 12} width={x1 - x0 + 24} height={y1 - y0 + 12} fill="#6b3f22" />
      <rect x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="#000" />
      <polygon points={`${x1},${y0} ${x1 + wv},${y0 - drop * 0.6} ${x1 + wv},${y1 + drop} ${x1},${y1}`} fill="#8b5530" />
      <polygon points={`${x1 + wv * 0.15},${y0 + 24} ${x1 + wv * 0.85},${y0 + 24 - drop * 0.5} ${x1 + wv * 0.85},${y0 + 130 - drop * 0.45} ${x1 + wv * 0.15},${y0 + 130}`} fill="none" stroke="#6e4022" strokeWidth={4} />
      <polygon points={`${x1 + wv * 0.15},${y0 + 165} ${x1 + wv * 0.85},${y0 + 165 - drop * 0.3} ${x1 + wv * 0.85},${y0 + 270 - drop * 0.1} ${x1 + wv * 0.15},${y0 + 270}`} fill="none" stroke="#6e4022" strokeWidth={4} />
      <circle cx={x1 + wv * 0.88} cy={985 + drop * 0.2} r={6} fill="#e8b84a" />
    </g>
  );
};
export const Porta: React.FC = () => (
  <Shell dur={DUR3} audio="m3.wav">
    {(t) => {
      const s = lerp(1, 1.12, iv(t, 0, 8, 0, 1, Easing.linear));
      const fade = Math.min(iv(t, 0, 0.5, 0, 1, Easing.linear), 1 - iv(t, 7.9, 8.5, 0, 1, Easing.linear));
      const u = 16;
      let fig: React.ReactNode;
      const doorK = iv(t, 6.0, 7.0, 0, 1, Easing.out(Easing.cubic));
      if (t < 3.2) {
        const b = Math.sin(t * 2.2) * 2;
        fig = <Fig p={{ ...P.sitHug, tor: P.sitHug.tor + b }} x={330} y={1018 - 2} u={u} />;
      } else if (t < 3.45) {
        const k = iv(t, 3.2, 3.45);
        fig = <OnFloor p={mixPose(P.sitHug, runPose(0.1), k)} x={lerp(330, 520, k)} floor={lerp(1018, GROUND, k)} u={u} />;
      } else if (t < 5.6) {
        const x = lerp(520, 600, (t - 3.45) / 2.15);
        fig = <g><OnFloor p={runPose((t - 3.45) * 2.3 + 0.1)} x={x} floor={GROUND} u={u} /><SpeedLines x={x - 70} y={GROUND - 120} s={u * 0.9} /></g>;
      } else if (t < 5.95) {
        const k = iv(t, 5.6, 5.95, 0, 1, Easing.in(Easing.quad));
        const x = lerp(600, 860, k);
        fig = <g><OnFloor p={mixPose(runPose(0.3), P.pushDoor, k)} x={x} floor={GROUND} u={u} /><SpeedLines x={x - 80} y={GROUND - 110} s={u * 0.9} /></g>;
      } else {
        const x = lerp(860, 905, doorK);
        const pp = mixPose(P.pushDoor, { ...P.pushDoor, legs: [[20, -15], [-55, -60]] }, 0.5 + 0.5 * Math.sin(t * 7));
        fig = <g><OnFloor p={pp} x={x} floor={GROUND} u={u} /><SpeedLines x={x - 85} y={GROUND - 105} s={u * 0.9} o={1 - doorK} /></g>;
      }
      return (
        <AbsoluteFill style={{ opacity: fade }}>
          <svg width={W} height={H}>
            <g transform={`translate(540 ${GROUND}) scale(${s}) translate(${-540 - 215 * iv(t, 5.4, 6.0)} ${-GROUND})`}>
              <line x1={-200} y1={GROUND} x2={1300} y2={GROUND} stroke="#fff" strokeWidth={5} />
              <Bed />
              <Door k={doorK} />
              {fig}
            </g>
          </svg>
          <Txt y={470} o={1}>{t < 3.2 ? "E se eu falhar?" : "E se eu vencer?"}</Txt>
        </AbsoluteFill>
      );
    }}
  </Shell>
);

// ================================================================== 4. Eu consigo
export const DUR4 = 9.0;
const BIG_BASE: [number, number] = [1612, 2848], BIG_TIP: [number, number] = [4190, -5530];
const faceX = (y: number) => lerp(BIG_BASE[0], BIG_TIP[0], (BIG_BASE[1] - y) / (BIG_BASE[1] - BIG_TIP[1]));
export const Montanha: React.FC = () => (
  <Shell dur={DUR4} audio="m4.wav">
    {(t) => {
      // subida do alpinista: y de 1050 até 597 entre 2,8 e 8,5
      const cyClimb = lerp(1050, 640, iv(t, 2.8, 5.6, 0, 1, Easing.linear)) - 40 * iv(t, 5.6, 8.5, 0, 1, Easing.linear);
      const climber: [number, number] = [faceX(cyClimb) - 18, cyClimb];
      const C1: [number, number] = [climber[0] - 170, climber[1] + 30];
      const Cf: [number, number] = [2490, -2219];
      const kPan = iv(t, 1.9, 2.8, 0, 1, Easing.inOut(Easing.quad));
      const kOut = iv(t, 5.6, 6.7);
      let cx = lerp(540, C1[0], kPan), cy = lerp(960, C1[1], kPan);
      cx = lerp(cx, Cf[0], kOut); cy = lerp(cy, Cf[1], kOut);
      const s = Math.exp(lerp(0, Math.log(0.18), kOut));
      const dim = iv(t, 8.3, 9.0, 0, 1, Easing.linear);
      const grey = `rgb(${lerp(42, 102, iv(t, 0, 0.5, 0, 1, Easing.linear)) * (1 - 0.6 * dim)},${lerp(42, 102, iv(t, 0, 0.5, 0, 1, Easing.linear)) * (1 - 0.6 * dim)},${lerp(42, 102, iv(t, 0, 0.5, 0, 1, Easing.linear)) * (1 - 0.6 * dim)})`;
      const u = 13;
      const snowB = -3580;
      const sx = (y: number) => [faceX(y), lerp(BIG_TIP[0], 6800, (y - BIG_TIP[1]) / (2848 - BIG_TIP[1]))];
      const [sl, sr] = sx(snowB);
      return (
        <AbsoluteFill style={{ opacity: 1 - 0.7 * dim }}>
          <svg width={W} height={H}>
            <g transform={cam(cx, cy, s)}>
              {/* morro pequeno */}
              <polygon points={`-2600,4600 470,1048 610,1048 3600,4600`} fill={grey} />
              <OnFloor p={mixPose(P.laughBent, { ...P.laughBent, tor: 38 }, 0.5 + 0.5 * Math.sin(t * 9))} x={482} floor={1050} u={u} />
              <OnFloor p={P.point} x={540} floor={1050} u={u} />
              <OnFloor p={mixPose(P.armsOut, { ...P.armsOut, arms: [[110, 140], [-110, -140]] }, 0.5 + 0.5 * Math.sin(t * 8))} x={600} floor={1050} u={u} flip
                extra={(j) => <g stroke="#fff" strokeWidth={0.14} strokeLinecap="round">{[[-0.8, -1.4], [0, -1.7], [0.8, -1.4]].map(([dx, dy], i) => <line key={i} x1={j.head[0] + dx * 0.9} y1={j.head[1] + dy * 0.9} x2={j.head[0] + dx * 1.4} y2={j.head[1] + dy * 1.4} />)}</g>} />
              {/* montanha grande */}
              <polygon points={`${BIG_BASE[0] - 1300},4600 ${BIG_BASE[0]},${BIG_BASE[1]} ${BIG_TIP[0]},${BIG_TIP[1]} 6800,${BIG_BASE[1]} 6800,4600`} fill={grey} />
              <polygon points={`${sl},${snowB} ${BIG_TIP[0]},${BIG_TIP[1]} ${sr},${snowB} ${sr - 120},${snowB - 60} ${sr - 230},${snowB + 90} ${lerp(sl, sr, 0.62)},${snowB - 140} ${lerp(sl, sr, 0.5)},${snowB + 110} ${lerp(sl, sr, 0.38)},${snowB - 140} ${sl + 230},${snowB + 90} ${sl + 120},${snowB - 60}`} fill="#fff" opacity={1 - 0.6 * dim} />
              <Fig p={climbPose(t * 0.75)} x={climber[0]} y={climber[1]} u={u} rot={-17} />
            </g>
          </svg>
          <Txt y={780} o={1 - iv(t, 1.5, 1.9, 0, 1, Easing.linear)} align="left" x={108} size={34}>O que você está fazendo?</Txt>
          <Txt y={872} o={1 - iv(t, 1.5, 1.9, 0, 1, Easing.linear)} align="left" x={500} size={34}>Isso é impossível</Txt>
          <Txt y={818} o={Math.min(iv(t, 3.3, 3.6, 0, 1, Easing.linear), 1 - iv(t, 5.3, 5.7, 0, 1, Easing.linear))} align="left" x={250} size={34}>EU CONSIGO</Txt>
          <Txt y={262} o={iv(t, 6.6, 7.0, 0, 1, Easing.linear) * (1 - 0.6 * dim)} size={40} style={{ left: 846 - 540, color: "#ffd25e", fontWeight: 600, textShadow: "0 0 18px rgba(255,200,60,.9), 0 0 40px rgba(255,190,40,.6)" }}>SUCESSO</Txt>
        </AbsoluteFill>
      );
    }}
  </Shell>
);

// ================================================================== 5. Resiliência e constância
export const DUR5 = 7.8;
const slopeY = (x: number) => 1224 - 0.37 * x;
const ANG = Math.atan(0.37);
const BX: [number, number][] = [[0, 800], [1.5, 790], [2.0, 690], [2.5, 610], [3.0, 510], [3.5, 430], [4.0, 385], [4.5, 330], [5.0, 275], [5.5, 262], [6.0, 262], [6.5, 315], [7.0, 380], [7.8, 420]];
const bxAt = (t: number) => interpolate(t, BX.map((p) => p[0]), BX.map((p) => p[1]), { ...cl, easing: Easing.inOut(Easing.sin) });
const ROCK = (() => {
  const n = 28; const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5 + 2) + 0.03 * Math.sin(a * 9);
    pts.push(`${(Math.cos(a) * r).toFixed(3)},${(Math.sin(a) * r).toFixed(3)}`);
  }
  return pts.join(" ");
})();
export const Pedra: React.FC = () => (
  <Shell dur={DUR5} audio="m5.wav">
    {(t) => {
      const fade = Math.min(lerp(0.35, 1, iv(t, 0, 0.5, 0, 1, Easing.linear)), 1 - iv(t, 7.3, 7.8, 0, 1, Easing.linear));
      const R = 112, LW = 27;
      const bx = bxAt(t);
      const nx = Math.sin(ANG), ny = -Math.cos(ANG);
      const bcx = bx + nx * (R + LW / 2), bcy = slopeY(bx) + ny * (R + LW / 2);
      const roll = (bx / R) * (180 / Math.PI);
      const u = 21;
      const step = t * 0.9;
      const pp = mixPose(P.push, { ...P.push, legs: [[-38, -40], [30, -12]] }, 0.5 + 0.5 * Math.sin(step * Math.PI * 2));
      const hipX = bcx - R - 3.3 * u;
      const lowP = lowest(pp);
      return (
        <AbsoluteFill style={{ opacity: fade }}>
          <svg width={W} height={H}>
            <defs>
              <radialGradient id="rock" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stopColor="#d2d2d2" /><stop offset="0.7" stopColor="#a9a9a9" /><stop offset="1" stopColor="#8d8d8d" /></radialGradient>
            </defs>
            <line x1={-100} y1={slopeY(-100)} x2={1180} y2={slopeY(1180)} stroke="#dcdcdc" strokeWidth={LW} />
            <Fig p={pp} x={hipX} y={slopeY(hipX) - LW / 2 - lowP * u + 10} u={u} />
            <g transform={`translate(${bcx} ${bcy}) rotate(${roll}) scale(${R})`}>
              <polygon points={ROCK} fill="url(#rock)" />
              <g stroke="#8a8a8a" strokeWidth={0.025} fill="none" strokeLinecap="round" opacity={0.8}>
                <path d="M-0.5 -0.3 l0.18 0.12 l0.1 0.25" /><path d="M0.2 -0.6 l0.05 0.2 l0.2 0.05" /><path d="M0.3 0.35 l-0.2 0.1 l-0.05 0.2" /><path d="M-0.2 0.5 l0.1 -0.15" /><path d="M0.55 -0.1 l-0.12 0.08" />
                <path d="M-0.7 0.2 l0.15 -0.05 l0.05 0.12" /><path d="M-0.1 -0.1 l0.08 0.06" />
              </g>
            </g>
          </svg>
          <Txt y={395} o={iv(t, 0.2, 0.6, 0, 1, Easing.linear)}>Resiliência e constância</Txt>
        </AbsoluteFill>
      );
    }}
  </Shell>
);
