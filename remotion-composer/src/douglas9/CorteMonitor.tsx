import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import dados from "../../public/douglas9/legenda.json";
import geo from "../../public/douglas9/geo.json";
import { Audio, Easing, interpolate } from "remotion";

// Corte de podcast no formato viral: gancho no 1º segundo (conclusão primeiro), vertical fechado no rosto,
// jump cuts sem pausas + punch-in alternado, frase fixa em cima, legenda dinâmica palavra por palavra
// (2–3 palavras por vez, palavra falada em dourado e maior), assinatura da marca.
const D = "douglas9";
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b", WHITE = "#ffffff";
type P = { w: string; s: number; e: number };
const PALAVRAS: P[] = (dados as any).palavras;
export const TOTAL_CM: number = (dados as any).total;
const TRECHOS: { ini: number }[] = (dados as any).trechos;
const ZOOM_FINAL = 1.24; // aproximação do monitor no fim (conferir área segura)
const CHAVE = ["arquibancada", "arena", "coragem", "absurda", "fácil", "nome", "reta", "valor", "cara", "fazer", "rico", "hora", "outra", "20", "anos", "7", "quebrei", "oitava", "acertei", "erro", "fome", "obcecado", "obsessão", "vida", "mudar", "funcionar", "verdade"];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const limpa = (w: string) => w.replace(/[.,!?;:…"]/g, "");

// páginas de até 3 palavras, quebrando em pontuação ou pausa
const PAGINAS: P[][] = (() => {
  const out: P[][] = [];
  let cur: P[] = [];
  PALAVRAS.forEach((p, i) => {
    const prev = PALAVRAS[i - 1];
    if (cur.length && (cur.length >= 5 || (prev && /[.,!?]$/.test(prev.w)) || (prev && p.s - prev.e > 0.35))) { out.push(cur); cur = []; }
    cur.push(p);
  });
  if (cur.length) out.push(cur);
  return out;
})();

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    const f4 = new FontFace("Inter", `url(${staticFile(`${D}/inter-latin-400-normal.woff2`)})`, { weight: "400" });
    Promise.all([f7.load(), f6.load(), f4.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

const Legenda: React.FC<{ t: number }> = ({ t }) => {
  const k = PAGINAS.findIndex((pg, i) => t >= pg[0].s - 0.06 && (i === PAGINAS.length - 1 || t < PAGINAS[i + 1][0].s - 0.06));
  if (k < 0) return null;
  const pg = PAGINAS[k];
  const desde = t - (pg[0].s - 0.06);
  const op = clamp01(desde / 0.08);
  return (
    <div style={{ position: "absolute", left: 140, width: 800, top: 1240, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center", opacity: op, transform: `translateY(${(1 - op) * 8}px)` }}>
      {pg.map((p, i) => {
        const ativo = t >= p.s - 0.03 && t < (pg[i + 1] ? pg[i + 1].s - 0.03 : p.e + 0.4);
        return (
          <span key={i} style={{
            display: "inline-block", margin: "0 9px", fontFamily: "Inter, sans-serif", fontWeight: 400, fontSize: 54, lineHeight: 1.2,
            color: ativo ? GOLD : WHITE, WebkitTextStroke: "3px rgba(0,0,0,.85)", paintOrder: "stroke fill",
            textShadow: "0 3px 12px rgba(0,0,0,.85)",
          }}>{limpa(p.w).toLowerCase()}</span>
        );
      })}
    </div>
  );
};

export const CorteMonitor: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // câmera aproximando devagar do monitor enquanto ele fala
  const T = TOTAL_CM;
  const zc = interpolate(t, [0, T], [1.0, ZOOM_FINAL], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.sin) });
  const m = (geo as any).m as number[];
  const tela = (extra: React.CSSProperties, filtro: string) => (
    <div style={{ position: "absolute", left: 0, top: 0, width: 1240, height: 798, transformOrigin: "0 0", transform: `matrix3d(${m.join(",")})`, ...extra }}>
      <OffthreadVideo muted src={staticFile(`${D}/tela.mp4`)} style={{ width: 1240, height: 798, filter: filtro }} />
    </div>
  );
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <AbsoluteFill style={{ transform: `scale(${zc})`, transformOrigin: `${(geo as any).centro[0]}px ${(geo as any).centro[1]}px` }}>
        <Img src={staticFile(`${D}/fundo.png`)} style={{ position: "absolute", width: 1080, height: 1920 }} />
        {/* luz da tela vazando na parede, na moldura e na mesa */}
        <div style={{ position: "absolute", inset: 0, mixBlendMode: "screen", opacity: 0.38 }}>
          {tela({ transform: `matrix3d(${m.join(",")}) translate(620px,399px) scale(1.35) translate(-620px,-399px)` }, "blur(40px) brightness(0.9)")}
        </div>
        {tela({ overflow: "hidden", background: "#000" }, "blur(0.7px) brightness(0.82) contrast(0.88) saturate(0.82) sepia(0.06) hue-rotate(-6deg)")}
        {/* cara de tela: preto levantado, linhas de pixel, reflexo do vidro, luz do abajur, vinheta */}
        <div style={{ position: "absolute", left: 0, top: 0, width: 1240, height: 798, transformOrigin: "0 0", transform: `matrix3d(${m.join(",")})`, pointerEvents: "none",
          background: [
            "linear-gradient(118deg, rgba(255,255,255,.10) 0%, rgba(255,255,255,.03) 30%, rgba(255,255,255,0) 42%)",
            "radial-gradient(ellipse at 105% 45%, rgba(255,150,60,.16) 0%, rgba(255,150,60,0) 45%)",
            "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,.38) 100%)",
            "repeating-linear-gradient(0deg, rgba(0,0,0,.10) 0px, rgba(0,0,0,.10) 1px, rgba(0,0,0,0) 1px, rgba(0,0,0,0) 4px)",
            "repeating-linear-gradient(90deg, rgba(255,0,0,.025) 0px, rgba(0,255,0,.025) 1px, rgba(0,0,255,.025) 2px, rgba(0,0,0,0) 3px)",
            "rgba(30,30,45,.10)",
          ].join(",") }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,0) 0%, rgba(0,0,0,0) 60%, rgba(0,0,0,.35) 72%, rgba(0,0,0,.7) 100%)" }} />
      <Legenda t={t} />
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
