import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// "Quanto tempo você fica no chão?" — queda na corrida de moto + CRONÔMETRO "NO CHÃO" que corre do impacto até ele
// voltar a pilotar (tempo real da fonte, mesmo com o meio acelerado e o impacto em câmera lenta). Mudo.
const D = "no_chao";
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b", WHITE = "#f4f1ea", RED = "#e5483b";
export const TOTAL_NC = 18.1;
const IMPACTO = 0.6, VOLTA = 12.56, FIM_FRASE = 15.0;
// tempo do vídeo final → tempo da fonte
const fonte = (t: number) => {
  if (t < 0.6) return t;
  if (t < 2.6) return 0.6 + (t - 0.6) / 2;
  if (t < 10.36) return 1.6 + (t - 2.6) * 2.5;
  return 21.0 + (t - 10.36);
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

const Cronometro: React.FC<{ t: number }> = ({ t }) => {
  if (t < IMPACTO) return null;
  const parou = t >= VOLTA;
  const v = Math.min(22.6, fonte(t) - 0.6);
  const s = Math.floor(v), cs = Math.floor((v - s) * 10);
  const pop = parou ? 1 + 0.25 * (1 - clamp01((t - VOLTA) / 0.25)) : 1 + 0.15 * (1 - clamp01((t - IMPACTO) / 0.2));
  const pisca = !parou && Math.floor(t * 2) % 2 === 0;
  return (
    <div style={{ position: "absolute", left: 0, width: 1080, top: 1262, display: "flex", flexDirection: "column", alignItems: "center", fontFamily: BARLOW, transform: `scale(${pop})` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 14, fontWeight: 600, fontSize: 34, letterSpacing: 6, color: parou ? GOLD : WHITE, opacity: 0.9 }}>
        <span style={{ width: 16, height: 16, borderRadius: 8, background: parou ? GOLD : RED, opacity: parou || pisca ? 1 : 0.25 }} />
        {parou ? "DE VOLTA EM" : "TEMPO NO CHÃO"}
      </div>
      <div style={{ fontWeight: 700, fontSize: 132, lineHeight: 1, color: parou ? GOLD : WHITE, fontVariantNumeric: "tabular-nums", textShadow: parou ? "0 0 24px rgba(232,176,75,.45)" : "none" }}>
        {String(s).padStart(2, "0")},{cs}s
      </div>
    </div>
  );
};

export const NoChao: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const fim = ease((t - FIM_FRASE) / 0.3);
  const shake = t > IMPACTO && t < IMPACTO + 0.25 ? Math.sin(t * 90) * 6 * (1 - (t - IMPACTO) / 0.25) : 0;
  const flash = t > IMPACTO && t < IMPACTO + 0.12 ? 0.35 * (1 - (t - IMPACTO) / 0.12) : 0;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* vídeo em cartão 4:3 com cantos arredondados */}
      <div style={{ position: "absolute", left: 16, top: 452, width: 1048, height: 788, borderRadius: 40, overflow: "hidden", transform: `translateX(${shake}px)` }}>
        <OffthreadVideo src={staticFile(`${D}/base.mp4`)} muted style={{ width: 1048, height: 788 }} />
        <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
      </div>
      {/* frase de cima: pergunta durante a queda → resposta no fim */}
      <div style={{ position: "absolute", left: 120, width: 840, top: 238, height: 190, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 84, lineHeight: 1.02, letterSpacing: 1, textAlign: "center" }}>
        <div style={{ position: "absolute", bottom: 0, opacity: 1 - fim }}>
          <div style={{ color: WHITE, whiteSpace: "nowrap" }}>QUANTO TEMPO VOCÊ</div>
          <div style={{ color: GOLD, whiteSpace: "nowrap" }}>FICA NO CHÃO?</div>
        </div>
        <div style={{ position: "absolute", bottom: 0, opacity: fim, transform: `translateY(${(1 - fim) * 20}px)` }}>
          <div style={{ color: WHITE, whiteSpace: "nowrap" }}>CAIR É NORMAL.</div>
          <div style={{ color: GOLD, whiteSpace: "nowrap" }}>FICAR NO CHÃO É ESCOLHA.</div>
        </div>
      </div>
      <Cronometro t={t} />
      <div style={{ position: "absolute", left: 0, top: 1556, width: 1080, height: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW }}>
        <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
          <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
