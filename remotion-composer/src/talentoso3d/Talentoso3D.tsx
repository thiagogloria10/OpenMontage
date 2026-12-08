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
// "Talentoso 3D" v2 — fala ORIGINAL do Cadar 09 (Caveira do BOPE) + música dramática (Blade Runner 2049) a -33 LUFS.
// Animação 3D em código (three.js): cada frase vira uma cena 3D com ouro metálico, sombras e reflexo.
// 0 troféu TALENTO apaga · 1 placas + muro de ouro · 2 pessoas sob a chuva · 3-4 castelo no balão-coração que murcha
// 5-6 pilar RAZÃO e o núcleo POR QUÊ? · 7 torre de ouro crescendo na chuva (TRISTE) e nos raios (P**O)
// Render: --gl=swangle
// ==================================================================
const D = "talentoso3d";
const BG = "#0a0e16";
const GOLD = "#e8b04b", GOLD2 = "#ffd27a", RED = "#ef5a5a", WHITE = "#f4f1ea", BLUE = "#5aa9ff";
const BARLOW = "'Barlow Condensed', sans-serif";
const HOOK = ["O TALENTO DEPENDE DO HUMOR.", "A DISCIPLINA, NÃO."];
const KEY = ["talentoso", "divertindo", "gosto", "entendo", "frustração", "ruim", "sonho", "sentimento", "berro", "gritando", "mudar", "razão", "muda", "saber", "faz", "triste", "fazer", "puto"];

type W = { w: string; s: number; e: number };
const ST: number[] = TEMPOS.ST;
export const TOTAL: number = TEMPOS.TOTAL;
const WORDS: W[] = TEMPOS.words as W[];
const MAP: Record<string, number> = (TEMPOS as any).MAP || {};
const ws = (i: number) => WORDS[MAP[String(i)] ?? i].s;   // índices do código → palavra da fala original

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const spring = (t: number, a: number, dur = 0.5) => { const x = (t - a) / dur; if (x <= 0) return 0; if (x >= 1) return 1; return 1 - Math.exp(-6 * x) * Math.cos(9 * x); };
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const ROWS = () => [ST[1] + 0.12, ST[1] + 0.4, ws(12) - 0.1, ws(15) - 0.1, ws(19) - 0.1, ws(22) - 0.1];
const sceneOf = (t: number) => { let s = 0; for (let i = 0; i < ST.length; i++) if (t >= ST[i]) s = i; return s; };
const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const lv = (a: number[], b: number[], k: number) => V3(lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k));

