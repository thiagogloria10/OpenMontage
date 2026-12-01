import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Img, OffthreadVideo, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import dados from "../../public/cariani_burro/legenda.json";

// Corte de podcast no formato viral: gancho no 1º segundo (conclusão primeiro), vertical fechado no rosto,
// jump cuts sem pausas + punch-in alternado, frase fixa em cima, legenda dinâmica palavra por palavra
// (2–3 palavras por vez, palavra falada em dourado e maior), assinatura da marca.
const D = "cariani_burro";
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b", WHITE = "#ffffff";
type P = { w: string; s: number; e: number };
const PALAVRAS: P[] = (dados as any).palavras;
export const TOTAL_CORTE: number = (dados as any).total;
const TRECHOS: { ini: number }[] = (dados as any).trechos;
const CHAVE = ["grande", "burro", "burros", "inteligente", "inteligentes", "errado", "acrescentar", "silêncio", "aprendendo", "ego", "crescer", "vaidosos", "vaidoso", "melhor", "humilde", "caladinho", "aprender", "sala", "outra", "mesmo"];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const limpa = (w: string) => w.replace(/[.,!?;:…"]/g, "");

// páginas de até 3 palavras, quebrando em pontuação ou pausa
const PAGINAS: P[][] = (() => {
  const out: P[][] = [];
  let cur: P[] = [];
  PALAVRAS.forEach((p, i) => {
    const prev = PALAVRAS[i - 1];
    if (cur.length && (cur.length >= 3 || (prev && /[.,!?]$/.test(prev.w)) || (prev && p.s - prev.e > 0.35))) { out.push(cur); cur = []; }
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
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

const Legenda: React.FC<{ t: number }> = ({ t }) => {
  const k = PAGINAS.findIndex((pg, i) => t >= pg[0].s - 0.06 && (i === PAGINAS.length - 1 || t < PAGINAS[i + 1][0].s - 0.06));
  if (k < 0) return null;
  const pg = PAGINAS[k];
  const desde = t - (pg[0].s - 0.06);
  const entra = 0.85 + 0.15 * clamp01(desde / 0.08);
  return (
    <div style={{ position: "absolute", left: 120, width: 840, top: 1150, display: "flex", flexWrap: "wrap", justifyContent: "center", alignItems: "center",  transform: `scale(${entra})` }}>
      {pg.map((p, i) => {
        const ativo = t >= p.s - 0.03 && t < (pg[i + 1] ? pg[i + 1].s - 0.03 : p.e + 0.4);
        const dito = t >= p.s - 0.03;
        const chave = CHAVE.includes(limpa(p.w).toLowerCase());
        const pop = ativo ? 1 + 0.1 * (1 - clamp01((t - p.s) / 0.12)) : 1;
        return (
          <span key={i} style={{
            display: "inline-block", margin: "0 24px", transformOrigin: "50% 60%", fontFamily: BARLOW, fontWeight: 700, fontSize: 104, lineHeight: 1.05, letterSpacing: 1,
            color: ativo ? GOLD : chave && dito ? GOLD : WHITE, opacity: dito ? 1 : 0.55,
            transform: `scale(${(ativo ? 1.08 : 1) * pop})`, WebkitTextStroke: "11px #000", paintOrder: "stroke fill",
            textShadow: "0 6px 18px rgba(0,0,0,.65)",
          }}>{limpa(p.w).toUpperCase()}</span>
        );
      })}
    </div>
  );
};

export const Corte: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  // pequeno "respiro" de zoom em cada trecho (dá movimento ao plano parado)
  const ini = [...TRECHOS].reverse().find((s) => t >= s.ini)?.ini ?? 0;
  const z = 1 + Math.min(0.04, (t - ini) * 0.012);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${z})` }}>
        <OffthreadVideo src={staticFile(`${D}/base_vertical.mp4`)} style={{ width: 1080, height: 1920 }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "linear-gradient(rgba(0,0,0,.88) 0%, rgba(0,0,0,.66) 15%, rgba(0,0,0,.3) 23%, rgba(0,0,0,0) 32%, rgba(0,0,0,0) 55%, rgba(0,0,0,.45) 75%, rgba(0,0,0,.75) 100%)" }} />
      {/* frase fixa (gancho) */}
      <div style={{ position: "absolute", left: 120, width: 840, top: 238, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 80, lineHeight: 1.02, letterSpacing: 1, textShadow: "0 4px 14px rgba(0,0,0,.8)" }}>
        <div style={{ color: WHITE }}>SEJA O BURRO</div>
        <div style={{ color: GOLD }}>ENTRE OS INTELIGENTES.</div>
      </div>
      <Legenda t={t} />
      <div style={{ position: "absolute", left: 0, top: 1400, width: 1080, height: 96, filter: "drop-shadow(0 2px 8px rgba(0,0,0,.85))", display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW }}>
        <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
          <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
