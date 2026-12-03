import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import PAL from "./palavras.json";

// "Checklist em loop: não abra o WhatsApp antes de decidir as 3 coisas do dia" — formato Pictograma.
// Fundo preto, traço branco, dourado da marca; única outra cor: verde do app. Termina igual começa (loop).
const D = "whatsapp_checklist";
export const TOTAL = 14.0;
const BARLOW = "'Barlow Condensed', sans-serif";
const GOLD = "#e8b04b", WHITE = "#ffffff", GREEN = "#25D366";
type P = { w: string; s: number; e: number };
const PALAVRAS = PAL as P[];
const c01 = (x: number) => Math.max(0, Math.min(1, x));
const lin = (t: number, a: number, b: number) => c01((t - a) / (b - a));
const eo = (x: number) => 1 - Math.pow(1 - x, 3);
const back = (x: number) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const limpa = (w: string) => w.replace(/[.,!?;:…"]/g, "");

// tempos (s)
const T = { click: 2.05, burst: 2.12, cut: 3.9, lock: 4.0, lista: 5.05, row: [6.64, 8.29, 9.28], check: [7.75, 8.85, 10.5], brilho: 11.13, abre: 12.55, cai: 12.75, some: 13.25 };
const ROWS = ["TAREFA Nº 1", "TREINO", "AJUDAR ALGUÉM"];
const ICX = 540, ICY = 690, ICR = 125;

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};

const PAGINAS: P[][] = (() => {
  const out: P[][] = []; let cur: P[] = [];
  PALAVRAS.forEach((p, i) => {
    const prev = PALAVRAS[i - 1];
    if (cur.length && (cur.length >= 3 || (prev && /[.,!?:]$/.test(prev.w)) || (prev && p.s - prev.e > 0.35))) { out.push(cur); cur = []; }
    cur.push(p);
  });
  if (cur.length) out.push(cur);
  return out;
})();

const Legenda: React.FC<{ t: number }> = ({ t }) => {
  const k = PAGINAS.findIndex((pg, i) => t >= pg[0].s - 0.06 && (i === PAGINAS.length - 1 || t < PAGINAS[i + 1][0].s - 0.06));
  if (k < 0) return null;
  const pg = PAGINAS[k];
  const fim = pg[pg.length - 1].e + 0.5;
  if (k === PAGINAS.length - 1 && t > fim) return null;
  const entra = 0.85 + 0.15 * c01((t - (pg[0].s - 0.06)) / 0.08);
  return (
    <div style={{ position: "absolute", left: 120, width: 840, top: 1330, display: "flex", flexWrap: "wrap", justifyContent: "center", transform: `scale(${entra})` }}>
      {pg.map((p, i) => {
        const ativo = t >= p.s - 0.03 && t < (pg[i + 1] ? pg[i + 1].s - 0.03 : p.e + 0.4);
        const dito = t >= p.s - 0.03;
        const pop = ativo ? 1 + 0.1 * (1 - c01((t - p.s) / 0.12)) : 1;
        return (
          <span key={i} style={{ display: "inline-block", margin: "0 18px", fontFamily: BARLOW, fontWeight: 700, fontSize: 88, lineHeight: 1.05, letterSpacing: 1, color: ativo ? GOLD : WHITE, opacity: dito ? 1 : 0.5, transform: `scale(${(ativo ? 1.08 : 1) * pop})` }}>{limpa(p.w).toUpperCase()}</span>
        );
      })}
    </div>
  );
};

const PHONE = "M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z";

const Icone: React.FC<{ t: number }> = ({ t }) => {
  const travado = t >= T.lock && t < T.abre + 0.1;
  const caos = t >= T.burst && t < T.cut;
  const shake = caos ? Math.sin(t * 70) * 7 : 0;
  const clickS = t > T.click - 0.05 && t < T.click + 0.15 ? 0.93 : 1;
  const impacto = t >= T.lock && t < T.lock + 0.25 ? 1 - 0.06 * Math.sin(lin(t, T.lock, T.lock + 0.25) * Math.PI) : 1;
  const acende = lin(t, T.abre + 0.1, T.abre + 0.5) * (1 - lin(t, T.some, 13.9));
  const sat = travado ? 0.25 : 1;
  // badge: treme até ser travado; no fim volta a tremer (loop)
  const tremeBadge = t < T.lock || t > 13.6;
  const bShake = tremeBadge ? Math.sin(t * 34) * 9 * (Math.sin(t * 5) > 0 ? 1 : 0.2) : 0;
  const badgeOp = travado ? 0.35 : 1;
  return (
    <div style={{ position: "absolute", left: ICX - ICR, top: ICY - ICR, width: ICR * 2, height: ICR * 2, transform: `translateX(${shake}px) scale(${clickS * impacto * (1 + 0.06 * acende)})` }}>
      <svg width={ICR * 2} height={ICR * 2} viewBox="0 0 250 250" style={{ overflow: "visible", filter: `saturate(${sat}) brightness(${travado ? 0.55 : 1}) drop-shadow(0 0 ${40 * acende}px ${GREEN})` }}>
        <path d="M125 22 a103 103 0 1 1 -58 188 L28 228 L42 186 A103 103 0 0 1 125 22 Z" fill={GREEN} />
        <path d="M125 46 a79 79 0 1 1 -44 145 L52 202 L62 172 A79 79 0 0 1 125 46 Z" fill="none" stroke={WHITE} strokeWidth={11} strokeLinejoin="round" />
        <g transform="translate(80 80) scale(3.8)"><path d={PHONE} fill={WHITE} /></g>
      </svg>
      <div style={{ position: "absolute", right: -46, top: -26, opacity: badgeOp, transform: `rotate(${bShake}deg)`, background: WHITE, color: "#000", fontFamily: BARLOW, fontWeight: 700, fontSize: 50, lineHeight: "70px", height: 70, padding: "0 18px", borderRadius: 35, border: "5px solid #000" }}>99+</div>
    </div>
  );
};

const Cadeado: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.lock - 0.3 || t > 13.6) return null;
  const desce = eo(lin(t, T.lock - 0.3, T.lock));
  const bounce = t >= T.lock ? Math.sin(lin(t, T.lock, T.lock + 0.3) * Math.PI) * -18 * (1 - lin(t, T.lock, T.lock + 0.3)) : 0;
  const alca = -34 * eo(lin(t, T.abre, T.abre + 0.15)) + (t < T.lock ? -30 * (1 - lin(t, T.lock - 0.12, T.lock)) : 0);
  const caiP = lin(t, T.cai, T.some + 0.3);
  const y = ICY + 50 + (desce - 1) * 700 + bounce + 1100 * caiP * caiP;
  const rot = 40 * caiP;
  const op = 1 - lin(t, T.cai + 0.15, T.cai + 0.4);
  return (
    <svg width={190} height={230} viewBox="0 0 190 230" style={{ position: "absolute", left: ICX - 95, top: y - 115, opacity: op, transform: `rotate(${rot}deg)`, overflow: "visible", filter: "drop-shadow(0 10px 20px rgba(0,0,0,.7))" }}>
      <path d={`M48 ${112 + alca} V${70 + alca} a47 47 0 0 1 94 0 V${112 + (t >= T.abre ? 0 : alca)}`} fill="none" stroke={GOLD} strokeWidth={20} strokeLinecap="round" transform={t >= T.abre ? `rotate(${-25 * lin(t, T.abre, T.abre + 0.2)} 142 ${112 + alca})` : undefined} />
      <rect x={18} y={100} width={154} height={118} rx={20} fill={GOLD} stroke="#000" strokeWidth={5} />
      <circle cx={95} cy={150} r={14} fill="#000" />
      <rect x={89} y={152} width={12} height={34} rx={5} fill="#000" />
    </svg>
  );
};

