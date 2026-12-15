import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// ==================================================================
// "Noite mal dormida" — maquete 3D com câmera parada: criado-mudo de madeira na frente de uma parede
// listrada que troca de cor a cada frase. Um cerebrozinho (tênis vermelho) reage a cada frase e os
// objetos surgem com "pop". Narração "Aquele Plot". Render: --gl=swangle
// ==================================================================
const D = "noite_mal_dormida";
const GOLD = "#e8b04b", WHITE = "#f4f1ea", INK = "#23252d", SHOE = "#d8503f";
const KEYC = "#c98a1a";
const BARLOW = "'Barlow Condensed', sans-serif";
const HOOK = ["DORMIU MAL?", "OLHA SEU CÉREBRO AGORA."];

// início de cada frase (provisório, do beats.py; trocar pelos tempos da narração)
const ST = [0, 2.3, 4.9, 6.5, 9.1, 10.4, 12.7, 14.6, 16.5, 18.2, 21.1, 23.4, 25.9, 26.9];
export const TOTAL = 29.3;
// legenda por frase: [antes, chave, depois]
const CAP: [string, string, string][] = [
  ["Dormiu ", "MAL", "?"],
  ["A amígdala vira um ", "ALARME", ""],
  ["Reage ", "60%", " mais"],
  ["O ", "FREIO", " desliga"],
  ["Vira ", "BRIGA", ""],
  ["Grava ", "40%", " menos"],
  ["Lê e ", "NÃO FICA", ""],
  ["A ", "FOME", " sobe"],
  ["O ", "DOCE", " chama"],
  ["A ", "FAXINA", "?"],
  ["O ", "LIXO", " fica lá"],
  ["Não é ", "FORÇA DE VONTADE", ""],
  ["É falta de ", "SONO", ""],
  ["Manda pra quem ", "DORMIU MAL", ""],
];
const WALL = ["#4c6a8f", "#b3473b", "#b3473b", "#6f7f95", "#9e3a31", "#6f9a7a", "#6f9a7a", "#c9a04a", "#c9a04a", "#8b86a3", "#8b86a3", "#7d8ea3", "#2c3a55", "#2c3a55"];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const pop = (t: number, a: number, dur = 0.45) => { const x = (t - a) / dur; if (x <= 0) return 0; if (x >= 1) return 1; return 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
const sceneOf = (t: number) => { let s = 0; for (let i = 0; i < ST.length; i++) if (t >= ST[i]) s = i; return s; };

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); setOk(true); continueRender(h); }).catch(() => { setOk(true); continueRender(h); });
  }, [h]);
  return ok;
};

// textura com texto (placas, mostrador, selos)
const textTex = (lines: string[], w: number, h: number, bg: string, fg: string, size: number, opts: { border?: string; color2?: string } = {}) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d")!;
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  if (opts.border) { x.strokeStyle = opts.border; x.lineWidth = h * 0.06; x.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h - h * 0.1); }
  x.textAlign = "center"; x.textBaseline = "middle";
  let fs = size; x.font = `700 ${fs}px 'Barlow Condensed'`;
  while (Math.max(...lines.map((l) => x.measureText(l).width)) > w * 0.86 && fs > 20) { fs -= 4; x.font = `700 ${fs}px 'Barlow Condensed'`; }
  size = fs;
  lines.forEach((l, i) => { x.fillStyle = i === 1 && opts.color2 ? opts.color2 : fg; x.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * size * 1.02); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
};
const stripeTex = () => {
  const c = document.createElement("canvas"); c.width = 512; c.height = 8;
  const x = c.getContext("2d")!;
  x.fillStyle = "#ffffff"; x.fillRect(0, 0, 512, 8);
  for (let i = 0; i < 512; i += 16) { x.fillStyle = "rgba(0,0,0,.10)"; x.fillRect(i, 0, 3, 8); x.fillStyle = "rgba(255,255,255,.6)"; x.fillRect(i + 3, 0, 1, 8); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); t.colorSpace = THREE.SRGBColorSpace; return t;
};
const gaugeTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const x = c.getContext("2d")!;
  x.fillStyle = "#f4f1ea"; x.beginPath(); x.arc(128, 128, 124, 0, Math.PI * 2); x.fill();
  const seg = [["#6fae5a", Math.PI, Math.PI * 1.35], ["#e8b04b", Math.PI * 1.35, Math.PI * 1.65], ["#d0453a", Math.PI * 1.65, Math.PI * 2]] as const;
  seg.forEach(([col, a, b]) => { x.strokeStyle = col; x.lineWidth = 26; x.beginPath(); x.arc(128, 150, 88, a, b); x.stroke(); });
  x.fillStyle = INK; x.font = "700 34px 'Barlow Condensed'"; x.textAlign = "center"; x.fillText("ALARME", 128, 208);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
};

