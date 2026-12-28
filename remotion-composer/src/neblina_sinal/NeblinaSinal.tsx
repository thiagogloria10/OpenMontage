import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, interpolate } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// "Na neblina": um sinaleiro de pista faz os sinais no meio da neblina; aos poucos o avião aparece atrás dele.
// Frase fixa em cima com a letra da Foco; águia no topo; encerramento.
export const FPS = 30;
const D = "neblina_sinal";
const INTER = "InterNS";
export const START = 12;
export const END_T = 36.4;
export const CARD_T = 36.4;
export const TOTAL = CARD_T + CARTAO_DUR;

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

const G = "#f2c04a";
export const NeblinaSinal: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const o1 = interpolate(t, [0.2, 0.7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const o2 = interpolate(t, [0.9, 1.4], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fade = interpolate(t, [END_T - 0.6, END_T], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const line: React.CSSProperties = { fontFamily: INTER, fontWeight: 800, fontSize: 54, lineHeight: 1.16, color: "#fff", textShadow: "0 3px 14px rgba(0,0,0,.55), 0 1px 3px rgba(0,0,0,.6)" };
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {t < END_T && <OffthreadVideo src={staticFile(`${D}/base.mp4`)} startFrom={START * FPS} muted />}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 55%, rgba(0,0,0,.35) 100%)" }} />
      {ok && t < END_T && (
        <div style={{ position: "absolute", left: 120, width: 840, top: 330, textAlign: "center" }}>
          <div style={{ ...line, opacity: o1 }}>Não confunda invisibilidade<br />com <span style={{ color: G }}>inexistência.</span></div>
          <div style={{ ...line, fontWeight: 600, fontSize: 46, marginTop: 22, opacity: o2 }}>O que você ainda não vê<br />pode <span style={{ color: G, fontWeight: 800 }}>já estar acontecendo.</span></div>
        </div>
      )}
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio_v2.wav`)} />
    </AbsoluteFill>
  );
};
