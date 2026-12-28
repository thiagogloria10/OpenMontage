import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, interpolate } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import BL from "./blocos.json";

// Cortes com a identidade da Foco: vídeo limpo (sem legenda gravada), frase fixa em cima (2 linhas, Barlow),
// legenda palavra por palavra (Inter ExtraBold, palavras-chave em dourado, marcadas com ^), águia e encerramento.
export const FPS = 30;
const D = "lote_foco";
const INTER = "InterLF";
const BARLOW = "BarlowLF";
const G = "#e8b04b";
export type Cfg = { id: number; end: number; vy: number; vh: number; cap: number; l1: string; l2: string; topFade: boolean };
export const CFGS: Cfg[] = [
  { id: 1, end: 31.1, vy: 520, vh: 826, cap: 925, l1: "Depois do medo", l2: "vem o que você quer.", topFade: false },
  { id: 2, end: 29.4, vy: 440, vh: 1080, cap: 905, l1: "O excelente continua", l2: "mesmo sem ver progresso.", topFade: false },
  { id: 3, end: 34.0, vy: 0, vh: 1920, cap: 945, l1: "Nada é de graça.", l2: "Pague o preço.", topFade: true },
  { id: 4, end: 61.2, vy: 120, vh: 1920, cap: 1028, l1: "Não tem mais ou menos.", l2: "Busque o 10.", topFade: true },
  { id: 5, end: 67.6, vy: 440, vh: 1080, cap: 1098, l1: "Autoridade não é idade.", l2: "É resultado.", topFade: false },
];
export const total = (c: Cfg) => c.end + CARTAO_DUR;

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

type B = { s: number; e: number; h: number; t: string };
export const LoteFoco: React.FC<{ c: Cfg }> = ({ c }) => {
  const ok = useFonts();
  const t = useCurrentFrame() / FPS;
  const blocos = (BL as unknown as Record<string, B[]>)[String(c.id)];
  const b = blocos.find((x) => t >= x.s && t < x.h);
  const fade = interpolate(t, [c.end - 0.35, c.end], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const head = interpolate(t, [0.1, 0.5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const hl: React.CSSProperties = { fontFamily: BARLOW, fontWeight: 700, fontSize: 76, lineHeight: 1.02, textTransform: "uppercase", letterSpacing: 1, textShadow: c.topFade ? "0 3px 14px rgba(0,0,0,.7)" : undefined };
  const words = b ? b.t.split(" ") : [];
  return (
    <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
      {t < c.end && <div style={{ position: "absolute", top: c.vy, left: 0, width: 1080, height: c.vh }}><OffthreadVideo src={staticFile(`${D}/base${c.id}.mp4`)} muted style={{ width: 1080, height: c.vh }} /></div>}
      {c.vy > 0 && <div style={{ position: "absolute", top: c.vy - 2, left: 0, width: 1080, height: 130, background: "linear-gradient(#000, rgba(0,0,0,0))" }} />}
      {c.vy + c.vh < 1920 && <div style={{ position: "absolute", top: c.vy + c.vh - 128, left: 0, width: 1080, height: 130, background: "linear-gradient(rgba(0,0,0,0), #000)" }} />}
      {c.topFade && <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 620, background: "linear-gradient(rgba(0,0,0,.85), rgba(0,0,0,.55) 55%, rgba(0,0,0,0))" }} />}
      {ok && t < c.end && <>
        <div style={{ position: "absolute", top: 292, left: 120, width: 840, textAlign: "center", opacity: head }}>
          <div style={{ ...hl, color: "#fff" }}>{c.l1}</div>
          <div style={{ ...hl, color: G }}>{c.l2}</div>
        </div>
        {b && <div style={{ position: "absolute", top: c.cap, left: 120, width: 840, textAlign: "center", fontFamily: INTER, fontWeight: 800, fontSize: 58, lineHeight: 1.18 }}>
          {words.map((w, i) => {
            const k = w.startsWith("^"); const txt = k ? w.slice(1) : w;
            const s = b.s + (b.e - b.s) * (i / Math.max(1, words.length));
            const p = interpolate(t, [s, s + 0.12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            return <span key={i} style={{ display: "inline-block", margin: "0 8px", color: k ? G : "#fff", opacity: p, transform: `translateY(${(1 - p) * 10}px) scale(${0.92 + 0.08 * p})`, WebkitTextStroke: "7px #000", paintOrder: "stroke fill", textShadow: "0 4px 12px rgba(0,0,0,.6)" }}>{txt}</span>;
          })}
        </div>}
      </>}
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(c.end * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio${c.id}.wav`)} />
    </AbsoluteFill>
  );
};
