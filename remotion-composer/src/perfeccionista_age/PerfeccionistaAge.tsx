import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, interpolate } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// "Perfeccionista x Quem faz": animação pronta (dois bonecos construindo muros), só com a identidade da Foco:
// rótulos em português, águia em cima, encerramento.
export const FPS = 30;
const D = "perfeccionista_age";
const INTER = "InterPA";
export const END_T = 14.05;
export const CARD_T = 14.05;
export const TOTAL = CARD_T + CARTAO_DUR;
const G = "#f2c04a";

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const fs = [800, 600].map((w) => new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-${w}-normal.woff2`)})`, { weight: String(w) }));
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

export const PerfeccionistaAge: React.FC = () => {
  const ok = useFonts();
  const t = useCurrentFrame() / FPS;
  const fade = interpolate(t, [END_T - 0.5, END_T], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const lab: React.CSSProperties = { position: "absolute", top: 520, width: 400, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 38, letterSpacing: 5, textShadow: "0 2px 10px rgba(0,0,0,.45)" };
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {t < END_T && <OffthreadVideo src={staticFile(`${D}/base.mp4`)} muted />}
      {ok && t < END_T && <>
        <div style={{ ...lab, left: 125, color: "#f4efe6" }}>PERFECCIONISTA</div>
        <div style={{ ...lab, left: 555, color: G }}>QUEM FAZ</div>
      </>}
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
