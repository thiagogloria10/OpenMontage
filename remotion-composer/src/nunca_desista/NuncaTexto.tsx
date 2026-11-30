import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// "NUNCA DESISTA" — versão só com texto (sem 3D) nas telas pretas. Mudo.
const D = "nunca_desista";
const FPS = 30;
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b", WHITE = "#f4f1ea";
const S1: [number, number] = [0, 2.6];
const S2: [number, number] = [2.6, 3.8];
const S3: [number, number] = [6.4, 2.6];
const S4: [number, number] = [9.0, 10.6];
const S5: [number, number] = [19.6, 3.2];
const S6: [number, number] = [22.8, 3.2];
export const TOTAL_TEXTO = 26.0;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

// linhas: [texto, cor]; cada linha entra (sobe + aparece) uma depois da outra
const Texto: React.FC<{ s: [number, number]; lines: [string, string][]; size: number; t: number }> = ({ s, lines, size, t }) => {
  const lt = t - s[0];
  if (lt < 0 || lt >= s[1]) return null;
  const out = er(lt, s[1] - 0.25, s[1]);
  return (
    <AbsoluteFill style={{ background: "#000", justifyContent: "center", alignItems: "center" }}>
      <div style={{ width: 840, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: size, lineHeight: 1.05, letterSpacing: 2, textTransform: "uppercase", opacity: 1 - out, transform: `scale(${1 + lt * 0.012})` }}>
        {lines.map(([txt, cor], i) => {
          const p = er(lt, 0.15 + i * 0.35, 0.6 + i * 0.35);
          return <div key={i} style={{ color: cor, opacity: p, transform: `translateY(${(1 - p) * 24}px)`, whiteSpace: "nowrap" }}>{txt}</div>;
        })}
      </div>
    </AbsoluteFill>
  );
};

const VideoBloco: React.FC<{ s: [number, number]; src: string; t: number }> = ({ s, src, t }) => {
  const lt = t - s[0];
  return (
    <Sequence from={Math.round(s[0] * FPS)} durationInFrames={Math.round(s[1] * FPS)}>
      <AbsoluteFill style={{ background: "#000" }}>
        <OffthreadVideo src={staticFile(`${D}/${src}`)} muted style={{ width: 1080, height: 1920, objectFit: "cover", transform: `scale(${1.02 + lt * 0.006})` }} />
        <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,0) 70%, rgba(0,0,0,.6) 100%)" }} />
        <AbsoluteFill style={{ background: "#000", opacity: 1 - er(lt, 0, 0.15) + er(lt, s[1] - 0.15, s[1]) }} />
      </AbsoluteFill>
    </Sequence>
  );
};

export const NuncaTexto: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Texto s={S1} lines={[["Um", WHITE], ["acerto.", GOLD]]} size={150} t={t} />
      <VideoBloco s={S2} src="acerto.mp4" t={t} />
      <Texto s={S3} lines={[["Várias", WHITE], ["tentativas.", GOLD]]} size={150} t={t} />
      <VideoBloco s={S4} src="tentativas.mp4" t={t} />
      <Texto s={S5} lines={[["Não importa", WHITE], ["quantas vezes", WHITE], ["você tente...", WHITE]]} size={104} t={t} />
      <Texto s={S6} lines={[["Nunca", WHITE], ["desista.", GOLD]]} size={170} t={t} />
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
