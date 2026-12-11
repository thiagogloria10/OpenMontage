import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Formato B (identidade Foco): filme quadrado no meio do vertical,
// tipografia animada palavra por palavra, destaque dourado, águia de marca d'água, cartão final da Foco.
const D = "corte_elogio";
export const VIDEO_DUR = 18.6;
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
type Bloco = { a: number; b: number; linhas: Linha[]; x?: number };
const BLOCOS: Bloco[] = [
  { a: 0.0, b: 1.62, linhas: [{ tipo: "p", w: [{ t: "QUEM", at: 0.1 }, { t: "DEPENDE", at: 0.28 }, { t: "DE", at: 0.6 }] }, { tipo: "g", w: [{ t: "elogio", at: 0.72, key: true }] }, { tipo: "p", w: [{ t: "PRA", at: 1.04 }, { t: "VENCER,", at: 1.2 }] }] },
  { a: 1.68, b: 3.05, linhas: [{ tipo: "p", w: [{ t: "QUEM", at: 1.72 }, { t: "DEPENDE", at: 1.86 }, { t: "DE", at: 2.18 }] }, { tipo: "g", w: [{ t: "apoio", at: 2.38, key: true }] }, { tipo: "p", w: [{ t: "PRA", at: 2.6 }, { t: "VENCER,", at: 2.74 }] }] },
  { a: 3.08, b: 4.7, linhas: [{ tipo: "g", w: [{ t: "não", at: 3.12 }, { t: "vai", at: 3.28 }] }, { tipo: "g", w: [{ t: "vencer.", at: 3.48, key: true }] }] },
  { a: 4.8, b: 6.9, linhas: [{ tipo: "p", w: [{ t: "PORQUE", at: 4.84 }, { t: "QUEM", at: 5.1 }, { t: "TÁ", at: 5.3 }] }, { tipo: "p", w: [{ t: "PASSANDO", at: 5.46 }, { t: "POR", at: 5.72 }, { t: "UM", at: 5.86 }] }, { tipo: "g", w: [{ t: "processo", at: 6.0 }] }, { tipo: "g", w: [{ t: "difícil,", at: 6.28, key: true }] }] },
  { a: 6.95, b: 9.1, linhas: [{ tipo: "p", w: [{ t: "QUEM", at: 7.02 }, { t: "TÁ", at: 7.1 }, { t: "PASSANDO", at: 7.22 }] }, { tipo: "p", w: [{ t: "PELAS", at: 7.54 }] }, { tipo: "g", w: [{ t: "provações,", at: 7.82, key: true }] }] },
  { a: 9.2, b: 10.95, linhas: [{ tipo: "p", w: [{ t: "TÁ", at: 9.3 }, { t: "FAZENDO", at: 9.38 }, { t: "UMA", at: 9.58 }] }, { tipo: "p", w: [{ t: "COISA", at: 9.78 }] }, { tipo: "g", w: [{ t: "antinatural.", at: 10.02, key: true }] }] },
  { a: 11.05, b: 12.2, linhas: [{ tipo: "p", w: [{ t: "ENTÃO", at: 11.12 }, { t: "NÃO", at: 11.18 }, { t: "VAI", at: 11.28 }, { t: "TER", at: 11.4 }] }, { tipo: "g", w: [{ t: "ninguém", at: 11.5 }] }, { tipo: "g", w: [{ t: "acompanhando,", at: 11.64 }] }] },
  { a: 12.25, b: 13.8, linhas: [{ tipo: "p", w: [{ t: "NÃO", at: 12.3 }, { t: "VAI", at: 12.32 }, { t: "TER", at: 12.44 }] }, { tipo: "g", w: [{ t: "ninguém", at: 12.58, key: true }] }, { tipo: "p", w: [{ t: "QUE", at: 12.76 }, { t: "ENTENDE", at: 12.98 }] }, { tipo: "p", w: [{ t: "AQUILO.", at: 13.14 }] }] },
  { a: 13.85, b: 15.95, linhas: [{ tipo: "p", w: [{ t: "SÓ", at: 13.9 }] }, { tipo: "g", w: [{ t: "você", at: 14.08, key: true }] }, { tipo: "p", w: [{ t: "ENTENDE", at: 14.36 }] }, { tipo: "g", w: [{ t: "seu", at: 14.58 }, { t: "sonho.", at: 14.78, key: true }] }] },
  { a: 16.0, b: 18.45, linhas: [{ tipo: "p", w: [{ t: "E", at: 16.06 }, { t: "AÍ", at: 16.16 }, { t: "VOCÊ", at: 16.24 }] }, { tipo: "p", w: [{ t: "TEM", at: 16.44 }, { t: "QUE", at: 16.54 }, { t: "ESTAR", at: 16.58 }] }, { tipo: "g", w: [{ t: "disposto", at: 16.7 }] }, { tipo: "g", w: [{ t: "a", at: 17.12 }, { t: "suportar", at: 17.32, key: true }] }, { tipo: "p", w: [{ t: "MESMO", at: 17.74 }, { t: "SEM", at: 17.92 }, { t: "ISSO.", at: 18.1 }] }] },
];
const LEG_X = 120, LEG_TOP = 70;
const SOMBRA = "0 3px 16px rgba(0,0,0,.55), 0 0 3px rgba(0,0,0,.45)";

const BlocoEl: React.FC<{ b: Bloco; t: number }> = ({ b, t }) => {
  if (t < b.a || t > b.b) return null;
  const out = r(t, b.b - 0.16, b.b);
  return (
    <div style={{ position: "absolute", left: b.x ?? LEG_X, top: LEG_TOP, opacity: 1 - out, filter: out > 0 ? `blur(${out * 6}px)` : undefined }}>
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

export const CorteElogio: React.FC = () => {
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
            {BLOCOS.map((b, i) => <BlocoEl key={i} b={b} t={t} />)}
            {/* vinheta leve */}
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.35) 100%)" }} />
          </div>
          {/* águia de marca d'água, canto superior esquerdo do quadrado */}
          <svg width={300} height={64} viewBox="0 0 300 64" style={{ position: "absolute", right: 14, top: BAND_Y + 10, overflow: "visible", filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }}>
            <path id="arcoMarca" d="M 12 54 Q 150 22 288 54" fill="none" />
            <text style={{ fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 30, letterSpacing: "-0.05em", wordSpacing: "0.12em" }} fill="rgba(255,255,255,.5)">
              <textPath href="#arcoMarca" startOffset="50%" textAnchor="middle">FOCO NO ESSENCIAL</textPath>
            </text>
          </svg>
        </>
      )}
      <Sequence from={Math.round(VIDEO_DUR * fps)}>
        <CartaoFoco soLogo />
      </Sequence>
    </AbsoluteFill>
  );
};
