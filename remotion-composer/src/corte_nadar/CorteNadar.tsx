import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Formato B (identidade Foco): filme quadrado no meio do vertical,
// tipografia animada palavra por palavra, destaque dourado, águia de marca d'água, cartão final da Foco.
const D = "corte_nadar";
export const VIDEO_DUR = 36.8;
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
  { a: 15.86, b: 18.9, y: 1080, lines: [
    { words: [{ t: "tomar", at: 7.58, f: "sans", size: P }, { t: "essa", at: 7.9, f: "sans", size: P }, { t: "decisão", at: 8.1, f: "sans", size: P }], dx: 60 },
    { words: [{ t: "por", at: 8.48, f: "sans", size: S }, { t: "você.", at: 8.72, f: "sans", size: S }], up: 14 },
  ] },
];

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace("SerifK", `url(${staticFile(`${D}/playfair-display-latin-700-italic.woff2`)})`, { weight: "700", style: "italic" }),
      new FontFace("InterK", `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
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

// ---- legenda v7: estilo de cinema. Linha pequena em caixa alta espaçada (sans) + linha grande em serifa itálica.
// Fica à esquerda, sobre a cabeça de quem escuta e o céu, nunca sobre quem fala. Cada palavra aparece quando é falada
// saindo do desfoque; palavras-chave em dourado.
type PW = { t: string; at: number; key?: boolean };
type Linha = { tipo: "p" | "g"; w: PW[] };
type Bloco = { a: number; b: number; linhas: Linha[]; x?: number; y?: number };
const BLOCOS: Bloco[] = [
  { a: 0.08, b: 1.05, x: 120, y: 70, linhas: [{ tipo: "p", w: [{ t: "VOU", at: 0.14 }, { t: "PROVAR", at: 0.3 }] }, { tipo: "g", w: [{ t: "pra", at: 0.66 }, { t: "você.", at: 0.84 , key: true }] }] },
  { a: 1.08, b: 2.95, x: 120, y: 70, linhas: [{ tipo: "p", w: [{ t: "QUER", at: 1.12 }, { t: "QUE", at: 1.22 }, { t: "EU", at: 1.36 }] }, { tipo: "g", w: [{ t: "prove", at: 1.52 }] }, { tipo: "g", w: [{ t: "pra", at: 1.64 }, { t: "você?", at: 1.84 }] }] },
  { a: 3.06, b: 4.15, x: 725, y: 70, linhas: [{ tipo: "g", w: [{ t: "Eu", at: 3.1 }] }, { tipo: "g", w: [{ t: "quero.", at: 3.56 , key: true }] }] },
  { a: 15.54, b: 16.38, x: 120, y: 60, linhas: [{ tipo: "p", w: [{ t: "QUER", at: 15.58 }] }, { tipo: "g", w: [{ t: "desistir?", at: 15.74 , key: true }] }] },
  { a: 16.4, b: 17.32, x: 120, y: 60, linhas: [{ tipo: "p", w: [{ t: "ESTÁ", at: 16.44 }] }, { tipo: "g", w: [{ t: "longe", at: 16.68 }] }, { tipo: "g", w: [{ t: "demais!", at: 16.9 }] }] },
  { a: 17.34, b: 19.0, x: 120, y: 60, linhas: [{ tipo: "p", w: [{ t: "QUER", at: 17.36 }] }, { tipo: "g", w: [{ t: "desistir?", at: 17.7 , key: true }] }] },
  { a: 20.06, b: 20.75, x: 600, y: 60, linhas: [{ tipo: "g", w: [{ t: "Não.", at: 20.1 , key: true }] }] },
  { a: 20.88, b: 22.9, x: 700, y: 60, linhas: [{ tipo: "p", w: [{ t: "COMO", at: 20.95 }] }, { tipo: "p", w: [{ t: "CONSEGUE", at: 21.23 }] }, { tipo: "g", w: [{ t: "fazer", at: 21.53 }] }, { tipo: "g", w: [{ t: "isso?", at: 21.81 }] }] },
  { a: 23.55, b: 24.55, x: 600, y: 60, linhas: [{ tipo: "p", w: [{ t: "TEMOS", at: 23.59 }, { t: "QUE", at: 23.83 }] }, { tipo: "g", w: [{ t: "voltar.", at: 23.95 , key: true }] }] },
  { a: 24.57, b: 25.92, x: 600, y: 60, linhas: [{ tipo: "p", w: [{ t: "NÃO,", at: 24.59 }, { t: "É", at: 24.99 }] }, { tipo: "g", w: [{ t: "tarde", at: 25.09 }] }, { tipo: "g", w: [{ t: "demais.", at: 25.25 }] }] },
  { a: 25.96, b: 27.2, x: 120, y: 60, linhas: [{ tipo: "p", w: [{ t: "ESTAMOS", at: 25.99 }, { t: "QUASE", at: 26.15 }] }, { tipo: "g", w: [{ t: "do", at: 26.43 }, { t: "outro", at: 26.57 , key: true }] }, { tipo: "g", w: [{ t: "lado.", at: 26.75 , key: true }] }] },
  { a: 27.38, b: 29.9, x: 120, y: 60, linhas: [{ tipo: "p", w: [{ t: "QUER", at: 27.43 }, { t: "SABER", at: 27.61 }] }, { tipo: "g", w: [{ t: "como", at: 27.83 }, { t: "eu", at: 28.05 }] }, { tipo: "g", w: [{ t: "consegui?", at: 28.31 }] }] },
  { a: 30.2, b: 32.25, x: 120, y: 60, linhas: [{ tipo: "p", w: [{ t: "FOI", at: 30.25 }, { t: "ASSIM", at: 30.47 }, { t: "QUE", at: 30.63 }] }, { tipo: "g", w: [{ t: "consegui.", at: 30.83 }] }] },
  { a: 32.36, b: 36.6, x: 640, y: 58, linhas: [{ tipo: "p", w: [{ t: "EU", at: 32.39 }, { t: "NUNCA", at: 32.59 }] }, { tipo: "p", w: [{ t: "GUARDEI", at: 32.81 }] }, { tipo: "g", w: [{ t: "energia", at: 33.13 , key: true }] }, { tipo: "p", w: [{ t: "PARA", at: 33.47 }, { t: "NADAR", at: 33.71 }] }, { tipo: "g", w: [{ t: "de", at: 34.01 }, { t: "volta.", at: 34.15 , key: true }] }] },
];
const LEG_X = 120, LEG_TOP = 70;
const SOMBRA = "0 3px 16px rgba(0,0,0,.55), 0 0 3px rgba(0,0,0,.45)";

const BlocoEl: React.FC<{ b: Bloco; t: number }> = ({ b, t }) => {
  if (t < b.a || t > b.b) return null;
  const out = r(t, b.b - 0.16, b.b);
  return (
    <div style={{ position: "absolute", left: b.x ?? LEG_X, top: b.y ?? LEG_TOP, opacity: 1 - out, filter: out > 0 ? `blur(${out * 6}px)` : undefined }}>
      {b.linhas.map((ln, li) => (
        <div key={li} style={{ display: "flex", alignItems: "baseline", gap: ln.tipo === "p" ? 14 : 18, marginTop: ln.tipo === "p" ? 8 : 0 }}>
          {ln.w.map((w, wi) => {
            const k = r(t, w.at - 0.04, w.at + 0.16);
            const e = 1 - Math.pow(1 - k, 3);
            const grande = ln.tipo === "g";
            const glow = w.key ? Math.exp(-Math.max(0, t - w.at - 0.1) * 2.2) * e : 0;
            return (
              <span key={wi} style={grande
                ? { fontFamily: "SerifK", fontStyle: "italic", fontWeight: 700, fontSize: 80, lineHeight: 1.02, letterSpacing: "-0.01em", color: w.key ? GOLD : "#fff",
                    opacity: e, filter: `blur(${(1 - e) * 8}px)`, transform: `translateY(${(1 - e) * 14}px)`, display: "inline-block",
                    textShadow: glow > 0 ? `${SOMBRA}, 0 0 ${Math.round(30 * glow)}px rgba(242,184,75,${0.8 * glow})` : SOMBRA }
                : { fontFamily: "InterK", fontWeight: 600, fontSize: 34, letterSpacing: "0.14em", color: "rgba(255,255,255,.92)",
                    opacity: e, filter: `blur(${(1 - e) * 6}px)`, display: "inline-block", textShadow: SOMBRA }}>{w.t}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
};


// Headline estática (desde o quadro 0) no preto acima da cena: uma fonte só (Montserrat 900),
// palavras-chave em dourado, centralizada no espaço livre entre a área segura de cima (y=220) e a cena (y=620).
const HEAD: { t: string; key?: boolean }[][] = [
  [{ t: "Isso" }, { t: "é" }, { t: "o" }, { t: "que" }, { t: "separa" }, { t: "quem" }],
  [{ t: "desiste", key: true }, { t: "de" }, { t: "quem" }, { t: "consegue!", key: true }],
];
const Headline: React.FC = () => (
  <div style={{ position: "absolute", left: 120, width: 840, top: 220, height: 400, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
    {HEAD.map((ln, li) => (
      <div key={li} style={{ display: "flex", gap: 15, justifyContent: "center" }}>
        {ln.map((w, wi) => (
          <span key={wi} style={{ fontFamily: "MontK", fontWeight: 900, fontSize: 58, lineHeight: 1.16, letterSpacing: "-0.03em", color: w.key ? GOLD : "#fff" }}>{w.t}</span>
        ))}
      </div>
    ))}
  </div>
);

export const CorteNadar: React.FC = () => {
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
          <Headline />
          <div style={{ position: "absolute", left: 0, top: BAND_Y, width: 1080, height: BAND_H, overflow: "hidden" }}>
            <OffthreadVideo src={staticFile(`${D}/faixa.mp4`)} muted style={{ width: 1080, height: BAND_H }} />
            {BLOCOS.map((b, i) => <BlocoEl key={i} b={b} t={t} />)}
            {/* vinheta leve */}
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.35) 100%)" }} />
          </div>
          {/* águia de marca d'água, canto superior esquerdo do quadrado */}
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", right: 22, top: BAND_Y + 18, width: 58, opacity: 0.8, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.5))" }} />
        </>
      )}
      <Sequence from={Math.round(VIDEO_DUR * fps)}>
        <CartaoFoco />
      </Sequence>
    </AbsoluteFill>
  );
};

