import React, { useEffect, useState } from "react";
import { AbsoluteFill, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Word3Dv3 } from "./Word3Dv3";

// "NUNCA DESISTA" v3 — abre já na queda (sem preto), frase 3D dourada sólida fixa em cima durante as tentativas,
// contador ✗1..✗4 → ✓, salto certo em câmera lenta, fecho "UM / ACERTO." em 3D com o vídeo dentro. Mudo, sem assinatura.
const D = "nunca_desista";
const FPS = 30;
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b";
// tempos (s) no vídeo final — base_v3.mp4: tentativas 0–7,32 (normal, 1,5×, 2×, 2×) + salto certo 7,32–10,77 (lento na barra)
export const FALHAS = [1.4, 4.0, 5.95, 7.15];
export const ACERTO_INI = 7.32, CHECK = 8.9, BASE_FIM = 10.77;
const FECHO: [number, number] = [BASE_FIM, 2.6];
export const TOTAL_V3 = BASE_FIM + FECHO[1];

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    f7.load().then((f) => { document.fonts.add(f); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

const Xis: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s} height={s} viewBox="0 0 10 10"><path d="M2 2 L8 8 M8 2 L2 8" stroke={GOLD} strokeWidth={1.8} strokeLinecap="round" /></svg>
);
const Check: React.FC<{ s: number }> = ({ s }) => (
  <svg width={s} height={s} viewBox="0 0 10 10"><path d="M1.6 5.4 L4 7.8 L8.6 2.4" stroke={GOLD} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" /></svg>
);

const Contador: React.FC<{ t: number }> = ({ t }) => {
  const n = FALHAS.filter((f) => t >= f).length;
  const ok = t >= CHECK;
  if (!ok && n === 0) return null;
  const since = ok ? t - CHECK : t - FALHAS[n - 1];
  const pop = 1 + Math.max(0, 0.35 * (1 - since / 0.18));
  return (
    <div style={{ position: "absolute", left: 0, width: 1080, top: 468, display: "flex", justifyContent: "center", alignItems: "center", gap: 10, transform: `scale(${pop})`, filter: "drop-shadow(0 0 3px #000) drop-shadow(0 3px 8px rgba(0,0,0,.7))" }}>
      {ok ? <Check s={96} /> : <><Xis s={66} /><span style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 80, color: GOLD, lineHeight: 1 }}>{n}</span></>}
    </div>
  );
};

export const NuncaV3: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Sequence from={0} durationInFrames={Math.round(BASE_FIM * FPS)}>
        <OffthreadVideo src={staticFile(`${D}/base_v3.mp4`)} muted style={{ width: 1080, height: 1920, objectFit: "cover" }} />
        {/* leve escurecido em cima para a frase */}
        <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,.45) 0%, rgba(0,0,0,.2) 26%, rgba(0,0,0,0) 36%)" }} />
      </Sequence>
      {/* frase fixa durante as tentativas (corte seco no salto certo) */}
      <Sequence from={0} durationInFrames={Math.round(ACERTO_INI * FPS)}>
        <div style={{ position: "absolute", left: 0, top: 210, width: 1080, height: 250, filter: "drop-shadow(0 0 2px #000) drop-shadow(0 0 2px #000) drop-shadow(0 4px 10px rgba(0,0,0,.7))" }}>
          <Word3Dv3 lines={["QUANTAS VEZES", "VOCÊ TENTARIA?"]} solid={["#f0c56a", "#e09a1c"]} mode="float" dur={ACERTO_INI} w={1080} h={250} fw={0.76} fh={0.86} transparent />
        </div>
      </Sequence>
      <Contador t={t} />
      {/* fecho: UM / ACERTO. com o salto certo dentro, maior e com borda dourada mais grossa */}
      <Sequence from={Math.round(FECHO[0] * FPS)} durationInFrames={Math.round(FECHO[1] * FPS)}>
        <AbsoluteFill style={{ background: "#050303" }}>
          <Word3Dv3 lines={["UM", "ACERTO."]} frames="acerto" mode="calm" dur={FECHO[1]} w={1080} h={1920} fw={0.8} fh={0.5} bevel={0.13} />
          <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(0,0,0,0) 50%, rgba(0,0,0,.7) 100%)" }} />
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
};
