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
// "Sonho 3D" — fala ORIGINAL do Cadar 09 (corte 13 do BOPE, "Sonho por aceitação") + música dramática (Blade Runner 2049) a -33 LUFS.
// Mesmo modelo do "Talentoso 3D": three.js em código, ouro físico, sombras, neblina, brilhos.
// v8: 0 o boneco de ouro entrega uma BARRA DE OURO pelo espelho do grupo cinza (abertura da v7) · resto igual à v6 · final sem assinatura (castelo)
// 0 ouro trocado por espelho · 1 vela apaga e a estrela do sonho cai · 2 POR QUÊ? e o dourado vira cinza para ser aceito
// 3 balança: castelo (sonho) × aceitação, carência, conforto, coisas pequenas · 4 restaurante e a conta · 5 escolhe a cúpula certa
// 6 troféu ORGULHO · 7 raio não muda o boneco de ouro, o caminho acende nas escolhas · 8 boneco de ouro no caminho e o castelo de ouro sobe (sem assinatura)
// Render: --gl=swangle
// ==================================================================
const D = "sonho8";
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
const Castle: React.FC<{ M: any; pos: number[]; rot?: number; s: number }> = ({ M, pos, rot = 0, s }) => s <= 0.001 ? null : (
  <group position={pos as any} rotation-z={rot} scale={s}>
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

// ------------------------------------------------------------------ mundo 3D
const World: React.FC<{ t: number; font: any }> = ({ t, font }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 13, 34);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
    const M = {
      gold: phys({ color: "#f2bb56", metalness: 1, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.3 }),
      starGold: phys({ color: "#f2bb56", metalness: 1, roughness: 0.18, clearcoat: 1, envMapIntensity: 1.4 }),
      goldGuy: phys({ color: "#f2bb56", metalness: 1, roughness: 0.22, clearcoat: 1 }),
      mirror: phys({ color: "#ffffff", metalness: 1, roughness: 0.02, envMapIntensity: 1.6 }),
      silver: phys({ color: "#d9dde4", metalness: 1, roughness: 0.15, clearcoat: 1 }),
      plinth: phys({ color: "#1b2233", metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 }),
      red: phys({ color: "#d0162c", metalness: 0.05, roughness: 0.2, clearcoat: 1 }),
      white: phys({ color: "#f4f1ea", metalness: 0.05, roughness: 0.3, clearcoat: 1 }),
      cloth: new THREE.MeshStandardMaterial({ color: "#efe9df", roughness: 0.9 }),
      wax: phys({ color: "#f3ead8", roughness: 0.45, transmission: 0.1, thickness: 0.3 }),
      flame: new THREE.MeshBasicMaterial({ color: "#ffcf6a", transparent: true }),
      smoke: new THREE.MeshStandardMaterial({ color: "#9aa0aa", transparent: true, opacity: 0.4, roughness: 1, depthWrite: false }),
      person: new THREE.MeshStandardMaterial({ color: "#8a92a4", roughness: 0.55, metalness: 0.1 }),
      gray: phys({ color: "#6d7484", roughness: 0.55, metalness: 0.2, clearcoat: 0.4 }),
      cloud: new THREE.MeshStandardMaterial({ color: "#3a4150", roughness: 0.95 }),
      stone: phys({ color: "#2a2f3a", roughness: 0.7, metalness: 0.05 }),
      floor: new THREE.MeshStandardMaterial({ color: "#121a2a", roughness: 0.32, metalness: 0.4 }),
      string: new THREE.MeshStandardMaterial({ color: "#d8d8d8", roughness: 0.6 }),
      bolt: new THREE.MeshBasicMaterial({ color: "#cfe3ff", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      beam: new THREE.MeshBasicMaterial({ color: "#ffe2a0", transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      path: new THREE.MeshStandardMaterial({ color: GOLD, emissive: "#ffb43a", emissiveIntensity: 1.4, metalness: 0.6, roughness: 0.3 }),
      wood: phys({ color: "#2a2f3c", metalness: 0.2, roughness: 0.45, clearcoat: 0.6 }),
      tcloth: new THREE.MeshStandardMaterial({ color: "#3a4152", roughness: 0.9 }),
      plate7: phys({ color: "#b9bec8", metalness: 0.2, roughness: 0.3, clearcoat: 1 }),
      cloche7: phys({ color: "#8d939e", metalness: 0.9, roughness: 0.35 }),
      dark7: phys({ color: "#1d2230", metalness: 0.2, roughness: 0.4, clearcoat: 1 }),
      beam7: new THREE.MeshBasicMaterial({ color: "#ffe2a0", transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      folder: phys({ color: "#14161c", roughness: 0.4, clearcoat: 1 }),
    };
    const G = {
      star: starGeo(), ingot: ingotGeo(),
      capsule: new THREE.CapsuleGeometry(0.16, 0.4, 6, 16), head: new THREE.SphereGeometry(0.17, 32, 16),
      sphere: new THREE.SphereGeometry(1, 32, 16), dome: new THREE.SphereGeometry(0.3, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      cube: new THREE.BoxGeometry(0.3, 0.3, 0.3), heartL: heartShape(-1), dome7: new THREE.SphereGeometry(0.15, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), heartR: heartShape(1), coin: new THREE.CylinderGeometry(0.075, 0.075, 0.022, 28), plate: new THREE.CylinderGeometry(0.33, 0.28, 0.03, 48),
      bolts: [boltGeo(3, 3.2), boltGeo(9, 3.2)], tile: new THREE.BoxGeometry(0.5, 0.04, 0.42),
    };
    const T = {
      porque: textGeo(font, "POR QUÊ?", 0.42, 0.12),
      aceitacao: textGeo(font, "ACEITAÇÃO", 0.3, 0.08), carencia: textGeo(font, "CARÊNCIA", 0.3, 0.08), conforto: textGeo(font, "CONFORTO", 0.3, 0.08),
      coisas: textGeo(font, "COISAS PEQUENAS", 0.26, 0.08), conta: textGeo(font, "A CONTA", 0.2, 0.05), conta7: textGeo(font, "A CONTA", 0.1, 0.025),
      orgulho: textGeo(font, "ORGULHO", 0.24, 0.08), sonho: textGeo(font, "SONHO", 0.2, 0.05),
    };
    const glow = glowTex();
    const sprite = (color: string) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const S = { star7: sprite("#ffb54a"), spot7: sprite("#ffd68a"), gold: sprite("#ffb54a"), flame: sprite("#ff9a3a"), white: sprite("#cfe3ff") };
    const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.05), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.3, metalness: 0.8, transparent: true }), 160);
    const PAL = ["#ffd27a", "#e8b04b", "#fff1c4", "#c8902f"].map((c) => new THREE.Color(c));
    for (let i = 0; i < 160; i++) confetti.setColorAt(i, PAL[i % PAL.length]);
    confetti.frustumCulled = false;
    const rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.007, 0.007, 0.32, 4), new THREE.MeshBasicMaterial({ color: "#9cc6ff", transparent: true, opacity: 0.5, depthWrite: false }), 220);
    rain.frustumCulled = false;
    return { M, G, T, S, confetti, rain };
  }, [font]);
  const { M, G, T, S } = R;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const s = sceneOf(t);
  const lt = t - ST[s];
  const dur = (ST[s + 1] ?? TOTAL) - ST[s];
  const k = ease(lt / dur);

  // -------------------------------------------------------------- câmera por cena
  let cp = V3(0, 2, 9), cl = V3(0, 1, 0);
  if (s === 0) { cl = V3(0.42, 0.66, 0); cp = lv([0.3, 1.75, 7.0], [0.45, 1.7, 6.4], k); }
  if (s === 1) { cp = lv([1.4, 1.5, 7.4], [-0.6, 1.9, 7.0], k); cl = V3(0, 1.05, 0); }
  if (s === 2) { cp = lv([0, 2.2, 8.2], [0, 1.8, 7.2], k); cl = V3(0, 1.1, 0); }
  if (s === 3) { cp = lv([-1.6, 2.3, 8.2], [1.4, 2.0, 7.8], k); cl = V3(0, 1.45, 0); }
  if (s === 4 || s === 5) { const k45 = ease((t - ST[4]) / (ST[6] - ST[4])); cl = V3(0, 0.76, 0); cp = lv([-0.4, 1.9, 6.4], [0.1, 1.8, 5.7], k45); }
  if (s === 6) { const a = lerp(-0.4, 0.3, k); cp = V3(Math.sin(a) * 8.2, lerp(1.4, 2.2, k), Math.cos(a) * 8.2); cl = V3(0, 1.4, 0); }
  if (s === 7) { cp = lv([1.6, 1.4, 6.8], [-0.8, 1.9, 7.4], k); cl = V3(0, 1.0, -0.6); }
  if (s === 8) {
    const back = er(t, ws(122) - 0.1, ws(126) + 0.6);
    cp = lv([0.4, 2.3, 8.4], [1.6, 2.8, 10.8], back); cl = lv([0, 0.55, 0], [0, 1.6, -1.6], back);
  }
  cp = cl.clone().add(cp.clone().sub(cl).multiplyScalar([1.0, 1.15, 1.15, 1.4, 1.0, 1.0, 1.15, 1.15, 1.0][s]));
  let shake = 0;
  if (s === 7) { const d = t - ws(105); if (d > 0 && d < 0.35) shake = (1 - d / 0.35) * 0.06; }
  if (s === 3) [ws(41), ws(43), ws(45), ws(47)].forEach((h) => { const d = t - h - 0.3; if (d > 0 && d < 0.3) shake += (1 - d / 0.3) * 0.035; });
  cp.x += Math.sin(t * 71) * shake; cp.y += Math.cos(t * 63) * shake;
  const persp = camera as THREE.PerspectiveCamera;
  persp.fov = 34; persp.near = 0.05; persp.far = 100;
  persp.position.copy(cp); persp.lookAt(cl);
  persp.setViewOffset(1080, 1920, 0, 120, 1080, 1920);
  persp.updateProjectionMatrix();

  // -------------------------------------------------------------- luzes
  const dark4 = s === 4 ? er(t, ws(74), ws(78) + 0.3) : 0;
  const choose5 = s === 5 ? er(t, ws(87) - 0.1, ws(91) + 0.2) : 0;
  const flash7 = s === 7 ? pulse(t, ws(105) + 0.1, 0.22) : 0;
  const keyI = s === 4 || s === 5 ? 2.3 : s === 7 ? 1.1 : s === 1 ? 1.4 : 2.6;
  const rimC = s === 7 ? "#6f9bff" : s === 2 ? "#9fb4ff" : "#ffcf7a";
  const lights = (
    <>
      <hemisphereLight args={["#a9bcff", "#140f0c", 0.4]} />
      <directionalLight position={[4, 9, 6]} intensity={keyI} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={9} shadow-camera-bottom={-3} shadow-camera-near={1} shadow-camera-far={30} shadow-radius={6} />
      <directionalLight position={[-6, 4, -7]} intensity={2.0 + flash7 * 6} color={rimC} />
      <pointLight position={[0, 3.5, 2]} intensity={flash7 * 60} color="#cfe0ff" distance={20} />
    </>
  );
  const floor = <mesh rotation-x={-Math.PI / 2} receiveShadow material={M.floor}><planeGeometry args={[80, 80]} /></mesh>;
  const candle = (x: number, z: number, h: number, out: number, key: string) => {
    const fl = 1 - out, fk = 1 + Math.sin(t * 23 + x * 7) * 0.08 + Math.sin(t * 37) * 0.05;
    return (
      <group key={key} position={[x, 0, z]}>
        <mesh material={M.gold} position={[0, 0.04, 0]} castShadow><cylinderGeometry args={[0.2, 0.24, 0.08, 32]} /></mesh>
        <mesh material={M.wax} position={[0, 0.08 + h / 2, 0]} castShadow><cylinderGeometry args={[0.1, 0.1, h, 32]} /></mesh>
        <mesh material={M.string} position={[0, 0.12 + h, 0]}><cylinderGeometry args={[0.006, 0.006, 0.06, 6]} /></mesh>
        {fl > 0.01 && <mesh material={M.flame} position={[0, 0.2 + h, 0]} scale={[0.05 * fl, 0.12 * fl * fk, 0.05 * fl]}><sphereGeometry args={[1, 16, 12]} /></mesh>}
        {fl > 0.01 && <sprite material={S.flame} position={[0, 0.22 + h, 0.05]} scale={[0.9 * fl * fk, 0.9 * fl * fk, 1]} />}
        {fl > 0.01 && <pointLight position={[0, 0.3 + h, 0.1]} intensity={4 * fl * fk} distance={4} color="#ffb060" />}
      </group>
    );
  };

  // -------------------------------------------------------------- cenas
  let content: React.ReactNode = null;

  if (s === 0) {
    // abertura da v7: o boneco de ouro entrega a BARRA DE OURO e recebe o espelho do grupo cinza
    const guy = (pos: number[], mat: THREE.Material, key: string) => (
      <group key={key} position={pos as any}>
        <mesh geometry={G.capsule} material={mat} position={[0, 0.38, 0]} castShadow />
        <mesh geometry={G.head} material={mat} position={[0, 0.88, 0]} castShadow />
      </group>
    );
    const limb = (a: number[], b: number[], mat: THREE.Material, key: string, r = 0.045) => {
      const A = V3(a[0], a[1], a[2]), B = V3(b[0], b[1], b[2]);
      const dir = B.clone().sub(A); const len = dir.length();
      const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.clone().normalize());
      return <mesh key={key} position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q} material={mat} castShadow><capsuleGeometry args={[r, Math.max(0.01, len - 2 * r), 4, 8]} /></mesh>;
    };
    M.goldGuy.color.set("#f2bb56"); M.goldGuy.metalness = 1; M.goldGuy.roughness = 0.22;
    const hx = -0.45;
    const reach = er(t, ws(6) - 0.1, ws(7)) * (1 - er(t, ws(9) + 0.3, ws(9) + 0.8));
    const sw = er(t, ws(7) - 0.05, ws(9) + 0.25);
    const hH = V3(hx + 0.3 + reach * 0.16, 0.6 + reach * 0.04, 0.2);
    const hG = V3(0.32 - reach * 0.16, 0.6 + reach * 0.04, 0.2);
    const arc = Math.sin(sw * Math.PI) * 0.18;
    const barP = hH.clone().lerp(hG, sw); barP.y += 0.04 + arc;
    const mirP = hG.clone().lerp(hH, sw); mirP.y += 0.2 + arc * 0.6; mirP.z += 0.04;
    S.gold.opacity = 0.5;
    content = (
      <group>
        {guy([hx, 0, 0], M.goldGuy, "h")}
        {limb([hx + 0.13, 0.64, 0.02], [hH.x, hH.y, hH.z], M.goldGuy, "ah")}
        {limb([hx - 0.13, 0.64, 0], [hx - 0.2, 0.32, 0.04], M.goldGuy, "ah2")}
        <mesh geometry={G.ingot} material={M.gold} position={barP} rotation-y={0.35 - sw * 0.5} scale={0.34} castShadow />
        <sprite material={S.gold} position={[barP.x, barP.y + 0.05, barP.z - 0.1]} scale={[0.9, 0.7, 1]} />
        <group position={mirP} rotation-y={0.25}>
          <mesh material={M.silver}><torusGeometry args={[0.13, 0.022, 10, 32]} /></mesh>
          <mesh material={M.mirror} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.12, 0.12, 0.012, 32]} /></mesh>
          <mesh material={M.silver} position={[0, -0.2, 0]}><cylinderGeometry args={[0.018, 0.018, 0.16, 8]} /></mesh>
        </group>
        {guy([0.55, 0, -0.05], M.person, "c1")}
        {limb([0.42, 0.64, -0.03], [hG.x, hG.y, hG.z], M.person, "ac1")}
        {guy([0.98, 0, -0.35], M.person, "c2")}
        {guy([1.36, 0, 0.0], M.person, "c3")}
      </group>
    );
  }

  if (s === 1) {
    // a vela do desejo apaga em "morrer"; a estrela do sonho cai e perde o brilho em "parou de acreditar em sonhos"
    const out = er(t, ws(21), ws(21) + 0.35);
    const fall = er(t, ws(26) - 0.1, ws(28) + 0.3);
    const smoke = Array.from({ length: 8 }).map((_, i) => {
      const d = t - ws(21) - 0.2 - i * 0.12; if (d < 0) return null;
      return <mesh key={i} geometry={G.sphere} material={M.smoke} position={[-0.6 + Math.sin(d * 3 + i) * 0.08, 1.45 + d * 0.9, 0]} scale={0.05 + d * 0.08} />;
    });
    M.smoke.opacity = 0.35;
    M.starGold.color.set("#f2bb56").lerp(new THREE.Color("#5f636c"), fall * 0.9); M.starGold.roughness = lerp(0.18, 0.6, fall);
    S.gold.opacity = 0.8 * (1 - fall);
    const sy = lerp(2.05, 0.32, fall * fall) + Math.sin(t * 2) * 0.06 * (1 - fall);
    content = (
      <group>
        {candle(-0.6, 0, 1.1, out, "c")}
        <group position={[0.65, sy, 0]} rotation={[fall * 1.3, t * 0.8 * (1 - fall), fall * 0.4]} scale={0.42}>
          <mesh geometry={G.star} material={M.starGold} castShadow />
        </group>
        <sprite material={S.gold} position={[0.65, sy, -0.3]} scale={[1.8, 1.8, 1]} />
        <mesh geometry={T.sonho.g} material={M.starGold} position={[0.65, sy - 0.62, 0]} visible={fall < 0.4} />
        {smoke}
      </group>
    );
  }

  if (s === 2) {
    // POR QUÊ? — o boneco dourado no meio da multidão vira cinza para ser aceito
    const q = spring(t, ws(29) - 0.1, 0.5);
    const g = er(t, ws(33) - 0.1, ws(33) + 0.5);
    M.goldGuy.color.set("#f2bb56").lerp(new THREE.Color("#8a92a4"), g); M.goldGuy.metalness = lerp(1, 0.1, g); M.goldGuy.roughness = lerp(0.22, 0.55, g);
    const pos = [[-1.2, 0.3], [-0.8, -0.4], [-0.4, 0.35], [0, 0], [0.4, 0.35], [0.8, -0.4], [1.2, 0.3]];
    content = (
      <group>
        {pos.map((p, i) => {
          const me = i === 3, sc = me ? lerp(1.25, 1, g) : 1;
          return (
            <group key={i} position={[p[0], 0, p[1]]} scale={sc}>
              <mesh geometry={G.capsule} material={me ? M.goldGuy : M.person} position={[0, 0.38, 0]} castShadow />
              <mesh geometry={G.head} material={me ? M.goldGuy : M.person} position={[0, 0.88, 0]} castShadow />
            </group>
          );
        })}
        <sprite material={S.gold} position={[0, 0.7, -0.4]} scale={[2 * (1 - g), 2 * (1 - g), 1]} />
        {q > 0.001 && <mesh geometry={T.porque.g} material={M.gold} position={[0, 2.0, 0]} scale={q} />}
      </group>
    );
    S.gold.opacity = 0.6;
  }

  if (s === 3) {
    // balança: o castelo (sonho) contra aceitação, carência, conforto e coisas pequenas — no fim o sonho some e a balança vira
    const DROP = [ws(41), ws(43), ws(45), ws(47)];
    const LAB = [T.aceitacao, T.carencia, T.conforto, T.coisas];
    let li = -1; DROP.forEach((d, i) => { if (t >= d - 0.15) li = i; });
    const gone = er(t, ws(48) - 0.3, ws(48) + 0.2);
    const tilt = lerp(0.22, -0.26, spring(t, ws(48) - 0.1, 0.8)) - DROP.reduce((a, d) => a + (t > d + 0.25 ? 0.03 : 0), 0) * (1 - gone);
    const BY = 2.1, L = 1.15;
    const end = (sx: number) => V3(Math.cos(tilt) * L * sx, BY + Math.sin(tilt) * L * sx, 0);
    const lp = end(-1), rp = end(1);
    const glowS = pulse(t, ws(39) + 0.1, 0.35);
    const pan = (p: THREE.Vector3, key: string, children: React.ReactNode) => (
      <group key={key}>
        <mesh material={M.string} position={[p.x, p.y - 0.35, 0]}><cylinderGeometry args={[0.006, 0.006, 0.7, 6]} /></mesh>
        <group position={[p.x, p.y - 0.72, 0]}>
          <mesh material={M.gold} castShadow receiveShadow><cylinderGeometry args={[0.5, 0.42, 0.05, 48]} /></mesh>
          {children}
        </group>
      </group>
    );
    // em cada palavra cai na balança uma ilustração cinza do que ele fala:
    // aceitação = joinha (like) · carência = coração rachado · conforto = sofazinho · coisas pequenas = moedas
    // cada ícone cai no prato da balança quando ele fala a palavra (sem texto escrito)
    const panTop = V3(rp.x, rp.y - 0.72 + 0.03, 0);
    const FIN = [[-0.36, 0, 0.08, 1.6], [0.38, 0.2, 0.06, 0.4], [0.0, 0, 0.0, 0.36], [0.0, 0, 0.36, 1.3]];   // x, y, z, escala no prato
    const SHOW = [3.4, 1.0, 0.9, 3.0], SY = [1.5, 1.9, 1.62, 1.62];   // escala grande na frente
    const place = (i: number) => {
      const D = DROP[i], p = spring(t, D, 0.45); if (p <= 0.001) return null;   // cai no prato como as caixas caíam
      const pos = V3(panTop.x + FIN[i][0], panTop.y + FIN[i][1] + (1 - p) * 2.5, FIN[i][2]);
      return { pos, sc: FIN[i][3], ry: 0 };
    };
    const items: React.ReactNode[] = [];
    const p0 = place(0); if (p0) items.push(   // joinha (like)
      <group key="like" position={p0.pos} rotation-y={p0.ry - 1.25} scale={p0.sc}>
        <mesh material={M.gray} position={[0, 0.11, 0]} castShadow><boxGeometry args={[0.2, 0.18, 0.15]} /></mesh>
        {[0, 1, 2, 3].map((j) => <mesh key={j} material={M.gray} position={[0.1, 0.045 + j * 0.043, 0]} rotation-x={Math.PI / 2} castShadow><capsuleGeometry args={[0.021, 0.1, 4, 8]} /></mesh>)}
        <mesh material={M.gray} position={[-0.03, 0.28, 0.02]} rotation-z={0.12} castShadow><capsuleGeometry args={[0.04, 0.12, 4, 12]} /></mesh>
        <mesh material={M.stone} position={[-0.14, 0.11, 0]} castShadow><boxGeometry args={[0.07, 0.22, 0.17]} /></mesh>
      </group>);
    const p1 = place(1); if (p1) items.push(   // coração rachado
      <group key="heart" position={p1.pos} rotation-y={p1.ry} scale={p1.sc}>
        <mesh geometry={G.heartL} material={M.gray} position={[-0.06, 0, 0]} rotation-z={0.12} castShadow />
        <mesh geometry={G.heartR} material={M.gray} position={[0.06, -0.02, 0]} rotation-z={-0.1} castShadow />
      </group>);
    const p2 = place(2); if (p2) items.push(   // sofazinho
      <group key="sofa" position={p2.pos} rotation-y={p2.ry} scale={p2.sc}>
        <mesh material={M.gray} position={[0, 0.18, 0]} castShadow><boxGeometry args={[1.2, 0.3, 0.6]} /></mesh>
        <mesh material={M.gray} position={[0, 0.5, -0.24]} castShadow><boxGeometry args={[1.2, 0.46, 0.14]} /></mesh>
        {[-0.62, 0.62].map((x) => <mesh key={x} material={M.gray} position={[x, 0.3, 0]} castShadow><boxGeometry args={[0.16, 0.4, 0.62]} /></mesh>)}
        {[-0.28, 0.28].map((x) => <mesh key={`a${x}`} material={M.stone} position={[x, 0.36, 0.02]} castShadow><boxGeometry args={[0.52, 0.08, 0.52]} /></mesh>)}
        {[-0.28, 0.28].map((x) => <mesh key={`b${x}`} material={M.stone} position={[x, 0.56, -0.13]} castShadow><boxGeometry args={[0.5, 0.3, 0.1]} /></mesh>)}
      </group>);
    const p3 = place(3); if (p3) items.push(   // moedas
      <group key="coins" position={p3.pos} rotation-y={p3.ry} scale={p3.sc}>
        {Array.from({ length: 9 }).map((_, j) => { const e = spring(t, DROP[3] - 0.2 + j * 0.06, 0.35); return e > 0.001 && <mesh key={j} geometry={G.coin} material={M.silver} position={[((j % 3) - 1) * 0.1 + (hash(j, 1) - 0.5) * 0.03, 0.011 + Math.floor(j / 3) * 0.024 + (1 - e) * 0.5, (hash(j, 2) - 0.5) * 0.06]} rotation={[0.08, 0, (hash(j, 3) - 0.5) * 0.3]} castShadow />; })}
      </group>);
    const blocks = <group>{items}</group>;
    const lab = li >= 0 ? LAB[li] : null;
    const lk = li >= 0 ? spring(t, DROP[li] - 0.15, 0.4) : 0;
    S.gold.opacity = 0.5 * (1 - gone) + glowS * 0.6;
    content = (
      <group>
        <mesh material={M.gold} position={[0, 0.05, 0]} castShadow receiveShadow><cylinderGeometry args={[0.5, 0.6, 0.1, 48]} /></mesh>
        <mesh material={M.gold} position={[0, BY / 2, 0]} castShadow><cylinderGeometry args={[0.05, 0.07, BY, 24]} /></mesh>
        <mesh material={M.gold} position={[0, BY + 0.08, 0]}><sphereGeometry args={[0.1, 24, 16]} /></mesh>
        <mesh material={M.gold} position={[0, BY, 0]} rotation-z={tilt} castShadow><boxGeometry args={[2.4, 0.06, 0.08]} /></mesh>
        {pan(lp, "l", <Castle M={M} pos={[0, 0.03 - gone * 0.2, 0]} s={0.55 * (1 - gone)} />)}
        {pan(rp, "r", null)}{blocks}
        <sprite material={S.gold} position={[lp.x, lp.y - 0.4, 0.1]} scale={[1.6, 1.6, 1]} />
      </group>
    );
  }

  if (s === 4 || s === 5) {
    // restaurante (versão nova, da v7): cinza à mesa, pratos cinzas, "A CONTA" chega; ele empurra os pratos, abre a cúpula do meio: a estrela; volta a ser ouro
    const k45 = ease((t - ST[4]) / (ST[6] - ST[4]));
    const goldK = er(t, ws(91) - 0.05, ws(92) + 0.25);
    M.goldGuy.color.set("#8a92a4").lerp(new THREE.Color("#f2bb56"), goldK); M.goldGuy.metalness = lerp(0.1, 1, goldK); M.goldGuy.roughness = lerp(0.55, 0.22, goldK);
    const guy = (pos: number[], mat: THREE.Material, o: { sit?: boolean; key?: string } = {}) => (
      <group key={o.key ?? "g"} position={pos as any}>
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
    const star = (pos: number[], sc: number, key: string, spin = 0) => <mesh key={key} geometry={G.star} material={M.starGold} position={pos as any} scale={sc} rotation-y={spin} castShadow />;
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
    S.star7.opacity = lift * 0.9; S.spot7.opacity = spot * 0.55; M.beam7.opacity = spot * 0.12;
    const sideDish = (side: number) => (
      <group key={side} position={[px(side), 0.53, 0.18]} rotation-y={pr(side)}>
        <mesh material={M.plate7} castShadow><cylinderGeometry args={[0.17, 0.15, 0.02, 32]} /></mesh>
        <mesh geometry={G.dome7} material={M.cloche7} position={[0, 0.01, 0]} castShadow />
        <mesh material={M.cloche7} position={[0, 0.17, 0]}><sphereGeometry args={[0.022, 12, 8]} /></mesh>
      </group>
    );
    content = (
      <group>
        {/* cadeira */}
        <mesh material={M.wood} position={[0, 0.42, -0.42]} castShadow><boxGeometry args={[0.5, 0.05, 0.42]} /></mesh>
        <mesh material={M.wood} position={[0, 0.78, -0.62]} castShadow><boxGeometry args={[0.5, 0.7, 0.05]} /></mesh>
        {guy([0, 0, -0.38], M.goldGuy, { sit: true, key: "h" })}
        {limb([-0.14, 0.98, -0.32], handL, M.goldGuy, "aL")}
        {limb([0.14, 0.98, -0.32], handR, M.goldGuy, "aR")}
        {/* mesa */}
        <mesh material={M.tcloth} position={[0, 0.5, 0.15]} castShadow receiveShadow><boxGeometry args={[1.7, 0.04, 0.8]} /></mesh>
        <mesh material={M.tcloth} position={[0, 0.3, 0.55]}><boxGeometry args={[1.7, 0.4, 0.01]} /></mesh>
        {[-0.75, 0.75].map((x) => <mesh key={x} material={M.wood} position={[x, 0.24, -0.15]}><boxGeometry args={[0.05, 0.48, 0.05]} /></mesh>)}
        {sideDish(-1)}{sideDish(1)}
        {/* prato do meio: cúpula prateada, dentro a estrela */}
        <group position={[0, 0.53, 0.18]}>
          <mesh material={M.plate7} castShadow><cylinderGeometry args={[0.19, 0.17, 0.02, 32]} /></mesh>
          {lift > 0.01 && star([0, 0.16 + lift * 0.14, 0.02], 0.12, "st", Math.sin((t - ws(87)) * 1.2) * 0.4)}
          <sprite material={S.star7} position={[0, 0.3, -0.05]} scale={[1.1, 1.1, 1]} />
          <group position={[lift * 0.46, lift * 0.3, lerp(0, 0.04, lift)]} rotation-z={-lift * 0.7}>
            <mesh material={M.silver} position={[0, 0.01, 0]} scale={1.15} geometry={G.dome7} castShadow />
            <mesh material={M.silver} position={[0, 0.19, 0]}><sphereGeometry args={[0.025, 12, 8]} /></mesh>
          </group>
        </group>
        {/* A CONTA: cartão que chega na frente da mesa e é empurrado junto com o prato */}
        {card > 0.01 && (
          <group position={[px(-1) - 0.04, 0.62, 0.5]} rotation={[-0.15, pr(-1) * 0.6, 0]} scale={card}>
            <mesh material={M.white} castShadow><boxGeometry args={[T.conta7.w + 0.12, 0.2, 0.012]} /></mesh>
            <mesh geometry={T.conta7.g} material={M.dark7} position={[0, 0, 0.012]} />
          </group>
        )}
        {spot > 0.01 && <mesh material={M.beam7} position={[0, 1.6, -0.2]}><cylinderGeometry args={[0.18, 0.75, 2.6, 32, 1, true]} /></mesh>}
        <sprite material={S.spot7} position={[0, 1.0, -0.2]} scale={[2.2, 2.4, 1]} />
        {spot > 0.01 && <pointLight position={[0, 1.9, 0.4]} intensity={spot * 3} distance={4} color="#ffd68a" />}
      </group>
    );
  }

  if (s === 6) {
    // troféu ORGULHO: estrela de ouro no pedestal, confete dourado
    const pop = spring(t, ST[6], 0.6);
    const burst = pulse(t, ws(99) + 0.1, 0.4);
    for (let i = 0; i < 160; i++) {
      const sp = 0.8 + hash(i, 4) * 0.7, H = 6;
      dummy.position.set((hash(i, 2) - 0.5) * 6, 5.8 - ((t * sp + hash(i, 1) * H) % H), (hash(i, 3) - 0.5) * 4 - 0.5);
      dummy.rotation.set(t * (2 + hash(i, 5) * 4), t * (1 + hash(i, 6) * 3), hash(i, 7) * 6);
      dummy.updateMatrix(); R.confetti.setMatrixAt(i, dummy.matrix);
    }
    R.confetti.instanceMatrix.needsUpdate = true; (R.confetti.material as THREE.MeshStandardMaterial).opacity = er(t, ws(99) - 0.2, ws(99) + 0.3);
    S.gold.opacity = 0.6 + burst * 0.4;
    content = (
      <group>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow material={M.plinth}><cylinderGeometry args={[0.95, 1.05, 0.9, 64]} /></mesh>
        <mesh position={[0, 0.91, 0]} rotation-x={Math.PI / 2} material={M.gold}><torusGeometry args={[0.95, 0.035, 12, 96]} /></mesh>
        <mesh position={[0, 0.05, 0]} rotation-x={Math.PI / 2} material={M.gold}><torusGeometry args={[1.05, 0.035, 12, 96]} /></mesh>
        <mesh geometry={T.orgulho.g} material={M.gold} position={[0, 0.47, 1.04]} />
        <group position={[0, 1.95 + Math.sin(t * 2.2) * 0.06, 0]} scale={0.78 * pop * (1 + burst * 0.08)} rotation-y={t * 1.4}>
          <mesh geometry={G.star} material={M.starGold} castShadow />
        </group>
        <sprite material={S.gold} position={[0, 1.95, -0.6]} scale={[3.6 * pop, 3.6 * pop, 1]} />
        <primitive object={R.confetti} />
      </group>
    );
  }

  if (s === 7) {
    // momento difícil: chuva e raio sobre o boneco de ouro, que não muda; nas escolhas o caminho de ouro acende
    const path = (i: number) => spring(t, ws(112) - 0.1 + i * 0.09, 0.4);
    const firm = pulse(t, ws(113) + 0.1, 0.35);
    for (let i = 0; i < 220; i++) {
      const H = 2.8, y = 2.7 - ((t * 7 + hash(i, 3) * H) % H);
      dummy.position.set((hash(i, 1) - 0.5) * 3, y, (hash(i, 2) - 0.5) * 2 - 0.3); dummy.rotation.set(0, 0, 0.1); dummy.updateMatrix(); R.rain.setMatrixAt(i, dummy.matrix);
    }
    const clear = er(t, ws(112), ws(113) + 0.3);
    R.rain.instanceMatrix.needsUpdate = true; (R.rain.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - clear);
    M.goldGuy.color.set("#f2bb56"); M.goldGuy.metalness = 1; M.goldGuy.roughness = 0.22;
    M.bolt.opacity = flash7;
    S.gold.opacity = 0.3 + clear * 0.5 + firm * 0.3; S.white.opacity = flash7 * 0.8;
    const cloud = [[-0.8, 0, 0.42], [-0.3, 0.16, 0.55], [0.35, 0.1, 0.58], [0.9, -0.02, 0.44], [0, -0.12, 0.5]].map((c, i) => (
      <mesh key={i} geometry={G.sphere} material={M.cloud} position={[c[0], 2.85 + c[1] + clear * 1.5, -0.3]} scale={c[2]} />
    ));
    content = (
      <group>
        <group position={[0, 0, 0.6]} scale={1.3}>
          <mesh geometry={G.capsule} material={M.goldGuy} position={[0, 0.38, 0]} castShadow />
          <mesh geometry={G.head} material={M.goldGuy} position={[0, 0.88, 0]} castShadow />
        </group>
        <sprite material={S.gold} position={[0, 0.7, 0.3]} scale={[2, 2.4, 1]} />
        {cloud}
        <primitive object={R.rain} visible={clear < 0.99} />
        {G.bolts.map((g, i) => <mesh key={i} geometry={g} material={M.bolt} position={[i ? 0.9 : -0.2, -0.3, i ? -0.8 : 0.2]} visible={flash7 > 0.05} />)}
        <sprite material={S.white} position={[0, 1.5, 0]} scale={[5, 5, 1]} />
        {Array.from({ length: 9 }).map((_, i) => { const p = path(i); return p > 0.01 && <mesh key={i} geometry={G.tile} material={M.path} position={[Math.sin(i * 0.5) * 0.25, 0.02, 0.0 - i * 0.5]} scale={[p, 1, p]} receiveShadow />; })}
      </group>
    );
  }

  if (s === 8) {
    // final SEM assinatura (proibida em 08/12): o boneco de ouro anda pelo caminho de ouro e o castelo de ouro sobe ao lado dele; em "obra" brilha
    const rise = er(t, ST[8] + 0.1, ws(119));
    const fez = pulse(t, ws(126) + 0.1, 0.4) + pulse(t, ws(123) + 0.1, 0.4) * 0.6;
    const wk = er(t, ST[8] + 0.1, ws(121));
    const gz = lerp(0.3, -1.1, wk), stp = wk > 0 && wk < 1 ? Math.abs(Math.sin(wk * Math.PI * 6)) * 0.05 : 0;
    M.goldGuy.color.set("#f2bb56"); M.goldGuy.metalness = 1; M.goldGuy.roughness = 0.22;
    S.gold.opacity = 0.35 + rise * 0.35 + fez * 0.3;
    content = (
      <group>
        {Array.from({ length: 6 }).map((_, i) => <mesh key={i} geometry={G.tile} material={M.path} position={[-0.95, 0.02, 0.6 - i * 0.5]} receiveShadow />)}
        <group position={[-0.95, stp, gz]} scale={1.3}>
          <mesh geometry={G.capsule} material={M.goldGuy} position={[0, 0.38, 0]} castShadow />
          <mesh geometry={G.head} material={M.goldGuy} position={[0, 0.88, 0]} castShadow />
        </group>
        <Castle M={M} pos={[0.45, -2.0 * (1 - rise), -1.8]} s={1.5} />
        <sprite material={S.gold} position={[0.2, 1.3, -2.4]} scale={[5 * rise + 0.5, 4 * rise + 0.5, 1]} />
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
export const Sonho8: React.FC = () => {
  useFonts();
  const font = useFont3D();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const s = sceneOf(t);
  const lt = t - ST[s];
  const cut = s > 0 && s !== 5 ? Math.max(0, 1 - lt / 0.16) : 0;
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
