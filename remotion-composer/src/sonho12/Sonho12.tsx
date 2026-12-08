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
// "Não troque o seu sonho por aceitação" v7 — fala original (Cadar), pausas enxugadas, música dramática baixa (-33 LUFS).
// Um protagonista: o boneco de ouro. Um símbolo: a estrela de ouro (o sonho).
// v12: 0 troca uma BARRA DE OURO por um espelho com o grupo cinza · 1 joga a estrela para o alto, ela apaga e cai; ele entra no grupo e fica cinza, "POR QUÊ?"
// 2 coisas cinzas caem nos braços (like, coração rachado, sofá, moedas) · 3 restaurante: A CONTA, empurra os pratos, abre a cúpula: a estrela, volta a ser ouro
// 4 chuva e raios, ele continua ouro; o caminho acende e ele vai até o castelo de ouro. SEM assinatura. Render: --gl=swangle
// ==================================================================
const D = "sonho12";
const BG = "#0a0e16";
const GOLD = "#e8b04b", GOLD2 = "#ffd27a", WHITE = "#f4f1ea";
const BARLOW = "'Barlow Condensed', sans-serif";
const HOOK = ["NÃO TROQUE O SEU SONHO", "POR ACEITAÇÃO."];
const KEY = ["ouro", "espelho", "pior", "desejo", "morrer", "sonhos", "aceito", "sonho", "aceitação", "carência", "conforto", "pequenas", "restaurante", "conta", "vivo", "escolhe", "realmente", "orgulho", "define", "escolhas", "sim", "assinatura", "obra", "fez"];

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

const heartShape = (half = 0) => {   // 0 coração inteiro · -1 metade esquerda · 1 metade direita (rachado)
  const s = new THREE.Shape();
  const zig = [[0.06, 0.15], [-0.05, 0], [0.05, -0.15], [-0.03, -0.32]];
  const side = (k: number) => { s.bezierCurveTo(0.1 * k, -0.35, 0.6 * k, -0.1, 0.55 * k, 0.25); s.bezierCurveTo(0.5 * k, 0.55, 0.12 * k, 0.6, 0, 0.3); };
  s.moveTo(0, -0.5);
  if (half === 0) { side(1); s.bezierCurveTo(-0.12, 0.6, -0.5, 0.55, -0.55, 0.25); s.bezierCurveTo(-0.6, -0.1, -0.1, -0.35, 0, -0.5); }
  else { side(half); zig.forEach((p) => s.lineTo(p[0], p[1])); s.lineTo(0, -0.5); }
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.04, bevelSegments: 3 });
  g.translate(0, 0, -0.11); return g;
};
const Castle: React.FC<{ M: any; pos: number[]; s: number }> = ({ M, pos, s }) => s <= 0.001 ? null : (
  <group position={pos as any} scale={s}>
    <mesh material={M.gold} position={[0, 0.17, 0]} castShadow><boxGeometry args={[0.9, 0.34, 0.5]} /></mesh>
    <mesh material={M.gold} position={[0, 0.5, 0]} castShadow><boxGeometry args={[0.42, 0.36, 0.34]} /></mesh>
    <mesh material={M.gold} position={[0, 0.8, 0]} castShadow><coneGeometry args={[0.3, 0.26, 4]} /></mesh>
    {[[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]].map((c, i) => (
      <group key={i} position={[c[0], 0, c[1]]}>
        <mesh material={M.gold} position={[0, 0.3, 0]} castShadow><cylinderGeometry args={[0.1, 0.1, 0.6, 20]} /></mesh>
        <mesh material={M.gold} position={[0, 0.7, 0]} castShadow><coneGeometry args={[0.13, 0.22, 20]} /></mesh>
      </group>
    ))}
    <mesh material={M.string} position={[0, 1.02, 0]}><cylinderGeometry args={[0.01, 0.01, 0.22, 6]} /></mesh>
    <mesh material={M.red} position={[0.08, 1.08, 0]}><boxGeometry args={[0.15, 0.09, 0.01]} /></mesh>
  </group>
);
const dummy = new THREE.Object3D();

