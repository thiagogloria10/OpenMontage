import React from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, staticFile, useCurrentFrame, interpolate } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Vídeo original sem mexer (só sem marca de outro criador) + águia da Foco em cima + encerramento.
export const FPS = 30;
const D = "lote_foco";
export type Cfg = { id: number; end: number; vh: number };
export const CFGS: Cfg[] = [
  { id: 1, end: 31.0, vh: 826 },
  { id: 2, end: 29.4, vh: 1080 },
  { id: 3, end: 39.18, vh: 1920 },
  { id: 4, end: 61.95, vh: 1920 },
  { id: 5, end: 68.1, vh: 1080 },
];
export const total = (c: Cfg) => c.end + CARTAO_DUR;

export const LoteFoco: React.FC<{ c: Cfg }> = ({ c }) => {
  const t = useCurrentFrame() / FPS;
  const fade = interpolate(t, [c.end - 0.3, c.end], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const vy = Math.round((1920 - c.vh) / 2);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {t < c.end && <div style={{ position: "absolute", top: vy, left: 0, width: 1080, height: c.vh }}><OffthreadVideo src={staticFile(`${D}/base${c.id}.mp4`)} muted style={{ width: 1080, height: c.vh }} /></div>}
      <AbsoluteFill style={{ background: "#000", opacity: fade }} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 }} />
      <Sequence from={Math.round(c.end * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio${c.id}.wav`)} />
    </AbsoluteFill>
  );
};