// ------------------------------------------------------------------ fontes e assets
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
const heartGeo = () => {
  const s = new THREE.Shape(); const x = 0, y = 0;
  s.moveTo(x + 5, y + 5); s.bezierCurveTo(x + 5, y + 5, x + 4, y, x, y); s.bezierCurveTo(x - 6, y, x - 6, y + 7, x - 6, y + 7);
  s.bezierCurveTo(x - 6, y + 11, x - 3, y + 15.4, x + 5, y + 19); s.bezierCurveTo(x + 12, y + 15.4, x + 16, y + 11, x + 16, y + 7);
  s.bezierCurveTo(x + 16, y + 7, x + 16, y, x + 10, y); s.bezierCurveTo(x + 7, y, x + 5, y + 5, x + 5, y + 5);
  const g = new THREE.ExtrudeGeometry(s, { depth: 3, bevelEnabled: true, bevelThickness: 3, bevelSize: 2.6, bevelSegments: 10, curveSegments: 24 });
  g.center(); g.rotateZ(Math.PI); g.scale(0.07, 0.07, 0.07); return g;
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
  for (let i = 0; i <= 9; i++) { pts.push(V3(x, h - (i * h) / 9, 0)); x += (hash(seed, i) - 0.5) * 0.7; }
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  return new THREE.TubeGeometry(path as any, 60, 0.035, 5, false);
};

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
      brick: phys({ color: "#e9ad48", metalness: 1, roughness: 0.3, clearcoat: 0.8, envMapIntensity: 1.2 }),
      plinth: phys({ color: "#1b2233", metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.15 }),
      plaque: phys({ color: "#151b29", metalness: 0.2, roughness: 0.3, clearcoat: 1 }),
      red: phys({ color: "#d0162c", metalness: 0.05, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0.4 }),
      redTxt: phys({ color: "#ff5a5a", metalness: 0.3, roughness: 0.3, clearcoat: 1, emissive: "#7a0f14", emissiveIntensity: 0.6 }),
      white: phys({ color: "#f4f1ea", metalness: 0.1, roughness: 0.35, clearcoat: 1 }),
      blueTxt: phys({ color: "#69b4ff", metalness: 0.3, roughness: 0.3, clearcoat: 1, emissive: "#0f3e7a", emissiveIntensity: 0.8 }),
      person: new THREE.MeshStandardMaterial({ color: "#8a92a4", roughness: 0.55, metalness: 0.1 }),
      cloud: new THREE.MeshStandardMaterial({ color: "#3a4150", roughness: 0.95 }),
      stone: phys({ color: "#4a5160", roughness: 0.8, metalness: 0.05, transparent: true }),
      vein: new THREE.MeshStandardMaterial({ color: GOLD, emissive: "#ffb43a", emissiveIntensity: 1.6, metalness: 0.6, roughness: 0.3 }),
      core: new THREE.MeshStandardMaterial({ color: GOLD2, emissive: "#ffb43a", emissiveIntensity: 2.2, metalness: 0.8, roughness: 0.2, flatShading: true }),
      floor: new THREE.MeshStandardMaterial({ color: "#121a2a", roughness: 0.32, metalness: 0.4 }),
      ring: new THREE.MeshBasicMaterial({ color: "#a8d8ff", transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
      string: new THREE.MeshStandardMaterial({ color: "#d8d8d8", roughness: 0.6 }),
      bolt: new THREE.MeshBasicMaterial({ color: "#ff5050", transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
      mega: phys({ color: "#2a3245", metalness: 0.7, roughness: 0.3, clearcoat: 1 }),
    };
    const G = {
      star: starGeo(), heart: heartGeo(),
      brick: new THREE.BoxGeometry(0.6, 0.28, 0.42), slab: new THREE.BoxGeometry(0.86, 0.24, 0.4),
      capsule: new THREE.CapsuleGeometry(0.16, 0.4, 6, 16), head: new THREE.SphereGeometry(0.17, 32, 16),
      sphere: new THREE.SphereGeometry(1, 32, 16), torus: new THREE.TorusGeometry(1, 0.025, 8, 64),
      ico: new THREE.IcosahedronGeometry(0.42, 1), bolts: [boltGeo(1, 4.5), boltGeo(7, 4.5), boltGeo(13, 4.5)],
    };
    const T = {
      talento: textGeo(font, "TALENTO", 0.24, 0.08), eufaco: textGeo(font, "EU FAÇO", 0.42, 0.1),
      gosto: textGeo(font, "GOSTO", 0.42, 0.1), entendo: textGeo(font, "ENTENDO", 0.42, 0.1), nao: textGeo(font, "NÃO", 0.42, 0.1),
      razao: textGeo(font, "RAZÃO", 0.3, 0.06), porque: textGeo(font, "POR QUÊ?", 0.42, 0.12),
      triste: textGeo(font, "TRISTE", 0.4, 0.1), puto: textGeo(font, "P**O", 0.48, 0.12),
    };
    const glow = glowTex();
    const sprite = (color: string) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const S = { gold: sprite("#ffb54a"), gold2: sprite("#ffb54a"), blue: sprite("#5aa9ff"), red: sprite("#ff4040") };
    // partículas instanciadas: confete e chuva
    const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.05), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4, metalness: 0.5, transparent: true }), 160);
    const PAL = ["#ffd27a", "#ef5a5a", "#4fb3bf", "#f4f1ea", "#e8b04b", "#8f7cff"].map((c) => new THREE.Color(c));
    for (let i = 0; i < 160; i++) confetti.setColorAt(i, PAL[i % PAL.length]);
    confetti.frustumCulled = false;
    const rain = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.007, 0.007, 0.32, 4), new THREE.MeshBasicMaterial({ color: "#9cc6ff", transparent: true, opacity: 0.5, depthWrite: false }), 260);
    rain.frustumCulled = false;
    return { M, G, T, S, confetti, rain };
  }, [font]);
  const { M, G, T, S } = R;
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const s = sceneOf(t);
  const lt = t - ST[s];

  // -------------------------------------------------------------- câmera por cena
  let cp = V3(0, 2, 10), cl = V3(0, 1.4, 0), shake = 0;
  if (s === 0) { const a = lerp(-0.35, 0.05, ease(lt / ST[1])); const r = lerp(10.5, 8.8, ease(lt / ST[1])); cp = V3(Math.sin(a) * r, lerp(1.2, 2.3, ease(lt / 2.2)), Math.cos(a) * r); cl = V3(0, 1.45, 0); }
  if (s === 1) { const k = ease(lt / (ST[2] - ST[1])); cp = lv([2.6, 2.6, 9.6], [-1.4, 2.0, 9.0], k); cl = V3(0, 1.55, 0); }
  if (s === 2) { const k = ease(lt / (ST[3] - ST[2])); cp = lv([-1.6, 2.8, 10.2], [1.0, 1.9, 9.0], k); cl = V3(0, 1.45, 0); }
  if (s === 3 || s === 4) {
    const k = ease((t - ST[3]) / (ST[5] - ST[3]));
    cp = lv([0.4, 0.6, 9.8], [-0.8, 2.6, 8.6], ease((t - ST[3]) / 2.4));
    if (s === 4) cp = lv([-0.8, 2.6, 8.6], [1.4, 2.2, 8.2], k);
    cl = V3(0, 1.75, 0);
  }
  if (s === 5 || s === 6) {
    const k6 = ease((t - ST[6] - 0.15) / 1.6);
    cp = lv([2.4, 1.6, 10.6], [0.9, 1.9, 10.0], ease((t - ST[5]) / 1.1));
    cl = V3(0, 1.6, 0);
    if (s === 6) { cp = lv([0.9, 1.9, 10.0], [0, 1.4, 7.2], k6); cl = lv([0, 1.6, 0], [0, 1.3, 0], k6); }
  }
  // torre: topo sobe; câmera acompanha e no fim recua para mostrar a torre inteira
  const L0 = ST[7] - 0.2, LDT = 0.21;
  const BASE = 6;   // a torre já começa com 6 andares
  const layers = s === 7 ? Math.max(0, Math.min(24, BASE + Math.floor((t - L0) / LDT) + 1)) : 0;
  const top = layers * 0.24;
  if (s === 7) {
    const back = er(t, ws(95) + 0.1, ws(95) + 1.4);
    const fy = Math.max(1.2, top - 0.6);
    cp = lv([1.6, fy + 0.6, 7.2], [0.4, top * 0.5 + 0.4, top / 0.3 + 1.5], back); cp.x += Math.sin(t * 0.6) * 0.5;
    cl = lv([0, fy, 0], [0, top * 0.5, 0], back);
  }
  cp = cl.clone().add(cp.clone().sub(cl).multiplyScalar(s === 7 ? 1.05 : 1.2));   // afasta um pouco: cena cabe entre a frase e a legenda
  // tremida nos impactos
  const hits = [...(s === 1 ? ROWS().map((x) => x + 0.28) : []), ...(s === 4 ? [ws(53) + 0.35, ws(58) + 0.35] : [])];
  hits.forEach((h) => { const d = t - h; if (d > 0 && d < 0.35) shake += (1 - d / 0.35) * 0.05; });
  if (s === 7) [ws(92), ws(92) + 0.32, ws(92) + 0.62].forEach((h) => { const d = t - h; if (d > 0 && d < 0.3) shake += (1 - d / 0.3) * 0.06; });
  cp.x += Math.sin(t * 71) * shake; cp.y += Math.cos(t * 63) * shake;
  (scene.fog as THREE.Fog).near = s === 7 ? 20 : 13; (scene.fog as THREE.Fog).far = s === 7 ? 55 : 34;
  const persp = camera as THREE.PerspectiveCamera;
  persp.fov = 34; persp.near = 0.05; persp.far = 100;
  persp.position.copy(cp); persp.lookAt(cl);
  persp.setViewOffset(1080, 1920, 0, 120, 1080, 1920);   // centro da cena ~840 px (entre a frase de cima e a legenda)
  persp.updateProjectionMatrix();

  // -------------------------------------------------------------- luzes por cena
  const flash7 = s === 7 ? [ws(92), ws(92) + 0.32, ws(92) + 0.62].reduce((a, h) => Math.max(a, t > h && t < h + 0.22 ? 1 - (t - h) / 0.22 : 0), 0) : 0;
  const flash2 = s === 2 ? (t > ws(29) && t < ws(29) + 0.25 ? 1 - (t - ws(29)) / 0.25 : 0) : 0;
  const dim0 = s === 0 ? er(t, ws(7) + 0.15, ws(7) + 0.65) : 0;
  const rainOn = s === 2 ? 1 : s === 7 ? er(t, ws(83) - 0.3, ws(83)) * (1 - er(t, ws(92) - 0.2, ws(92) + 0.2)) : 0;
  const redOn = s === 7 ? er(t, ws(92) - 0.2, ws(92)) * (1 - er(t, ws(95) + 0.1, ws(95) + 0.6)) : 0;
  const goldEnd = s === 7 ? er(t, ws(95) + 0.05, ws(95) + 0.7) : 0;
  const keyI = s === 0 ? lerp(3.0, 0.8, dim0) : s === 2 ? 1.1 : s === 7 ? lerp(2.4, 1.2, Math.max(rainOn, redOn)) + goldEnd * 0.8 : 2.6;
  const rimC = s === 2 ? "#6f9bff" : s === 4 || s === 3 ? "#ff9a7a" : s === 7 ? (redOn > 0.5 ? "#ff3b3b" : rainOn > 0.5 ? "#4f8dff" : "#ffcf7a") : "#ffcf7a";
  const lights = (
    <>
      <hemisphereLight args={["#a9bcff", "#140f0c", s === 2 ? 0.25 : 0.4]} />
      <directionalLight position={[4, 9, 6]} intensity={keyI} color="#fff1dc" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-7} shadow-camera-right={7} shadow-camera-top={9} shadow-camera-bottom={-3} shadow-camera-near={1} shadow-camera-far={30} shadow-radius={6} />
      <directionalLight position={[-6, 4, -7]} intensity={s === 0 ? lerp(2.2, 0.5, dim0) : 2.0 + flash7 * 6} color={rimC} />
      <pointLight position={[0, 3.5, 3]} intensity={(flash2 * 40) + (flash7 * 60)} color={s === 7 ? "#ff4a4a" : "#cfe0ff"} distance={20} />
    </>
  );
  const floor = (
    <mesh rotation-x={-Math.PI / 2} receiveShadow material={M.floor}><planeGeometry args={[80, 80]} /></mesh>
  );

  // -------------------------------------------------------------- cenas
  let content: React.ReactNode = null;

  if (s === 0) {
    // troféu TALENTO no pedestal, confete; em "divertindo" tudo para e apaga
    const pop = spring(t, 0.05, 0.6);
    M.starGold.color.set("#f2bb56").lerp(new THREE.Color("#6b6f78"), dim0 * 0.85);
    M.starGold.roughness = lerp(0.18, 0.55, dim0);
    const cm = R.confetti.material as THREE.MeshStandardMaterial; cm.opacity = 1 - er(t, ws(7) + 0.2, ws(7) + 0.7);
    for (let i = 0; i < 160; i++) {
      const sp = 0.8 + hash(i, 4) * 0.7, H = 6;
      const y = 5.8 - ((t * sp + hash(i, 1) * H) % H) - dim0 * dim0 * 2.5;
      dummy.position.set((hash(i, 2) - 0.5) * 6, y, (hash(i, 3) - 0.5) * 4 - 0.5);
      dummy.rotation.set(t * (2 + hash(i, 5) * 4), t * (1 + hash(i, 6) * 3), hash(i, 7) * 6);
      dummy.updateMatrix(); R.confetti.setMatrixAt(i, dummy.matrix);
    }
    R.confetti.instanceMatrix.needsUpdate = true;
    const sa = ws(7) + 0.15, a0 = sa * 1.8 + 0.4, aT = Math.ceil(a0 / (2 * Math.PI) + 0.25) * 2 * Math.PI;
    const spin = t < sa ? t * 1.8 + 0.4 : lerp(a0 + (t - sa) * 1.8, aT, er(t, sa, sa + 0.6));   // para de frente
    S.gold.opacity = 0.75 * (1 - dim0);
    content = (
      <group>
        <mesh position={[0, 0.45, 0]} castShadow receiveShadow material={M.plinth}><cylinderGeometry args={[0.95, 1.05, 0.9, 64]} /></mesh>
        <mesh position={[0, 0.91, 0]} rotation-x={Math.PI / 2} material={M.gold}><torusGeometry args={[0.95, 0.035, 12, 96]} /></mesh>
        <mesh position={[0, 0.05, 0]} rotation-x={Math.PI / 2} material={M.gold}><torusGeometry args={[1.05, 0.035, 12, 96]} /></mesh>
        <mesh geometry={T.talento.g} material={M.starGold} position={[0, 0.47, 1.04]} />
        <group position={[0, 1.95 + Math.sin(t * 2.2) * 0.06 * (1 - dim0) - dim0 * 0.18, 0]} scale={0.78 * pop} rotation-y={spin}>
          <mesh geometry={G.star} material={M.starGold} castShadow />
        </group>
        <sprite material={S.gold} position={[0, 1.95, -0.6]} scale={[3.4 * pop, 3.4 * pop, 1]} />
        <primitive object={R.confetti} visible={cm.opacity > 0.01} />
      </group>
    );
  }

  if (s === 1) {
    // placas que viram (EU FAÇO → GOSTO → NÃO GOSTO → ENTENDO → NÃO ENTENDO) + muro de tijolos de ouro subindo
    const WT = [ST[1], ws(12) - 0.12, ws(15) - 0.15, ws(19) - 0.12, ws(22) - 0.15];
    let k = 0; WT.forEach((w, i) => { if (t >= w) k = i; });
    const flip = spring(t, WT[k], 0.45);
    const lab = [[{ g: T.eufaco, m: M.white }], [{ g: T.gosto, m: M.gold }], [{ g: T.nao, m: M.redTxt }, { g: T.gosto, m: M.gold }],
      [{ g: T.entendo, m: M.gold }], [{ g: T.nao, m: M.redTxt }, { g: T.entendo, m: M.gold }]][k];
    const gap = 0.14, tw = lab.reduce((a, p) => a + p.g.w, 0) + gap * (lab.length - 1);
    let x0 = -tw / 2;
    const parts = lab.map((p, i) => { const x = x0 + p.g.w / 2; x0 += p.g.w + gap; return <mesh key={i} geometry={p.g.g} material={p.m} position={[x, 0, 0.12]} />; });
    const ROWT = ROWS();
    const bricks: React.ReactNode[] = [];
    ROWT.forEach((rt, r) => {
      const n = r % 2 ? 3 : 4;
      for (let b = 0; b < n; b++) {
        const d = t - (rt + b * 0.05);
        if (d < 0) continue;
        const fall = d < 0.28 ? 1 - (d / 0.28) ** 2 : 0;
        const bounce = d >= 0.28 && d < 0.5 ? Math.sin(((d - 0.28) / 0.22) * Math.PI) * 0.06 : 0;
        const x = (b - (n - 1) / 2) * 0.62;
        bricks.push(<mesh key={`${r}-${b}`} geometry={G.brick} material={M.brick} castShadow receiveShadow position={[x, 0.14 + r * 0.29 + fall * 3.5 + bounce, 0]} rotation-z={fall * 0.4 * (b % 2 ? 1 : -1)} />);
      }
    });
    S.gold.opacity = 0.35;
    content = (
      <group>
        {bricks}
        <group position={[0, 2.65 + Math.sin(t * 1.6) * 0.04, 0]} rotation-x={(1 - flip) * -Math.PI / 2}>
          <mesh material={M.plaque} castShadow><boxGeometry args={[Math.max(2.3, tw + 0.5), 0.78, 0.16]} /></mesh>
          <mesh material={M.gold} position={[0, 0, -0.01]}><boxGeometry args={[Math.max(2.3, tw + 0.5) + 0.08, 0.86, 0.12]} /></mesh>
          {parts}
        </group>
        <sprite material={S.gold} position={[0, 0.9, -0.8]} scale={[4, 3, 1]} />
      </group>
    );
  }

  if (s === 2) {
    // pessoas cinzas sob a nuvem de chuva, caindo uma a uma (frustração / dia ruim)
    const SL = [ws(29) + 0.05, ws(29) + 0.3, ws(29) + 0.55, ws(35) - 0.1, ws(36) + 0.1];
    const people = [-1.2, -0.6, 0, 0.6, 1.2].map((x, i) => {
      const k = spring(t, SL[i], 0.7);
      const z = i % 2 ? -0.35 : 0.2;
      return (
        <group key={i} position={[x, 0, z]} rotation-x={k * 0.55} rotation-z={k * (i % 2 ? 0.12 : -0.1)}>
          <group position={[0, -k * 0.12, 0]} scale={[1, 1 - k * 0.12, 1]}>
            <mesh geometry={G.capsule} material={M.person} position={[0, 0.38, 0]} castShadow />
            <mesh geometry={G.head} material={M.person} position={[0, 0.88 - k * 0.06, k * 0.08]} castShadow />
          </group>
        </group>
      );
    });
    const cloud = [[-0.9, 0, 0.42], [-0.35, 0.18, 0.55], [0.3, 0.12, 0.6], [0.9, -0.02, 0.45], [0, -0.12, 0.5], [-0.55, -0.15, 0.38], [0.6, -0.16, 0.4]].map((c, i) => (
      <mesh key={i} geometry={G.sphere} material={M.cloud} position={[c[0] + Math.sin(t * 0.8 + i) * 0.03, 2.75 + c[1], -0.1]} scale={c[2]} />
    ));
    for (let i = 0; i < 260; i++) {
      const H = 2.6, y = 2.55 - ((t * 6.5 + hash(i, 3) * H) % H);
      dummy.position.set((hash(i, 1) - 0.5) * 3, y, (hash(i, 2) - 0.5) * 1.6 - 0.1); dummy.rotation.set(0, 0, 0.1); dummy.updateMatrix(); R.rain.setMatrixAt(i, dummy.matrix);
    }
    R.rain.instanceMatrix.needsUpdate = true; (R.rain.material as THREE.MeshBasicMaterial).opacity = 0.55;
    content = <group>{people}{cloud}<primitive object={R.rain} /></group>;
  }

  if (s === 3 || s === 4) {
    // castelo de ouro apoiado num balão-coração; ondas de grito fazem o coração tremer e murchar
    const rise = spring(t, ST[3], 0.9);
    const land = spring(t, ws(42) - 0.15, 0.55);
    const pulse = 1 + Math.max(0, 1 - Math.abs(t - ws(44) - 0.15) / 0.25) * 0.08;
    const RT = [ws(53), ws(53) + 0.12, ws(53) + 0.24, ws(58), ws(58) + 0.12, ws(58) + 0.24];
    let hit = 0; RT.forEach((r) => { const d = t - r - 0.35; if (d > 0 && d < 0.6) hit = Math.max(hit, 1 - d / 0.6); });
    const defl = er(t, ws(62), ws(64) + 0.5);
    const bob = Math.sin(t * 1.6) * 0.08 * (1 - defl);
    const hx = Math.sin(t * 55) * 0.09 * hit;
    const hy = lerp(1.55, 0.95, defl) + bob - (1 - rise) * 3;
    M.red.color.set("#d0162c").lerp(new THREE.Color("#5d6b86"), defl * 0.9);
    const hs = pulse * lerp(1, 0.62, defl) * (1 + hit * 0.06 * Math.sin(t * 40));
    const castleY = hy + 0.66 * hs + (1 - land) * 3.2;
    const tilt = defl * 0.55, slide = defl * 0.55;
    const rings = s === 4 ? RT.map((r, i) => {
      const d = t - r; if (d < 0 || d > 1.0) return null;
      const x = lerp(-2.6, 1.8, d / 1.0);
      return <mesh key={i} geometry={G.torus} material={M.ring} position={[x, hy, 0]} rotation-y={Math.PI / 2} scale={lerp(0.25, 1.2, d / 1.0)} />;
    }) : null;
    M.ring.opacity = 0.85;
    const megaIn = s === 4 ? spring(t, ws(53) - 0.6, 0.5) : 0;
    content = (
      <group>
        <group position={[hx, hy, 0]} scale={[hs * (1 + defl * 0.15), hs * (1 - defl * 0.2), hs]} rotation-z={defl * 0.35}>
          <mesh geometry={G.heart} material={M.red} castShadow />
        </group>
        <mesh material={M.string} position={[hx * 0.5, hy / 2 - 0.45, 0]} castShadow><cylinderGeometry args={[0.008, 0.008, Math.max(0.1, hy - 0.5), 6]} /></mesh>
        <mesh material={M.mega} position={[0, 0.06, 0]}><cylinderGeometry args={[0.12, 0.14, 0.12, 24]} /></mesh>
        <Castle M={M} pos={[hx + slide, castleY - slide * 0.35, 0]} rot={-tilt} s={0.95 * land} />
        {rings}
        {megaIn > 0 && (
          <group position={[-1.3, hy - 0.05, 0.3]} rotation-z={-Math.PI / 2} scale={megaIn}>
            <mesh material={M.mega} castShadow><cylinderGeometry args={[0.32, 0.1, 0.55, 32, 1, true]} /></mesh>
            <mesh material={M.gold} position={[0, 0.28, 0]} rotation-x={Math.PI / 2}><torusGeometry args={[0.32, 0.025, 8, 48]} /></mesh>
          </group>
        )}
      </group>
    );
  }

  if (s === 5 || s === 6) {
    // pilar RAZÃO sobe do chão; as ondas batem e nada muda; o castelo vai para cima dele; câmera entra até o núcleo POR QUÊ?
    const up = spring(t, ST[5], 0.6);
    const H = 2.3;
    const reveal = er(t, ST[6] + 0.5, ST[6] + 1.2);
    M.stone.opacity = lerp(1, 0.18, reveal); M.stone.depthWrite = reveal < 0.5;
    const ringT = ws(67);
    const rings = [0, 0.12, 0.24].map((o, i) => {
      const d = t - ringT - o; if (d < 0 || d > 0.55) return null;
      return <mesh key={i} geometry={G.torus} material={M.ring} position={[lerp(-2.6, -0.7, d / 0.55), 1.3, 0]} rotation-y={Math.PI / 2} scale={lerp(0.25, 0.9, d / 0.55)} />;
    });
    M.ring.opacity = 0.85;
    const land = spring(t, ws(68) - 0.1, 0.5);
    const veinGlow = 0.6 + 0.4 * Math.sin(t * 3) + reveal;
    M.vein.emissiveIntensity = 1.4 * veinGlow;
    const qk = spring(t, ws(74) - 0.1, 0.5) * (1 + Math.max(0, 1 - Math.abs(t - ws(77) - 0.1) / 0.2) * 0.12);
    S.gold.opacity = 0.35 + reveal * 0.6;
    const veins = [[-0.3, 0.7, 0.9], [0.25, 1.2, 1.1], [-0.05, 1.75, 0.7], [0.32, 0.45, 0.6]].map((v, i) => (
      <mesh key={i} material={M.vein} position={[v[0], v[1], 0.61]} rotation-z={i % 2 ? 0.7 : -0.6}><boxGeometry args={[0.03, v[2], 0.02]} /></mesh>
    ));
    content = (
      <group>
        <group position={[0, 0, 0]} scale={[1, Math.max(0.001, up), 1]}>
          <mesh material={M.stone} position={[0, H / 2, 0]} castShadow receiveShadow><boxGeometry args={[1.2, H, 1.2]} /></mesh>
          <mesh material={M.gold} position={[0, H + 0.05, 0]} castShadow><boxGeometry args={[1.36, 0.1, 1.36]} /></mesh>
          <mesh material={M.gold} position={[0, 0.05, 0]}><boxGeometry args={[1.4, 0.1, 1.4]} /></mesh>
          {veins}
          <mesh geometry={T.razao.g} material={M.gold} position={[0, 1.95, 0.62]} visible={reveal < 0.6} />
        </group>
        <mesh geometry={G.ico} material={M.core} position={[0, 1.15, 0]} rotation={[t * 0.7, t * 0.9, 0]} scale={0.6 + reveal * 0.5} />
        <sprite material={S.gold} position={[0, 1.15, 0.2]} scale={[2.2 + reveal * 1.6, 2.2 + reveal * 1.6, 1]} />
        {qk > 0.001 && <mesh geometry={T.porque.g} material={M.gold} position={[0, 1.15 + 0.62, 0.95]} scale={qk * 0.62} />}
        <Castle M={M} pos={[0, H + 0.1 + (1 - land) * 3, 0]} rot={0} s={0.85 * land} />
        {rings}
      </group>
    );
  }

  if (s === 7) {
    // torre de ouro crescendo sem parar; chuva azul (TRISTE), raios vermelhos (P**O); no fim brilha
    const slabs: React.ReactNode[] = [];
    for (let l = 0; l < layers; l++) {
      const d = l < BASE ? 9 : t - (L0 + (l - BASE) * LDT);
      const fall = d < 0.18 ? 1 - (d / 0.18) ** 2 : 0;
      const rot = l % 2 ? Math.PI / 2 : 0;
      for (let b = 0; b < 2; b++) {
        const off = (b - 0.5) * 0.43;
        slabs.push(<mesh key={`${l}-${b}`} geometry={G.slab} material={M.brick} castShadow receiveShadow
          position={[rot ? off : 0, 0.12 + l * 0.24 + fall * 1.6, rot ? 0 : off]} rotation-y={rot} />);
      }
    }
    for (let i = 0; i < 260; i++) {
      const Hh = 5, y = top + 2.2 - ((t * 8 + hash(i, 3) * Hh) % Hh);
      dummy.position.set((hash(i, 1) - 0.5) * 4.5, y, (hash(i, 2) - 0.5) * 3); dummy.rotation.set(0, 0, 0.12); dummy.updateMatrix(); R.rain.setMatrixAt(i, dummy.matrix);
    }
    R.rain.instanceMatrix.needsUpdate = true; (R.rain.material as THREE.MeshBasicMaterial).opacity = 0.6 * rainOn;
    const tri = spring(t, ws(83) - 0.1, 0.5) * (1 - er(t, ws(87) - 0.2, ws(87) + 0.1));
    const pt = spring(t, ws(92) - 0.1, 0.45) * (1 - er(t, ws(95) + 0.05, ws(95) + 0.4));
    const ly = Math.max(1.2, top - 0.6) - 0.15;
    M.bolt.opacity = flash7;
    S.blue.opacity = 0.45 * rainOn; S.red.opacity = 0.7 * redOn * (0.5 + flash7); S.gold2.opacity = 0.9 * goldEnd;
    M.brick.emissive.set("#ff9a1a"); M.brick.emissiveIntensity = goldEnd * 0.35 + Math.max(0, 1 - Math.abs(t - ws(86) - 0.1) / 0.25) * 0.25;
    content = (
      <group>
        {slabs}
        <primitive object={R.rain} visible={rainOn > 0.01} />
        {tri > 0.001 && <mesh geometry={T.triste.g} material={M.blueTxt} position={[0, ly, 1.05]} scale={tri} rotation-y={Math.sin(t * 1.2) * 0.12} />}
        {pt > 0.001 && <mesh geometry={T.puto.g} material={M.redTxt} position={[Math.sin(t * 50) * 0.02 * flash7, ly, 1.05]} scale={pt} rotation-y={Math.sin(t * 1.4) * 0.1} />}
        {G.bolts.map((g, i) => <mesh key={i} geometry={g} material={M.bolt} position={[[-1.3, 1.4, -0.9][i], top - 1.2, -1.4]} visible={flash7 > 0.05 && (Math.floor(t * 9) % 3 === i || flash7 > 0.7)} />)}
        <sprite material={S.blue} position={[0, top, -2]} scale={[6, 6, 1]} />
        <sprite material={S.red} position={[0, top, -2]} scale={[6, 6, 1]} />
        <sprite material={S.gold2} position={[0, top * 0.55, -1]} scale={[4.5, top * 1.4 + 2, 1]} />
      </group>
    );
  } else { M.brick.emissiveIntensity = 0; }

  return (
    <>
      {lights}
      {floor}
      {content}
    </>
  );
};

type Mats = Record<string, THREE.Material>;
const Castle: React.FC<{ M: any; pos: number[]; rot: number; s: number }> = ({ M, pos, rot, s }) => s <= 0.001 ? null : (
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
const show = (w: string) => { const c = w.replace(/[.,!?;:]/g, "").toUpperCase(); return c === "PUTO" ? "P**O" : c; };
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
        return <span key={i} style={{ display: "inline-block", margin: "0 10px", color: KEY.includes(clean) || ativo ? GOLD : WHITE, opacity: p, transform: `translateY(${(1 - p) * 12}px) scale(${ativo ? 1.06 : 1})`, textShadow: "0 4px 18px rgba(0,0,0,.75)" }}>{show(w.w)}</span>;
      })}
    </div>
  );
};

// ------------------------------------------------------------------ raiz
export const Talentoso3D: React.FC = () => {
  useFonts();
  const font = useFont3D();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const s = sceneOf(t);
  const lt = t - ST[s];
  const cut = [1, 2, 3, 5, 7].includes(s) ? Math.max(0, 1 - lt / 0.16) : 0;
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
