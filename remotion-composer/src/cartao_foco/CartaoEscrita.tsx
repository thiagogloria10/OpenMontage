import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Encerramento dinâmico só com a escrita "FOCO no ESSENCIAL" (sem águia, sem @).
// FOCO entra do desfoque com as letras se juntando e assenta com um tranco; "no" dourado em itálico;
// ESSENCIAL sobe letra por letra; linha dourada se desenha e um brilho passa pelas letras.
export const ESCRITA_DUR = 2.6;
const D = "cartao_foco";
const GOLD = "#e8b04b";
const c = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const r = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], c);
const eo = (x: number) => 1 - Math.pow(1 - x, 3);
const eback = (x: number) => { const k = 1.7; return 1 + (k + 1) * Math.pow(x - 1, 3) + k * Math.pow(x - 1, 2); };

export const CartaoEscrita: React.FC<{ fundo?: string }> = ({ fundo = "#050505" }) => {
  const [h] = useState(() => delayRender("fontes-escrita"));
  useEffect(() => {
    const fs = [
      new FontFace("BarlowE", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
      new FontFace("SerifE", `url(${staticFile(`${D}/playfair-display-latin-700-italic.woff2`)})`, { weight: "700", style: "italic" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h]);
  const t = useCurrentFrame() / useVideoConfig().fps;

  // FOCO
  const fk = eo(r(t, 0.0, 0.38));
  const shake = t > 0.36 && t < 0.62 ? Math.sin((t - 0.36) * 70) * 7 * Math.exp(-(t - 0.36) * 14) : 0;
  // no
  const nk = eback(r(t, 0.34, 0.62));
  // ESSENCIAL letra por letra
  const ESS = "ESSENCIAL".split("");
  // linha e brilho
  const line = eo(r(t, 0.95, 1.4));
  const sweep = r(t, 1.15, 1.85); // 0 → 1 da esquerda para a direita
  const push = 1 + 0.05 * r(t, 0, ESCRITA_DUR);
  const out = r(t, ESCRITA_DUR - 0.25, ESCRITA_DUR);
  const glowAt = (pos: number) => Math.exp(-Math.pow((sweep * 1.4 - 0.2 - pos) / 0.09, 2)) * (sweep > 0 && sweep < 1 ? 1 : 0);
  const shadow = "0 4px 22px rgba(0,0,0,.6)";
  const lit = (g: number) => (g > 0.01 ? `${shadow}, 0 0 ${Math.round(34 * g)}px rgba(242,184,75,${0.9 * g})` : shadow);

  return (
    <AbsoluteFill style={{ background: fundo, justifyContent: "center", alignItems: "center" }}>
      {/* brilho dourado de fundo que respira */}
      <div style={{ position: "absolute", width: 1100, height: 1100, borderRadius: "50%", left: "50%", top: "50%", transform: "translate(-50%,-50%)",
        background: `radial-gradient(circle, rgba(232,176,75,${0.16 * Math.sin(Math.PI * r(t, 0.3, 2.2))}) 0%, rgba(232,176,75,0) 62%)` }} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", transform: `translate(${shake}px, ${-20 + shake * 0.4}px) scale(${push})`, opacity: 1 - out, filter: out > 0 ? `blur(${out * 10}px)` : undefined }}>
        <div style={{ fontFamily: "BarlowE", fontWeight: 700, fontSize: 210, lineHeight: 0.92, color: "#f4f1ea",
          letterSpacing: `${0.45 - 0.43 * fk}em`, marginRight: `${-(0.45 - 0.43 * fk)}em`, opacity: Math.min(1, fk * 1.6),
          transform: `scale(${1.7 - 0.7 * fk})`, filter: `blur(${(1 - fk) * 14}px)`, textShadow: lit(glowAt(0.1)) }}>FOCO</div>
        <div style={{ fontFamily: "SerifE", fontStyle: "italic", fontWeight: 700, fontSize: 104, lineHeight: 1, color: GOLD, margin: "6px 0 2px",
          opacity: r(t, 0.34, 0.5), transform: `translateY(${(1 - nk) * 40}px) scale(${0.6 + 0.4 * nk}) rotate(${(1 - nk) * -10}deg)`,
          textShadow: lit(Math.max(glowAt(0.3), 0.7 * Math.exp(-Math.max(0, t - 0.5) * 4) * (t > 0.4 ? 1 : 0))) }}>no</div>
        <div style={{ display: "flex", overflow: "hidden", padding: "0 10px 6px" }}>
          {ESS.map((ch, i) => {
            const a = 0.5 + i * 0.045;
            const k = eback(r(t, a, a + 0.28));
            return (
              <span key={i} style={{ fontFamily: "BarlowE", fontWeight: 700, fontSize: 160, lineHeight: 1, color: "#f4f1ea", letterSpacing: "0.02em", display: "inline-block",
                opacity: r(t, a, a + 0.08), transform: `translateY(${(1 - k) * 110}%)`, textShadow: lit(glowAt(0.45 + (i / (ESS.length - 1)) * 0.55)) }}>{ch}</span>
            );
          })}
        </div>
        <div style={{ marginTop: 22, height: 4, width: 600 * line, background: `linear-gradient(90deg, rgba(232,176,75,0), ${GOLD} 18%, ${GOLD} 82%, rgba(232,176,75,0))`, borderRadius: 2 }} />
      </div>
    </AbsoluteFill>
  );
};
