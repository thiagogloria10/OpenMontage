import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Formato B (identidade Foco): filme quadrado no meio do vertical,
// tipografia animada palavra por palavra, destaque dourado, águia de marca d'água, cartão final da Foco.
const D = "corte_banca";
export const VIDEO_DUR = 22.88;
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
  { a: 0.0, b: 1.65, linhas: [{ tipo: "g", w: [{ t: "Você", at: 0.08 }, { t: "decide", at: 0.34, key: true }] }, { tipo: "p", w: [{ t: "E", at: 0.72 }, { t: "VOCÊ", at: 0.98 }] }, { tipo: "g", w: [{ t: "banca.", at: 1.26, key: true }] }] },
  { a: 1.72, b: 3.1, linhas: [{ tipo: "p", w: [{ t: "AS", at: 1.77 }, { t: "PESSOAS", at: 1.95 }, { t: "SÃO", at: 2.09 }] }, { tipo: "g", w: [{ t: "pouco", at: 2.21 }] }, { tipo: "g", w: [{ t: "compro-", at: 2.45 }] }, { tipo: "g", w: [{ t: "metidas.", at: 2.65 }] }] },
  { a: 3.14, b: 7.8, linhas: [{ tipo: "p", w: [{ t: "AS", at: 3.18 }, { t: "PESSOAS", at: 3.58 }, { t: "TÊM", at: 3.98 }] }, { tipo: "g", w: [{ t: "dificuldade", at: 4.4 }] }, { tipo: "p", w: [{ t: "MUITO", at: 5.38 }, { t: "GRANDE", at: 7.3 }] }] },
  { a: 7.82, b: 10.75, linhas: [{ tipo: "p", w: [{ t: "DE", at: 7.86 }] }, { tipo: "g", w: [{ t: "decidir", at: 8.3, key: true }] }, { tipo: "p", w: [{ t: "POR", at: 8.76 }, { t: "SI", at: 9.08 }, { t: "E", at: 9.26 }] }, { tipo: "p", w: [{ t: "ASSUMIR", at: 9.54 }, { t: "A", at: 9.82 }] }, { tipo: "g", w: [{ t: "responsa-", at: 9.94, key: true }] }, { tipo: "g", w: [{ t: "bilidade.", at: 10.2, key: true }] }] },
  { a: 10.8, b: 12.95, linhas: [{ tipo: "p", w: [{ t: "A", at: 10.86 }, { t: "MAIORIA", at: 11.22 }, { t: "DAS", at: 11.44 }] }, { tipo: "p", w: [{ t: "PESSOAS", at: 11.62 }, { t: "QUEREM", at: 11.98 }, { t: "QUE", at: 12.2 }] }, { tipo: "g", w: [{ t: "alguém", at: 12.28 }] }, { tipo: "g", w: [{ t: "decida,", at: 12.46, key: true }] }] },
  { a: 12.97, b: 15.75, linhas: [{ tipo: "p", w: [{ t: "PORQUE", at: 13.0 }, { t: "AÍ", at: 13.06 }, { t: "ELA", at: 13.32 }] }, { tipo: "p", w: [{ t: "PODE", at: 13.74 }, { t: "DIZER:", at: 13.98 }] }, { tipo: "g", w: [{ t: "eu", at: 14.42 }, { t: "não", at: 14.9 }, { t: "tenho", at: 15.08 }] }, { tipo: "g", w: [{ t: "culpa.", at: 15.2, key: true }] }] },
  { a: 15.8, b: 18.25, linhas: [{ tipo: "p", w: [{ t: "FOI", at: 15.84 }, { t: "MINHA", at: 15.96 }] }, { tipo: "g", w: [{ t: "mãe", at: 17.06, key: true }] }, { tipo: "p", w: [{ t: "QUE", at: 17.2 }, { t: "ME", at: 17.28 }, { t: "OBRIGOU", at: 17.42 }] }, { tipo: "p", w: [{ t: "A", at: 17.68 }, { t: "FAZER", at: 17.78 }, { t: "ISSO.", at: 17.88 }] }] },
  { a: 18.3, b: 19.88, linhas: [{ tipo: "p", w: [{ t: "EU", at: 18.34 }, { t: "QUERIA", at: 18.42 }, { t: "SER", at: 18.6 }] }, { tipo: "g", w: [{ t: "policial,", at: 18.76 }] }, { tipo: "p", w: [{ t: "MAS", at: 19.08 }, { t: "MINHA", at: 19.18 }, { t: "MÃE", at: 19.3 }] }, { tipo: "g", w: [{ t: "reclamou.", at: 19.42 }] }] },
  { a: 19.9, b: 21.4, linhas: [{ tipo: "p", w: [{ t: "ENTÃO", at: 19.94 }, { t: "A", at: 20.0 }, { t: "MÃE", at: 20.06 }] }, { tipo: "p", w: [{ t: "NÃO", at: 20.06 }, { t: "TEM", at: 20.2 }, { t: "QUE", at: 20.3 }] }, { tipo: "g", w: [{ t: "decidir", at: 20.42, key: true }] }, { tipo: "g", w: [{ t: "a", at: 20.7 }, { t: "tua", at: 20.78 }, { t: "vida.", at: 20.86 }] }] },
  { a: 21.44, b: 22.75, linhas: [{ tipo: "p", w: [{ t: "VOCÊ", at: 21.48 }, { t: "JÁ", at: 21.64 }, { t: "É", at: 21.66 }] }, { tipo: "g", w: [{ t: "adulto.", at: 21.8, key: true }] }] },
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

export const CorteBanca: React.FC = () => {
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
          {/* águia da Foco no canto superior direito da imagem */}
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", right: 22, top: BAND_Y + 18, width: 64, opacity: 0.6, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
        </>
      )}
      <Sequence from={Math.round(VIDEO_DUR * fps)}>
        <CartaoFoco />
      </Sequence>
    </AbsoluteFill>
  );
};
