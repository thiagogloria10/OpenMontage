import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// "O momento perfeito não existe": dois painéis no mesmo ano. Em cima, quem espera: sentado, as desculpas vão
// se empilhando e a loja continua só tracejada ("UM DIA..."). Embaixo, quem começou: carrega caixas, a loja
// vai sendo desenhada traço a traço e as vendas sobem até 1.247. Linhas de neon azul no fundo escuro.
export const FPS = 30;
const D = "momento_perfeito";
const INTER = "InterMP";
export const END_T = 17.9;
export const CARD_T = 17.9;
export const TOTAL = CARD_T + CARTAO_DUR;
const PW = 840, PH = 480;
const BLUE = "#4f86ff", GREEN = "#3fe08a", RED = "#ff4d5e", GOLD = "#f2c04a";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const pw = (pts: [number, number][], t: number) => { if (t <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (t <= pts[i][0]) { const [a, va] = pts[i - 1], [b, vb] = pts[i]; return lerp(va, vb, (t - a) / (b - a)); } return pts[pts.length - 1][1]; };

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const fs = [
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

const MESES = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const monthIdx = (t: number) => Math.max(0, Math.min(11, Math.floor(t) - 1));
const SALES: [number, number][] = [[3.2, 0], [3.5, 2], [4, 9], [4.5, 22], [5, 41], [5.5, 64], [6, 89], [6.5, 124], [7, 186], [7.5, 238], [8, 298], [8.5, 366], [9, 440], [9.5, 522], [10, 610], [10.5, 706], [11, 808], [11.5, 919], [12, 1037], [12.5, 1163], [13, 1247]];
const fmt = (n: number) => n.toLocaleString("pt-BR");
const EXCUSES = ["QUANDO TIVER MAIS DINHEIRO", "QUANDO SOUBER MAIS", "QUANDO O MERCADO MELHORAR", "DEPOIS DAS FESTAS", "SEGUNDA-FEIRA EU COMEÇO", "ANO QUE VEM"];
const EX_T = [1.5, 3.5, 5.5, 7.5, 9.5, 11.5];
const MILES: { a: number; b: number; txt: string; c: string }[] = [
  { a: 1.5, b: 3.2, txt: "1º PRODUTO", c: BLUE },
  { a: 3.4, b: 4.8, txt: "1ª VENDA", c: GREEN },
  { a: 5.0, b: 6.3, txt: "1º ERRO", c: RED },
  { a: 6.5, b: 8.3, txt: "AJUSTE", c: BLUE },
  { a: 8.5, b: 10.6, txt: "100 VENDAS", c: GREEN },
  { a: 11.0, b: 99, txt: "LOJA RODANDO", c: GREEN },
];

// ------------------------------------------------------------------ boneco palito 2D (traço branco com brilho)
type P2 = { x: number; y: number };
const Stick2: React.FC<{ hip: P2; sit?: boolean; walk?: number; dir?: number; box?: boolean; slump?: number; o?: number }> = ({ hip, sit, walk = 0, dir = 1, box, slump = 0, o = 1 }) => {
  const s = Math.sin(walk * Math.PI * 2), c = Math.cos(walk * Math.PI * 2);
  const lean = sit ? 0.05 + slump * 0.25 : 0.06;
  const neck: P2 = { x: hip.x + Math.sin(lean) * 44 * dir, y: hip.y - Math.cos(lean) * 44 };
  const head: P2 = { x: neck.x + Math.sin(lean + slump * 0.3) * 15 * dir, y: neck.y - 15 + slump * 3 };
  let legs: [P2, P2, P2, P2];
  if (sit) legs = [{ x: hip.x + 20 * dir, y: hip.y }, { x: hip.x + 22 * dir, y: hip.y + 26 }, { x: hip.x + 14 * dir, y: hip.y }, { x: hip.x + 18 * dir, y: hip.y + 26 }];
  else {
    const a1 = s * 0.5, a2 = -s * 0.5;
    const k1 = { x: hip.x + Math.sin(a1) * 23 * dir, y: hip.y + Math.cos(a1) * 23 };
    const k2 = { x: hip.x + Math.sin(a2) * 23 * dir, y: hip.y + Math.cos(a2) * 23 };
    legs = [k1, { x: k1.x + Math.sin(a1 - Math.max(0, c) * 0.6) * 23 * dir, y: k1.y + Math.cos(a1 - Math.max(0, c) * 0.6) * 23 }, k2, { x: k2.x + Math.sin(a2 - Math.max(0, -c) * 0.6) * 23 * dir, y: k2.y + Math.cos(a2 - Math.max(0, -c) * 0.6) * 23 }];
  }
  const sh: P2 = { x: neck.x, y: neck.y + 4 };
  let hands: [P2, P2, P2, P2];
  if (box) hands = [{ x: sh.x + 12 * dir, y: sh.y + 14 }, { x: sh.x + 24 * dir, y: sh.y + 10 }, { x: sh.x + 8 * dir, y: sh.y + 16 }, { x: sh.x + 22 * dir, y: sh.y + 14 }];
  else if (sit) hands = [{ x: sh.x + 6 * dir, y: sh.y + 18 }, { x: sh.x + 16 * dir, y: sh.y + 32 }, { x: sh.x + 2 * dir, y: sh.y + 18 }, { x: sh.x + 12 * dir, y: sh.y + 33 }];
  else hands = [{ x: sh.x + s * 10 * dir, y: sh.y + 19 }, { x: sh.x + s * 16 * dir, y: sh.y + 36 }, { x: sh.x - s * 10 * dir, y: sh.y + 19 }, { x: sh.x - s * 16 * dir, y: sh.y + 36 }];
  const L = (a: P2, b: P2, k: string) => <line key={k} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
  return (
    <g opacity={o} filter="url(#glowW)">
      <g stroke="#f4f6fb" strokeWidth={5.5} strokeLinecap="round" fill="none">
        {L(hip, neck, "b")}
        {L(hip, legs[0], "t1")}{L(legs[0], legs[1], "s1")}{L(hip, legs[2], "t2")}{L(legs[2], legs[3], "s2")}
        {L(sh, hands[0], "u1")}{L(hands[0], hands[1], "f1")}{L(sh, hands[2], "u2")}{L(hands[2], hands[3], "f2")}
        {L(legs[1], { x: legs[1].x + 7 * dir, y: legs[1].y }, "p1")}{L(legs[3], { x: legs[3].x + 7 * dir, y: legs[3].y }, "p2")}
      </g>
      <circle cx={head.x} cy={head.y} r={12} fill="#f4f6fb" />
      <circle cx={head.x + 4.5 * dir} cy={head.y - 1.5} r={1.9} fill="#0b0e18" />
      {box && <rect x={sh.x + (dir > 0 ? 18 : -38)} y={sh.y - 4} width={20} height={18} rx={2} fill="#c98a3e" stroke="#8a5a24" strokeWidth={2} />}
    </g>
  );
};

// ------------------------------------------------------------------ painel
const Pill: React.FC<{ x: number; y: number; txt: string; c: string; o: number; hi?: boolean }> = ({ x, y, txt, c, o, hi }) => {
  const w = txt.length * 9.6 + 34;
  return (
    <g opacity={o}>
      <rect x={x - w / 2} y={y - 15} width={w} height={30} rx={15} fill="#0a0d16" stroke={hi ? "#f4f6fb" : c} strokeOpacity={hi ? 0.95 : 0.65} strokeWidth={2} />
      <text x={x} y={y + 5.5} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={15} fill={hi ? "#f4f6fb" : "#c9cfdc"}>{txt}</text>
    </g>
  );
};
const Header: React.FC<{ t: number; label: string; sales: number; color: string }> = ({ t, label, sales, color }) => {
  const mi = monthIdx(t), show = t > 0.4;
  return (
    <>
      <rect x={22} y={26} width={4} height={30} fill={BLUE} />
      <text x={36} y={50} fontFamily={INTER} fontWeight={800} fontSize={25} fill="#f4f6fb">{label}</text>
      <text x={PW - 38 - fmt(sales).length * 25} y={52} textAnchor="end" fontFamily={INTER} fontWeight={800} fontSize={15} fill="#c9cfdc">VENDAS</text>
      <text x={PW - 26} y={55} textAnchor="end" fontFamily={INTER} fontWeight={800} fontSize={40} fill={color} filter="url(#glowS)">{fmt(sales)}</text>
      {show && <>
        <text x={36} y={96} fontFamily={INTER} fontWeight={800} fontSize={26} fill="#7fa6ff" filter="url(#glowS)">{MESES[mi]}</text>
        {Array.from({ length: 12 }, (_, i) => <rect key={i} x={112 + i * 11} y={80} width={7} height={13} rx={1} fill={i <= mi ? BLUE : "#22283a"} />)}
      </>}
    </>
  );
};
const GY = 440;
const Defs: React.FC = () => (
  <defs>
    <filter id="glowW" filterUnits="userSpaceOnUse" x="0" y="0" width="840" height="480"><feGaussianBlur stdDeviation="2.2" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    <filter id="glowS" filterUnits="userSpaceOnUse" x="0" y="0" width="840" height="480"><feGaussianBlur stdDeviation="3" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    <radialGradient id="redG"><stop offset="0" stopColor={RED} stopOpacity="0.45" /><stop offset="1" stopColor={RED} stopOpacity="0" /></radialGradient>
    <radialGradient id="warmG"><stop offset="0" stopColor="#ffc35a" stopOpacity="0.5" /><stop offset="1" stopColor="#ffc35a" stopOpacity="0" /></radialGradient>
  </defs>
);
const Ground: React.FC = () => <line x1={0} y1={GY} x2={PW} y2={GY} stroke={BLUE} strokeWidth={3} filter="url(#glowS)" />;

// painel de cima: esperando
const Waiting: React.FC<{ t: number }> = ({ t }) => {
  const dim = er(t, 13.2, 14.0);
  const web = er(t, 8, 10);
  const hx = 150;
  const n = EX_T.filter((a) => t >= a).length;
  return (
    <svg width={PW} height={PH} style={{ position: "absolute", left: 0, top: 0 }}>
      <Defs />
      <Header t={t} label="ESPERANDO O MOMENTO" sales={0} color={RED} />
      {/* loja só tracejada */}
      <g stroke="#7c86a0" strokeOpacity={0.55} strokeWidth={2} strokeDasharray="7 7" fill="none">
        <rect x={470} y={208} width={300} height={GY - 208} />
        <rect x={585} y={340} width={70} height={GY - 340} />
      </g>
      <text x={620} y={300} textAnchor="middle" fontFamily={INTER} fontWeight={600} fontSize={22} fill="#6b7590">UM DIA...</text>
      {web > 0 && <g stroke="#8a93ad" strokeWidth={1.2} opacity={0.55 * web} fill="none">
        {[[470, 208, 1], [770, 208, -1]].map(([x, y, d], i) => (
          <g key={i}>{[0, 1, 2, 3].map((k) => <path key={k} d={`M${x} ${y + 12 + k * 9} Q${x + d * (8 + k * 4)} ${y + 8 + k * 7} ${x + d * (12 + k * 9)} ${y}`} />)}
            <line x1={x} y1={y} x2={x + d * 46} y2={y + 46} /><line x1={x} y1={y} x2={x + d * 50} y2={y + 18} /><line x1={x} y1={y} x2={x + d * 18} y2={y + 50} /></g>
        ))}
        <line x1={470} y1={208} x2={770} y2={GY} strokeDasharray="0" opacity={0.25} />
      </g>}
      <Ground />
      {/* banco e boneco sentado */}
      <rect x={hx - 30} y={GY - 24} width={50} height={8} rx={2} fill="#3a4258" />
      <line x1={hx - 24} y1={GY - 16} x2={hx - 24} y2={GY} stroke="#3a4258" strokeWidth={4} /><line x1={hx + 14} y1={GY - 16} x2={hx + 14} y2={GY} stroke="#3a4258" strokeWidth={4} />
      <Stick2 hip={{ x: hx - 6, y: GY - 28 }} sit slump={dim} />
      {/* pensamento */}
      {[0, 1, 2].map((i) => { const ph = ((t * 1.2 + i * 0.33) % 1); return <circle key={i} cx={hx + 6 + i * 6} cy={GY - 110 - i * 12} r={2.5 + i * 1.2} fill="#c9cfdc" opacity={0.35 + 0.5 * Math.sin(ph * Math.PI)} />; })}
      {/* desculpas empilhando (a mais nova embaixo, perto da cabeça) */}
      {EXCUSES.slice(0, n).map((e, i) => {
        const age = t - EX_T[i];
        const yNew = GY - 150;
        const y = yNew - (n - 1 - i) * 31 + (1 - er(age, 0, 0.3)) * 10;
        return <Pill key={e} x={hx + 30} y={y} txt={e} c="#8a93ad" o={er(age, 0, 0.25)} hi={i === n - 1} />;
      })}
      <rect width={PW} height={PH} fill="#000" opacity={dim * 0.45} />
    </svg>
  );
};

// painel de baixo: começou
const SX = 470, SW = 300, ST = 280; // loja: x, largura, topo do corpo
const Started: React.FC<{ t: number }> = ({ t }) => {
  const sales = Math.round(pw(SALES, t));
  const green = t > 9.4;
  const lit = er(t, 13.0, 13.6);
  const err = Math.max(0, er(t, 4.9, 5.2) * (1 - er(t, 5.9, 6.4)));
  // traços da loja
  const seg = (a: number, b: number) => er(t, a, b);
  const wl = seg(1.5, 1.95), tb = seg(1.95, 2.4), wr = seg(2.4, 2.85), aw = seg(2.9, 3.5), sg = seg(3.7, 4.1), wd = seg(4.2, 4.7);
  const boxes = Math.max(0, Math.min(10, Math.floor((t - 4.5) / 0.85)));
  // boneco carregando caixas: vai com caixa, volta sem
  let x: number, dir: number, box: boolean, walk: number;
  if (t >= 13.2) { x = 380; dir = 1; box = false; walk = 0; }
  else {
    const C = 2.4, u = (t % C) / C;
    const goal = t < 1.6 ? 330 : 400;
    if (u < 0.5) { const k = u / 0.5; x = lerp(70, goal, k); dir = 1; box = true; walk = k * 4; }
    else { const k = (u - 0.5) / 0.5; x = lerp(goal, 70, k); dir = -1; box = false; walk = k * 4; }
  }
  const glow = lit > 0 ? "url(#warmG)" : "";
  const M = 0.0;
  void M;
  const win = (wx: number) => (
    <g>
      <rect x={wx} y={ST + 22} width={76} height={50} fill={lit > 0 ? `rgba(255,205,110,${0.85 * lit})` : "#0c1020"} stroke="#8fb0ff" strokeWidth={2.5} opacity={wd} />
      {Array.from({ length: Math.min(5, Math.max(0, boxes - (wx > SX + 100 ? 1 : 0))) }, (_, i) => <rect key={i} x={wx + 6 + (i % 3) * 22} y={ST + 50 - Math.floor(i / 3) * 20} width={18} height={18} fill="#d8a24a" stroke="#8a5a24" strokeWidth={1.5} opacity={wd} />)}
    </g>
  );
  return (
    <svg width={PW} height={PH} style={{ position: "absolute", left: 0, top: 0 }}>
      <Defs />
      <Header t={t} label="COMEÇOU AGORA" sales={sales} color={green ? GREEN : BLUE} />
      {MILES.map((m) => { const o = er(t, m.a, m.a + 0.25) * (1 - er(t, m.b - 0.25, m.b)); return o > 0 ? <Pill key={m.txt} x={36 + (m.txt.length * 9.6 + 34) / 2} y={134} txt={m.txt} c={m.c} o={o} hi={false} /> : null; })}
      {err > 0 && <ellipse cx={SX + SW / 2} cy={ST + 80} rx={260} ry={170} fill="url(#redG)" opacity={err} />}
      {lit > 0 && <ellipse cx={SX + SW / 2} cy={ST + 110} rx={300} ry={190} fill={glow} opacity={lit} />}
      {/* loja sendo desenhada */}
      <g stroke="#8fb0ff" strokeWidth={3} fill="none" strokeLinecap="round" filter="url(#glowS)">
        <line x1={SX} y1={GY} x2={SX} y2={GY - (GY - ST + 20) * wl} />
        {tb > 0 && <line x1={SX} y1={ST - 20} x2={SX + SW * tb} y2={ST - 20} />}
        {wr > 0 && <line x1={SX + SW} y1={ST - 20} x2={SX + SW} y2={ST - 20 + (GY - ST + 20) * wr} />}
      </g>
      {aw > 0 && <g>
        {Array.from({ length: 8 }, (_, i) => {
          const k = clamp01(aw * 8 - i);
          const w = (SW + 20) / 8;
          return k > 0 ? <path key={i} d={`M${SX - 10 + i * w} ${ST - 24} h${w} v${18 * k} q${-w / 2} ${10 * k} ${-w} 0 z`} fill={i % 2 ? "#e8e6ee" : "#c8323e"} opacity={0.92} stroke="#8fb0ff" strokeWidth={1.5} /> : null;
        })}
      </g>}
      {sg > 0 && <g opacity={sg}>
        <rect x={SX + SW / 2 - 70} y={ST - 70} width={140} height={34} rx={8} fill="#1a1406" stroke={GOLD} strokeWidth={2.5} filter="url(#glowS)" />
        <text x={SX + SW / 2} y={ST - 46} textAnchor="middle" fontFamily={INTER} fontWeight={800} fontSize={18} fill={GOLD}>MINHA LOJA</text>
      </g>}
      {wd > 0 && <>
        {win(SX + 24)}{win(SX + SW - 100)}
        <rect x={SX + SW / 2 - 34} y={ST + 62} width={68} height={GY - ST - 62} fill={lit > 0 ? `rgba(255,190,90,${0.35 + 0.55 * lit})` : "#5a4632"} stroke="#8fb0ff" strokeWidth={2.5} opacity={wd} />
      </>}
      {Array.from({ length: Math.max(0, boxes - 4) }, (_, i) => <rect key={i} x={SX + SW + 14 + (i % 2) * 22} y={GY - 20 - Math.floor(i / 2) * 20} width={18} height={18} fill="#d8a24a" stroke="#8a5a24" strokeWidth={1.5} />)}
      <Ground />
      <Stick2 hip={{ x, y: GY - 48 }} walk={walk} dir={dir} box={box} />
    </svg>
  );
};

export const MomentoPerfeito: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const fade = 1 - er(t, 17.2, END_T);
  const panel = (top: number, child: React.ReactNode) => (
    <div style={{ position: "absolute", left: 120, top, width: PW, height: PH, background: "linear-gradient(180deg,#0b0f1c,#070a13)", border: "2px solid #161c2c", borderRadius: 20, overflow: "hidden", boxSizing: "border-box" }}>{child}</div>
  );
  return (
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, #0b0f1c 0%, #04050a 70%)" }}>
      {ok && t < CARD_T && <div style={{ opacity: fade }}>
        <div style={{ position: "absolute", left: 120, width: 840, top: 330, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 58, lineHeight: 1.08, color: "#f4f6fb" }}>
          <div>O MOMENTO PERFEITO</div><div>NÃO EXISTE</div>
          <div style={{ width: 96, height: 6, background: BLUE, margin: "18px auto 0", borderRadius: 3, boxShadow: `0 0 12px ${BLUE}` }} />
        </div>
        {panel(520, <Waiting t={t} />)}
        {panel(1022, <Started t={t} />)}
      </div>}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#04050a" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
