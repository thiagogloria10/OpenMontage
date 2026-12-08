import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import TEMPOS from "./tempos.json";

// ==================================================================
// "Seu 2027 começa hoje" — narração "Aquele Plot" (Fish, take3) + música dramática (Blade Runner 2049) a -33 LUFS.
// Modelo "Animação 3D": three.js em código, ouro físico, sombras, neblina, brilhos.
// Um mundo só: 23 placas (os dias) até o 2027 lá no fundo.
// 0 o "23" cai · 1 boneco no sofá, balão "EM 2027 EU COMEÇO" racha no "Para." · 2 as 23 placas acendem · 3 barra subindo, ✓ nas placas
// 4 livro de ouro abre e vira as páginas · 5 caixa ADIADO empurrada sem sair do lugar · 6 o 2027 voa até a primeira placa: HOJE
// 7 as placas viram escada e o boneco sobe ficando dourado · 8 folhas de calendário voando · 9 abre a caixa ADIADO: luz + HOJE
// 10 assinatura do Thiago em ouro na placa de pedra. Render: --gl=swangle
// ==================================================================
const D = "ano2027";
const BG = "#0a0e16";
const GOLD = "#e8b04b", GOLD2 = "#ffd27a", WHITE = "#f4f1ea";
const BARLOW = "'Barlow Condensed', sans-serif";
const HOOK = ["SEU 2027", "COMEÇA HOJE."];
const KEY = ["23", "2027", "começo", "para", "treinar", "livro", "inteiro", "meses", "virada", "hoje", "mentalidade", "construída", "aqui", "fazer", "adiar", "calendário", "faz"];

type W = { w: string; s: number; e: number };
const ST: number[] = TEMPOS.ST;
export const TOTAL: number = TEMPOS.TOTAL;
const WORDS: W[] = TEMPOS.words as W[];
const ws = (i: number) => WORDS[i].s;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const spring = (t: number, a: number, dur = 0.5) => { const x = (t - a) / dur; if (x <= 0) return 0; if (x >= 1) return 1; return 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const sceneOf = (t: number) => { let s = 0; for (let i = 0; i < ST.length; i++) if (t >= ST[i]) s = i; return s; };
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lv = (a: number[], b: number[], k: number) => V3(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));
const pulse = (t: number, a: number, w = 0.25) => Math.max(0, 1 - Math.abs(t - a) / w);

// ------------------------------------------------------------------ fontes
const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const f7 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" });
    const f6 = new FontFace("Barlow Condensed", `url(${staticFile(`${D}/barlow-condensed-latin-600-normal.woff2`)})`, { weight: "600" });
    Promise.all([f7.load(), f6.load()]).then((fs) => { fs.forEach((f) => document.fonts.add(f)); continueRender(h); }).catch(() => continueRender(h));
  }, [h]);
};
const useFont3D = () => {
  const [f, setF] = useState<any>(null);
  const [h] = useState(() => delayRender("fonte 3D"));
  useEffect(() => {
    fetch(staticFile(`${D}/barlow700.typeface.json`)).then((r) => r.json()).then((j) => { setF(new FontLoader().parse(j)); continueRender(h); }).catch((e) => { console.error(e); continueRender(h); });
  }, [h]);
  return f;
};

