import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

// Rampa — em cima o vídeo INTEIRO (velocidade normal); embaixo uma FOTO só (a queda congelada, zoom lento);
// no meio a faixa vermelha com bordas e pontas RASGADAS (papel), com a legenda — único texto do vídeo. Mudo.
const D = "nao_e_assim";
const BARLOW = "'Barlow Condensed', sans-serif";
const RED = "#d21f1a";
export const TOTAL_RAMPA = 16.17;
const LEG: [number, string][] = [[0, "O QUE TE DISSERAM\nNÃO É O SEU LIMITE."]];
const DESTAQUE = "LIMITE"; // palavra pintada de dourado (estilos E e F)

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { x = clamp01(x); return 1 - Math.pow(1 - x, 3); };

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

// contorno de papel rasgado: bordas de cima/baixo serrilhadas e pontas irregulares (pseudoaleatório fixo)
const rasgado = (w: number, h: number, amp: number, seed: number, inset = 0) => {
  let s = seed;
  const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  const pts: [number, number][] = [];
  const x0 = inset + 18, x1 = w - inset - 18;
  for (let x = x0; x <= x1; x += 9 + rnd() * 14) pts.push([x, inset + rnd() * amp]);                    // topo
  for (let y = inset + amp; y <= h - inset - amp; y += 10 + rnd() * 16) pts.push([x1 + rnd() * 22 - 4, y]); // ponta direita
  for (let x = x1; x >= x0; x -= 9 + rnd() * 14) pts.push([x, h - inset - rnd() * amp]);                // baixo
  for (let y = h - inset - amp; y >= inset + amp; y -= 10 + rnd() * 16) pts.push([x0 - rnd() * 22 + 4, y]); // ponta esquerda
  return "M" + pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" L") + " Z";
};

