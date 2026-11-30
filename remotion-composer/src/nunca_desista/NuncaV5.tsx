import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Word3Dv3 } from "./Word3Dv3";

// "NUNCA DESISTA" v5 (base v4): frases de ~2 s; UM ACERTO e VÁRIAS TENTATIVAS em 3D com vídeo dentro (legíveis já no quadro 0,
// câmera só flutuando); NÃO IMPORTA... em texto simples; NUNCA DESISTA em 3D dourado sólido. Fundo embaçado mais claro
// (brilho 70%, blur médio). Assinatura subida (base em y=1450). Mudo.
const D = "nunca_desista";
const FPS = 30;
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b", WHITE = "#f4f1ea";
const S1: [number, number] = [0, 2.0];
const S2: [number, number] = [2.0, 3.8];
const S3: [number, number] = [5.8, 2.0];
const S4: [number, number] = [7.8, 13.2];
const S5: [number, number] = [21.0, 2.0];
const S6: [number, number] = [23.0, 2.0];
export const TOTAL_V5 = 25.0;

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

const Fundo: React.FC<{ bg: string; bgFrom: number }> = ({ bg, bgFrom }) => (
  <>
    <OffthreadVideo src={staticFile(`${D}/${bg}`)} startFrom={Math.round(bgFrom * FPS)} muted style={{ width: 1080, height: 1920, objectFit: "cover", transform: "scale(1.08)", filter: "blur(12px) brightness(0.7) saturate(1.1)" }} />
    <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,.3) 25%, rgba(0,0,0,.7) 100%)" }} />
  </>
);

const Frase: React.FC<{ s: [number, number]; t: number; bg: string; bgFrom?: number; fadeIn?: boolean; children: React.ReactNode }> = ({ s, t, bg, bgFrom = 0, fadeIn = true, children }) => {
  const lt = t - s[0];
  return (
    <Sequence from={Math.round(s[0] * FPS)} durationInFrames={Math.round(s[1] * FPS)}>
      <AbsoluteFill style={{ background: "#050303" }}>
        <Fundo bg={bg} bgFrom={bgFrom} />
        <AbsoluteFill style={{ filter: "drop-shadow(0 0 6px rgba(0,0,0,.9)) drop-shadow(0 10px 24px rgba(0,0,0,.7))" }}>{children}</AbsoluteFill>
        <AbsoluteFill style={{ background: "#ffb070", mixBlendMode: "soft-light", opacity: 0.22 }} />
        <AbsoluteFill style={{ background: "#000", opacity: Math.min(1, (fadeIn ? (1 - er(lt, 0, 0.12)) * 0.5 : 0) + er(lt, s[1] - 0.12, s[1]) * 0.5) }} />
      </AbsoluteFill>
    </Sequence>
  );
};

const Video: React.FC<{ s: [number, number]; src: string; t: number }> = ({ s, src, t }) => {
  const lt = t - s[0];
  return (
    <Sequence from={Math.round(s[0] * FPS)} durationInFrames={Math.round(s[1] * FPS)}>
      <AbsoluteFill style={{ background: "#000" }}>
        <OffthreadVideo src={staticFile(`${D}/${src}`)} muted style={{ width: 1080, height: 1920, objectFit: "cover", transform: `scale(${1.02 + lt * 0.006})` }} />
        <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,0) 65%, rgba(0,0,0,.55) 100%)" }} />
        <AbsoluteFill style={{ background: "#000", opacity: (1 - er(lt, 0, 0.12)) * 0.6 + er(lt, s[1] - 0.12, s[1]) * 0.6 }} />
      </AbsoluteFill>
    </Sequence>
  );
};

export const NuncaV5: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const p5 = er(t - S5[0], 0, 0.15);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Frase s={S1} t={t} bg="acerto.mp4" fadeIn={false}>
        <Word3Dv3 lines={["UM", "ACERTO."]} frames="acerto" mode="float" dur={S1[1]} w={1080} h={1920} fw={0.72} fh={0.42} bevel={0.08} transparent />
      </Frase>
      <Video s={S2} src="acerto.mp4" t={t} />
      <Frase s={S3} t={t} bg="tentativas_1x.mp4">
        <Word3Dv3 lines={["VÁRIAS", "TENTATIVAS."]} frames="tentativas" mode="float" dur={S3[1]} w={1080} h={1920} fw={0.74} fh={0.42} bevel={0.08} transparent />
      </Frase>
      <Video s={S4} src="tentativas_1x.mp4" t={t} />
      <Frase s={S5} t={t} bg="tentativas_1x.mp4" bgFrom={6.8}>
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <div style={{ width: 840, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 112, lineHeight: 1.04, letterSpacing: 2, opacity: p5, transform: `scale(${1 + (t - S5[0]) * 0.015})`, textShadow: "0 4px 18px rgba(0,0,0,.75)" }}>
            <div style={{ color: WHITE, whiteSpace: "nowrap" }}>NÃO IMPORTA</div>
            <div style={{ color: WHITE, whiteSpace: "nowrap" }}>QUANTAS VEZES</div>
            <div style={{ color: GOLD, whiteSpace: "nowrap" }}>VOCÊ TENTE...</div>
          </div>
        </AbsoluteFill>
      </Frase>
      <Frase s={S6} t={t} bg="acerto.mp4" bgFrom={0.5}>
        <Word3Dv3 lines={["NUNCA", "DESISTA."]} solid={["#f0c56a", "#e09a1c"]} mode="float" dur={S6[1]} w={1080} h={1920} fw={0.74} fh={0.42} bevel={0.08} transparent />
      </Frase>
      {/* assinatura subida: base em y=1450 */}
      <div style={{ position: "absolute", left: 0, top: 1354, width: 1080, height: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW, filter: "drop-shadow(0 2px 8px rgba(0,0,0,.6))" }}>
        <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
          <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