// ------------------------------------------------------------------ personagem: cerebrozinho (desenho com dobras)
// textura das dobras: curvas "minhoca" escuras com brilho claro ao lado (cor) + o mesmo traço no relevo (bump)
const gyriTex = () => {
  const W = 1024, H = 512;
  const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const cc = mk(), bc = mk();
  const x = cc.getContext("2d")!, y = bc.getContext("2d")!;
  x.fillStyle = "#f28a9b"; x.fillRect(0, 0, W, H);
  y.fillStyle = "#ffffff"; y.fillRect(0, 0, W, H);
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const worms: [number, number][][] = [];
  for (let i = 0; i < 46; i++) {
    let px = rnd() * W, py = 40 + rnd() * (H - 80), ang = rnd() * Math.PI * 2;
    const pts: [number, number][] = [[px, py]];
    const n = 5 + Math.floor(rnd() * 6);
    for (let k = 0; k < n; k++) { ang += (rnd() - 0.5) * 2.4; px += Math.cos(ang) * 40; py += Math.sin(ang) * 34; pts.push([px, py]); }
    worms.push(pts);
  }
  const path = (g: CanvasRenderingContext2D, pts: [number, number][], dx = 0, dy = 0) => {
    g.beginPath(); g.moveTo(pts[0][0] + dx, pts[0][1] + dy);
    for (let k = 1; k < pts.length - 1; k++) { const mx = (pts[k][0] + pts[k + 1][0]) / 2, my = (pts[k][1] + pts[k + 1][1]) / 2; g.quadraticCurveTo(pts[k][0] + dx, pts[k][1] + dy, mx + dx, my + dy); }
    g.stroke();
  };
  x.lineCap = y.lineCap = "round"; x.lineJoin = y.lineJoin = "round";
  worms.forEach((w) => { x.strokeStyle = "#ffc2cc"; x.lineWidth = 12; path(x, w, -6, -6); });
  worms.forEach((w) => { x.strokeStyle = "#b03e58"; x.lineWidth = 10; path(x, w); });
  worms.forEach((w) => { y.strokeStyle = "#000000"; y.lineWidth = 16; path(y, w); });
  const tc = new THREE.CanvasTexture(cc); tc.colorSpace = THREE.SRGBColorSpace; tc.anisotropy = 8;
  const tb = new THREE.CanvasTexture(bc);
  return { tc, tb };
};
// boca: meia-lua (sorriso aberto) em geometria plana
const mouthGeo = (w: number, h: number) => {
  const sh = new THREE.Shape();
  sh.moveTo(-w / 2, 0); sh.quadraticCurveTo(0, 0.03, w / 2, 0); sh.quadraticCurveTo(w / 2, -h, 0, -h); sh.quadraticCurveTo(-w / 2, -h, -w / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
  return g;
};
type Mood = "tired" | "normal" | "angry" | "shrug" | "sleep" | "reach";
const Brain: React.FC<{ t: number; mood: Mood; M: any; x: number; lie?: number; siren?: number; red?: number }> = ({ t, mood, M, x, lie = 0, siren = 0, red = 0 }) => {
  const bob = Math.sin(t * 5) * 0.015;
  const lid = mood === "tired" || mood === "shrug" ? 0.5 : mood === "sleep" ? 1 : 0;
  // ângulos dos braços (ombro, z)
  const arms = mood === "shrug" ? [2.3, 2.3] : mood === "reach" ? [2.7, 0.5] : mood === "angry" ? [1.0, 1.0] : [0.45 + Math.sin(t * 3) * 0.06, 0.45 - Math.sin(t * 3) * 0.06];
  const G = useMemo(() => ({ smile: mouthGeo(0.36, 0.2), small: mouthGeo(0.2, 0.08) }), []);
  const body = red > 0 ? M.brainRed : M.brain;
  const mouth = mood === "normal" || mood === "reach" ? "smile" : mood === "angry" ? "frown" : mood === "sleep" ? "small" : "flat";
  return (
    <group position={[x, 0, 0.1]} rotation={[0, 0, lie * -1.45]}>
      {/* pernas e tênis */}
      {[-0.15, 0.15].map((lx, i) => (
        <group key={i}>
          <mesh position={[lx, 0.19, 0]} castShadow material={M.limb}><cylinderGeometry args={[0.05, 0.05, 0.3, 14]} /></mesh>
          <group position={[lx, 0.05, 0.05]}>
            <mesh castShadow material={M.shoe} scale={[1, 0.75, 1.35]}><sphereGeometry args={[0.1, 20, 14]} /></mesh>
            <mesh position={[0, -0.035, 0.02]} material={M.sole}><boxGeometry args={[0.18, 0.035, 0.3]} /></mesh>
            <mesh position={[0, 0.0, 0.12]} material={M.sole} scale={[1, 0.6, 0.6]}><sphereGeometry args={[0.07, 14, 10]} /></mesh>
          </group>
        </group>
      ))}
      <group position={[0, 0.66 + bob, 0]}>
        {/* dois hemisférios com dobras (o sulco do meio aparece entre eles) */}
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.13, 0, 0]} rotation={[0, sd * 0.12, 0]} castShadow material={body} scale={[0.66, 0.8, 0.88]}><sphereGeometry args={[0.47, 48, 32]} /></mesh>
        ))}
        {/* parte da frente lisa: o sulco só aparece no alto da cabeça */}
        <mesh position={[0, -0.1, 0.1]} material={body} scale={[0.82, 0.6, 0.64]}><sphereGeometry args={[0.47, 48, 32]} /></mesh>
        {/* olhos grandes com íris azul */}
        {[-0.13, 0.13].map((ex, i) => (
          <group key={i} position={[ex, 0.07, 0.34]}>
            <mesh material={M.eyeW} scale={[1, 1.2, 0.7]}><sphereGeometry args={[0.12, 28, 20]} /></mesh>
            {lid < 1 && (
              <>
                <mesh position={[0.02, -0.02, 0.075]} material={M.iris}><circleGeometry args={[0.07, 28]} /></mesh>
                <mesh position={[0.025, -0.02, 0.078]} material={M.eyeB}><circleGeometry args={[0.042, 24]} /></mesh>
                <mesh position={[0.045, 0.01, 0.081]} material={M.eyeW}><circleGeometry args={[0.016, 12]} /></mesh>
              </>
            )}
            {/* pálpebra */}
            {lid > 0 && <mesh position={[0, 0.144 - lid * 0.145, 0.0]} scale={[1.05, lid * 1.2 + 0.02, 0.75]} material={body}><sphereGeometry args={[0.125, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>}
            {lid > 0 && <mesh position={[0, 0.144 - lid * 0.145, 0.088]} material={M.eyeB}><boxGeometry args={[0.2, 0.014, 0.01]} /></mesh>}
            {/* olheira */}
            {(mood === "tired" || mood === "shrug") && <mesh position={[0, -0.13, 0.05]} rotation={[0, 0, 0]} material={M.bags} scale={[0.9, 0.22, 0.3]}><sphereGeometry args={[0.09, 16, 10]} /></mesh>}
            {/* sobrancelha */}
            <mesh position={[0, mood === "angry" ? 0.15 : 0.2, 0.06]} rotation={[0, 0, Math.PI / 2 + (mood === "angry" ? (i ? 0.5 : -0.5) : mood === "tired" || mood === "shrug" ? (i ? -0.25 : 0.25) : i ? -0.12 : 0.12)]} material={M.brow}><capsuleGeometry args={[0.016, 0.11, 4, 8]} /></mesh>
          </group>
        ))}
        {/* boca */}
        <group position={[0.02, -0.15, 0.43]} rotation={[-0.25, 0, 0]}>
          {mouth === "smile" && (
            <>
              <mesh geometry={G.smile} material={M.mouth} />
              <mesh position={[0, -0.035, 0.026]} material={M.eyeW}><boxGeometry args={[0.26, 0.05, 0.01]} /></mesh>
              <mesh position={[0, -0.15, 0.024]} material={M.tongue} scale={[1, 0.5, 1]}><circleGeometry args={[0.07, 20]} /></mesh>
            </>
          )}
          {mouth === "frown" && (
            <group rotation={[0, 0, Math.PI]} position={[0, -0.12, 0]}>
              <mesh geometry={G.small} material={M.mouth} scale={[1.3, 1.4, 1]} />
              <mesh position={[0, -0.02, 0.026]} material={M.eyeW}><boxGeometry args={[0.2, 0.03, 0.01]} /></mesh>
            </group>
          )}
          {mouth === "small" && <mesh geometry={G.small} material={M.mouth} scale={[0.6, 0.5, 1]} />}
          {mouth === "flat" && <mesh position={[0, -0.04, 0.02]} rotation={[0, 0, Math.PI / 2 + 0.05]} material={M.mouth}><capsuleGeometry args={[0.018, 0.14, 4, 8]} /></mesh>}
        </group>
        {/* braços com luva branca */}
        {[-1, 1].map((sd, i) => (
          <group key={i} position={[sd * 0.4, -0.1, 0.05]} rotation={[0, 0, sd * arms[i]]}>
            <mesh position={[0, -0.17, 0]} castShadow material={M.limb}><cylinderGeometry args={[0.045, 0.045, 0.34, 12]} /></mesh>
            <mesh position={[0, -0.35, 0]} rotation={[Math.PI / 2, 0, 0]} material={M.glove}><torusGeometry args={[0.055, 0.022, 10, 20]} /></mesh>
            <mesh position={[0, -0.43, 0]} castShadow material={M.glove} scale={[1, 1.1, 0.9]}><sphereGeometry args={[0.085, 18, 14]} /></mesh>
            <mesh position={[sd * -0.06, -0.41, 0.03]} castShadow material={M.glove}><capsuleGeometry args={[0.025, 0.05, 4, 8]} /></mesh>
          </group>
        ))}
        {/* sirene em cima da cabeça */}
        {siren > 0 && (
          <group position={[0, 0.42, 0]} scale={siren * 1.5}>
            <mesh material={M.dark}><cylinderGeometry args={[0.14, 0.16, 0.06, 24]} /></mesh>
            <mesh position={[0, 0.1, 0]} material={M.sirenOn}><sphereGeometry args={[0.13, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
            <pointLight position={[0, 0.2, 0.3]} color="#ff3020" intensity={2.5 + 2.5 * Math.abs(Math.sin(t * 12))} distance={3} />
          </group>
        )}
      </group>
    </group>
  );
};

const Seg: React.FC<{ a: [number, number]; b: [number, number]; z?: number; r?: number; m: any }> = ({ a, b, z = 0.15, r = 0.045, m }) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
  return <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z]} rotation={[0, 0, Math.atan2(dy, dx) - Math.PI / 2]} castShadow material={m}><cylinderGeometry args={[r, r, L, 10]} /></mesh>;
};
// ------------------------------------------------------------------ mundo
const World: React.FC<{ t: number }> = ({ t }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.82;
    const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
    const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
    const plate = (lines: string[], w = 1024, h = 300, size = 170, fg = WHITE, bg = "#3b2a20") => std({ map: textTex(lines, w, h, bg, fg, size, { border: "#a0703f" }), roughness: 0.7 });
    const M = {
      wall: std({ color: WALL[0], map: stripeTex(), roughness: 0.95 }),
      rail: std({ color: "#e9e3d6", roughness: 0.6 }),
      wood: phys({ color: "#9c5528", roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
      woodDark: phys({ color: "#6e3816", roughness: 0.5, clearcoat: 0.4 }),
      handle: phys({ color: "#2a211c", roughness: 0.3, metalness: 0.4 }),
      brain: (() => { const g = gyriTex(); return phys({ color: "#ffffff", map: g.tc, bumpMap: g.tb, bumpScale: 6, roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4 }); })(),
      brainRed: (() => { const g = gyriTex(); return phys({ color: "#ff9a9a", map: g.tc, bumpMap: g.tb, bumpScale: 6, roughness: 0.5, clearcoat: 0.35 }); })(),
      limb: phys({ color: "#f28a9b", roughness: 0.5, clearcoat: 0.3 }),
      glove: phys({ color: "#f6f0e0", roughness: 0.45, clearcoat: 0.4 }),
      sole: std({ color: "#f4f1ea", roughness: 0.6 }),
      iris: std({ color: "#3f8fd8", roughness: 0.3 }),
      brow: std({ color: "#7a2a3c", roughness: 0.6 }),
      mouth: std({ color: "#5a1222", roughness: 0.5 }),
      tongue: std({ color: "#e0566a", roughness: 0.5 }),
      skin: phys({ color: "#f2a1b1", roughness: 0.45, clearcoat: 0.5, sheen: 0.4 }),
      skin2: phys({ color: "#ea93a6", roughness: 0.45, clearcoat: 0.5 }),
      skinRed: phys({ color: "#f47f86", roughness: 0.45, clearcoat: 0.5 }),
      skinDark: std({ color: "#d9899a", roughness: 0.6 }),
      groove: std({ color: "#c9707f", roughness: 0.7 }),
      eyeW: std({ color: "#ffffff", roughness: 0.2 }),
      eyeB: std({ color: "#15161b", roughness: 0.2 }),
      bags: std({ color: "#c46a8e", roughness: 0.8 }),
      shoe: phys({ color: SHOE, roughness: 0.4, clearcoat: 0.6 }),
      dark: phys({ color: "#24262e", roughness: 0.35, metalness: 0.3, clearcoat: 0.6 }),
      metal: phys({ color: "#c9ccd3", roughness: 0.25, metalness: 0.9 }),
      sirenOn: std({ color: "#ff3b2e", emissive: "#ff2a1a", emissiveIntensity: 1.8, roughness: 0.3 }),
      clockFace: std({ map: textTex(["04:12"], 512, 256, "#111318", "#ff6a4a", 190), emissive: "#ffffff", emissiveMap: textTex(["04:12"], 512, 256, "#000000", "#ff6a4a", 190), emissiveIntensity: 0.9 }),
      gauge: std({ map: gaugeTex(), roughness: 0.6 }),
      cable: std({ color: "#1f2129", roughness: 0.5 }),
      spark: std({ color: "#fff2b0", emissive: "#ffcf50", emissiveIntensity: 3 }),
      steam: std({ color: "#ffffff", transparent: true, opacity: 0.7, roughness: 1 }),
      paper: std({ color: "#f7f3e8", roughness: 0.8, side: THREE.DoubleSide }),
      letter: std({ color: "#2b3550", roughness: 0.8, transparent: true }),
      glass: phys({ color: "#ffffff", roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.45 }),
      hot: std({ color: "#e0453a", emissive: "#a01810", emissiveIntensity: 0.4 }),
      cold: std({ color: "#4f86c6", emissive: "#173a6a", emissiveIntensity: 0.3 }),
      dough: phys({ color: "#c98b4a", roughness: 0.6 }),
      icing: phys({ color: "#f07fae", roughness: 0.25, clearcoat: 1 }),
      string: std({ color: "#ddd6c8" }),
      robot: phys({ color: "#8d9098", roughness: 0.35, clearcoat: 0.6 }),
      robotOff: std({ color: "#3a3c44", roughness: 0.4 }),
      bag: phys({ color: "#2e3138", roughness: 0.35, clearcoat: 0.7 }),
      red: phys({ color: "#d0453a", roughness: 0.35, clearcoat: 0.6 }),
      gold: phys({ color: "#f2bb56", metalness: 1, roughness: 0.22, clearcoat: 1 }),
      lampShade: std({ color: "#f3d79a", emissive: "#ffcf7a", emissiveIntensity: 0.8, side: THREE.DoubleSide }),
      lampOff: std({ color: "#b8a98a", side: THREE.DoubleSide }),
      night: std({ color: "#18213a", roughness: 0.6 }),
      moon: std({ color: "#f4eed6", emissive: "#f4eed6", emissiveIntensity: 1 }),
      frame: std({ color: "#e9e3d6", roughness: 0.6 }),
      tape: std({ color: "#1a1b20", roughness: 0.4 }),
      barBg: std({ color: "#2a2b33" }),
      barFill: std({ color: "#e8b04b", emissive: "#a8741a", emissiveIntensity: 0.4 }),
      cloth: std({ color: "#f4f1ea", roughness: 0.9, side: THREE.DoubleSide }),
      P: {
        noite: plate(["NOITE MAL DORMIDA"], 1200, 260, 150),
        amig: plate(["AMÍGDALA"], 900, 260, 160),
        pre: plate(["PRÉ-FRONTAL"], 900, 260, 160),
        hipo: plate(["HIPOCAMPO"], 900, 260, 160),
        faxina: plate(["FAXINA"], 700, 260, 160),
        forca: plate(["FORÇA DE VONTADE"], 1200, 260, 150),
        sono: plate(["SONO"], 1200, 260, 170, GOLD),
        fome: plate(["FOME"], 400, 200, 130),
        saci: plate(["SACIEDADE"], 600, 200, 120),
        mais60: std({ map: textTex(["+60%"], 512, 256, WHITE, "#d0453a", 200) }),
        menos40: std({ map: textTex(["-40%"], 512, 256, WHITE, INK, 200) }),
      },
    };
    return { M };
  }, [gl, scene]);
  const M = R.M as any;
  const s = sceneOf(t);
  const lt = t - ST[s];
  const at = (i: number, d = 0) => pop(t, ST[i] + d);

  // câmera parada, tremida curta nos impactos
  const shake = s === 4 ? Math.max(0, 1 - lt / 0.5) * 0.05 : 0;
  camera.position.set(Math.sin(t * 60) * shake, 1.32, 10.5);
  (camera as THREE.PerspectiveCamera).lookAt(0, 0.82, 0);
  (M.wall as THREE.MeshStandardMaterial).color.set(WALL[s]);
  const night = s === 0 || s >= 12;

  // humor do cérebro
  const mood: Mood = s === 0 ? "tired" : s === 4 ? "angry" : s === 8 ? "reach" : s === 11 ? "shrug" : s === 13 ? "sleep" : s >= 12 ? "tired" : "normal";
  const sirenK = s >= 1 && s <= 4 ? (s === 1 ? at(1, 0.15) : 1) : 0;
  const ups = s === 0 ? er(t, 0.1, 0.7) : 1;

  return (
    <>
      <hemisphereLight args={["#fff4e0", "#3a2a20", night ? 0.25 : 0.45]} />
      <directionalLight position={[-3, 6, 6]} intensity={night ? 0.9 : 1.7} color={night ? "#b9c8ff" : "#fff0d8"} castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={5} shadow-camera-bottom={-2} shadow-bias={-0.0004} shadow-radius={6} />
      {/* parede listrada e moldura */}
      <mesh position={[0, 2, -1]} receiveShadow material={M.wall}><planeGeometry args={[14, 12]} /></mesh>
      <mesh position={[0, 2.62, -0.95]} material={M.rail}><boxGeometry args={[14, 0.08, 0.08]} /></mesh>
      {/* criado-mudo */}
      <mesh position={[0, -0.04, 0]} castShadow receiveShadow material={M.wood}><boxGeometry args={[4.8, 0.12, 1.6]} /></mesh>
      <mesh position={[0, -1.5, -0.05]} receiveShadow material={M.woodDark}><boxGeometry args={[4.6, 2.8, 1.4]} /></mesh>
      {[-1.15, 1.15].map((dx, i) => (
        <group key={i}>
          <mesh position={[dx, -0.55, 0.67]} castShadow receiveShadow material={M.wood}><boxGeometry args={[2.2, 0.72, 0.08]} /></mesh>
          <mesh position={[dx, -0.45, 0.74]} castShadow material={M.handle}><boxGeometry args={[0.6, 0.05, 0.06]} /></mesh>
          <mesh position={[dx, -1.4, 0.67]} castShadow receiveShadow material={M.wood}><boxGeometry args={[2.2, 0.9, 0.08]} /></mesh>
          <mesh position={[dx, -1.25, 0.74]} castShadow material={M.handle}><boxGeometry args={[0.6, 0.05, 0.06]} /></mesh>
        </group>
      ))}

      {/* abajur (aceso; apaga no "sono") */}
      <group position={[1.75, 0, -0.35]}>
        <mesh position={[0, 0.03, 0]} castShadow material={M.dark}><cylinderGeometry args={[0.16, 0.2, 0.06, 24]} /></mesh>
        <mesh position={[0, 0.45, 0]} material={M.dark}><cylinderGeometry args={[0.02, 0.02, 0.8, 8]} /></mesh>
        <mesh position={[0, 0.95, 0]} castShadow material={s >= 12 && t > ST[12] + 0.5 ? M.lampOff : M.lampShade}><cylinderGeometry args={[0.18, 0.32, 0.36, 24, 1, true]} /></mesh>
        {!(s >= 12 && t > ST[12] + 0.5) && <pointLight position={[0, 0.85, 0.2]} color="#ffcf7a" intensity={night ? 4 : 1.5} distance={4} />}
      </group>

      <Brain t={t} mood={mood} M={M} x={-0.95} siren={sirenK} red={s === 4 ? 1 : 0} lie={s === 13 ? er(t, ST[13] + 0.1, ST[13] + 0.6) : 0} />
      {/* olheira no gancho: o cérebro sobe de dentro da gaveta */}
      {s === 0 && ups < 1 && <mesh position={[-1.05, -0.2, 0.3]} material={M.woodDark}><boxGeometry args={[1.2, 0.4, 0.6]} /></mesh>}

      {/* 0 · despertador 04:12 + placa */}
      {(s === 0 || s === 13) && (
        <group position={[s === 0 ? 0.55 : 1.0, 0, 0.2]} scale={s === 0 ? at(0, 0.05) || 0.001 : at(13, 0.3) || 0.001}>
          <mesh position={[0, 0.3, 0]} castShadow material={M.dark}><boxGeometry args={[0.95, 0.5, 0.42]} /></mesh>
          <mesh position={[0, 0.31, 0.215]} material={M.clockFace}><planeGeometry args={[0.8, 0.38]} /></mesh>
        </group>
      )}
      {s === 0 && <mesh position={[0, 2.02, -0.9]} scale={at(0, 0.25) || 0.001} castShadow material={M.P.noite}><boxGeometry args={[2.9, 0.62, 0.08]} /></mesh>}

      {/* 1 · AMÍGDALA */}
      {s === 1 && <mesh position={[0.6, 2.0, -0.9]} scale={at(1, 0.3) || 0.001} castShadow material={M.P.amig}><boxGeometry args={[2.1, 0.6, 0.08]} /></mesh>}
      {/* 2 · medidor + 60% */}
      {s === 2 && (
        <group position={[0.75, 1.75, -0.92]} scale={at(2) || 0.001}>
          <mesh material={M.gauge} castShadow><circleGeometry args={[0.75, 48]} /></mesh>
          <mesh position={[0, -0.14, 0.03]} rotation={[0, 0, lerp(1.2, -1.35, er(t, ST[2] + 0.2, ST[2] + 0.9)) + Math.sin(t * 40) * 0.03]}>
            <mesh position={[0, 0.3, 0]} material={M.dark}><boxGeometry args={[0.05, 0.6, 0.03]} /></mesh>
          </mesh>
          <mesh position={[0, -0.14, 0.04]} material={M.dark}><circleGeometry args={[0.07, 16]} /></mesh>
          <mesh position={[0.15, -1.05, 0.05]} rotation={[0, 0, -0.08]} scale={pop(t, ST[2] + 0.8) || 0.001} castShadow material={M.P.mais60}><boxGeometry args={[0.95, 0.46, 0.06]} /></mesh>
        </group>
      )}
      {/* 3 · freio PRÉ-FRONTAL ligado por cabo à sirene, que desconecta */}
      {s === 3 && (
        <group scale={at(3) || 0.001}>
          <group position={[0.9, 0, 0.1]}>
            <mesh position={[0, 0.08, 0]} castShadow material={M.dark}><boxGeometry args={[0.5, 0.16, 0.4]} /></mesh>
            <group rotation={[0, 0, lerp(0.15, -0.9, er(t, ST[3] + 0.9, ST[3] + 1.3))]} position={[0, 0.16, 0]}>
              <mesh position={[0, 0.45, 0]} castShadow material={M.metal}><cylinderGeometry args={[0.035, 0.035, 0.9, 12]} /></mesh>
              <mesh position={[0, 0.92, 0]} castShadow material={M.red}><sphereGeometry args={[0.09, 16, 12]} /></mesh>
            </group>
          </group>
          <mesh position={[0.95, 2.0, -0.9]} castShadow material={M.P.pre}><boxGeometry args={[2.0, 0.58, 0.08]} /></mesh>
          {/* cabo: sai da sirene (na cabeça) e vai até a bola do freio; o plugue do meio solta */}
          {(() => {
            const gap = er(t, ST[3] + 0.9, ST[3] + 1.3) * 0.45;
            const ang = lerp(0.15, -0.9, er(t, ST[3] + 0.9, ST[3] + 1.3));
            const ball: [number, number] = [0.9 - Math.sin(ang) * 0.92, 0.16 + Math.cos(ang) * 0.92];
            const pl: [number, number] = [0.05 - gap / 2, 1.3], pr: [number, number] = [0.22 + gap / 2, 1.3];
            return (
              <>
                <Seg a={[-0.8, 1.32]} b={pl} m={M.cable} />
                <mesh position={[pl[0] + 0.05, pl[1], 0.15]} material={M.red}><boxGeometry args={[0.14, 0.13, 0.13]} /></mesh>
                <mesh position={[pr[0] - 0.05, pr[1], 0.15]} material={M.dark}><boxGeometry args={[0.14, 0.13, 0.13]} /></mesh>
                <Seg a={pr} b={gap > 0.02 ? [pr[0] + 0.3, 1.05] : ball} m={M.cable} />
                {gap > 0.05 && Array.from({ length: 10 }, (_, i) => {
                  const k = (lt - 1.0) * 1.6 + i * 0.09;
                  if (k < 0 || k > 1) return null;
                  return <mesh key={i} position={[0.13 + Math.cos(i * 2.1) * k * 0.55, 1.3 + Math.sin(i * 2.1) * k * 0.55, 0.25]} material={M.spark}><sphereGeometry args={[0.04 * (1 - k), 8, 6]} /></mesh>;
                })}
              </>
            );
          })()}
        </group>
      )}
      {/* 4 · briga: vapor */}
      {s === 4 && Array.from({ length: 6 }, (_, i) => {
        const k = (lt * 1.3 + i / 6) % 1;
        return <mesh key={i} position={[-1.05 + (i % 2 ? 0.45 : -0.45) + (i % 2 ? 1 : -1) * k * 0.3, 1.2 + k * 0.9, 0.2]} scale={0.12 + k * 0.18} material={M.steam}><sphereGeometry args={[1, 14, 10]} /></mesh>;
      })}
      {/* 5 · gravador + barra 60% + -40% */}
      {s === 5 && (
        <group>
          <group position={[0.75, 0, 0.15]} scale={at(5) || 0.001}>
            <mesh position={[0, 0.25, 0]} castShadow material={M.dark}><boxGeometry args={[1.3, 0.5, 0.5]} /></mesh>
            {[-0.3, 0.3].map((rx, i) => (
              <group key={i} position={[rx, 0.27, 0.26]} rotation={[0, 0, lt < 1.3 ? -lt * 6 : -7.8]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={M.tape}><cylinderGeometry args={[0.17, 0.17, 0.03, 24]} /></mesh>
                <mesh position={[0.08, 0, 0.02]} material={M.metal}><boxGeometry args={[0.1, 0.03, 0.02]} /></mesh>
              </group>
            ))}
          </group>
          <group position={[0.4, 2.0, -0.9]} scale={at(5, 0.2) || 0.001}>
            <mesh castShadow material={M.P.hipo}><boxGeometry args={[2.0, 0.58, 0.08]} /></mesh>
            <mesh position={[0, -0.6, 0]} material={M.barBg}><boxGeometry args={[2.0, 0.22, 0.06]} /></mesh>
            {(() => { const f = 0.6 * er(t, ST[5] + 0.3, ST[5] + 1.3); return <mesh position={[-1 + f, -0.6, 0.04]} material={M.barFill}><boxGeometry args={[2 * f + 0.001, 0.16, 0.04]} /></mesh>; })()}
            <mesh position={[0.65, -1.05, 0.04]} rotation={[0, 0, 0.1]} scale={pop(t, ST[5] + 1.35) || 0.001} castShadow material={M.P.menos40}><boxGeometry args={[0.9, 0.44, 0.06]} /></mesh>
          </group>
        </group>
      )}
      {/* 6 · livro aberto, letras voando */}
      {s === 6 && (
        <group position={[0.65, 0.05, 0.25]} scale={at(6) || 0.001}>
          {[-1, 1].map((sd, i) => (
            <mesh key={i} position={[sd * 0.36, 0.06, 0]} rotation={[-1.25, 0, sd * 0.12]} castShadow material={M.paper}><boxGeometry args={[0.7, 0.9, 0.04]} /></mesh>
          ))}
          {Array.from({ length: 18 }, (_, i) => {
            const k = clamp01((lt - 0.3 - (i % 9) * 0.08) / 1.2);
            return <mesh key={i} position={[(i % 2 ? 0.36 : -0.36) + (((i * 13) % 7) / 7 - 0.5) * 0.5 + k * (((i * 5) % 3) - 1) * 0.6, 0.12 + k * 1.8 + (i % 3) * 0.02, 0.1 + k * 0.4]} rotation={[k * 3, k * 2, i]} scale={1 - k * 0.6} material={M.letter}><boxGeometry args={[0.07, 0.1, 0.015]} /></mesh>;
          })}
        </group>
      )}
      {/* 7 · termômetros FOME sobe, SACIEDADE cai */}
      {s === 7 && [0, 1].map((i) => {
        const lv = i === 0 ? lerp(0.35, 0.92, er(t, ST[7] + 0.2, ST[7] + 0.9)) : lerp(0.75, 0.15, er(t, ST[7] + 0.9, ST[7] + 1.6));
        return (
          <group key={i} position={[i === 0 ? 0.05 : 1.15, 1.55, -0.85]} scale={at(7, i * 0.12) || 0.001}>
            <mesh material={M.glass}><capsuleGeometry args={[0.17, 1.5, 8, 20]} /></mesh>
            <mesh position={[0, -0.75 + (1.5 * lv) / 2, 0]} material={i === 0 ? M.hot : M.cold}><cylinderGeometry args={[0.11, 0.11, 1.5 * lv, 16]} /></mesh>
            <mesh position={[0, -0.85, 0]} material={i === 0 ? M.hot : M.cold}><sphereGeometry args={[0.2, 20, 14]} /></mesh>
            <mesh position={[0, -1.3, 0.05]} material={i === 0 ? M.P.fome : M.P.saci}><boxGeometry args={[i === 0 ? 0.7 : 1.05, 0.34, 0.05]} /></mesh>
          </group>
        );
      })}
      {/* 8 · donut descendo */}
      {s === 8 && (() => {
        const y = lerp(4.2, 1.45, er(t, ST[8], ST[8] + 0.6)) + Math.sin(t * 3) * 0.03;
        return (
          <group position={[-0.15, y, 0.2]}>
            <mesh position={[0, 1.5, 0]} material={M.string}><cylinderGeometry args={[0.008, 0.008, 3, 6]} /></mesh>
            <group rotation={[0.15, Math.sin(t * 2) * 0.35, 0]}>
              <mesh castShadow material={M.dough}><torusGeometry args={[0.28, 0.13, 20, 40]} /></mesh>
              <mesh position={[0, 0, 0.03]} material={M.icing} scale={[1, 1, 0.75]}><torusGeometry args={[0.28, 0.12, 20, 40]} /></mesh>
            </group>
          </group>
        );
      })()}
      {/* 9 · robô aspirador FAXINA parado */}
      {s === 9 && (
        <group>
          <group position={[0.75, 0, 0.2]} scale={at(9) || 0.001}>
            <mesh position={[0, 0.09, 0]} castShadow material={M.robot}><cylinderGeometry args={[0.55, 0.58, 0.18, 40]} /></mesh>
            <mesh position={[0, 0.19, 0.05]} material={M.robotOff}><cylinderGeometry args={[0.12, 0.12, 0.02, 24]} /></mesh>
          </group>
          <mesh position={[0.75, 2.0, -0.9]} scale={at(9, 0.25) || 0.001} castShadow material={M.P.faxina}><boxGeometry args={[1.6, 0.58, 0.08]} /></mesh>
        </group>
      )}
      {/* 10 · lixo se empilhando */}
      {s === 10 && Array.from({ length: 6 }, (_, i) => {
        const p = pop(t, ST[10] + i * 0.25);
        const pos: [number, number, number] = [[0.35, 0.22, 0.2], [0.85, 0.22, 0.25], [1.3, 0.22, 0.15], [0.6, 0.6, 0.2], [1.1, 0.6, 0.2], [0.85, 0.95, 0.2]][i] as any;
        return (
          <group key={i} position={pos} scale={p || 0.001}>
            <mesh castShadow material={M.bag} scale={[1, 0.9, 0.9]}><sphereGeometry args={[0.24, 20, 14]} /></mesh>
            <mesh position={[0, 0.23, 0]} material={M.bag}><coneGeometry args={[0.07, 0.14, 10]} /></mesh>
          </group>
        );
      })}
      {/* 11 · FORÇA DE VONTADE com X · 12 vira SONO */}
      {(s === 11 || s === 12) && (
        <group position={[0.55, 2.0, -0.9]} scale={s === 11 ? at(11) || 0.001 : 1} rotation={[s === 12 ? Math.PI * 2 * er(t, ST[12], ST[12] + 0.4) : 0, 0, 0]}>
          <mesh castShadow material={s === 12 && t > ST[12] + 0.2 ? M.P.sono : M.P.forca}><boxGeometry args={[2.7, 0.62, 0.08]} /></mesh>
          {s === 11 && t > ST[11] + 0.9 && [0.7, -0.7].map((r, i) => (
            <mesh key={i} position={[0, 0, 0.08]} rotation={[0, 0, r]} scale={pop(t, ST[11] + 0.9) || 0.001} material={M.red}><boxGeometry args={[1.2, 0.12, 0.04]} /></mesh>
          ))}
        </group>
      )}
      {/* janela de noite (12 e 13) */}
      {s >= 12 && (
        <group position={[0.6, 1.25, -0.92]} scale={at(12, 0.1) || (s === 13 ? 1 : 0.001)}>
          <mesh material={M.frame}><boxGeometry args={[1.3, 0.95, 0.06]} /></mesh>
          <mesh position={[0, 0, 0.035]} material={M.night}><planeGeometry args={[1.15, 0.8]} /></mesh>
          <mesh position={[0.32, 0.18, 0.04]} material={M.moon}><circleGeometry args={[0.1, 24]} /></mesh>
          <mesh position={[0, 0, 0.045]} material={M.frame}><boxGeometry args={[0.04, 0.8, 0.02]} /></mesh>
        </group>
      )}
      {/* 13 · paninho por cima e zzz */}
      {s === 13 && (
        <group>
          <mesh position={[-0.62, 0.32, 0.32]} scale={[0.62 * (er(t, ST[13] + 0.5, ST[13] + 0.9) || 0.001), 0.2, 0.42]} material={M.cloth}><sphereGeometry args={[1, 28, 18]} /></mesh>
        </group>
      )}
    </>
  );
};

// ------------------------------------------------------------------ legenda em etiqueta (por frase)
const Pill: React.FC<{ t: number }> = ({ t }) => {
  const s = sceneOf(t);
  const p = pop(t, ST[s], 0.3);
  const [a, k, b] = CAP[s];
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top: 1380, display: "flex", justifyContent: "center" }}>
      <div style={{ transform: `scale(${0.7 + 0.3 * p})`, opacity: Math.min(1, p * 2), maxWidth: 840, padding: "10px 26px", background: WHITE, borderRadius: 14, boxShadow: "0 6px 20px rgba(0,0,0,.35)", fontFamily: BARLOW, fontWeight: 700, fontSize: 52, lineHeight: 1.05, color: INK, letterSpacing: 0.5, textAlign: "center" }}>
        {a}<span style={{ color: KEYC }}>{k}</span>{b}
      </div>
    </div>
  );
};
const Zzz: React.FC<{ t: number }> = ({ t }) => {
  if (sceneOf(t) !== 13) return null;
  return (
    <>
      {[0, 1, 2].map((i) => {
        const k = ((t - ST[13]) * 0.8 + i / 3) % 1;
        return <div key={i} style={{ position: "absolute", left: 330 + k * 60, top: 960 - k * 160, fontFamily: BARLOW, fontWeight: 700, fontSize: 44 + k * 30, color: WHITE, opacity: 1 - k }}>z</div>;
      })}
    </>
  );
};

export const NoiteMalDormida: React.FC = () => {
  const ok = useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill style={{ background: "#111" }}>
      {ok && <ThreeCanvas width={width} height={height} camera={{ fov: 34, position: [0, 1.32, 10.5] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <World t={t} />
      </ThreeCanvas>}
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,12,18,.78) 0%, rgba(10,12,18,0) 22%)" }} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,.35) 100%)" }} />
      <div style={{ position: "absolute", top: 236, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 64, lineHeight: 1.04, letterSpacing: 2, textShadow: "0 4px 18px rgba(0,0,0,.6)" }}>
        <div style={{ color: WHITE }}>{HOOK[0]}</div>
        <div style={{ color: GOLD }}>{HOOK[1]}</div>
      </div>
      <Zzz t={t} />
      <Pill t={t} />
    </AbsoluteFill>
  );
};
