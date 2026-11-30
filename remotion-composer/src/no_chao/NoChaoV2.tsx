import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, Loop, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// v2 — tela dividida: em cima a história depois da queda (tira a moto e volta pra corrida); embaixo a BATIDA em loop
// (gancho, normal + câmera lenta); no meio uma faixa VERMELHA inclinada com a legenda que muda; título novo em cima. Mudo.
const D = "no_chao";
const BARLOW = "'Barlow Condensed', sans-serif";
const RED = "#d7261e", WHITE = "#ffffff";
export const TOTAL_V2 = 11.6;
const LEG: [number, string][] = [[0, "ELE BATEU."], [3.6, "TIROU A MOTO DO FENO."], [7.8, "E VOLTOU PRA CORRIDA."]];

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

const Faixa: React.FC<{ t: number }> = ({ t }) => {
  const k = LEG.reduce((acc, [a], i) => (t >= a ? i : acc), 0);
  const [a, txt] = LEG[k];
  const p = ease((t - a) / 0.22);
  return (
    <div style={{ position: "absolute", left: -40, top: 890, width: 1160, height: 132, transform: "rotate(-2.2deg)", background: RED, boxShadow: "0 10px 30px rgba(0,0,0,.55)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
      {/* filetes brancos nas bordas */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 8, height: 4, background: "rgba(255,255,255,.85)" }} />
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 8, height: 4, background: "rgba(255,255,255,.85)" }} />
      <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 72, letterSpacing: 3, color: WHITE, whiteSpace: "nowrap", transform: `translateX(${(1 - p) * 120}px) skewX(-8deg)`, opacity: p, textShadow: "0 3px 0 rgba(0,0,0,.25)" }}>{txt}</div>
    </div>
  );
};

export const NoChaoV2: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* metade de baixo: a batida em loop (gancho) */}
      <div style={{ position: "absolute", left: 0, top: 1020, width: 1080, height: 900, overflow: "hidden" }}>
        <Loop durationInFrames={123}>
          <OffthreadVideo src={staticFile(`${D}/batida.mp4`)} muted style={{ width: 1080, height: 900 }} />
        </Loop>
        <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,0) 55%, rgba(0,0,0,.65) 100%)" }} />
      </div>
      {/* metade de cima: a história depois da queda */}
      <div style={{ position: "absolute", left: 0, top: 420, width: 1080, height: 480, overflow: "hidden" }}>
        <OffthreadVideo src={staticFile(`${D}/cima.mp4`)} muted style={{ width: 1080, height: 480 }} />
      </div>
      {/* título */}
      <div style={{ position: "absolute", left: 120, width: 840, top: 232, height: 172, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 82, lineHeight: 1.02, letterSpacing: 1, textAlign: "center" }}>
        <div style={{ color: WHITE, whiteSpace: "nowrap" }}>TODO MUNDO CAI.</div>
        <div style={{ color: RED, whiteSpace: "nowrap" }}>POUCOS LEVANTAM ASSIM.</div>
      </div>
      <Faixa t={t} />
      <div style={{ position: "absolute", left: 0, top: 1556, width: 1080, height: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW, filter: "drop-shadow(0 2px 8px rgba(0,0,0,.8))" }}>
        <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
          <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
