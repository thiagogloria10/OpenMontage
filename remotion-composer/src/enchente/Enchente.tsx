import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// "Ninguém vai atravessar a enchente por você" — drone de uma enchente no deserto: um carro sozinho atravessando,
// dezenas de carros parados só assistindo. Identidade Foco no essencial: fundo preto, cartão com cantos arredondados,
// Barlow, dourado. Camada própria: anel dourado acompanhando o carro com a etiqueta "VOCÊ" e etiqueta
// "QUEM SÓ ASSISTE" na multidão. O círculo vermelho do vídeo original foi apagado (inpaint). Mudo.
const D = "enchente";
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b", WHITE = "#f4f1ea";
export const TOTAL_EN = 30.2;
const TROCA = 23.0; // v2: troca a frase quando ele sai da última água
const ANEL_FIM = 3.6; // v2: anel VOCÊ só no começo
// posição do carro no quadro do vídeo (1080×728), tirada do círculo vermelho original + quadros depois
const TRK: [number, number, number][] = [
  [0, 590, 315], [0.8, 605, 319], [1.5, 643, 332], [2.1, 675, 343], [2.8, 684, 346], [3.5, 684, 346], [4.1, 683, 345], [4.8, 682, 347],
  [5.5, 682, 341], [6.1, 662, 337], [6.8, 602, 338], [7.5, 544, 334], [8.1, 490, 339], [8.8, 456, 343], [9.5, 418, 355],
  [10, 390, 354], [11, 330, 366], [12, 306, 339], [13, 300, 342], [14, 285, 345], [15, 204, 384], [16, 240, 423], [17, 246, 447],
  [18, 225, 471], [19, 285, 486], [20, 330, 501], [21, 336, 531], [22, 345, 552], [23, 375, 573], [23.5, 384, 570], [23.83, 411, 591],
  [24.17, 450, 591], [24.5, 489, 591], [24.83, 525, 585], [25.17, 549, 576], [25.5, 501, 576], [25.83, 474, 576], [26.17, 465, 570],
  [26.5, 465, 561], [27.17, 465, 567], [27.83, 465, 552], [28.17, 465, 546], [28.5, 489, 549], [28.83, 510, 537], [29.17, 534, 522],
  [29.5, 546, 513], [29.83, 570, 504], [30.3, 590, 495],
];
const pos = (t: number) => {
  let i = 0;
  while (i < TRK.length - 2 && t > TRK[i + 1][0]) i++;
  const [a, x0, y0] = TRK[i], [b, x1, y1] = TRK[i + 1];
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k];
};
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const CX = 16, CY = 470, S = 1048 / 1080; // cartão

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

const Etiqueta: React.FC<{ txt: string; cor: string; fundo: string; size?: number }> = ({ txt, cor, fundo, size = 40 }) => (
  <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: size, letterSpacing: 3, color: cor, background: fundo, padding: "4px 16px 2px", borderRadius: 10, whiteSpace: "nowrap", boxShadow: "0 4px 14px rgba(0,0,0,.45)" }}>{txt}</div>
);

export const Enchente: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const [x, y] = pos(t);
  const px = CX + x * S, py = CY + y * S;
  const anel = ease(t / 0.35) * (1 - ease((t - 9.5) / 0.35)); // v4: mesmo tempo do círculo vermelho original (0–9,8 s)
  const pulso = 1 + 0.08 * Math.sin(t * 5);
  const multidao = ease((t - 1.2) / 0.4) * (1 - ease((t - 9.4) / 0.4));
  const fim = ease((t - TROCA) / 0.35);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <div style={{ position: "absolute", left: CX, top: CY, width: 1048, height: 706, borderRadius: 40, overflow: "hidden" }}>
        <OffthreadVideo src={staticFile(`${D}/video.mp4`)} muted style={{ width: 1048, height: 706 }} />
        {/* escurece de leve fora do carro (foco no "você") */}
        <AbsoluteFill style={{ background: `radial-gradient(circle at ${px - CX}px ${py - CY}px, rgba(0,0,0,0) 90px, rgba(0,0,0,${0.28 * anel}) 360px)` }} />
      </div>
      {/* anel dourado + etiqueta VOCÊ acompanhando o carro */}
      <div style={{ position: "absolute", left: px - 52, top: py - 52, width: 104, height: 104, borderRadius: 52, border: `7px solid ${GOLD}`, boxShadow: "0 0 0 2px rgba(0,0,0,.55), 0 0 18px rgba(232,176,75,.6)", opacity: anel, transform: `scale(${pulso * (0.6 + 0.4 * anel)})` }} />
      <div style={{ position: "absolute", left: px, top: py - 112, transform: "translateX(-50%)", opacity: anel }}>
        <Etiqueta txt="VOCÊ" cor="#111" fundo={GOLD} size={44} />
      </div>
      {/* etiqueta da multidão (canto de baixo à esquerda do vídeo) */}
      <div style={{ position: "absolute", left: 130, top: 905, opacity: multidao, transform: `translateY(${(1 - multidao) * 12}px)` }}>
        <Etiqueta txt="QUEM SÓ ASSISTE" cor={WHITE} fundo="rgba(10,10,10,.78)" />
        <div style={{ width: 4, height: 70, background: WHITE, opacity: 0.8, marginLeft: 40 }} />
      </div>
      {/* frase de cima: hook → virada */}
      <div style={{ position: "absolute", left: 120, width: 840, top: 238, height: 200, fontFamily: BARLOW, fontWeight: 700, fontSize: 82, lineHeight: 1.02, letterSpacing: 1, textAlign: "center" }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, opacity: 1 - fim }}>
          <div style={{ color: WHITE, whiteSpace: "nowrap" }}>NINGUÉM VAI ATRAVESSAR</div>
          <div style={{ color: GOLD, whiteSpace: "nowrap" }}>A ENCHENTE POR VOCÊ.</div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, opacity: fim, transform: `translateY(${(1 - fim) * 18}px)` }}>
          <div style={{ color: WHITE, whiteSpace: "nowrap" }}>OU VOCÊ ATRAVESSA,</div>
          <div style={{ color: GOLD, whiteSpace: "nowrap" }}>OU FICA ASSISTINDO.</div>
        </div>
      </div>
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