// ------------------------------------------------------------------ geometrias
const starGeo = () => {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.42 : 1; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); }
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.07, bevelSegments: 4 });
  g.center(); return g;
};
const ingotGeo = () => {   // barra de ouro (trapézio)
  const s = new THREE.Shape(); s.moveTo(-0.42, 0); s.lineTo(0.42, 0); s.lineTo(0.32, 0.24); s.lineTo(-0.32, 0.24); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 3 });
  g.translate(0, 0, -0.15); return g;
};
const textGeo = (font: any, s: string, size: number, depth: number) => {
  const g = new TextGeometry(s, { font, size, depth, curveSegments: 6, bevelEnabled: true, bevelThickness: depth * 0.18, bevelSize: size * 0.025, bevelSegments: 3 });
  g.computeBoundingBox(); const b = g.boundingBox!;
  g.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -depth / 2);
  return { g, w: b.max.x - b.min.x };
};
const glowTex = () => {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d")!; const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
};
const boltGeo = (seed: number, h: number) => {
  const pts: THREE.Vector3[] = []; let x = 0;
  for (let i = 0; i <= 9; i++) { pts.push(V3(x, h - (i * h) / 9, 0)); x += (hash(seed, i) - 0.5) * 0.6; }
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  return new THREE.TubeGeometry(path as any, 60, 0.035, 5, false);
};
// assinatura cursiva (desenhada aos poucos com setDrawRange)
// assinatura do Thiago (traçada da foto que ele mandou em 08/12): ondinhas da esquerda p/ direita, sobe pelo lado direito,
// volta pelo oval grande até embaixo, sobe na diagonal até a ponta e desce um pouco. Coordenadas em px da foto (y para baixo).
const SIG_SEG = 900, SIG_RAD = 8;
const SIG_PX = [[328, 1322], [348, 1272], [356, 1310], [371, 1284], [386, 1310], [402, 1276], [418, 1310], [440, 1330], [458, 1300], [470, 1276], [486, 1302], [500, 1270], [512, 1308], [528, 1296], [543, 1306], [556, 1282], [574, 1306], [596, 1290], [618, 1324], [636, 1296], [646, 1280], [660, 1316], [672, 1330], [690, 1306], [705, 1262], [712, 1200], [716, 1100], [706, 1005], [682, 952], [640, 930], [590, 930], [540, 950], [472, 1018], [412, 1108], [372, 1198], [346, 1268], [326, 1350], [316, 1450], [318, 1548], [330, 1600], [346, 1622], [376, 1618], [406, 1598], [432, 1558], [470, 1472], [510, 1382], [552, 1290], [600, 1182], [640, 1092], [668, 1032], [686, 1008], [672, 1026], [632, 1080], [584, 1158], [546, 1232]];
const sigGeo = () => {
  const K = 0.86 / 692, cx = 516, cy = 1276;   // altura 0,86 na placa
  const curve = new THREE.CatmullRomCurve3(SIG_PX.map(([x, y]) => V3((x - cx) * K, -(y - cy) * K, 0)), false, "centripetal");
  const g = new THREE.TubeGeometry(curve, SIG_SEG, 0.015, SIG_RAD, false);
  const pos = g.attributes.position as THREE.BufferAttribute, c = V3(0, 0, 0), v = V3(0, 0, 0);
  for (let i = 0; i <= SIG_SEG; i++) {   // caneta: afina só no começo e na ponta final
    const u = i / SIG_SEG; curve.getPointAt(u, c);
    const r = 0.45 + 0.55 * Math.min(1, u / 0.02) * Math.min(1, (1 - u) / 0.06);
    for (let j = 0; j <= SIG_RAD; j++) { const k = i * (SIG_RAD + 1) + j; v.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c); pos.setXYZ(k, v.x, v.y, v.z); }
  }
  pos.needsUpdate = true; g.computeVertexNormals();
  return g;
};