// balões de mensagem que inundam a tela
const Baloes: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.burst || t >= T.cut) return null;
  const items = Array.from({ length: 34 }, (_, i) => {
    const r1 = Math.sin(i * 12.9898) * 43758.5453, r2 = Math.sin(i * 78.233) * 12345.678;
    const fa = r1 - Math.floor(r1), fb = r2 - Math.floor(r2);
    const nasce = T.burst + (i / 34) * 1.5;
    const k = eo(lin(t, nasce, nasce + 0.6));
    if (t < nasce) return null;
    const ang = fa * Math.PI * 2, dist = 260 + fb * 520;
    const x = ICX + Math.cos(ang) * dist * k, y = ICY + Math.sin(ang) * dist * 0.9 * k + 120 * fb * k;
    const w = 110 + fb * 90, h = 64 + fa * 30;
    const verde = i % 3 === 0;
    return (
      <div key={i} style={{ position: "absolute", left: x - w / 2, top: y - h / 2, width: w, height: h, borderRadius: 22, background: verde ? GREEN : "#000", border: `6px solid ${verde ? GREEN : WHITE}`, transform: `scale(${0.3 + 0.7 * k}) rotate(${(fa - 0.5) * 20}deg)`, display: "flex", flexDirection: "column", justifyContent: "center", gap: 9, padding: "0 18px", boxSizing: "border-box" }}>
        <div style={{ height: 7, borderRadius: 4, background: verde ? "#000" : WHITE, opacity: 0.8, width: "90%" }} />
        <div style={{ height: 7, borderRadius: 4, background: verde ? "#000" : WHITE, opacity: 0.8, width: "60%" }} />
      </div>
    );
  });
  return <>{items}</>;
};

