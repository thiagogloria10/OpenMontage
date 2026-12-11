import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Formato B (identidade Foco): filme quadrado no meio do vertical,
// tipografia animada palavra por palavra, destaque dourado, águia de marca d'água, cartão final da Foco.
const D = "corte_decidir";
export const VIDEO_DUR = 11.967;
export const TOTAL = VIDEO_DUR + CARTAO_DUR;
const GOLD = "#e8b04b";
const BAND_Y = 620; // faixa 1080×606 (cena mais alta, laterais aparadas) de y=620 a 1226
const BAND_H = 606;
const FG_N = 316; // quadros com as pessoas recortadas (fg/0000.png...)

const c = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const r = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], c);

// Legenda Foco: Montserrat 900 apertada, sombra escura deslocada + contorno fino; linha pequena em cima da grande;
// palavra de ênfase em pincel dourado que entra com um quique e um brilho dourado.
type Word = { t: string; at: number; f: "sans" | "pincel"; size: number; color?: string };
type Line = { words: Word[]; dx?: number; up?: number };
type Block = { a: number; b: number; y: number; lines: Line[] };

const S = 96, P = 48; // grande / pequena
const BLOCKS: Block[] = [
  { a: 0.3, b: 2.24, y: 1075, lines: [
    { words: [{ t: "Tem", at: 0.36, f: "sans", size: P }, { t: "uma", at: 0.9, f: "sans", size: P }, { t: "hora", at: 1.22, f: "sans", size: P }, { t: "em", at: 1.42, f: "sans", size: P }, { t: "que", at: 1.62, f: "sans", size: P }], dx: -40 },
    { words: [{ t: "você", at: 1.74, f: "sans", size: S }, { t: "precisa", at: 2.04, f: "sans", size: S }], up: 14 },
  ] },
  { a: 2.24, b: 2.74, y: 1075, lines: [
    { words: [{ t: "DECIDIR", at: 2.28, f: "pincel", size: 120, color: GOLD }] },
  ] },
  { a: 2.74, b: 4.7, y: 1080, lines: [
    { words: [{ t: "quem", at: 2.76, f: "sans", size: P }, { t: "você", at: 2.96, f: "sans", size: P }], dx: -70 },
    { words: [{ t: "quer", at: 3.18, f: "sans", size: S }, { t: "ser.", at: 3.38, f: "sans", size: S }], up: 14 },
  ] },
  { a: 6.8, b: 7.56, y: 1070, lines: [
    { words: [{ t: "Não", at: 6.84, f: "sans", size: P }, { t: "deixe", at: 7.0, f: "sans", size: P }], dx: -60 },
    { words: [{ t: "NINGUÉM", at: 7.36, f: "pincel", size: 112, color: GOLD }], up: 4 },
  ] },
  { a: 7.56, b: 10.6, y: 1080, lines: [
    { words: [{ t: "tomar", at: 7.58, f: "sans", size: P }, { t: "essa", at: 7.9, f: "sans", size: P }, { t: "decisão", at: 8.1, f: "sans", size: P }], dx: 60 },
    { words: [{ t: "por", at: 8.48, f: "sans", size: S }, { t: "você.", at: 8.72, f: "sans", size: S }], up: 14 },
  ] },
];

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace("MontK", `url(${staticFile(`${D}/montserrat-latin-900-normal.woff2`)})`, { weight: "900" }),
      new FontFace("PincelK", `url(${staticFile(`${D}/permanent-marker-latin-400-normal.woff2`)})`, { weight: "400" }),
      new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
      new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h]);
};

const FONT: Record<Word["f"], React.CSSProperties> = {
  sans: { fontFamily: "MontK", fontWeight: 900, letterSpacing: "-0.055em" },
  pincel: { fontFamily: "PincelK", fontWeight: 400, letterSpacing: "0.02em" },
};
const hard = (s: number) => {
  const d = Math.max(3, Math.round(s * 0.05));
  return `${d}px ${d}px 0 #120b02, 0 0 2px rgba(0,0,0,.9), 0 0 ${d * 3}px rgba(0,0,0,.4)`;
};

