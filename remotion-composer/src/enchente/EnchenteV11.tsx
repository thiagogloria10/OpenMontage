import React, { useEffect, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import dados from "../../public/enchente/quadro_v11.json";

// v9 — 11,8 s, quadrado 1080 na largura toda (y 440–1520) acompanhando o carro; sem o círculo deles (apagado);
// marcador próprio: etiqueta "VOCÊ" com triângulo dourado fino apontando para o carro, o vídeo todo;
// "QUEM SÓ ASSISTE" enquanto a multidão aparece; frase troca quando ele sai da última água; sem assinatura. Mudo.
const D = "enchente";
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b", WHITE = "#f4f1ea";
type Q = { t: number; cx: number; cy: number; mx: number; my: number; sc: number };
const QS: Q[] = (dados as any).q;
export const TOTAL_V11: number = (dados as any).total;
const SQ = 440;
const TROCA = 23.6; // ele sai da última água (~23,6 s da fonte)
const CIRCULO_FIM = 9.8; // v10: círculo original dourado (dourar.py) até aqui; depois volta o triângulo

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

export const EnchenteV11: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const q = QS[Math.min(QS.length - 1, frame)];
  // suaviza o tracking (média de 5 quadros)
  const win = QS.slice(Math.max(0, frame - 2), frame + 3);
  const cx = win.reduce((s, w) => s + w.cx, 0) / win.length;
  const cy = win.reduce((s, w) => s + w.cy, 0) / win.length + SQ;
  const lx = Math.max(200, Math.min(880, cx));
  const multidao = ease((t - 0.8) / 0.4) * (1 - ease((t - 5.0) / 0.4)) * (q.mx > 150 ? 1 : 0);
  const fim = ease((t - TROCA) / 0.3);
  const pop = 1 + 0.12 * (1 - clamp01((t - 0.35) / 0.3));
  const comCirculo = t < CIRCULO_FIM;
  const sc = win.reduce((s, w) => s + w.sc, 0) / win.length;
  const topo = comCirculo ? cy - 90 * sc - 72 : cy - 150;
  const tri = 0; // v12: sem triângulo
  const lab = ease((t - 0.35) / 0.3) * (1 - ease((t - (CIRCULO_FIM - 0.3)) / 0.3)); // v12: VOCÊ sai junto com o círculo
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <div style={{ position: "absolute", left: 0, top: SQ, width: 1080, height: 1080, overflow: "hidden" }}>
        <OffthreadVideo src={staticFile(`${D}/base_v11.mp4`)} muted style={{ width: 1080, height: 1080 }} />
        <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,.35) 0%, rgba(0,0,0,0) 14%, rgba(0,0,0,0) 66%, rgba(0,0,0,.55) 84%, rgba(0,0,0,1) 100%)" }} />
      </div>
      {/* marcador próprio: etiqueta VOCÊ + triângulo fino apontando para o carro */}
      <div style={{ position: "absolute", left: lx, top: topo, opacity: lab, transform: `translateX(-50%) scale(${pop})`, display: "flex", flexDirection: "column", alignItems: "center", filter: "drop-shadow(0 4px 10px rgba(0,0,0,.6))" }}>
        <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 52, letterSpacing: 4, color: "#111", background: GOLD, padding: "4px 20px 2px", borderRadius: 10 }}>VOCÊ</div>
        <svg width="40" height="70" viewBox="0 0 40 70" style={{ marginLeft: (cx - lx) * 2, opacity: tri }}>
          <path d="M20 68 L6 22 L34 22 Z" fill="none" stroke={GOLD} strokeWidth="5" strokeLinejoin="round" />
        </svg>
      </div>
      {/* multidão */}
      <div style={{ position: "absolute", left: Math.max(130, q.mx - 90), top: q.my + SQ - 150, opacity: multidao, display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
        <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: 42, letterSpacing: 3, color: WHITE, background: "rgba(10,10,10,.8)", padding: "4px 16px 2px", borderRadius: 10 }}>QUEM SÓ ASSISTE</div>
        <div style={{ width: 4, height: 70, background: WHITE, opacity: 0.85, marginLeft: 46 }} />
      </div>
      {/* frase logo acima do quadrado */}
      <div style={{ position: "absolute", left: 120, width: 840, top: 238, height: 186, fontFamily: BARLOW, fontWeight: 700, fontSize: 82, lineHeight: 1.02, letterSpacing: 1, textAlign: "center" }}>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, opacity: 1 - fim }}>
          <div style={{ color: WHITE, whiteSpace: "nowrap" }}>NINGUÉM VAI ATRAVESSAR</div>
          <div style={{ color: GOLD, whiteSpace: "nowrap" }}>A ENCHENTE POR VOCÊ.</div>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, opacity: fim, transform: `translateY(${(1 - fim) * 16}px)` }}>
          <div style={{ color: WHITE, whiteSpace: "nowrap" }}>OU VOCÊ ATRAVESSA,</div>
          <div style={{ color: GOLD, whiteSpace: "nowrap" }}>OU FICA PRA TRÁS.</div>
        </div>
      </div>
      {/* v13: assinatura da marca */}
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
