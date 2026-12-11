import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Formato B (identidade Foco): filme quadrado no meio do vertical,
// tipografia animada palavra por palavra, destaque dourado, águia de marca d'água, cartão final da Foco.
const D = "corte_inclina";
export const VIDEO_DUR = 15.0;
export const TOTAL = VIDEO_DUR + CARTAO_DUR;
const GOLD = "#e8b04b";
const BAND_Y = 675; // faixa 1080×570 (cena inteira, 1,9:1) de y=675 a 1245

const c = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const r = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], c);

// Legenda Foco: Montserrat 900 apertada, sombra escura deslocada + contorno fino; linha pequena em cima da grande;
// palavra de ênfase em pincel dourado que entra com um quique e um brilho dourado.
type Word = { t: string; at: number; f: "sans" | "pincel"; size: number; color?: string };
type Line = { words: Word[]; dx?: number; up?: number };
type Block = { a: number; b: number; y: number; lines: Line[] };

const S = 108, P = 52; // grande / pequena
const BLOCKS: Block[] = [
  { a: 0.05, b: 2.05, y: 1060, lines: [
    { words: [{ t: "Pra", at: 0.14, f: "sans", size: P }, { t: "que", at: 0.78, f: "sans", size: P }, { t: "lado", at: 0.98, f: "sans", size: P }], dx: -30 },
    { words: [{ t: "a", at: 1.3, f: "sans", size: S }, { t: "árvore", at: 1.42, f: "sans", size: S }, { t: "cai?", at: 1.76, f: "sans", size: S }], up: 16 },
  ] },
  { a: 2.4, b: 3.95, y: 1070, lines: [
    { words: [{ t: "ah...", at: 2.45, f: "sans", size: 74 }, { t: "pra", at: 2.66, f: "sans", size: P }, { t: "BAIXO", at: 3.3, f: "pincel", size: 104, color: GOLD }] },
  ] },
  { a: 4.95, b: 5.5, y: 1070, lines: [
    { words: [{ t: "ela", at: 5.02, f: "sans", size: 80 }, { t: "cai", at: 5.22, f: "pincel", size: 100, color: GOLD }] },
  ] },
  { a: 5.5, b: 7.35, y: 1080, lines: [
    { words: [{ t: "se", at: 6.26, f: "sans", size: P }, { t: "inclina", at: 6.54, f: "sans", size: P }], dx: -90 },
    { words: [{ t: "Pra", at: 5.54, f: "sans", size: S }, { t: "onde", at: 5.84, f: "sans", size: S }, { t: "ela", at: 6.02, f: "sans", size: S }], up: 16 },
  ] },
  { a: 7.75, b: 8.4, y: 1060, lines: [
    { words: [{ t: "CUIDADO", at: 7.8, f: "pincel", size: 128, color: GOLD }] },
  ] },
  { a: 8.4, b: 12.2, y: 1080, lines: [
    { words: [{ t: "se", at: 9.04, f: "sans", size: P }, { t: "inclina.", at: 9.28, f: "sans", size: P }], dx: 150 },
    { words: [{ t: "Pra", at: 8.44, f: "sans", size: S }, { t: "onde", at: 8.62, f: "sans", size: S }, { t: "você", at: 8.76, f: "sans", size: S }], up: 16 },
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

export const CorteInclina: React.FC = () => {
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
          <div style={{ position: "absolute", left: 0, top: BAND_Y, width: 1080, height: 570, overflow: "hidden" }}>
            <OffthreadVideo src={staticFile(`${D}/faixa.mp4`)} muted style={{ width: 1080, height: 570 }} />
            {/* vinheta leve */}
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.35) 100%)" }} />
          </div>
          {/* águia de marca d'água, canto superior esquerdo do quadrado */}
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 140, top: BAND_Y + 22, width: 56, opacity: 0.8, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.5))" }} />
          {BLOCKS.map((b, i) => {
            if (t < b.a - 0.02 || t > b.b) return null;
            const o = 1 - r(t, b.b - 0.08, b.b);
            return (
              <div key={i} style={{ position: "absolute", left: 60, width: 960, top: b.y, transform: "translateY(-50%)", opacity: o }}>
                {b.lines.map((ln, j) => (
                  <div key={j} style={{ display: "flex", justifyContent: "center", alignItems: "baseline", marginTop: -(ln.up ?? 0), transform: `translateX(${ln.dx ?? 0}px)` }}>
                    {ln.words.map((w, k) => <WordEl key={k} w={w} t={t} />)}
                  </div>
                ))}
              </div>
            );
          })}
        </>
      )}
      <Sequence from={Math.round(VIDEO_DUR * fps)}>
        <CartaoFoco />
      </Sequence>
    </AbsoluteFill>
  );
};
