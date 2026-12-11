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

// ---- legenda v4: dentro da imagem, no espaço vazio de céu/coqueiro no alto à esquerda (entre a cabeça do menino e a do homem).
// A frase entra inteira, apagada; cada palavra acende em branco quando é falada; a palavra-chave acende em dourado.
type PW = { t: string; at: number; key?: boolean; br?: boolean };
type Frase = { a: number; b: number; words: PW[] };
const FRASES: Frase[] = [
  { a: 0.2, b: 2.2, words: [{ t: "Tem", at: 0.36 }, { t: "uma", at: 0.9 }, { t: "hora", at: 1.22 }, { t: "em", at: 1.42 }, { t: "que", at: 1.62, br: true }, { t: "você", at: 1.74 }, { t: "precisa", at: 2.04 }] },
  { a: 2.2, b: 6.5, words: [{ t: "decidir", at: 2.28, key: true }, { t: "quem", at: 2.76 }, { t: "você", at: 2.96, br: true }, { t: "quer", at: 3.18 }, { t: "ser.", at: 3.38 }] },
  { a: 6.7, b: 7.54, words: [{ t: "Não", at: 6.84 }, { t: "deixe", at: 7.0 }, { t: "ninguém", at: 7.36, key: true }] },
  { a: 7.5, b: 10.4, words: [{ t: "tomar", at: 7.58 }, { t: "essa", at: 7.9 }, { t: "decisão", at: 8.1 }, { t: "por", at: 8.48, key: true, br: true }, { t: "você.", at: 8.72, key: true }] },
];
const LEG_X = 120, LEG_W = 500, LEG_TOP = BAND_Y + 14;
const SOMBRA = "0 2px 10px rgba(0,0,0,.6), 0 0 3px rgba(0,0,0,.55)";

const FraseEl: React.FC<{ f: Frase; t: number }> = ({ f, t }) => {
  if (t < f.a || t > f.b) return null;
  const inn = r(t, f.a, f.a + 0.18);
  const out = r(t, f.b - 0.15, f.b);
  return (
    <div style={{ position: "absolute", left: LEG_X, width: LEG_W, top: LEG_TOP, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "baseline", columnGap: 13, rowGap: 0,
      opacity: inn * (1 - out), transform: `translateY(${(1 - inn) * 10 - out * 6}px)` }}>
      {f.words.map((w, i) => {
        const k = r(t, w.at - 0.03, w.at + 0.12);
        const e = 1 - Math.pow(1 - k, 3);
        const cor = w.key ? `rgb(${Math.round(255 + (232 - 255) * e)},${Math.round(255 + (176 - 255) * e)},${Math.round(255 + (75 - 255) * e)})` : "#fff";
        const glow = w.key ? Math.exp(-Math.max(0, t - w.at - 0.1) * 2.5) * e : 0;
        return (
          <React.Fragment key={i}>
          {w.br && <div style={{ flexBasis: "100%", height: 0 }} />}
          <span style={{ fontFamily: "MontK", fontWeight: 900, fontSize: w.key ? 52 : 46, lineHeight: 1.08, letterSpacing: "-0.03em", color: cor, opacity: 0.42 + 0.58 * e,
            display: "inline-block", transform: `translateY(${-4 * e * (1 - k * 0.6)}px) scale(${w.key ? 0.92 + 0.08 * e : 1})`,
            textShadow: glow > 0 ? `${SOMBRA}, 0 0 ${Math.round(22 * glow)}px rgba(242,184,75,${0.8 * glow})` : SOMBRA }}>{w.t}</span>
          </React.Fragment>
        );
      })}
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
            {/* vinheta leve */}
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.35) 100%)" }} />
          </div>
          {/* águia de marca d'água, canto superior esquerdo do quadrado */}
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 515, top: BAND_Y - 78, width: 50, opacity: 0.8, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.5))" }} />
          {FRASES.map((f, i) => <FraseEl key={i} f={f} t={t} />)}
        </>
      )}
      <Sequence from={Math.round(VIDEO_DUR * fps)}>
        <CartaoFoco />
      </Sequence>
    </AbsoluteFill>
  );
};