// ------------------------------------------------------------------ mundo 3D
// Um mundo só: caminho de 23 placas (os dias) indo para o fundo até o "2027" que brilha lá longe.
const NT = 23, TZ = (i: number) => -i * 1.0;   // placa i em z = -i
const World: React.FC<{ t: number; font: any }> = ({ t, font }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 8, 30);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
    const M = {
      gold: phys({ color: "#f2bb56", metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 }),
      far: new THREE.MeshStandardMaterial({ color: GOLD2, emissive: "#ffb43a", emissiveIntensity: 1.6, metalness: 0.7, roughness: 0.25, fog: false }),
      goldGuy: phys({ color: "#8a92a4", metalness: 0.1, roughness: 0.55, clearcoat: 1 }),
      person: new THREE.MeshStandardMaterial({ color: "#8a92a4", roughness: 0.55, metalness: 0.1 }),
      plinth: phys({ color: "#1b2233", metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 }),
      sofa: new THREE.MeshStandardMaterial({ color: "#34405a", roughness: 0.85 }),
      white: phys({ color: "#f4f1ea", metalness: 0.05, roughness: 0.3, clearcoat: 1 }),
      dark: phys({ color: "#1d2230", metalness: 0.2, roughness: 0.4, clearcoat: 1 }),
      red: phys({ color: "#d0162c", metalness: 0.05, roughness: 0.3, clearcoat: 1 }),
      redTxt: phys({ color: "#ff5a5a", metalness: 0.3, roughness: 0.3, clearcoat: 1, emissive: "#7a0f14", emissiveIntensity: 0.6 }),
      paper: new THREE.MeshStandardMaterial({ color: "#e9e6df", roughness: 0.8, side: THREE.DoubleSide, transparent: true }),
      page: new THREE.MeshStandardMaterial({ color: "#fff4d8", roughness: 0.7, side: THREE.DoubleSide }),
      box: phys({ color: "#6d7484", roughness: 0.6, metalness: 0.2, clearcoat: 0.3 }),
      dust: new THREE.MeshStandardMaterial({ color: "#b8bcc6", transparent: true, opacity: 0.4, roughness: 1, depthWrite: false }),
      check: new THREE.MeshStandardMaterial({ color: "#fff1c4", emissive: "#ffcf6a", emissiveIntensity: 2.0 }),
      floor: new THREE.MeshStandardMaterial({ color: "#121a2a", roughness: 0.6, metalness: 0.2, envMapIntensity: 0.25 }),
      stone: phys({ color: "#15181f", roughness: 0.75, metalness: 0.05, envMapIntensity: 0.4 }),
      frame: phys({ color: "#c8923a", metalness: 1, roughness: 0.38, envMapIntensity: 0.7 }),
      sig: new THREE.MeshStandardMaterial({ color: GOLD2, emissive: "#ffb43a", emissiveIntensity: 1.8, metalness: 0.6, roughness: 0.3 }),
      beam: new THREE.MeshBasicMaterial({ color: "#ffe2a0", transparent: true, opacity: 0.08, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    };
    // placas: cada uma com o próprio material (acendem uma a uma)
    const tileM = Array.from({ length: NT }).map(() => phys({ color: "#3a404c", metalness: 0.4, roughness: 0.45, clearcoat: 1, emissive: "#ffb43a", emissiveIntensity: 0 }));
    const G = {
      tile: new THREE.BoxGeometry(0.9, 1, 0.62), capsule: new THREE.CapsuleGeometry(0.16, 0.4, 6, 16), head: new THREE.SphereGeometry(0.17, 32, 16),
      sphere: new THREE.SphereGeometry(1, 24, 12), shard: new THREE.BoxGeometry(0.28, 0.2, 0.1), sheet: new THREE.PlaneGeometry(0.42, 0.5),
      pageG: new THREE.PlaneGeometry(0.42, 0.6), sig: sigGeo(),
    };
    G.pageG.translate(0.21, 0, 0);   // página com a dobra na lombada (x=0)
    const T = {
      n23: textGeo(font, "23", 1.0, 0.32), y2027: textGeo(font, "2027", 1.3, 0.36), balao: textGeo(font, "EM 2027 EU COMEÇO", 0.12, 0.03),
      hoje: textGeo(font, "HOJE", 0.5, 0.14), hojeP: textGeo(font, "HOJE", 0.14, 0.03), adiado: textGeo(font, "ADIADO", 0.14, 0.03),
    };
    const glow = glowTex();
    const sprite = (color: string) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const S = { gold: sprite("#ffb54a"), far: new THREE.SpriteMaterial({ map: glow, color: "#ffb54a", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), flame: sprite("#ff9a3a"), hoje: sprite("#ffb54a") };
    return { M, G, T, S, tileM };
  }, [font]);
  const { M, G, T, S, tileM } = R;

  const s = sceneOf(t);
  const lt = t - ST[s];
  const dur = (ST[s + 1] ?? TOTAL) - ST[s];
  const k = ease(lt / dur);

  // -------------------------------------------------------------- estados que atravessam as cenas
  const lit = (i: number) => s >= 2 ? spring(t, ST[2] + 0.1 + i * 0.05, 0.4) : 0;   // placas acendem em "São 23 dias"
  const stairK = s === 7 ? er(t, ST[7], ST[7] + 1.2) : s === 8 ? 1 : 0;              // placas viram escada
  const stepH = (i: number) => 0.06 + stairK * i * 0.22;
  // boneco subindo a escada (cena 7)
  const climb = s === 7 ? er(t, ST[7] + 0.8, ST[8] - 0.3) * 11 : 0;
  const ci = Math.floor(climb), cf = climb - ci;
  const figZ = TZ(climb), figY = stepH(ci) + Math.max(0, Math.sin(cf * Math.PI)) * 0.12 + (stepH(ci + 1) - stepH(ci)) * ease(cf * 1.6 - 0.3);
  const goldK = s === 7 ? clamp01(climb / 11) : s >= 9 ? 1 : 0;
  M.goldGuy.color.set("#8a92a4").lerp(new THREE.Color("#f2bb56"), goldK); M.goldGuy.metalness = lerp(0.1, 1, goldK); M.goldGuy.roughness = lerp(0.55, 0.22, goldK);
  // o 2027: lá longe → voa até a primeira placa (cena 6) → no topo da escada (7-8)
  const fly = s === 6 ? er(t, ws(41) - 0.1, ws(45) + 0.2) : 0;
  let y27 = V3(0, 1.9, -25.5), s27 = 1;
  if (s === 6) { y27 = lv([0, 1.9, -25.5], [0, 0.36, 0], fly); y27.y += Math.sin(fly * Math.PI) * 1.4; s27 = lerp(1, 0.32, fly); }
  if (s === 7 || s === 8) { y27 = V3(0, stepH(NT - 1) * 0.5 + 2.2, TZ(14)); s27 = 0.7; }

  // -------------------------------------------------------------- câmera
  let cp = V3(0, 2, 6), cl = V3(0, 1, 0);
  if (s === 0) { cp = lv([0, 1.5, 6.6], [0.7, 1.9, 5.6], k); cl = V3(0, 0.85, -2); }
  if (s === 1) { cp = lv([0.5, 1.6, 5.8], [0.1, 1.5, 5.1], k); cl = V3(-1.0, 1.15, 0.9); }
  if (s === 2) { cp = lv([1.8, 3.4, 4.2], [1.0, 4.2, 2.6], k); cl = V3(0, 0, -9); }
  if (s === 3) { cp = lv([1.7, 1.5, 3.4], [-1.3, 1.6, 3.1], k); cl = V3(0, 0.75, -1.4); }
  if (s === 4) { cp = lv([0.2, 1.8, 2.6], [-0.2, 1.6, 2.2], k); cl = V3(0, 1.05, -1); }
  if (s === 5) { cp = lv([2.0, 1.3, 3.2], [1.5, 1.1, 2.7], k); cl = V3(-0.1, 0.5, -1); }
  if (s === 6) { cp = lv([-1.6, 1.6, 3.6], [0.9, 0.9, 2.4], k); cl = lv([0, 1.2, -4], [0, 0.45, 0], er(t, ws(41), ws(45) + 0.3)); }
  if (s === 7) { cp = V3(6.2, figY + 2.0, figZ + 2.4); cl = V3(0, figY + 0.6, figZ - 0.35); }
  if (s === 8) { cp = lv([8.4, 4.4, -5.6], [7.8, 4.8, -6.6], k); cl = V3(0, 3.4, -12.5); }
  if (s === 9) { cp = lv([1.6, 1.6, 3.6], [0.8, 1.6, 3.2], k); cl = V3(0, 0.95, 0); }
  if (s === 10) { cp = lv([0.4, 2.3, 8.4], [0.5, 2.4, 9.0], k); cl = V3(0, 0.55, 0); }
  cp = cl.clone().add(cp.clone().sub(cl).multiplyScalar([1.25, 1.6, 1.0, 1.25, 1.3, 1.45, 1.25, 1.0, 1.0, 1.5, 1.0][s]));
  let shake = 0;
  const hit = (h: number, a = 0.05) => { const d = t - h; if (d > 0 && d < 0.3) shake += (1 - d / 0.3) * a; };
  if (s === 0) hit(0.55); if (s === 1) hit(ws(14)); if (s === 6) hit(ws(45) + 0.2); if (s === 9) hit(ws(87), 0.06);
  cp.x += Math.sin(t * 71) * shake; cp.y += Math.cos(t * 63) * shake;
  const persp = camera as THREE.PerspectiveCamera;
  persp.fov = 34; persp.near = 0.05; persp.far = 120;
  persp.position.copy(cp); persp.lookAt(cl);
  persp.setViewOffset(1080, 1920, 0, 120, 1080, 1920);
  persp.updateProjectionMatrix();

  // -------------------------------------------------------------- luzes
  const keyI = s === 10 ? 1.3 : s === 1 || s === 5 ? 1.8 : 2.4;
  const lights = (
    <>
      <hemisphereLight args={["#a9bcff", "#140f0c", 0.4]} />
      <directionalLight position={[4, 9, 6]} intensity={keyI} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={9} shadow-camera-bottom={-4} shadow-camera-near={1} shadow-camera-far={40} shadow-radius={6} />
      <directionalLight position={[-6, 4, -7]} intensity={2.0} color="#ffcf7a" />
    </>
  );
  const floor = <mesh rotation-x={-Math.PI / 2} receiveShadow material={M.floor}><planeGeometry args={[120, 120]} /></mesh>;

  // -------------------------------------------------------------- peças
  const showPath = s <= 8 && s !== 4 && s !== 5;
  tileM.forEach((m, i) => {
    const l = lit(i);
    m.color.set("#3a404c").lerp(new THREE.Color("#f2bb56"), l); m.metalness = lerp(0.4, 1, l); m.roughness = lerp(0.45, 0.22, l);
    const wave = s === 3 ? Math.max(0, 1 - Math.abs(((t - ST[3]) * 6) % 12 - i) / 1.5) : 0;
    const hoje = i === 0 && s >= 6 ? er(t, ws(48) - 0.1, ws(48) + 0.3) : 0;
    m.emissiveIntensity = l * 0.12 + wave * 0.6 + hoje * 0.45;
  });
  const path = showPath && NT > 0 && (
    <group>
      {tileM.map((m, i) => { const h = stepH(i); return <mesh key={i} geometry={G.tile} material={m} position={[0, h / 2, TZ(i)]} scale={[1, h, 1]} castShadow receiveShadow />; })}
    </group>
  );
  const far27 = (s <= 8) && (
    <group position={y27 as any} scale={s27}>
      <mesh geometry={T.y2027.g} material={s === 6 && fly > 0.5 ? M.gold : M.far} castShadow />
      <sprite material={S.far} position={[0, 0, -0.5]} scale={[4.5, 3, 1]} />
    </group>
  );
  S.far.opacity = s === 6 ? lerp(0.9, 0.4, fly) : 0.9;
  const guy = (pos: number[], mat: THREE.Material, lean = 0, sit = false, key = "g") => (
    <group key={key} position={pos as any} rotation-x={lean}>
      <mesh geometry={G.capsule} material={mat} position={[0, sit ? 0.72 : 0.38, 0]} castShadow />
      <mesh geometry={G.head} material={mat} position={[0, sit ? 1.2 : 0.88, 0]} castShadow />
    </group>
  );
  const check = (x: number, y: number, z: number, p: number, key: number) => p <= 0.01 ? null : (
    <group key={key} position={[x, y, z]} scale={p}>
      <mesh material={M.check} position={[-0.07, -0.02, 0]} rotation-z={-0.8}><boxGeometry args={[0.03, 0.14, 0.03]} /></mesh>
      <mesh material={M.check} position={[0.06, 0.05, 0]} rotation-z={0.55}><boxGeometry args={[0.03, 0.3, 0.03]} /></mesh>
    </group>
  );

  let content: React.ReactNode = null;

  if (s === 0) {
    // "23" de ouro cai e quica; lá no fundo o 2027 brilha no fim do caminho
    const d = t - 0.15; const fall = d < 0 ? 1 : d < 0.4 ? 1 - (d / 0.4) ** 2 : 0;
    const b = d > 0.4 && d < 0.9 ? Math.abs(Math.sin(((d - 0.4) / 0.5) * Math.PI)) * 0.25 * (1 - (d - 0.4) / 0.5) : 0;
    content = (
      <group>
        <mesh geometry={T.n23.g} material={M.gold} position={[0, 0.62 + fall * 5 + b, 0.6]} rotation-y={-0.15} castShadow />
        <sprite material={S.gold} position={[0, 0.7, -0.2]} scale={[3, 2.2, 1]} />
      </group>
    );
    S.gold.opacity = 0.35;
  }

  if (s === 1) {
    // boneco cinza no sofá olhando o 2027 longe; balão "EM 2027 EU COMEÇO" racha no "Para."
    const bp = spring(t, ws(10) - 0.15, 0.45);
    const br = t - ws(14);
    const balao = br < 0 ? (
      <group position={[-0.9, 1.78, 1.1]} rotation-y={0.25} scale={bp}>
        <mesh material={M.white} castShadow><boxGeometry args={[T.balao.w + 0.24, 0.34, 0.1]} /></mesh>
        <mesh material={M.white} position={[-0.45, -0.27, 0]} rotation-z={0.6}><coneGeometry args={[0.08, 0.2, 4]} /></mesh>
        <mesh geometry={T.balao.g} material={M.dark} position={[0, 0, 0.07]} />
      </group>
    ) : (
      <group position={[-0.9, 1.78, 1.1]} rotation-y={0.25}>
        {Array.from({ length: 10 }).map((_, i) => {
          const dx = (hash(i, 1) - 0.5) * 2, dy = hash(i, 2) * 0.8, f = br;
          return <mesh key={i} geometry={G.shard} material={M.white} position={[(i % 5 - 2) * 0.26 + dx * f, (i < 5 ? 0.1 : -0.1) + dy * f - 4.9 * f * f, dx * 0.5 * f]} rotation={[f * 6 * dx, f * 5, f * 4 * dy]} scale={Math.max(0, 1 - f * 0.6)} castShadow />;
        })}
      </group>
    );
    content = (
      <group>
        <group position={[-1.1, 0, 1.0]}>
          <mesh material={M.sofa} position={[0, 0.3, 0]} castShadow receiveShadow><boxGeometry args={[1.5, 0.36, 0.7]} /></mesh>
          <mesh material={M.sofa} position={[0, 0.68, -0.3]} castShadow><boxGeometry args={[1.5, 0.62, 0.18]} /></mesh>
          {[-0.78, 0.78].map((x) => <mesh key={x} material={M.sofa} position={[x, 0.45, 0]} castShadow><boxGeometry args={[0.18, 0.5, 0.72]} /></mesh>)}
          {guy([-0.2, 0, 0.02], M.person, -0.1, true)}
        </group>
        {balao}
      </group>
    );
  }

  if (s === 2) { content = null; }

  if (s === 3) {
    // barra com anilhas subindo e descendo; ✓ de luz nas placas
    const rep = 0.5 - 0.5 * Math.cos((t - ST[3]) * 2 * Math.PI * 1.3);
    const by = 0.55 + rep * 0.55;
    content = (
      <group>
        <group position={[0, by, -1.2]}>
          <mesh material={M.dark} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[0.025, 0.025, 1.7, 16]} /></mesh>
          {[-0.62, -0.7, 0.62, 0.7].map((x, i) => <mesh key={i} material={i % 2 ? M.dark : M.gold} position={[x, 0, 0]} rotation-z={Math.PI / 2} castShadow><cylinderGeometry args={[i % 2 ? 0.18 : 0.24, i % 2 ? 0.18 : 0.24, 0.06, 32]} /></mesh>)}
        </group>
        {Array.from({ length: 10 }).map((_, i) => check(0, 0.2, TZ(i) + 0.05, spring(t, ST[3] + 0.15 + i * 0.16, 0.35), i))}
      </group>
    );
  }

  if (s === 4) {
    // livro de ouro abre e as páginas viram até a última
    const open = spring(t, ST[4], 0.6);
    const NP = 12;
    content = (
      <group position={[0, 0.95, -1]} rotation-x={0.95}>
        <mesh material={M.gold} position={[0.23, -0.02, 0]} castShadow><boxGeometry args={[0.46, 0.03, 0.66]} /></mesh>
        <mesh material={M.page} position={[0.22, 0.01, 0]}><boxGeometry args={[0.42, 0.04, 0.6]} /></mesh>
        {Array.from({ length: NP }).map((_, i) => {
          const a = er(t, ST[4] + 0.45 + i * 0.07, ST[4] + 0.75 + i * 0.07) * Math.PI * open;
          return <group key={i} rotation-z={a} position={[0, 0.035 + i * 0.002, 0]}><mesh geometry={G.pageG} material={M.page} rotation-x={-Math.PI / 2} /></group>;
        })}
        <group rotation-z={open * Math.PI} position={[0, 0.06, 0]}>
          <mesh material={M.gold} position={[0.23, 0, 0]} castShadow><boxGeometry args={[0.46, 0.03, 0.66]} /></mesh>
        </group>
        <sprite material={S.gold} position={[0, 0.2, 0]} scale={[1.6, 1.6, 1]} />
      </group>
    );
    S.gold.opacity = 0.25 + pulse(t, ws(28) + 0.3, 0.4) * 0.6;
  }

  if (s === 5) {
    // caixa ADIADO empoeirada: empurrada pra frente e pra trás, não sai do lugar
    const push = Math.sin((t - ST[5]) * 2 * Math.PI * 0.9);
    const bx = push * 0.12;
    const puffs = [0, 1, 2].map((n) => { const tp = ST[5] + 0.28 + n / 0.9; const d = t - tp; if (d < 0 || d > 0.8) return null;
      return Array.from({ length: 6 }).map((_, i) => <mesh key={`${n}-${i}`} geometry={G.sphere} material={M.dust} position={[0.45 + bx + (hash(i, n) - 0.5) * 0.5, 0.05 + d * 0.35, -1 + (hash(i, n + 3) - 0.5) * 0.6]} scale={0.04 + d * 0.1} />); });
    M.dust.opacity = 0.35;
    content = (
      <group>
        <group position={[0.25 + bx, 0, -1]}>
          <mesh material={M.box} position={[0, 0.38, 0]} castShadow receiveShadow><boxGeometry args={[0.76, 0.76, 0.76]} /></mesh>
          <mesh material={M.box} position={[0, 0.79, 0]} castShadow><boxGeometry args={[0.82, 0.08, 0.82]} /></mesh>
          <mesh geometry={T.adiado.g} material={M.dark} position={[0, 0.42, 0.39]} />
        </group>
        {guy([-0.55 + bx, 0, -1], M.person, 0)}
        <group position={[-0.55 + bx, 0, -1]} rotation-z={-0.45}>
          <mesh material={M.person} position={[0.22, 0.55, 0]}><capsuleGeometry args={[0.05, 0.32, 4, 8]} /></mesh>
        </group>
        {puffs}
      </group>
    );
  }

  if (s === 6) {
    // o 2027 voa e pousa na primeira placa, que vira HOJE
    const hj = spring(t, ws(48) - 0.1, 0.45);
    S.hoje.opacity = 0.8 * er(t, ws(48) - 0.1, ws(48) + 0.3);
    content = (
      <group>
        {hj > 0.01 && <mesh geometry={T.hojeP.g} material={M.gold} position={[0, 0.07, 0.33]} scale={hj} />}
        <sprite material={S.hoje} position={[0, 0.3, 0.1]} scale={[1.8, 1.4, 1]} />
      </group>
    );
  }

  if (s === 7) {
    // as placas viram escada; o boneco sobe e vai ficando dourado
    content = <group>{guy([0, figY, figZ], M.goldGuy, 0)}</group>;
  }

  if (s === 8) {
    // folhas de calendário cinzas voando pela câmera
    const pg = Array.from({ length: 36 }).map((_, i) => {
      const st = ST[8] + hash(i, 1) * 1.2, d = t - st; if (d < 0) return null;
      const z = -19 + d * 8, x = 2.6 + (hash(i, 2) - 0.5) * 2.6, y = 3.0 + (hash(i, 3) - 0.5) * 3 + Math.sin(d * 3 + i) * 0.3;
      if (z > -5) return null;
      return (
        <group key={i} position={[x, y, z]} rotation={[d * (2 + hash(i, 4) * 3), d * 2.5, d * (1 + hash(i, 5) * 3)]}>
          <mesh geometry={G.sheet} material={M.paper} />
          <mesh material={M.red} position={[0, 0.22, 0.003]}><boxGeometry args={[0.42, 0.07, 0.004]} /></mesh>
        </group>
      );
    });
    M.paper.opacity = 0.95;
    content = <group>{guy([0, stepH(11), TZ(11)], M.goldGuy, 0)}{pg}</group>;
    M.goldGuy.color.set("#f2bb56"); M.goldGuy.metalness = 1; M.goldGuy.roughness = 0.22;
  }

  if (s === 9) {
    // o boneco dourado abre a caixa ADIADO: sai luz e ela vira ouro; no "Hoje!" aparece HOJE grande
    const lid = er(t, ws(86) - 0.1, ws(86) + 0.35);
    const gk = er(t, ws(86), ws(87) + 0.3);
    M.box.color.set("#6d7484").lerp(new THREE.Color("#f2bb56"), gk); M.box.metalness = lerp(0.2, 1, gk); M.box.roughness = lerp(0.6, 0.22, gk);
    const hj = spring(t, ws(87) - 0.05, 0.6);
    const reach = er(t, ws(77), ws(77) + 0.4);
    S.gold.opacity = lid * 0.3; S.hoje.opacity = hj * 0.45;
    content = (
      <group>
        <group position={[0.3, 0, 0]}>
          <mesh material={M.box} position={[0, 0.38, 0]} castShadow receiveShadow><boxGeometry args={[0.76, 0.76, 0.76]} /></mesh>
          <group position={[0, 0.79, -0.41]} rotation-x={-lid * 1.9}>
            <mesh material={M.box} position={[0, 0, 0.41]} castShadow><boxGeometry args={[0.82, 0.08, 0.82]} /></mesh>
          </group>
          <mesh geometry={T.adiado.g} material={M.dark} position={[0, 0.42, 0.39]} visible={gk < 0.6} />
          {lid > 0.01 && <mesh material={M.beam} position={[0, 1.6, 0]}><cylinderGeometry args={[0.55, 0.3, 1.6, 32, 1, true]} /></mesh>}
          <sprite material={S.gold} position={[0, 0.9, 0]} scale={[1.2, 1.4, 1]} />
        </group>
        {guy([-0.55, 0, 0.05], M.goldGuy, 0, false, "g9")}
        <group position={[-0.55, 0, 0.05]} rotation-z={-0.3 - reach * 0.5}>
          <mesh material={M.goldGuy} position={[0.2, 0.6, 0]}><capsuleGeometry args={[0.05, 0.32, 4, 8]} /></mesh>
        </group>
        {hj > 0.01 && <mesh geometry={T.hoje.g} material={M.gold} position={[0.3, 1.0 + hj * 0.35, 0.5]} scale={hj * 0.8} castShadow />}
        <sprite material={S.hoje} position={[0.3, 1.8, -0.4]} scale={[3.2, 2.2, 1]} />
      </group>
    );
  }

  if (s === 10) {
    // final: a assinatura do Thiago escrita em ouro na placa de pedra
    const w = er(t, ST[10] + 0.2, ST[10] + 2.4);
    G.sig.setDrawRange(0, Math.floor(w * SIG_SEG) * SIG_RAD * 6);
    const tip = (G.sig.parameters as any).path.getPointAt(Math.max(0.001, Math.min(1, w)));
    S.flame.opacity = w > 0.001 && w < 0.999 ? 0.95 : 0; S.gold.opacity = 0.4 + pulse(t, ST[10] + 2.5, 0.5) * 0.4;
    content = (
      <group>
        <group position={[0, 0.5, 0.6]} rotation-x={-0.35}>
          <mesh material={M.stone} castShadow receiveShadow><boxGeometry args={[2.1, 1.08, 0.14]} /></mesh>
          <mesh material={M.frame} position={[0, 0, -0.01]}><boxGeometry args={[2.18, 1.16, 0.1]} /></mesh>
          <group position={[0, 0, 0.075]}>
            <mesh geometry={G.sig} material={M.sig} />
            <sprite material={S.flame} position={[tip.x, tip.y, 0.05]} scale={[0.28, 0.28, 1]} />
          </group>
        </group>
        <sprite material={S.gold} position={[0, 1.0, -1.2]} scale={[4, 3, 1]} />
      </group>
    );
  }

  return (
    <>
      {lights}
      {floor}
      {path}
      {far27}
      {content}
    </>
  );
};


