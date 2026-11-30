import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Word3D } from "./Word3D";

// "NUNCA DESISTA" — formato do "Uma vida" (letras 3D douradas com o vídeo dentro), mudo.
// 1) UM / ACERTO. (3D, mergulho) → 2) o salto certo em tela cheia → 3) VÁRIAS / TENTATIVAS. (3D)
// → 4) tentativas aceleradas → 5) NÃO IMPORTA / QUANTAS VEZES / VOCÊ TENTE... → NUNCA / DESISTA. (3D)
const D = "nunca_desista";
const FPS = 30;
const BARLOW = "'Barlow Condensed', sans-serif";
// [início, duração]
const S1: [number, number] = [0, 3.6];   // v2: abertura calma (menos movimento)
const S2: [number, number] = [3.6, 3.8];
const S3: [number, number] = [7.4, 3.2];
const S4: [number, number] = [10.6, 13.2]; // v2: tentativas na velocidade normal
const S5: [number, number] = [23.8, 3.0];
const S6: [number, number] = [26.8, 3.0];
export const TOTAL = 29.8;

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

const Bloco3D: React.FC<{ s: [number, number]; lines: string[]; frames: string; mode: "dive" | "calm"; t: number }> = ({ s, lines, frames, mode, t }) => {
  const lt = t - s[0];
  return (
    <Sequence from={Math.round(s[0] * FPS)} durationInFrames={Math.round(s[1] * FPS)}>
      <AbsoluteFill style={{ background: "#050303" }}>
        <Word3D lines={lines} frames={frames} mode={mode} dur={s[1]} />
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 45%, rgba(0,0,0,.75) 100%)" }} />
        <AbsoluteFill style={{ background: "#ffb070", mixBlendMode: "soft-light", opacity: 0.3 }} />
        <AbsoluteFill style={{ background: "#000", opacity: 1 - er(lt, 0, 0.35) + er(lt, s[1] - 0.2, s[1]) }} />
      </AbsoluteFill>
    </Sequence>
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

export const Nunca: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Bloco3D s={S1} lines={["UM", "ACERTO."]} frames="acerto" mode="calm" t={t} />
      <VideoBloco s={S2} src="acerto.mp4" t={t} />
      <Bloco3D s={S3} lines={["VÁRIAS", "TENTATIVAS."]} frames="tentativas" mode="calm" t={t} />
      <VideoBloco s={S4} src="tentativas_1x.mp4" t={t} />
      <Bloco3D s={S5} lines={["NÃO IMPORTA", "QUANTAS VEZES", "VOCÊ TENTE..."]} frames="tentativas" mode="calm" t={t} />
      <Bloco3D s={S6} lines={["NUNCA", "DESISTA."]} frames="acerto" mode="calm" t={t} />
      {/* assinatura da marca (o vídeo todo) */}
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