const WordEl: React.FC<{ w: Word; t: number }> = ({ w, t }) => {
  const box: React.CSSProperties = { fontSize: w.size, display: "inline-block", position: "relative", padding: "0 0.05em 0.14em", margin: "0 0.1em", lineHeight: 1.05 };
  if (t < w.at - 0.02) return <span style={{ ...box, ...FONT[w.f], visibility: "hidden" }}>{w.t}</span>;
  const k = r(t, w.at - 0.02, w.at + 0.14);
  const ease = 1 - Math.pow(1 - k, 3);
  const pin = w.f === "pincel";
  // pincel: entra grande, dá um quique e acende com um brilho dourado que apaga devagar
  const q = t - w.at;
  const bounce = pin ? 1 + 0.12 * Math.sin(Math.max(0, q - 0.1) * 18) * Math.exp(-Math.max(0, q - 0.1) * 7) : 1;
  const glow = pin ? Math.exp(-Math.max(0, q - 0.05) * 3.2) : 0;
  const move = pin ? `scale(${(1.3 - 0.3 * ease) * bounce}) rotate(-4deg)` : `translateY(${(1 - ease) * 0.3}em) scale(${0.92 + 0.08 * ease})`;
  return (
    <span style={box}>
      <span style={{ ...FONT[w.f], fontSize: w.size, color: w.color ?? "#fff", textShadow: pin ? `${hard(w.size)}, 0 0 ${Math.round(w.size * 0.35 * glow)}px rgba(255,200,90,${0.9 * glow})` : hard(w.size), display: "inline-block", opacity: Math.min(1, k * 1.5), transform: move, filter: pin ? undefined : `blur(${(1 - ease) * 4}px)` }}>{w.t}</span>
    </span>
  );
};

// ---- legenda v5: grande, dentro da imagem e ATRÁS das pessoas (as pessoas recortadas ficam por cima do texto).
// Uma ou duas palavras por vez, no alto da cena, entre as cabeças; palavras-chave em dourado com brilho.
type G = { t: string; a: number; b: number; key?: boolean };
const GRUPOS: G[] = [
  { t: "Tem uma", a: 0.3, b: 1.2 }, { t: "hora", a: 1.2, b: 1.42 }, { t: "em que", a: 1.42, b: 1.74 }, { t: "você", a: 1.74, b: 2.04 },
  { t: "precisa", a: 2.04, b: 2.28 }, { t: "decidir", a: 2.28, b: 2.76, key: true }, { t: "quem você", a: 2.76, b: 3.18 }, { t: "quer ser.", a: 3.18, b: 6.6 },
  { t: "Não deixe", a: 6.8, b: 7.36 }, { t: "ninguém", a: 7.36, b: 7.58, key: true }, { t: "tomar essa", a: 7.58, b: 8.1 }, { t: "decisão", a: 8.1, b: 8.48 },
  { t: "por você.", a: 8.48, b: 10.4, key: true },
];
const LEG_CX = 362, LEG_W = 470, LEG_TOP = 100; // coordenadas dentro da faixa
const SOMBRA = "0 4px 18px rgba(0,0,0,.45), 0 0 4px rgba(0,0,0,.35)";

const GrupoEl: React.FC<{ g: G; t: number }> = ({ g, t }) => {
  if (t < g.a - 0.02 || t > g.b) return null;
  const size = Math.min(170, LEG_W / (g.t.length * 0.64));
  const k = r(t, g.a - 0.02, g.a + 0.12);
  const e = 1 - Math.pow(1 - k, 3);
  const out = r(t, g.b - 0.12, g.b);
  const ultimo = g.b - g.a > 1; // grupos que ficam parados mais tempo somem devagar
  const op = e * (ultimo ? 1 - out : 1);
  const glow = g.key ? Math.exp(-Math.max(0, t - g.a - 0.08) * 2.2) * e : 0;
  return (
    <div style={{ position: "absolute", left: LEG_CX - 540, width: 1080, top: LEG_TOP, textAlign: "center", opacity: op,
      transform: `translateY(${(1 - e) * 18}px) scale(${0.86 + 0.14 * e})`, transformOrigin: `540px ${size * 0.6}px` }}>
      <span style={{ fontFamily: "MontK", fontWeight: 900, fontSize: size, lineHeight: 1, letterSpacing: "-0.035em", whiteSpace: "nowrap",
        color: g.key ? GOLD : "#fff", textShadow: glow > 0 ? `${SOMBRA}, 0 0 ${Math.round(40 * glow)}px rgba(242,184,75,${0.85 * glow})` : SOMBRA }}>{g.t}</span>
    </div>
  );
};

export const CorteDecidir: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const inVideo = t < VIDEO_DUR;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      {inVideo && (
        <>
          <div style={{ position: "absolute", left: 0, top: BAND_Y, width: 1080, height: BAND_H, overflow: "hidden" }}>
            <OffthreadVideo src={staticFile(`${D}/faixa.mp4`)} muted style={{ width: 1080, height: BAND_H }} />
            {GRUPOS.map((g, i) => <GrupoEl key={i} g={g} t={t} />)}
            {frame < FG_N && <Img src={staticFile(`${D}/fg/${String(frame).padStart(4, "0")}.png`)} style={{ position: "absolute", left: 0, top: 0, width: 1080, height: BAND_H }} />}
            {/* vinheta leve */}
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.35) 100%)" }} />
          </div>
          {/* águia de marca d'água, canto superior esquerdo do quadrado */}
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 515, top: BAND_Y - 78, width: 50, opacity: 0.8, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.5))" }} />
        </>
      )}
      <Sequence from={Math.round(VIDEO_DUR * fps)}>
        <CartaoFoco />
      </Sequence>
    </AbsoluteFill>
  );
};
