import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Cartão final da Foco no essencial (fecha os vídeos dos formatos A/B/C).
// Águia entra por faixas, um brilho dourado passa e ela fica dourada; nome e @ sobem.
export const CARTAO_DUR = 1.8;
const D = "cartao_foco";
const GOLD = "#e8b04b";
const c = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const r = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], c);
const eo = (x: number) => 1 - Math.pow(1 - x, 3);

export const CartaoFoco: React.FC<{ fundo?: string; soLogo?: boolean }> = ({ fundo = "#050505", soLogo = false }) => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace("BarlowC", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
      new FontFace("BarlowC", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h]);
  const f = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = f / fps;
  const vert = height > width;
  const W = vert ? 300 : 230; // largura da águia
  const H = W * (966 / 1350);
  const reveal = eo(r(t, 0.05, 0.45)); // faixas entram de baixo para cima
  const gold = r(t, 0.5, 0.8);
  const shine = r(t, 0.42, 0.85);
  const txt = eo(r(t, 0.55, 0.95));
  const line = eo(r(t, 0.7, 1.1));
  const at = eo(r(t, 0.8, 1.2));
  const out = 1 - r(t, CARTAO_DUR - 0.15, CARTAO_DUR);
  const glow = Math.sin(Math.PI * r(t, 0.45, 1.3)) * 0.6;
  return (
    <AbsoluteFill style={{ background: fundo, justifyContent: "center", alignItems: "center", opacity: out }}>
      <div style={{ position: "absolute", width: W * 2.2, height: W * 2.2, borderRadius: "50%", background: `radial-gradient(circle, rgba(232,176,75,${0.22 * glow}) 0%, rgba(232,176,75,0) 65%)`, top: "50%", left: "50%", transform: `translate(-50%, ${soLogo ? -50 : vert ? -72 : -66}%)` }} />
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginTop: soLogo ? 0 : vert ? -60 : -20 }}>
        <div style={{ position: "relative", width: W, height: H, clipPath: `inset(${(1 - reveal) * 100}% 0 0 0)`, transform: `translateY(${(1 - reveal) * 24}px) scale(${0.94 + 0.06 * reveal})` }}>
          <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", inset: 0, width: W, height: H, opacity: 1 - gold }} />
          <Img src={staticFile(`${D}/aguia_dourada.png`)} style={{ position: "absolute", inset: 0, width: W, height: H, opacity: gold }} />
          {/* brilho passando */}
          <div style={{ position: "absolute", inset: 0, WebkitMaskImage: `url(${staticFile(`${D}/aguia_branca.png`)})`, WebkitMaskSize: "100% 100%", maskImage: `url(${staticFile(`${D}/aguia_branca.png`)})`, maskSize: "100% 100%", background: `linear-gradient(105deg, rgba(255,255,255,0) ${shine * 160 - 40}%, rgba(255,246,220,0.95) ${shine * 160 - 25}%, rgba(255,255,255,0) ${shine * 160 - 10}%)` }} />
        </div>
        {!soLogo && (<>
        <div style={{ marginTop: vert ? 46 : 30, fontFamily: "BarlowC", fontWeight: 700, fontSize: vert ? 84 : 64, letterSpacing: vert ? 6 : 5, color: "#f4f1ea", opacity: txt, transform: `translateY(${(1 - txt) * 22}px)`, lineHeight: 1 }}>FOCO NO ESSENCIAL</div>
        <div style={{ marginTop: vert ? 22 : 16, height: 3, width: (vert ? 420 : 320) * line, background: GOLD, borderRadius: 2 }} />
        <div style={{ marginTop: vert ? 20 : 14, fontFamily: "BarlowC", fontWeight: 600, fontSize: vert ? 40 : 30, letterSpacing: 3, color: GOLD, opacity: at, transform: `translateY(${(1 - at) * 14}px)` }}>@foco_noessencial</div>
        </>)}
      </div>
    </AbsoluteFill>
  );
};
