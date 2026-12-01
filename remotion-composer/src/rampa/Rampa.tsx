import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Rampa — em cima o vídeo INTEIRO (velocidade normal); embaixo uma FOTO só (a queda congelada, zoom lento);
// no meio a faixa vermelha com bordas e pontas RASGADAS (papel), com a legenda — único texto do vídeo. Mudo.
const D = "rampa";
const BARLOW = "'Barlow Condensed', sans-serif";
const RED = "#d21f1a";
export const TOTAL_RAMPA = 16.8;
const LEG: [number, string][] = [[0, "É O MEDO QUE FAZ\nA GENTE CAIR."]];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { x = clamp01(x); return 1 - Math.pow(1 - x, 3); };

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

// contorno de papel rasgado: bordas de cima/baixo serrilhadas e pontas irregulares (pseudoaleatório fixo)
const rasgado = (w: number, h: number, amp: number, seed: number, inset = 0) => {
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const pts: [number, number][] = [];
  const x0 = inset + 18, x1 = w - inset - 18;
  for (let x = x0; x <= x1; x += 9 + rnd() * 14) pts.push([x, inset + rnd() * amp]);                    // topo
  for (let y = inset + amp; y <= h - inset - amp; y += 10 + rnd() * 16) pts.push([x1 + rnd() * 22 - 4, y]); // ponta direita
  for (let x = x1; x >= x0; x -= 9 + rnd() * 14) pts.push([x, h - inset - rnd() * amp]);                // baixo
  for (let y = h - inset - amp; y >= inset + amp; y -= 10 + rnd() * 16) pts.push([x0 - rnd() * 22 + 4, y]); // ponta esquerda
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L") + " Z";
};

// v3: mesma animação da v2 (estica + texto desliza + brilho); 3 designs para escolher (ESTILO):
// "A" = faixa inclinada com sombra preta deslocada (estilo manchete); "B" = faixa vermelha lisa de ponta a ponta com
// filetes brancos finos; "C" = pincelada vermelha (borda irregular de tinta).
export const ESTILO: "A" | "B" | "C" = "C"; // v4: escolhida a pincelada grossa
const Faixa: React.FC<{ t: number; estilo?: "A" | "B" | "C" }> = ({ t, estilo = ESTILO }) => {
  const k = LEG.reduce((acc, [a], i) => (t >= a ? i : acc), 0);
  const [a, txt] = LEG[k];
  const estica = ease((t - a) / 0.35);
  const txtIn = ease((t - a - 0.18) / 0.3);
  const brilho = ((t - 0.6) % 4) / 0.9;
  const texto = (size: number) => (
    <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: size, letterSpacing: 2, color: "#fff", WebkitTextStroke: "7px #111", paintOrder: "stroke fill", whiteSpace: "pre", textAlign: "center", lineHeight: 1.0, fontStyle: "italic",
      transform: `translateX(${(1 - txtIn) * 60}px) skewX(-8deg)`, opacity: txtIn, textShadow: "0 4px 0 #111", position: "relative" }}>{txt}</div>
  );
  const shine = <div style={{ position: "absolute", top: 0, bottom: 0, width: 160, left: -200 + brilho * 1240, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.3), rgba(255,255,255,0))", transform: "skewX(-20deg)" }} />;
  if (estilo === "A") {
    const box = (bg: string, dx: number, dy: number, extra: React.CSSProperties = {}) => (
      <div style={{ position: "absolute", left: 110 + dx, width: 860, top: dy, height: 132, background: bg, transform: `skewX(-12deg) scaleX(${estica})`, transformOrigin: "50% 50%", ...extra }} />
    );
    return (
      <div style={{ position: "absolute", left: 0, top: 856, width: 1080, height: 150, transform: "rotate(-2deg)" }}>
        {box("#0b0b0b", 14, 14)}
        {box("linear-gradient(#ef3a2f, #c5160f)", 0, 0, { boxShadow: "inset 0 3px 0 rgba(255,255,255,.35)", overflow: "hidden" })}
        <div style={{ position: "absolute", left: 110, width: 860, top: 0, height: 132, overflow: "hidden", transform: "skewX(-12deg)", opacity: estica }}>{shine}</div>
        <div style={{ position: "absolute", left: 110, width: 860, top: 0, height: 132, display: "flex", alignItems: "center", justifyContent: "center" }}>{texto(70)}</div>
      </div>
    );
  }
  if (estilo === "B") {
    return (
      <div style={{ position: "absolute", left: -40, width: 1160, top: 860, height: 128, transform: "rotate(-2deg)", filter: "drop-shadow(0 10px 20px rgba(0,0,0,.55))" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#e8322a, #b8140e)", transform: `scaleX(${estica})`, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 10, height: 3, background: "rgba(255,255,255,.9)" }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 10, height: 3, background: "rgba(255,255,255,.9)" }} />
          {shine}
        </div>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{texto(70)}</div>
      </div>
    );
  }
  // C (v4): pincelada GROSSA de ponta a ponta (tamanho da B, formato da C)
  return (
    <div style={{ position: "absolute", left: -40, width: 1160, top: 822, height: 208, transform: "rotate(-2deg)", filter: "drop-shadow(0 8px 12px rgba(0,0,0,.75)) drop-shadow(0 22px 40px rgba(0,0,0,.85)) drop-shadow(0 -6px 18px rgba(0,0,0,.5))" }}>
      <svg width="1160" height="208" viewBox="0 0 1160 176" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, transform: `scaleX(${estica})`, transformOrigin: "50% 50%" }}>
        <defs>
          <filter id="tinta" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03 0.35" numOctaves="3" seed="3" /><feDisplacementMap in="SourceGraphic" scale="22" /></filter>
          <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2b2b2b" /><stop offset=".55" stopColor="#161616" /><stop offset="1" stopColor="#050505" /></linearGradient>
        </defs>
        <path d="M0 26 Q 580 8 1160 22 L 1160 154 Q 580 170 0 150 Z" fill="url(#pg)" filter="url(#tinta)" />
      </svg>
      <div style={{ position: "absolute", left: 160, width: 760, top: 0, height: 208, display: "flex", alignItems: "center", justifyContent: "center" }}>{texto(72)}</div>
    </div>
  );
};

export const Rampa: React.FC<{ estilo?: "A" | "B" | "C" }> = ({ estilo }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* embaixo: uma foto só (a queda congelada), com zoom bem lento */}
      <div style={{ position: "absolute", left: 0, top: 1000, width: 1080, height: 920, overflow: "hidden" }}>
        <Img src={staticFile(`${D}/foto.png`)} style={{ width: 1080, height: 920, transform: `scale(${1 + t * 0.004})`, transformOrigin: "50% 45%" }} />
        <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,.25) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0) 55%, rgba(0,0,0,.7) 100%)" }} />
      </div>
      {/* em cima: o vídeo inteiro */}
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 880, overflow: "hidden" }}>
        <OffthreadVideo src={staticFile(`${D}/video.mp4`)} muted style={{ width: 1080, height: 880 }} />
      </div>
      <Faixa t={t} estilo={estilo} />
      <div style={{ position: "absolute", left: 0, top: 1556, width: 1080, height: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW, filter: "drop-shadow(0 2px 8px rgba(0,0,0,.85))" }}>
        <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
          <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
