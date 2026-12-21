import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame } from "remotion";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";

// Formato: frase fixa em cima (faixa preta) + filmagem real embaixo, música, cartão final.
// Filmagem subaquática de um tubarão-branco coberto de cicatrizes passando de perto.
const D = "aguentar_pior";
const INTER = "InterAP";
export const FPS = 30;
export const CLIP = 15.85;            // duração da filmagem
export const CARD_T = CLIP;           // cartão entra quando a filmagem acaba
export const TOTAL = CARD_T + CARTAO_DUR;
const GOLD = "#e8b04b";
const BG = "#000000";
const c = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };
const r = (t: number, a: number, b: number) => interpolate(t, [a, b], [0, 1], c);
const eo = (x: number) => 1 - Math.pow(1 - x, 3);

// faixa do vídeo
const VY = 596, VW = 1080, VH = 1014;

const Linha: React.FC<{ t: number; at: number; cor: string; children: React.ReactNode; brilho?: number }> = ({ t, at, cor, children, brilho = 0 }) => {
  const k = eo(r(t, at, at + 0.55));
  return (
    <div style={{
      fontFamily: INTER, fontWeight: 800, fontSize: 74, lineHeight: "88px", letterSpacing: -0.5, color: cor,
      opacity: k, transform: `translateY(${(1 - k) * 18}px)`, filter: `blur(${(1 - k) * 6}px)`,
      textShadow: brilho > 0 ? `0 0 ${18 + 22 * brilho}px rgba(232,176,75,${0.35 + 0.4 * brilho})` : "0 0 14px rgba(232,176,75,.28)",
    }}>{children}</div>
  );
};

export const AguentarPior: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
    ];
    Promise.all(fs.map((x) => x.load())).then((l) => { l.forEach((x) => document.fonts.add(x)); return document.fonts.ready; }).then(() => continueRender(h));
  }, [h]);

  // brilho dourado em "o pior" quando as cicatrizes enchem a tela
  const brilho = Math.max(0, Math.sin(Math.PI * r(t, 6.2, 9.0)));
  // filmagem: entra com fade e um leve zoom contínuo
  const vin = eo(r(t, 0.0, 0.8));
  const vout = 1 - r(t, CLIP - 0.6, CLIP);
  const zoom = 1.0 + 0.035 * r(t, 0, CLIP);
  const fimTexto = 1 - r(t, CLIP - 0.45, CLIP);

  return (
    <AbsoluteFill style={{ background: BG }}>
      {/* filmagem */}
      <div style={{ position: "absolute", left: 0, top: VY, width: VW, height: VH, overflow: "hidden", opacity: vin * vout }}>
        <OffthreadVideo src={staticFile(`${D}/faixa.mp4`)} muted style={{ width: VW, height: VH, transform: `scale(${zoom})`, transformOrigin: "50% 50%" }} />
        {/* vinheta e bordas que somem no preto */}
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse 75% 70% at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%)" }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 190, background: "linear-gradient(#000 0%, rgba(0,0,0,.6) 40%, rgba(0,0,0,0))" }} />
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 160, background: "linear-gradient(rgba(0,0,0,0), #000)" }} />
      </div>

      {/* frase fixa em cima */}
      <div style={{ position: "absolute", top: 300, left: 120, width: 840, textAlign: "center", opacity: fimTexto }}>
        <Linha t={t} at={0.25} cor="#ffffff">PARA SER O MELHOR,</Linha>
        <Linha t={t} at={0.85} cor={GOLD} brilho={brilho}>VOCÊ PRECISA</Linha>
        <Linha t={t} at={1.15} cor={GOLD} brilho={brilho}>AGUENTAR O PIOR.</Linha>
      </div>

      {/* marca d'água */}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65 * fimTexto }} />

      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