// v3: mesma animação da v2 (estica + texto desliza + brilho); 3 designs para escolher (ESTILO):
// "A" = faixa inclinada com sombra preta deslocada (estilo manchete); "B" = faixa vermelha lisa de ponta a ponta com
// filetes brancos finos; "C" = pincelada vermelha (borda irregular de tinta).
type Est = "A" | "B" | "C" | "D" | "E" | "F" | "G";
export const ESTILO: Est = "F"; // v15: papel rasgado com MEDO dourado // v4: escolhida a pincelada grossa
const Faixa: React.FC<{ t: number; estilo?: Est }> = ({ t, estilo = ESTILO }) => {
  const k = LEG.reduce((acc, [a], i) => (t >= a ? i : acc), 0);
  const [a, txt] = LEG[k];
  const estica = 1; // quadro 0 já com a faixa inteira (análise da Rampa v15)
  const txtIn = 1; // texto completo desde o quadro 0
  const brilho = ((t - 0.6) % 4) / 0.9;
  const texto = (size: number) => (
    <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: size, letterSpacing: 2, color: "#fff", WebkitTextStroke: "7px #111", paintOrder: "stroke fill", whiteSpace: "pre", textAlign: "center", lineHeight: 1.0, fontStyle: "italic",
      transform: `translateX(${(1 - txtIn) * 60}px) skewX(-8deg)`, opacity: txtIn, textShadow: "0 4px 0 #111", position: "relative" }}>{txt}</div>
  );
  const shine = <div style={{ position: "absolute", top: 0, bottom: 0, width: 160, left: -200 + brilho * 1240, background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,.3), rgba(255,255,255,0))", transform: "skewX(-20deg)" }} />;
  if (estilo === "A") {
    const box = (bg: string, dx: number, dy: number, extra: React.CSSProperties = {}) => (
      <div style={{ position: "absolute", left: 110 + dx, width: 860, top: dy, height: 132, background: bg, transform: `skewX(-12deg) scaleX(${estica})`, transformOrigin: "50% 50%", ...extra }} />
    );
    return (
      <div style={{ position: "absolute", left: 0, top: 856, width: 1080, height: 150, transform: "rotate(-2deg)" }}>
        {box("#0b0b0b", 14, 14)}
        {box("linear-gradient(#ef3a2f, #c5160f)", 0, 0, { boxShadow: "inset 0 3px 0 rgba(255,255,255,.35)", overflow: "hidden" })}
        <div style={{ position: "absolute", left: 110, width: 860, top: 0, height: 132, overflow: "hidden", transform: "skewX(-12deg)", opacity: estica }}>{shine}</div>
        <div style={{ position: "absolute", left: 110, width: 860, top: 0, height: 132, display: "flex", alignItems: "center", justifyContent: "center" }}>{texto(70)}</div>
      </div>
    );
  }
  if (estilo === "B") {
    return (
      <div style={{ position: "absolute", left: -40, width: 1160, top: 860, height: 128, transform: "rotate(-2deg)", filter: "drop-shadow(0 10px 20px rgba(0,0,0,.55))" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#e8322a, #b8140e)", transform: `scaleX(${estica})`, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 0, right: 0, top: 10, height: 3, background: "rgba(255,255,255,.9)" }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 10, height: 3, background: "rgba(255,255,255,.9)" }} />
          {shine}
        </div>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{texto(70)}</div>
      </div>
    );
  }
  // opções novas (escolha 01/12): D fita adesiva, E advertência, F papel rasgado, G pincelada dupla
  const rico = (size: number, hi: string, hiCor: string, base: React.CSSProperties) => (
    <div style={{ fontFamily: BARLOW, fontWeight: 700, fontSize: size, letterSpacing: 2, whiteSpace: "pre", textAlign: "center", lineHeight: 1.0, fontStyle: "italic",
      transform: `translateX(${(1 - txtIn) * 60}px) skewX(-8deg)`, opacity: txtIn, position: "relative", ...base }}>
      {txt.split(hi).map((parte, i, arr) => <React.Fragment key={i}>{parte}{i < arr.length - 1 ? <span style={{ color: hiCor }}>{hi}</span> : null}</React.Fragment>)}
    </div>
  );
  if (estilo === "D") {
    // fita adesiva vermelha: pontas serrilhadas, levemente translúcida, listras finas de textura
    const zz = (lado: "e" | "d") => Array.from({ length: 11 }, (_, i) => { const y = (i / 10) * 100; const x = i % 2 ? 2.2 : 0; return lado === "e" ? `${x}% ${y}%` : `${100 - x}% ${100 - y}%`; }).join(",");
    return (
      <div style={{ position: "absolute", left: 60, width: 960, top: 820, height: 212, transform: `rotate(-3deg) scaleX(${estica})`, filter: "drop-shadow(0 8px 12px rgba(0,0,0,.7)) drop-shadow(0 20px 36px rgba(0,0,0,.6))" }}>
        <div style={{ position: "absolute", inset: 0, clipPath: `polygon(${zz("e")},${zz("d")})`, background: "repeating-linear-gradient(0deg, rgba(255,255,255,.05) 0 2px, rgba(0,0,0,0) 2px 7px), linear-gradient(#c0101a, #8e0610)", opacity: 0.95 }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 26, background: "linear-gradient(rgba(255,255,255,.18), rgba(255,255,255,0))", clipPath: `polygon(${zz("e")},${zz("d")})` }} />
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{texto(72)}</div>
      </div>
    );
  }
  if (estilo === "E") {
    // advertência: faixa preta com bordas de listras diagonais vermelho/preto; MEDO em vermelho
    const listra = { position: "absolute" as const, left: 0, right: 0, height: 22, background: "repeating-linear-gradient(-45deg, #b00712 0 22px, #0b0b0b 22px 44px)" };
    return (
      <div style={{ position: "absolute", left: -40, width: 1160, top: 812, height: 228, transform: "rotate(-2deg)", filter: "drop-shadow(0 8px 12px rgba(0,0,0,.75)) drop-shadow(0 22px 40px rgba(0,0,0,.8))" }}>
        <div style={{ position: "absolute", inset: 0, background: "linear-gradient(#1c1c1c, #070707)", transform: `scaleX(${estica})`, overflow: "hidden" }}>
          <div style={{ ...listra, top: 0 }} /><div style={{ ...listra, bottom: 0 }} />
        </div>
        <div style={{ position: "absolute", left: 160, width: 840, top: 0, height: 228, display: "flex", alignItems: "center", justifyContent: "center" }}>{rico(74, DESTAQUE, "#e8b04b", { color: "#fff" })}</div>
      </div>
    );
  }
  if (estilo === "F") {
    // v2 DINÂMICA: completa desde o quadro 0; flutua devagar, balança, brilho passando no papel,
    // "pancada" (escala) nas falas fortes e LIMITE pulsando em dourado.
    const BATIDAS = [5.6, 7.0, 15.15];
    const pancada = BATIDAS.reduce((m, b) => { const d = t - b; return d >= 0 && d < 0.45 ? Math.max(m, Math.sin((d / 0.45) * Math.PI) * (1 - d / 0.45)) : m; }, 0);
    const flut = Math.sin(t * 1.7) * 7;
    const giro = -2 + Math.sin(t * 1.1) * 0.7;
    const esc = 1 + pancada * 0.07 + Math.sin(t * 2.3) * 0.006;
    const varre = ((t + 1.2) % 3.2) / 1.1; // brilho a cada 3,2 s
    const pulso = 0.5 + 0.5 * Math.sin(t * 3.4);
    const ouro = `rgb(${Math.round(201 + 20 * pulso)},${Math.round(146 + 22 * pulso)},${Math.round(46 + 10 * pulso)})`;
    return (
      <div style={{ position: "absolute", left: -40, width: 1160, top: 250, height: 216, transform: `translateY(${flut}px) rotate(${giro}deg) scale(${esc})`, filter: "drop-shadow(0 8px 12px rgba(0,0,0,.7)) drop-shadow(0 22px 40px rgba(0,0,0,.75))" }}>
        <svg width="1160" height="216" style={{ position: "absolute", inset: 0 }}>
          <defs><clipPath id="papel"><path d={rasgado(1160, 216, 16, 7)} /></clipPath>
            <linearGradient id="luz" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient></defs>
          <path d={rasgado(1160, 216, 16, 7)} fill="#efe9de" />
          <g clipPath="url(#papel)"><rect x={-300 + varre * 1700} y="-40" width="220" height="300" fill="url(#luz)" transform={`skewX(-20)`} /></g>
        </svg>
        <div style={{ position: "absolute", left: 160, width: 840, top: 0, height: 216, display: "flex", alignItems: "center", justifyContent: "center" }}>{rico(76, DESTAQUE, ouro, { color: "#141414" })}</div>
      </div>
    );
  }
  if (estilo === "G") {
    // pincelada dupla: uma preta atrás, deslocada, e a vermelha na frente; texto branco com contorno
    const pinc = (fill: string, id: string, seed: number) => (
      <svg width="1160" height="208" viewBox="0 0 1160 176" preserveAspectRatio="none" style={{ position: "absolute", inset: 0 }}>
        <defs><filter id={id} x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03 0.35" numOctaves="3" seed={seed} /><feDisplacementMap in="SourceGraphic" scale="24" /></filter></defs>
        <path d="M0 26 Q 580 8 1160 22 L 1160 154 Q 580 170 0 150 Z" fill={fill} filter={`url(#${id})`} />
      </svg>
    );
    return (
      <div style={{ position: "absolute", left: -40, width: 1160, top: 822, height: 208, transform: "rotate(-2deg)", filter: "drop-shadow(0 8px 14px rgba(0,0,0,.6))" }}>
        <div style={{ position: "absolute", inset: 0, transform: `translate(14px, 18px) rotate(2.5deg) scaleX(${estica})` }}>{pinc("#0a0a0a", "tintaP", 11)}</div>
        <div style={{ position: "absolute", inset: 0, transform: `scaleX(${estica})` }}>{pinc("#9a0510", "tintaV", 3)}</div>
        <div style={{ position: "absolute", left: 160, width: 760, top: 0, height: 208, display: "flex", alignItems: "center", justifyContent: "center" }}>{texto(72)}</div>
      </div>
    );
  }
  // C (v4): pincelada GROSSA de ponta a ponta (tamanho da B, formato da C)
  return (
    <div style={{ position: "absolute", left: -40, width: 1160, top: 822, height: 208, transform: "rotate(-2deg)", filter: "drop-shadow(0 8px 12px rgba(0,0,0,.75)) drop-shadow(0 22px 40px rgba(0,0,0,.85)) drop-shadow(0 -6px 18px rgba(0,0,0,.5))" }}>
      <svg width="1160" height="208" viewBox="0 0 1160 176" preserveAspectRatio="none" style={{ position: "absolute", inset: 0, transform: `scaleX(${estica})`, transformOrigin: "50% 50%" }}>
        <defs>
          <filter id="tinta" x="-5%" y="-20%" width="110%" height="140%"><feTurbulence type="fractalNoise" baseFrequency="0.03 0.35" numOctaves="3" seed="3" /><feDisplacementMap in="SourceGraphic" scale="22" /></filter>
          <linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a8070f" /><stop offset=".55" stopColor="#8a0303" /><stop offset="1" stopColor="#5e0000" /></linearGradient>
        </defs>
        <path d="M0 26 Q 580 8 1160 22 L 1160 154 Q 580 170 0 150 Z" fill="url(#pg)" filter="url(#tinta)" />
      </svg>
      <div style={{ position: "absolute", left: 160, width: 760, top: 0, height: 208, display: "flex", alignItems: "center", justifyContent: "center" }}>{texto(72)}</div>
    </div>
  );
};

export const Rampa: React.FC<{ estilo?: Est }> = ({ estilo }) => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* v2: vídeo em tela cheia (sem a foto embaixo) */}
      <OffthreadVideo src={staticFile(`${D}/video_cheio.mp4`)} muted style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920 }} />
      <Faixa t={t} estilo={estilo} />
      <div style={{ position: "absolute", left: 0, top: 1556, width: 1080, height: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW, filter: "drop-shadow(0 2px 8px rgba(0,0,0,.85))" }}>
        <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
          <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