// ------------------------------------------------------------------ mundo 3D
// Um protagonista só: o boneco de ouro. Um símbolo só: a estrela de ouro (o sonho).
// Ele fica cinza quando troca o sonho e volta a ser ouro quando escolhe o sonho.
const World: React.FC<{ t: number; font: any }> = ({ t, font }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 9, 30);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
    const M = {
      gold: phys({ color: "#f2bb56", metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 }),
      hero: phys({ color: "#f2bb56", metalness: 1, roughness: 0.22, clearcoat: 1 }),
      star: phys({ color: "#f2bb56", metalness: 1, roughness: 0.18, clearcoat: 1, emissive: "#ffb43a", emissiveIntensity: 0.25 }),
      person: new THREE.MeshStandardMaterial({ color: "#8a92a4", roughness: 0.55, metalness: 0.1 }),
      grayObj: phys({ color: "#7d8494", roughness: 0.5, metalness: 0.2, clearcoat: 0.4 }),
      grayDark: phys({ color: "#4c5260", roughness: 0.5, metalness: 0.2, clearcoat: 0.4 }),
      coin: phys({ color: "#9aa0ab", roughness: 0.35, metalness: 0.8 }),
      mirror: phys({ color: "#eef2f8", metalness: 1, roughness: 0.04 }),
      sofa: new THREE.MeshStandardMaterial({ color: "#5d6577", roughness: 0.85 }),
      white: phys({ color: "#f4f1ea", metalness: 0.05, roughness: 0.3, clearcoat: 1 }),
      dark: phys({ color: "#1d2230", metalness: 0.2, roughness: 0.4, clearcoat: 1 }),
      wood: phys({ color: "#2a2f3c", metalness: 0.2, roughness: 0.45, clearcoat: 0.6 }),
      cloth: new THREE.MeshStandardMaterial({ color: "#3a4152", roughness: 0.9 }),
      plate: phys({ color: "#b9bec8", metalness: 0.2, roughness: 0.3, clearcoat: 1 }),
      cloche: phys({ color: "#8d939e", metalness: 0.9, roughness: 0.35 }),
      silver: phys({ color: "#d9dee6", metalness: 1, roughness: 0.12 }),
      red: phys({ color: "#d0162c", metalness: 0.05, roughness: 0.3, clearcoat: 1 }),
      string: new THREE.MeshStandardMaterial({ color: "#d8d8d8", roughness: 0.6 }),
      cloud: new THREE.MeshStandardMaterial({ color: "#3a4150", roughness: 0.95 }),
      bolt: new THREE.MeshBasicMaterial({ color: "#cfe3ff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      path: phys({ color: "#f2bb56", metalness: 1, roughness: 0.25, clearcoat: 1, emissive: "#ffb43a", emissiveIntensity: 0.15 }),
      floor: new THREE.MeshStandardMaterial({ color: "#10172a", roughness: 0.8, metalness: 0.15, envMapIntensity: 0.12 }),
      beam: new THREE.MeshBasicMaterial({ color: "#ffe2a0", transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    };
    const G = {
      capsule: new THREE.CapsuleGeometry(0.16, 0.4, 6, 16), head: new THREE.SphereGeometry(0.17, 32, 16), sphere: new THREE.SphereGeometry(1, 32, 16),
      star: starGeo(), ingot: ingotGeo(), heart: heartShape(0), heartL: heartShape(-1), heartR: heartShape(1),
      coin: new THREE.CylinderGeometry(0.075, 0.075, 0.022, 28), tile: new THREE.BoxGeometry(0.5, 0.04, 0.42),
      dome: new THREE.SphereGeometry(0.15, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      bolts: [boltGeo(3, 3.2), boltGeo(9, 3.2)],
    };
    const T = { pq: textGeo(font, "POR QUÊ?", 0.26, 0.08), conta: textGeo(font, "A CONTA", 0.1, 0.025) };
    const glow = glowTex();
    const sprite = (color: string) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const S = { gold: sprite("#ffb54a"), star: sprite("#ffb54a"), white: sprite("#dbe8ff"), spot: sprite("#ffd68a") };
    const rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.007, 0.007, 0.32, 4), new THREE.MeshBasicMaterial({ color: "#9cc6ff", transparent: true, opacity: 0.5, depthWrite: false }), 260);
    rain.frustumCulled = false;
    return { M, G, T, S, rain };
  }, [font]);
  const { M, G, T, S } = R;

  const s = sceneOf(t);
  const lt = t - ST[s];
  const dur = (ST[s + 1] ?? TOTAL) - ST[s];
  const k = ease(lt / dur);

  // -------------------------------------------------------------- ouro ↔ cinza
  let goldK = 1;
  if (s === 1) goldK = 1 - er(t, ws(22), ws(33) + 0.05);
  if (s === 2) goldK = 0;
  if (s === 3) goldK = er(t, ws(91) - 0.05, ws(92) + 0.25);
  M.hero.color.set("#8a92a4").lerp(new THREE.Color("#f2bb56"), goldK); M.hero.metalness = lerp(0.1, 1, goldK); M.hero.roughness = lerp(0.55, 0.22, goldK);
  const dimK = s === 1 ? er(t, ws(20) + 0.05, ws(21) + 0.3) : 0;   // a estrela que ele joga para o alto apaga
  M.star.color.set("#f2bb56").lerp(new THREE.Color("#5b6170"), dimK); M.star.metalness = lerp(1, 0.4, dimK); M.star.roughness = lerp(0.18, 0.5, dimK); M.star.emissiveIntensity = 0.25 * (1 - dimK);

  // -------------------------------------------------------------- câmera (escala ≈ 3140/d px por metro)
  let cp = V3(0, 1.4, 5.6), cl = V3(0, 0.7, 0);
  let heroZ = 0.3;
  const walk4 = s === 4 ? er(t, ws(113) + 0.25, ws(123) - 0.1) : 0;
  if (s === 0) { cl = V3(0.42, 0.66, 0); cp = lv([0.3, 1.75, 7.0], [0.45, 1.7, 6.4], k); }
  if (s === 1) { const wc = er(t, ws(21) + 0.15, ws(21) + 1.4); cl = lv([-0.15, 0.7, 0], [0.5, 0.74, 0], wc); cp = cl.clone().add(V3(0.05, lerp(1.0, 1.1, k), lerp(6.4, 6.9, k))); }
  if (s === 2) { cl = V3(0, 0.74, 0.1); cp = lv([0.5, 1.7, 5.6], [0.15, 1.65, 6.1], k); }
  if (s === 3) { cl = V3(0, 0.76, 0); cp = lv([-0.4, 1.9, 6.4], [0.1, 1.8, 5.7], k); }
  if (s === 4) {
    heroZ = lerp(0.3, -3.8, walk4);
    const fz = lerp(0, -4.0, walk4);
    cl = V3(lerp(0, 0.15, walk4), 0.7, fz);
    cp = V3(lerp(0.3, 0.7, walk4), lerp(1.6, 1.8, walk4), fz + lerp(5.2, 6.3, walk4));
  }
  let shake = 0;
  const hit = (h: number, a = 0.04) => { const d = t - h; if (d > 0 && d < 0.3) shake += (1 - d / 0.3) * a; };
  if (s === 2) [41, 43, 45].forEach((i) => hit(ws(i) + 0.1, 0.025));
  if (s === 3) hit(ws(81) + 0.1, 0.03);
  if (s === 4) { hit(ws(105), 0.06); hit(ws(109), 0.04); }
  cp.x += Math.sin(t * 71) * shake; cp.y += Math.cos(t * 63) * shake;
  const persp = camera as THREE.PerspectiveCamera;
  persp.fov = 34; persp.near = 0.05; persp.far = 120;
  persp.position.copy(cp); persp.lookAt(cl);
  persp.setViewOffset(1080, 1920, 0, 120, 1080, 1920);
  persp.updateProjectionMatrix();

  // -------------------------------------------------------------- luzes
  const keyI = s === 2 ? 1.7 : s === 4 && t < ws(112) ? 1.5 : 2.3;
  const lights = (
    <>
      <hemisphereLight args={["#a9bcff", "#140f0c", 0.4]} />
      <directionalLight position={[4, 9, 6]} intensity={keyI} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={9} shadow-camera-bottom={-6} shadow-camera-near={1} shadow-camera-far={40} shadow-radius={6} />
      <directionalLight position={[-6, 4, -7]} intensity={2.0} color="#ffcf7a" />
    </>
  );
  const floor = <mesh rotation-x={-Math.PI / 2} receiveShadow material={M.floor}><planeGeometry args={[120, 120]} /></mesh>;

  // -------------------------------------------------------------- peças
  const guy = (pos: number[], mat: THREE.Material, o: { lean?: number; sit?: boolean; sq?: number; key?: string } = {}) => (
    <group key={o.key ?? "g"} position={pos as any} rotation-x={o.lean ?? 0} scale={[1, o.sq ?? 1, 1]}>
      <mesh geometry={G.capsule} material={mat} position={[0, o.sit ? 0.72 : 0.38, 0]} castShadow />
      <mesh geometry={G.head} material={mat} position={[0, o.sit ? 1.2 : 0.88, 0]} castShadow />
    </group>
  );
  const limb = (a: number[], b: number[], mat: THREE.Material, key: string, r = 0.045) => {
    const A = V3(a[0], a[1], a[2]), B = V3(b[0], b[1], b[2]);
    const dir = B.clone().sub(A); const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize());
    return <mesh key={key} position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q} material={mat} castShadow><capsuleGeometry args={[r, Math.max(0.01, len - 2 * r), 4, 8]} /></mesh>;
  };
  const star = (pos: number[] | THREE.Vector3, sc: number, key: string, spin = 0) => (
    <mesh key={key} geometry={G.star} material={M.star} position={pos as any} scale={sc} rotation-y={spin} castShadow />
  );
  const mirror = (pos: THREE.Vector3, ry: number, key: string) => (
    <group key={key} position={pos} rotation-y={ry}>
      <mesh material={M.silver}><torusGeometry args={[0.13, 0.022, 10, 32]} /></mesh>
      <mesh material={M.mirror} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.12, 0.12, 0.012, 32]} /></mesh>
      <mesh material={M.silver} position={[0, -0.2, 0]}><cylinderGeometry args={[0.018, 0.018, 0.16, 8]} /></mesh>
    </group>
  );
  const fall = (tA: number, target: number, h = 2.6) => {   // cai e quica (pousa em tA)
    const d = t - (tA - 0.32); if (d < 0) return null;
    if (d < 0.32) return target + h * (1 - (d / 0.32) ** 2);
    const b = d - 0.32; return target + (b < 0.35 ? Math.abs(Math.sin((b / 0.35) * Math.PI)) * 0.08 * (1 - b / 0.35) : 0);
  };

  let content: React.ReactNode = null;

  if (s === 0) {
    // ele (ouro) segura a estrela; o grupo cinza oferece um espelho; em "ouro por espelho" troca
    const hx = -0.45;
    const reach = er(t, ws(6) - 0.1, ws(7)) * (1 - er(t, ws(9) + 0.3, ws(9) + 0.8));
    const sw = er(t, ws(7) - 0.05, ws(9) + 0.25);
    const hH = V3(hx + 0.3 + reach * 0.16, 0.6 + reach * 0.04, 0.2);         // mão dele
    const hG = V3(0.32 - reach * 0.16, 0.6 + reach * 0.04, 0.2);             // mão do cinza
    const arc = Math.sin(sw * Math.PI) * 0.18;
    const starP = hH.clone().lerp(hG, sw); starP.y += 0.04 + arc;
    const mirP = hG.clone().lerp(hH, sw); mirP.y += 0.2 + arc * 0.6; mirP.z += 0.04;
    S.star.opacity = 0.55;
    content = (
      <group>
        {guy([hx, 0, 0], M.hero, { key: "h" })}
        {limb([hx + 0.13, 0.64, 0.02], [hH.x, hH.y, hH.z], M.hero, "ah")}
        {limb([hx - 0.13, 0.64, 0.02], [hx - 0.12, 0.56, 0.3], M.hero, "ah2")}
        {star([hx - 0.1, 0.64, 0.34], 0.1, "st0", 0.3)}
        <mesh geometry={G.ingot} material={M.gold} position={starP} rotation-y={0.35 - sw * 0.5} scale={0.34} castShadow />
        <sprite material={S.star} position={[starP.x, starP.y + 0.05, starP.z - 0.1]} scale={[0.9, 0.7, 1]} />
        {mirror(mirP, 0.25, "mi")}
        {guy([0.55, 0, -0.05], M.person, { key: "c1" })}
        {limb([0.42, 0.64, -0.03], [hG.x, hG.y, hG.z], M.person, "ac1")}
        {guy([0.98, 0, -0.35], M.person, { key: "c2" })}
        {guy([1.36, 0, 0.0], M.person, { key: "c3" })}
      </group>
    );
  }

  if (s === 1) {
    // "deixou o desejo morrer": ele joga a estrela para o alto, ela apaga e cai no chão; depois entra no grupo, fica cinza; "POR QUÊ?"
    const w = er(t, ws(21) + 0.15, ws(21) + 1.25);
    const hx = lerp(-0.45, 0.12, w), step = Math.abs(Math.sin(w * Math.PI * 3)) * 0.04 * (1 - w);
    const c0 = lerp(-1.4, -0.3, er(t, ws(21) + 0.3, ws(21) + 1.5));          // mais um cinza chega e fecha a roda
    const pq = spring(t, ws(29) - 0.05, 0.5);
    const look = er(t, ws(21) + 0.9, ws(21) + 1.5);
    const mP = V3(hx + 0.24, lerp(0.8, 0.95, look), 0.3);
    // arremesso: sobe até ~1,55 m (topo no "morrer"), apaga, cai e quica no chão
    const tT = ws(20) - 0.2, g = 4, v0 = Math.sqrt(2 * g * 0.62), y0 = 0.75;
    const wind = er(t, tT - 0.35, tT);                    // braço sobe
    const relax = er(t, tT + 0.25, tT + 0.7);
    const dt = t - tT;
    const tLand = (v0 + Math.sqrt(v0 * v0 + 2 * g * (y0 - 0.06))) / g;
    let sP: THREE.Vector3, rx = 0, spin = 0;
    if (dt < 0) sP = V3(-0.55, lerp(0.64, y0, wind), 0.34);
    else if (dt < tLand) { sP = V3(-0.55 - dt * 0.12, y0 + v0 * dt - 0.5 * g * dt * dt, 0.34 + dt * 0.04); spin = dt * 5; }
    else { const b = dt - tLand; sP = V3(-0.55 - tLand * 0.12, 0.06 + (b < 0.3 ? Math.abs(Math.sin((b / 0.3) * Math.PI)) * 0.07 * (1 - b / 0.3) : 0), 0.34 + tLand * 0.04); rx = -Math.PI / 2 * er(t, tT + tLand, tT + tLand + 0.25); spin = 0; }
    const handL = dt < 0 ? [-0.57, lerp(0.56, 0.68, wind), 0.3] : [lerp(-0.6, -0.65, relax), lerp(0.98, 0.32, relax), lerp(0.3, 0.04, relax)];
    S.star.opacity = 0.55 * (1 - dimK);
    const sc = Math.min(1, 1.15 / T.pq.w);
    content = (
      <group>
        {guy([hx, step, 0], M.hero, { key: "h" })}
        {limb([hx + 0.13, 0.64, 0.02], [mP.x, mP.y - 0.2, mP.z], M.hero, "ah")}
        {limb([hx - 0.13, 0.64, 0.02], w > 0 ? [hx - 0.2, 0.32, 0.04] : handL, M.hero, "ah2")}
        {mirror(mP, -0.9, "mi")}
        <group position={sP} rotation={[rx, 0, rx === 0 ? spin : 0]}>{star([0, 0, 0], 0.11, "st", 0)}</group>
        <sprite material={S.star} position={[sP.x, sP.y, sP.z - 0.05]} scale={[0.8, 0.8, 1]} />
        {guy([0.55, 0, -0.05], M.person, { key: "c1" })}
        {guy([0.98, 0, -0.35], M.person, { key: "c2" })}
        {guy([1.36, 0, 0.0], M.person, { key: "c3" })}
        {guy([c0, 0, -0.25], M.person, { key: "c0" })}
        {pq > 0.01 && <mesh geometry={T.pq.g} material={M.gold} position={[0.5, 1.42, 0.3]} scale={pq * sc} castShadow />}
      </group>
    );
  }

  if (s === 2) {
    // cinza, sozinho: em cada palavra cai uma coisa cinza nos braços (like, coração rachado, sofazinho, moedas)
    const bal = fall(ws(41), 1.28, 2.4);
    const hrt = fall(ws(43), 0.6);
    const sof = fall(ws(45), 0.0);
    const coins = Array.from({ length: 7 }).map((_, i) => {
      const tA = ws(47) + 0.05 + i * 0.12 + (i > 3 ? 0.25 : 0);
      const y = fall(tA, 0.011 + Math.floor(i / 2) * 0.022, 2.4); if (y === null) return null;
      const off = false;   // as últimas escorregam e caem no chão
      const d = t - tA;
      const fx = off ? (i === 5 ? -1 : 1) * Math.min(0.45, Math.max(0, d) * 1.2) : (hash(i, 1) - 0.5) * 0.12;
      const fy = off && d > 0 ? Math.max(0.011, y - Math.max(0, d) ** 2 * 6) : y;
      return <mesh key={i} geometry={G.coin} material={M.coin} position={[0.42 + fx * 0.6 + (i % 2) * 0.05, fy, 0.3 + (hash(i, 2) - 0.5) * 0.06]} rotation={[off && d > 0 ? d * 4 : 0.1, 0, (hash(i, 3) - 0.5) * 0.4]} castShadow />;
    });
    const load = (bal !== null ? 0 : 0) + (hrt !== null ? 1 : 0) + (sof !== null ? 1 : 0) + (t > ws(47) ? 1 : 0);
    const sq = 1 - load * 0.012 - pulse(t, ws(43) + 0.02, 0.15) * 0.04 - pulse(t, ws(45) + 0.02, 0.15) * 0.05 - pulse(t, ws(47) + 0.1, 0.15) * 0.03;
    const handL = [-0.17, 0.5, 0.3], handR = [0.17, 0.5, 0.3];
    content = (
      <group>
        {guy([0, 0, 0], M.hero, { key: "h", sq, lean: 0.04 })}
        {limb([-0.14, 0.62 * sq, 0.03], handL, M.hero, "aL")}
        {limb([0.14, 0.62 * sq, 0.03], handR, M.hero, "aR")}
        {bal !== null && (
          <group position={[0.42, bal, 0.12]}>
            <mesh geometry={G.sphere} material={M.grayObj} scale={[0.2, 0.24, 0.2]} castShadow />
            <mesh material={M.grayObj} position={[0, -0.25, 0]}><coneGeometry args={[0.03, 0.05, 8]} /></mesh>
            <mesh geometry={G.heart} material={M.grayDark} position={[0, 0.01, 0.19]} scale={0.14} />
          </group>
        )}
        {bal !== null && limb([handR[0], handR[1], handR[2]], [0.42, bal - 0.27, 0.12], M.string, "str", 0.005)}
        {hrt !== null && (
          <group position={[0, hrt, 0.36]} scale={0.22}>
            <mesh geometry={G.heartL} material={M.grayObj} position={[-0.06, 0, 0]} rotation-z={0.12} castShadow />
            <mesh geometry={G.heartR} material={M.grayObj} position={[0.06, -0.02, 0]} rotation-z={-0.1} castShadow />
          </group>
        )}
        {sof !== null && (
          <group position={[-0.55, sof, 0.15]} rotation-y={0.4} scale={0.32}>
            <mesh material={M.sofa} position={[0, 0.18, 0]} castShadow><boxGeometry args={[1.2, 0.3, 0.6]} /></mesh>
            <mesh material={M.sofa} position={[0, 0.5, -0.24]} castShadow><boxGeometry args={[1.2, 0.46, 0.14]} /></mesh>
            {[-0.62, 0.62].map((x) => <mesh key={x} material={M.sofa} position={[x, 0.3, 0]} castShadow><boxGeometry args={[0.16, 0.4, 0.62]} /></mesh>)}
          </group>
        )}
        {coins}
      </group>
    );
  }

  if (s === 3) {
    // restaurante: cinza à mesa, pratos cinzas, "A CONTA" chega; ele empurra os pratos, abre a cúpula do meio: a estrela; volta a ser ouro
    const push = er(t, ws(81) - 0.1, ws(81) + 0.45);
    const lift = er(t, ws(87) - 0.05, ws(87) + 0.45);
    const card = spring(t, ws(59) - 0.15, 0.5);
    const reachP = er(t, ws(81) - 0.35, ws(81)) * (1 - er(t, ws(81) + 0.5, ws(81) + 0.8));
    const reachC = er(t, ws(87) - 0.4, ws(87) - 0.05);
    const handL = [lerp(-0.2, -0.42, reachP), 0.62, lerp(0.05, 0.12, reachP)];
    const handR = reachC > 0 ? [lerp(0.2, 0.05, reachC) + lift * 0.42, 0.62 + lift * 0.3, lerp(0.05, 0.22, reachC)] : [lerp(0.2, 0.42, reachP), 0.62, lerp(0.05, 0.12, reachP)];
    const px = (side: number) => side * lerp(0.46, 1.25, push);
    const pr = (side: number) => side * push * 0.5;
    const spot = er(t, ws(91) - 0.05, ws(92) + 0.3);
    S.star.opacity = lift * 0.9; S.spot.opacity = spot * 0.55; M.beam.opacity = spot * 0.12;
    const sideDish = (side: number) => (
      <group key={side} position={[px(side), 0.53, 0.18]} rotation-y={pr(side)}>
        <mesh material={M.plate} castShadow><cylinderGeometry args={[0.17, 0.15, 0.02, 32]} /></mesh>
        <mesh geometry={G.dome} material={M.cloche} position={[0, 0.01, 0]} castShadow />
        <mesh material={M.cloche} position={[0, 0.17, 0]}><sphereGeometry args={[0.022, 12, 8]} /></mesh>
      </group>
    );
    content = (
      <group>
        {/* cadeira */}
        <mesh material={M.wood} position={[0, 0.42, -0.42]} castShadow><boxGeometry args={[0.5, 0.05, 0.42]} /></mesh>
        <mesh material={M.wood} position={[0, 0.78, -0.62]} castShadow><boxGeometry args={[0.5, 0.7, 0.05]} /></mesh>
        {guy([0, 0, -0.38], M.hero, { sit: true, key: "h" })}
        {limb([-0.14, 0.98, -0.32], handL, M.hero, "aL")}
        {limb([0.14, 0.98, -0.32], handR, M.hero, "aR")}
        {/* mesa */}
        <mesh material={M.cloth} position={[0, 0.5, 0.15]} castShadow receiveShadow><boxGeometry args={[1.7, 0.04, 0.8]} /></mesh>
        <mesh material={M.cloth} position={[0, 0.3, 0.55]}><boxGeometry args={[1.7, 0.4, 0.01]} /></mesh>
        {[-0.75, 0.75].map((x) => <mesh key={x} material={M.wood} position={[x, 0.24, -0.15]}><boxGeometry args={[0.05, 0.48, 0.05]} /></mesh>)}
        {sideDish(-1)}{sideDish(1)}
        {/* prato do meio: cúpula prateada, dentro a estrela */}
        <group position={[0, 0.53, 0.18]}>
          <mesh material={M.plate} castShadow><cylinderGeometry args={[0.19, 0.17, 0.02, 32]} /></mesh>
          {lift > 0.01 && star([0, 0.16 + lift * 0.14, 0.02], 0.12, "st", Math.sin((t - ws(87)) * 1.2) * 0.4)}
          <sprite material={S.star} position={[0, 0.3, -0.05]} scale={[1.1, 1.1, 1]} />
          <group position={[lift * 0.46, lift * 0.3, lerp(0, 0.04, lift)]} rotation-z={-lift * 0.7}>
            <mesh material={M.silver} position={[0, 0.01, 0]} scale={1.15} geometry={G.dome} castShadow />
            <mesh material={M.silver} position={[0, 0.19, 0]}><sphereGeometry args={[0.025, 12, 8]} /></mesh>
          </group>
        </group>
        {/* A CONTA: cartão que chega na frente da mesa e é empurrado junto com o prato */}
        {card > 0.01 && (
          <group position={[px(-1) - 0.04, 0.62, 0.5]} rotation={[-0.15, pr(-1) * 0.6, 0]} scale={card}>
            <mesh material={M.white} castShadow><boxGeometry args={[T.conta.w + 0.12, 0.2, 0.012]} /></mesh>
            <mesh geometry={T.conta.g} material={M.dark} position={[0, 0, 0.012]} />
          </group>
        )}
        {spot > 0.01 && <mesh material={M.beam} position={[0, 1.6, -0.2]}><cylinderGeometry args={[0.18, 0.75, 2.6, 32, 1, true]} /></mesh>}
        <sprite material={S.spot} position={[0, 1.0, -0.2]} scale={[2.2, 2.4, 1]} />
        {spot > 0.01 && <pointLight position={[0, 1.9, 0.4]} intensity={spot * 3} distance={4} color="#ffd68a" />}
      </group>
    );
  }

  if (s === 4) {
    // ouro na chuva: raios caem e ele não muda; nas escolhas a chuva para, o caminho de ouro acende e ele anda até o castelo
    const clear = er(t, ws(112), ws(113) + 0.3);
    const flash = pulse(t, ws(105) + 0.02, 0.12) + 0.8 * pulse(t, ws(109) + 0.02, 0.1);
    for (let i = 0; i < 260; i++) {
      const H = 3.0, y = 2.6 - ((t * 7 + hash(i, 3) * H) % H);
      dummy.position.set((hash(i, 1) - 0.5) * 3.4, y, (hash(i, 2) - 0.5) * 2.2 + 0.2); dummy.rotation.set(0, 0, 0.1); dummy.updateMatrix(); R.rain.setMatrixAt(i, dummy.matrix);
    }
    R.rain.instanceMatrix.needsUpdate = true; (R.rain.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - clear);
    M.bolt.opacity = Math.min(1, flash);
    const rise = spring(t, ws(123) - 0.3, 0.9);
    const fez = pulse(t, ws(126) + 0.1, 0.4);
    const stp = walk4 > 0 && walk4 < 1 ? Math.abs(Math.sin(walk4 * Math.PI * 7)) * 0.05 : 0;
    S.gold.opacity = 0.25 + clear * 0.3 + fez * 0.3; S.white.opacity = Math.min(1, flash) * 0.8; S.spot.opacity = rise * 0.55;
    const cloud = [[-0.9, 0, 0.45], [-0.35, 0.14, 0.55], [0.3, 0.1, 0.6], [0.9, -0.02, 0.45], [0, -0.12, 0.5]].map((c, i) => (
      <mesh key={i} geometry={G.sphere} material={M.cloud} position={[c[0], 2.35 + c[1] + clear * 1.8, -0.4]} scale={c[2]} />
    ));
    content = (
      <group>
        {guy([lerp(0, -0.35, walk4), stp, heroZ], M.hero, { key: "h", lean: walk4 > 0 && walk4 < 1 ? -0.05 : 0 })}
        {limb([lerp(0, -0.35, walk4) - 0.13, 0.64, heroZ], [lerp(0, -0.35, walk4) - 0.2, 0.32, heroZ + 0.03], M.hero, "a1")}
        {limb([lerp(0, -0.35, walk4) + 0.13, 0.64, heroZ], [lerp(0, -0.35, walk4) + 0.2, 0.32, heroZ + 0.03], M.hero, "a2")}
        <sprite material={S.gold} position={[lerp(0, -0.35, walk4), 0.7, heroZ - 0.3]} scale={[2, 2.4, 1]} />
        {clear < 0.99 && cloud}
        <primitive object={R.rain} visible={clear < 0.99} />
        {G.bolts.map((g, i) => <mesh key={i} geometry={g} material={M.bolt} position={[i ? 1.0 : -0.9, -0.3, i ? -0.9 : -0.4]} visible={flash > 0.05} />)}
        <sprite material={S.white} position={[0, 1.5, -0.5]} scale={[5, 5, 1]} />
        {Array.from({ length: 9 }).map((_, i) => { const p = spring(t, ws(112) - 0.1 + i * 0.09, 0.4); return p > 0.01 && <mesh key={i} geometry={G.tile} material={M.path} position={[lerp(0, -0.35, i / 8), 0.02, 0.2 - i * 0.5]} scale={[p, 1, p]} receiveShadow />; })}
        <Castle M={M} pos={[0.5, -1.3 * (1 - rise), -4.3]} s={1.0} />
        <sprite material={S.spot} position={[0.4, 0.9, -4.8]} scale={[3.6 * rise + 0.3, 3 * rise + 0.3, 1]} />
      </group>
    );
  }

  return (
    <>
      {lights}
      {floor}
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
export const Sonho12: React.FC = () => {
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