const Cursor: React.FC<{ t: number }> = ({ t }) => {
  if (t < 0.6 || t > T.click + 0.25) return null;
  const k = eo(lin(t, 0.7, 1.95));
  const x = 930 + (ICX + 40 - 930) * k, y = 1250 + (ICY + 50 - 1250) * k;
  const s = t > T.click - 0.05 && t < T.click + 0.12 ? 0.85 : 1;
  const op = lin(t, 0.6, 0.8) * (1 - lin(t, T.click + 0.1, T.click + 0.25));
  return (
    <svg width={90} height={110} viewBox="0 0 24 30" style={{ position: "absolute", left: x, top: y, opacity: op, transform: `scale(${s})`, transformOrigin: "0 0", filter: "drop-shadow(0 4px 10px rgba(0,0,0,.8))" }}>
      <path d="M2 2 L2 24 L8 18.5 L12 27 L15.5 25.5 L11.6 17 L19.5 17 Z" fill={WHITE} stroke="#000" strokeWidth={1.4} strokeLinejoin="round" />
    </svg>
  );
};

const Lista: React.FC<{ t: number }> = ({ t }) => {
  if (t < T.lista - 0.05 || t > 13.9) return null;
  const opG = 1 - lin(t, T.some, 13.85);
  return (
    <div style={{ position: "absolute", left: 170, top: 900, width: 760, opacity: opG }}>
      {ROWS.map((txt, i) => {
        const ent = back(lin(t, T.lista + i * 0.1, T.lista + i * 0.1 + 0.35));
        const esc = lin(t, T.row[i], T.row[i] + 0.45);
        const ck = lin(t, T.check[i], T.check[i] + 0.22);
        const ckPop = t >= T.check[i] ? 1 + 0.25 * Math.sin(lin(t, T.check[i], T.check[i] + 0.25) * Math.PI) : 1;
        const g = t >= T.brilho ? Math.max(0, Math.sin(lin(t, T.brilho + i * 0.12, T.brilho + i * 0.12 + 0.7) * Math.PI)) : 0;
        const ativo = t >= T.row[i] && t < T.check[i] + 0.3;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", height: 130, opacity: c01(ent * 1.2), transform: `translateX(${(1 - ent) * 80}px)` }}>
            <span style={{ width: 70, fontFamily: BARLOW, fontWeight: 700, fontSize: 76, color: GOLD }}>{i + 1}</span>
            <div style={{ position: "relative", width: 92, height: 92, borderRadius: 18, border: `7px solid ${t >= T.check[i] ? GOLD : WHITE}`, boxSizing: "border-box", transform: `scale(${ckPop})`, boxShadow: g > 0 ? `0 0 ${50 * g}px ${GOLD}` : ativo ? `0 0 18px rgba(255,255,255,.35)` : "none" }}>
              <svg width={92} height={92} viewBox="0 0 92 92" style={{ position: "absolute", left: -7, top: -7, overflow: "visible" }}>
                <path d="M20 48 L38 66 L78 18" fill="none" stroke={GOLD} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={100} strokeDashoffset={100 * (1 - ck)} />
              </svg>
            </div>
            <div style={{ marginLeft: 36, overflow: "hidden", width: `${esc * 520}px`, whiteSpace: "nowrap", fontFamily: BARLOW, fontWeight: 700, fontSize: 78, color: t >= T.check[i] ? WHITE : "rgba(255,255,255,.9)", textShadow: g > 0 ? `0 0 ${30 * g}px ${GOLD}` : "none" }}>{txt}</div>
            {esc === 0 && <div style={{ marginLeft: 36, height: 8, width: 300, borderRadius: 4, background: "rgba(255,255,255,.18)" }} />}
          </div>
        );
      })}
    </div>
  );
};

export const Whats: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Audio src={staticFile(`${D}/mix.wav`)} />
      <Baloes t={t} />
      <Icone t={t} />
      <Cadeado t={t} />
      <Lista t={t} />
      <Cursor t={t} />
      <div style={{ position: "absolute", left: 120, width: 840, top: 236, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, lineHeight: 1.0, letterSpacing: 1, background: "#000", paddingBottom: 6 }}>
        <div style={{ color: WHITE, fontSize: 92 }}>NÃO ABRA O WHATSAPP</div>
        <div style={{ color: GOLD, fontSize: 68 }}>ANTES DE DECIDIR AS 3 COISAS DO DIA</div>
      </div>
      <Legenda t={t} />
      <div style={{ position: "absolute", left: 0, top: 1560, width: 1080, height: 96, display: "flex", justifyContent: "center", alignItems: "center", gap: 22, color: "#edeae3", fontFamily: BARLOW }}>
        <Img src={staticFile(`${D}/avatar.png`)} style={{ width: 96, height: 96, borderRadius: "50%" }} />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontWeight: 700, fontSize: 44, lineHeight: "48px", letterSpacing: 1, opacity: 0.92 }}>Foco no essencial</span>
          <span style={{ fontWeight: 600, fontSize: 32, lineHeight: "38px", letterSpacing: 1.5, opacity: 0.55 }}>@foco_noessencial</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
