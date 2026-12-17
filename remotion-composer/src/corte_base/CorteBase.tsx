import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CartaoFoco } from "../cartao_foco/CartaoFoco";

// Formato "Cena de cinema": cena numa faixa 1080×606 no meio do vertical, headline fixa no preto acima,
// legenda de cinema dentro da imagem (linha pequena em caixa alta + linha grande em serifa itálica, chaves em dourado),
// fora do rosto de quem fala; marca d'água no canto superior direito; cartão final da Foco.
const GOLD = "#e8b04b";
const BAND_Y = 620;
const BAND_H = 606;
const SOMBRA = "0 3px 16px rgba(0,0,0,.6), 0 0 3px rgba(0,0,0,.5)";
const c = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const r = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], c);

export type PW = { t: string; at: number; key?: boolean };
export type Linha = { tipo: "p" | "g"; w: PW[] };
export type Bloco = { a: number; b: number; linhas: Linha[]; x: number; y: number };
export type Props = {
  D: string; dur: number; off: number; blocos: Bloco[];
  head: { t: string; key?: boolean }[][]; headSize: number; marca: "escrita" | "logo";
  g?: number; p?: number;
  faixa?: string; audio?: string;
  simples?: boolean; // legenda simples: uma fonte só, centralizada embaixo da imagem
  headFrom?: number; // se definido, a frase de cima só aparece a partir desse segundo (mensagem final)
  leitura?: boolean; // v2: bloco inteiro de uma vez, letra maior, fundo escuro suave atrás (mais fácil de ler)
};

