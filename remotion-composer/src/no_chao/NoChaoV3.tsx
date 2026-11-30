import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// v3 — em cima o vídeo INTEIRO (velocidade normal); embaixo uma FOTO só (a batida congelada, zoom lento);
// no meio a faixa vermelha com bordas e pontas RASGADAS (papel), com a legenda — único texto do vídeo. Mudo.
const D = "no_chao";
const BARLOW = "'Barlow Condensed', sans-serif";
const RED = "#d21f1a";
export const TOTAL_V3 = 28.8;
const LEG: [number, string][] = [[0, "ELE BATEU."], [6.5, "LEVANTOU."], [12.0, "TIROU A MOTO DO FENO."], [21.5, "E VOLTOU PRA CORRIDA."]];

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

const Faixa: React.FC<{ t: number }> = ({ t }) => {
  const W = 1030, H = 170;
  const papel = useMemo(() => rasgado(W, H, 16, 7, 0), []);
  const vermelho = useMemo(() => rasgado(W, H, 14, 23, 9), []);
  const k = LEG.reduce((acc, [a], i) => (t >= a ? i : acc), 0);
  const [a, txt] = LEG[k];
  const p = ease((t - a) / 0.25);
  return (
    <div style={{ position: "absolute", left: 25, top: 860, width: W, height: H, transform: "rotate(-1.6deg)", filter: "drop-shadow(0 10px 18px rgba(0,0,0,.6))" }}>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }}>
        <defs>
          <filter id="fibra"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" /><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .18 0" /><feComposite in2="SourceGraphic" operator="in" /></filter>
          <linearGradient id="dobra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff4a3d" /><stop offset=".5" stopColor={RED} /><stop offset="1" stopColor="#a4140f" /></linearGradient>
        </defs>
        <path d={papel} fill="#f3eee4" />
        <path d={vermelho} fill="url(#dobra)" />
        <path d={vermelho} fill="#000" filter="url(#fibra)" />
      </svg>
      <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 68, letterSpacing: 3, color: "#fff", whiteSpace: "nowrap", transform: `translateY(${(1 - p) * 24}px) skewX(-6deg)`, opacity: p, textShadow: "0 3px 0 rgba(0,0,0,.28)" }}>{txt}</div>
      </div>
    </div>
  );
};

export const NoChaoV3: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* embaixo: uma foto só (a batida congelada), com zoom bem lento */}
      <div style={{ position: "absolute", left: 0, top: 1040, width: 1080, height: 880, overflow: "hidden" }}>
        <Img src={staticFile(`${D}/foto.png`)} style={{ width: 1080, height: 880, transform: `scale(${1 + t * 0.004})`, transformOrigin: "60% 40%" }} />
        <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,.25) 0%, rgba(0,0,0,0) 25%, rgba(0,0,0,0) 55%, rgba(0,0,0,.7) 100%)" }} />
      </div>
      {/* em cima: o vídeo inteiro */}
      <div style={{ position: "absolute", left: 0, top: 220, width: 1080, height: 676, overflow: "hidden" }}>
        <OffthreadVideo src={staticFile(`${D}/inteiro.mp4`)} muted style={{ width: 1080, height: 676 }} />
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
