import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, interpolate } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// "O que você dá, volta": corte de entrevista com frase fixa em cima, legenda palavra por palavra (Inter ExtraBold,
// palavras-chave em dourado), águia e encerramento.
export const FPS = 30;
const D = "universo_devolve";
const INTER = "InterUD";
const BARLOW = "BarlowUD";
export const END_T = 11.2;
export const CARD_T = 11.2;
export const TOTAL = CARD_T + CARTAO_DUR;
const G = "#e8b04b";
const VY = 470; // topo do vídeo

type W = [string, number, boolean?];
const BLOCOS: { s: number; e: number; w: W[] }[] = [
  { s: 0.0, e: 1.5, w: [["Sonhe", 0.0, true], ["alto,", 0.3, true], ["irmão.", 0.58]] },
  { s: 1.6, e: 2.18, w: [["Sonhe", 1.62, true], ["alto", 1.9, true]] },
  { s: 2.18, e: 4.74, w: [["e", 2.18], ["seja", 2.52], ["gentil,", 3.74, true]] },
  { s: 4.74, e: 5.68, w: [["seja", 4.74], ["honesto.", 4.96, true]] },
  { s: 5.72, e: 6.62, w: [["Eu", 5.72], ["acredito", 5.82], ["muito", 6.22]] },
  { s: 6.62, e: 7.6, w: [["em", 6.62], ["dar", 6.78], ["pro", 7.02], ["universo,", 7.22, true]] },
  { s: 7.6, e: 8.38, w: [["e", 7.6], ["o", 7.84], ["universo", 7.92, true], ["vai", 8.14]] },
  { s: 8.38, e: 9.12, w: [["devolver", 8.38, true], ["pra", 8.7], ["você.", 8.9]] },
  { s: 9.12, e: 10.62, w: [["É", 9.12], ["assim", 9.56], ["que", 9.86], ["eu", 9.96], ["tento", 10.04], ["viver,", 10.24, true]] },
  { s: 10.62, e: 11.2, w: [["sabe?", 10.68]] },
];

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const fs = [new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
      new FontFace(BARLOW, `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" })];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

export const UniversoDevolve: React.FC = () => {
  const ok = useFonts();
  const t = useCurrentFrame() / FPS;
  const fade = interpolate(t, [END_T - 0.35, END_T], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const head = interpolate(t, [0.1, 0.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const b = BLOCOS.find((x) => t >= x.s && t < x.e);
  const hl: React.CSSProperties = { fontFamily: BARLOW, fontWeight: 700, fontSize: 76, lineHeight: 1.02, textTransform: "uppercase", letterSpacing: 1 };
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      {t < END_T && <div style={{ position: "absolute", top: VY, left: 0, width: 1080, height: 1920 }}><OffthreadVideo src={staticFile(`${D}/base.mp4`)} muted style={{ width: 1080, height: 1920 }} /></div>}
      <div style={{ position: "absolute", top: VY - 2, left: 0, width: 1080, height: 140, background: "linear-gradient(#000, rgba(0,0,0,0))" }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, width: 1080, height: 160, background: "linear-gradient(rgba(0,0,0,0), rgba(0,0,0,.55))" }} />
      {ok && t < END_T && <>
        <div style={{ position: "absolute", top: 292, left: 120, width: 840, textAlign: "center", opacity: head }}>
          <div style={{ ...hl, color: "#fff" }}>O que você dá</div>
          <div style={{ ...hl, color: G }}>volta pra você.</div>
        </div>
        {b && <div style={{ position: "absolute", top: 1450, left: 120, width: 840, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 60, lineHeight: 1.15 }}>
          {b.w.map(([w, s, k], i) => {
            const p = interpolate(t, [s, s + 0.12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return <span key={i} style={{ display: "inline-block", margin: "0 9px", color: k ? G : "#fff", opacity: p, transform: `translateY(${(1 - p) * 10}px) scale(${0.92 + 0.08 * p})`, WebkitTextStroke: "7px #000", paintOrder: "stroke fill", textShadow: "0 4px 12px rgba(0,0,0,.6)" }}>{w}</span>;
          })}
        </div>}
      </>}
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