const useFonts = (D: string) => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace("SerifK", `url(${staticFile(`${D}/playfair-display-latin-700-italic.woff2`)})`, { weight: "700", style: "italic" }),
      new FontFace("InterK", `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace("MontK", `url(${staticFile(`${D}/montserrat-latin-900-normal.woff2`)})`, { weight: "900" }),
      new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h, D]);
};

const BlocoEl: React.FC<{ b: Bloco; t: number; g: number; p: number; leitura?: boolean; simples?: boolean }> = ({ b, t, g, p, leitura, simples }) => {
  if (t < b.a || t > b.b) return null;
  if (simples) {
    const e = r(t, b.a, b.a + 0.08) * (1 - r(t, b.b - 0.08, b.b));
    const ws = b.linhas.flatMap((ln) => ln.w);
    return (
      <div style={{ position: "absolute", left: 120, width: 840, bottom: 36, textAlign: "center", opacity: e,
        fontFamily: "MontK", fontWeight: 900, fontSize: 46, lineHeight: 1.18, letterSpacing: "-0.01em", color: "#fff",
        textShadow: "0 3px 12px rgba(0,0,0,.9), 0 0 4px rgba(0,0,0,.9), 2px 2px 0 rgba(0,0,0,.6)" }}>
        {ws.map((w, i) => <span key={i} style={{ color: w.key ? GOLD : "#fff" }}>{w.t}{i < ws.length - 1 ? " " : ""}</span>)}
      </div>
    );
  }
  const out = r(t, b.b - (leitura ? 0.1 : 0.16), b.b);
  if (leitura) {
    const e = 1 - Math.pow(1 - r(t, b.a, b.a + 0.14), 3);
    return (
      <div style={{ position: "absolute", left: b.x - 40, top: b.y - 30, padding: "30px 40px", opacity: e * (1 - out),
        background: "radial-gradient(ellipse at center, rgba(0,0,0,.5) 0%, rgba(0,0,0,.32) 45%, rgba(0,0,0,0) 72%)",
        transform: `translateY(${(1 - e) * 10}px)` }}>
        {b.linhas.map((ln, li) => (
          <div key={li} style={{ display: "flex", alignItems: "baseline", gap: ln.tipo === "p" ? 14 : 18, marginTop: ln.tipo === "p" ? 6 : 0, whiteSpace: "nowrap" }}>
            {ln.w.map((w, wi) => (
              <span key={wi} style={ln.tipo === "g"
                ? { fontFamily: "SerifK", fontStyle: "italic", fontWeight: 700, fontSize: g, lineHeight: 1.05, color: w.key ? GOLD : "#fff", textShadow: "0 3px 14px rgba(0,0,0,.85), 0 0 4px rgba(0,0,0,.8)" }
                : { fontFamily: "InterK", fontWeight: 600, fontSize: p, letterSpacing: "0.05em", color: "#fff", textShadow: "0 2px 10px rgba(0,0,0,.85), 0 0 3px rgba(0,0,0,.8)" }}>{w.t}</span>
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div style={{ position: "absolute", left: b.x, top: b.y, opacity: 1 - out, filter: out > 0 ? `blur(${out * 6}px)` : undefined }}>
      {b.linhas.map((ln, li) => (
        <div key={li} style={{ display: "flex", alignItems: "baseline", gap: ln.tipo === "p" ? 12 : 16, marginTop: ln.tipo === "p" ? 8 : 0, whiteSpace: "nowrap" }}>
          {ln.w.map((w, wi) => {
            const k = r(t, w.at - 0.04, w.at + 0.16);
            const e = 1 - Math.pow(1 - k, 3);
            const glow = w.key ? Math.exp(-Math.max(0, t - w.at - 0.1) * 2.2) * e : 0;
            return (
              <span key={wi} style={ln.tipo === "g"
                ? { fontFamily: "SerifK", fontStyle: "italic", fontWeight: 700, fontSize: g, lineHeight: 1.02, letterSpacing: "-0.01em", color: w.key ? GOLD : "#fff",
                    opacity: e, filter: `blur(${(1 - e) * 8}px)`, transform: `translateY(${(1 - e) * 14}px)`, display: "inline-block",
                    textShadow: glow > 0 ? `${SOMBRA}, 0 0 ${Math.round(30 * glow)}px rgba(242,184,75,${0.8 * glow})` : SOMBRA }
                : { fontFamily: "InterK", fontWeight: 600, fontSize: p, letterSpacing: "0.14em", color: "rgba(255,255,255,.94)",
                    opacity: e, filter: `blur(${(1 - e) * 6}px)`, display: "inline-block", textShadow: SOMBRA }}>{w.t}</span>
            );
          })}
        </div>
      ))}
    </div>
  );
};

const Headline: React.FC<{ head: Props["head"]; size: number; op?: number }> = ({ head, size, op = 1 }) => (
  <div style={{ position: "absolute", left: 120, width: 840, top: 220, height: 400, opacity: op, transform: `translateY(${(1 - op) * 16}px)`, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
    {head.map((ln, li) => (
      <div key={li} style={{ display: "flex", gap: Math.round(size * 0.26), justifyContent: "center", whiteSpace: "nowrap" }}>
        {ln.map((w, wi) => (
          <span key={wi} style={{ fontFamily: "MontK", fontWeight: 900, fontSize: size, lineHeight: 1.16, letterSpacing: "-0.03em", color: w.key ? GOLD : "#fff" }}>{w.t}</span>
        ))}
      </div>
    ))}
  </div>
);

export const CorteBase: React.FC<Props> = ({ D, dur, off, blocos, head, headSize, marca, g = 66, p = 30, faixa = "faixa.mp4", audio = "audio.wav", leitura, headFrom, simples }) => {
  useFonts(D);
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const ts = t + off; // tempo no trecho bruto (os blocos usam esse tempo)
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile(`${D}/${audio}`)} />
      {t < dur && (
        <>
          {(headFrom === undefined || t >= headFrom) && <Headline head={head} size={headSize} op={headFrom === undefined ? 1 : 1 - Math.pow(1 - r(t, headFrom, headFrom + 0.5), 3)} />}
          <div style={{ position: "absolute", left: 0, top: BAND_Y, width: 1080, height: BAND_H, overflow: "hidden" }}>
            <OffthreadVideo src={staticFile(`${D}/${faixa}`)} muted style={{ width: 1080, height: BAND_H }} />
            <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 55%, rgba(0,0,0,.35) 100%)" }} />
            {simples && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 220, background: "linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,.5))" }} />}
            {blocos.map((b, i) => <BlocoEl key={i} b={b} t={ts} g={g} p={p} leitura={leitura} simples={simples} />)}
          </div>
          {marca === "logo" ? (
            <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", right: 22, top: BAND_Y + 18, width: 58, opacity: 0.8, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.5))" }} />
          ) : (
            <svg width={300} height={64} viewBox="0 0 300 64" style={{ position: "absolute", right: 14, top: BAND_Y + 10, overflow: "visible", filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }}>
              <path id={`arco_${D}`} d="M 12 54 Q 150 22 288 54" fill="none" />
              <text style={{ fontFamily: "Barlow Condensed", fontWeight: 700, fontSize: 30, letterSpacing: "-0.05em", wordSpacing: "0.12em" }} fill="rgba(255,255,255,.5)">
                <textPath href={`#arco_${D}`} startOffset="50%" textAnchor="middle">FOCO NO ESSENCIAL</textPath>
              </text>
            </svg>
          )}
        </>
      )}
      <Sequence from={Math.round(dur * fps)}>
        <CartaoFoco />
      </Sequence>
    </AbsoluteFill>
  );
};