// ------------------------------------------------------------------ legenda palavra por palavra (tempos reais)
const PAGES: W[][] = (() => {
  const out: W[][] = []; let cur: W[] = []; let len = 0;
  WORDS.forEach((w, i) => {
    const prev = WORDS[i - 1];
    if (cur.length && (len + w.w.length > 18 || (prev && /[.!?:]$/.test(prev.w)) || (prev && /,$/.test(prev.w) && len > 8) || (prev && w.s - prev.e > 0.4))) { out.push(cur); cur = []; len = 0; }
    cur.push(w); len += w.w.length + 1;
  });
  if (cur.length) out.push(cur);
  return out;
})();
const Caption: React.FC<{ t: number }> = ({ t }) => {
  const k = PAGES.findIndex((pg, i) => t >= pg[0].s - 0.05 && (i === PAGES.length - 1 || t < PAGES[i + 1][0].s - 0.05));
  if (k < 0) return null;
  const pg = PAGES[k];
  if (t > pg[pg.length - 1].e + 0.9) return null;
  return (
    <div style={{ position: "absolute", left: 120, right: 120, top: 1300, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 72, lineHeight: 1.06, letterSpacing: 1 }}>
      {pg.map((w, i) => {
        const p = ease((t - w.s + 0.03) / 0.14);
        const clean = w.w.toLowerCase().replace(/[^a-zà-ú0-9]/g, "");
        const ativo = t >= w.s - 0.03 && t < (pg[i + 1] ? pg[i + 1].s - 0.03 : w.e + 0.3);
        return <span key={i} style={{ display: "inline-block", margin: "0 10px", color: KEY.includes(clean) || ativo ? GOLD : WHITE, opacity: p, transform: `translateY(${(1 - p) * 12}px) scale(${ativo ? 1.06 : 1})`, textShadow: "0 4px 18px rgba(0,0,0,.75)" }}>{w.w.replace(/[.,!?;:…]/g, "").toUpperCase()}</span>;
      })}
    </div>
  );
};

