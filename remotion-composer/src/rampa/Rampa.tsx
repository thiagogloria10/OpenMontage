import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Rampa — em cima o vídeo INTEIRO (velocidade normal); embaixo uma FOTO só (a queda congelada, zoom lento);
// no meio a faixa vermelha com bordas e pontas RASGADAS (papel), com a legenda — único texto do vídeo. Mudo.
const D = "rampa";
const BARLOW = "'Barlow Condensed', sans-serif";
const RED = "#d21f1a";
export const TOTAL_RAMPA = 16.8;
const LEG: [number, string][] = [[0, "PRESSA NÃO É CORAGEM."]];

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

// v2: faixa estilo FITA DE ADVERTÊNCIA — tarjas listradas vermelho/escuro nas bordas, bloco vermelho sólido no centro
// com borda branca fina, texto branco pesado em itálico, brilho que passa uma vez e a faixa "esticando" na entrada.
const Faixa: React.FC<{ t: number }> = ({ t }) => {
  const H = 150, TOP = 846;
  const k = LEG.reduce((acc, [a], i) => (t >= a ? i : acc), 0);
  const [a, txt] = LEG[k];
  const estica = ease((t - a) / 0.35);
  const txtIn = ease((t - a - 0.18) / 0.3);
  const brilho = ((t - 0.6) % 4) / 0.9; // passa a cada 4 s
  const listras = "repeating-linear-gradient(-45deg, #e3241c 0 26px, #1a1a1a 26px 52px)";
  return (
    <div style={{ position: "absolute", left: 0, top: TOP, width: 1080, height: H, transform: "rotate(-2deg)", filter: "drop-shadow(0 12px 22px rgba(0,0,0,.65))" }}>
      {/* fita listrada (largura toda) */}
      <div style={{ position: "absolute", left: -60, right: -60, top: 0, height: H, background: listras, transform: `scaleX(${estica})`, transformOrigin: "50% 50%",
        borderTop: "5px solid #f4efe6", borderBottom: "5px solid #f4efe6" }} />
      {/* bloco central sólido */}
      <div style={{ position: "absolute", left: 120, width: 840, top: 14, height: H - 28, background: "linear-gradient(#f0352c, #c81710)", borderRadius: 6,
        boxShadow: "inset 0 0 0 4px #f4efe6, 0 6px 0 #7d0d09", transform: `scale(${0.6 + 0.4 * estica})`, opacity: estica, overflow: "hidden",
        display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ position: "absolute", top: 0, bottom: 0, width: 160, left: -200 + brilho * 1240, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.35), rgba(255,255,255,0))", transform: "skewX(-20deg)" }} />
        <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 68, letterSpacing: 2, color: "#fff", whiteSpace: "nowrap", fontStyle: "italic",
          transform: `translateX(${(1 - txtIn) * 60}px) skewX(-8deg)`, opacity: txtIn, textShadow: "0 4px 0 rgba(90,6,3,.55)" }}>{txt}</div>
      </div>
    </div>
  );
};

export const Rampa: React.FC = () => {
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
      <Faixa t={t} />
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