// ------------------------------------------------------------------ raiz
export const Anim2027: React.FC = () => {
  useFonts();
  const font = useFont3D();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const s = sceneOf(t);
  const lt = t - ST[s];
  const cut = s > 0 ? Math.max(0, 1 - lt / 0.16) : 0;
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/mix.wav`)} />
      {font && (
        <ThreeCanvas width={width} height={height} camera={{ fov: 34, position: [0, 2, 10] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <World t={t} font={font} />
        </ThreeCanvas>
      )}
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 44%, rgba(0,0,0,0) 45%, rgba(0,0,0,.55) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,14,22,.85) 0%, rgba(10,14,22,0) 24%, rgba(10,14,22,0) 64%, rgba(10,14,22,.8) 82%)" }} />
      <AbsoluteFill style={{ background: "#000", opacity: cut * 0.85 }} />
      <div style={{ position: "absolute", top: 236, left: 120, right: 120, textAlign: "center", fontFamily: BARLOW, fontWeight: 700, fontSize: 66, lineHeight: 1.04, letterSpacing: 2, whiteSpace: "nowrap", textShadow: "0 4px 18px rgba(0,0,0,.6)" }}>
        <div style={{ color: WHITE }}>{HOOK[0]}</div>
        <div style={{ color: GOLD }}>{HOOK[1]}</div>
      </div>
      <Caption t={t} />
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
