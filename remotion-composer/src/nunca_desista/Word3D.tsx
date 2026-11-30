import React, { useEffect, useMemo, useState } from "react";
import { continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";

// Palavra/frase em letras 3D douradas com o vídeo na face (base: Intro3D do "Uma vida").
// mode "dive": câmera do "Uma vida" (gira, mergulha nas letras, volta de frente);
// mode "calm": chega de lado e assenta de frente, devagar (para frases que precisam ser lidas).
const D = "nunca_desista";
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeIO = (x: number) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

type Assets = { tex: THREE.Texture[]; font: any };
const useAssets = (frames: string): Assets | null => {
  const [a, setA] = useState<Assets | null>(null);
  const [h] = useState(() => delayRender("texturas 3D " + frames));
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    const FR = Array.from({ length: 10 }).map((_, k) => `${D}/fr/${frames}_${String(k + 1).padStart(2, "0")}.jpg`);
    const texs = FR.map((src) => new Promise<THREE.Texture>((res, rej) => loader.load(staticFile(src), (t) => { t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej)));
    const font = fetch(staticFile(`${D}/barlow700.typeface.json`)).then((r) => r.json()).then((j) => new FontLoader().parse(j));
    Promise.all([Promise.all(texs), font]).then(([tex, f]) => { setA({ tex, font: f }); continueRender(h); }).catch((e) => { console.error(e); continueRender(h); });
  }, [h, frames]);
  return a;
};

const useWord = (font: any, lines: string[]) => useMemo(() => {
  const gs = lines.map((s, i) => {
    const g = new TextGeometry(s, { font, size: 3, depth: 1.1, curveSegments: 6, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 2 });
    g.computeBoundingBox();
    const b = g.boundingBox!;
    g.translate(-(b.max.x + b.min.x) / 2, 0.25 - i * 3.5, -0.55);
    return g;
  });
  const box = new THREE.Box3();
  gs.forEach((g) => { g.computeBoundingBox(); box.union(g.boundingBox!); });
  const w = box.max.x - box.min.x, hgt = box.max.y - box.min.y;
  gs.forEach((g) => {
    const pos = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - box.min.x) / w, (pos.getY(i) - box.min.y) / hgt);
    uv.needsUpdate = true;
    g.translate(0, -(box.max.y + box.min.y) / 2, 0);
  });
  return { gs, w, h: hgt };
}, [font, lines.join("|")]);

const Scene: React.FC<{ t: number; a: Assets; lines: string[]; mode: "dive" | "calm"; dur: number; transparent?: boolean }> = ({ t, a, lines, mode, dur, transparent }) => {
  const { camera } = useThree();
  const word = useWord(a.font, lines);
  const faceTex = a.tex[Math.floor(t * 8) % a.tex.length];
  const ft = useMemo(() => faceTex.clone(), [faceTex]);
  const imgA = 405 / 720, wordA = word.w / word.h;
  const close = mode === "dive" ? easeIO((t - 1.05) / 0.7) * (1 - easeIO((t - 3.9) / 0.8)) : 0;
  const rf = lerp(1, 2.6, close);
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(rf, rf * (imgA / wordA > 1 ? 1 : imgA / wordA));
  ft.offset.set((1 - ft.repeat.x) / 2 + Math.sin(t * 0.9) * 0.04, (1 - ft.repeat.y) / 2 + t * 0.025);
  ft.needsUpdate = true;
  const gold = useMemo(() => new THREE.MeshStandardMaterial({ color: "#d39a35", metalness: 0.85, roughness: 0.32 }), []);
  const face = useMemo(() => new THREE.MeshBasicMaterial({ map: ft, color: new THREE.Color(1.0, 0.9, 0.82) }), [ft]);

  const persp = camera as THREE.PerspectiveCamera;
  persp.fov = 50; persp.near = 0.05; persp.far = 200;
  const tanH = Math.tan((50 / 2) * Math.PI / 180);
  const fitW = (word.w / 0.68) / (2 * tanH * (1080 / 1920));
  const fitH = (word.h / 0.42) / (2 * tanH);
  const F0 = Math.max(fitW, fitH);
  const cy = 0;
  let KT: number[], KP: THREE.Vector3[], KL: THREE.Vector3[], KR: number[];
  if (mode === "dive") {
    KT = [0.0, 1.0, 1.9, 2.9, 3.8, 4.8, 5.9];
    KP = [V(2.2, 0.4, F0 * 2.3), V(0, cy, F0), V(-4.5, 2.4, 3.0), V(0.4, 0.1, 2.5), V(4.0, -3.4, 3.0), V(0, cy, F0), V(0, cy, F0 * 0.9)];
    KL = [V(0, cy, 0), V(0, cy, 0), V(-1.5, 1.2, -0.3), V(0.8, -0.6, -0.3), V(2.2, -1.8, -0.4), V(0, cy, 0), V(0, cy, 0)];
    KR = [0.45, 0.0, -0.35, 0.12, 0.25, 0.0, 0.0];
  } else {
    KT = [0, dur * 0.45, dur];
    KP = [V(-F0 * 0.55, 1.2, F0 * 1.7), V(F0 * 0.06, 0.2, F0 * 1.02), V(0, 0, F0 * 0.92)];
    KL = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
    KR = [-0.25, 0.02, 0.0];
  }
  const curP = useMemo(() => new THREE.CatmullRomCurve3(KP, false, "centripetal"), [F0, mode]);
  const curL = useMemo(() => new THREE.CatmullRomCurve3(KL, false, "centripetal"), [mode]);
  let seg = 0;
  for (let i = 0; i < KT.length - 1; i++) if (t >= KT[i]) seg = i;
  const lt = clamp01((t - KT[seg]) / (KT[seg + 1] - KT[seg]));
  const sm = mode === "dive" ? lt * lt * (3 - 2 * lt) * 0.35 + lt * 0.65 : (seg === 0 ? 1 - Math.pow(1 - lt, 2.2) : lt);
  const u = (seg + sm) / (KT.length - 1);
  persp.position.copy(curP.getPoint(Math.min(1, u)));
  const roll = lerp(KR[seg], KR[seg + 1], lt * lt * (3 - 2 * lt));
  persp.up.set(Math.sin(roll), Math.cos(roll), 0);
  persp.lookAt(curL.getPoint(Math.min(1, u)));
  persp.updateProjectionMatrix();

  return (
    <>
      {!transparent && <color attach="background" args={["#050303"]} />}
      <ambientLight intensity={0.6} />
      <directionalLight position={[5, 8, 10]} intensity={2.2} color="#fff1d6" />
      <directionalLight position={[-8, -4, 6]} intensity={1.2} color="#ff9a5a" />
      <pointLight position={[0, 0, 6]} intensity={30} color="#ffd29a" />
      <pointLight position={[Math.sin(t * 1.4) * 9, Math.cos(t * 1.1) * 5, 4]} intensity={60} color="#fff0c8" />
      <group>{word.gs.map((g, i) => <mesh key={i} geometry={g} material={[face, gold]} />)}</group>
    </>
  );
};

export const Word3D: React.FC<{ lines: string[]; frames: string; mode: "dive" | "calm"; dur: number; transparent?: boolean }> = ({ lines, frames, mode, dur, transparent }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const a = useAssets(frames);
  const t = frame / fps;
  if (!a) return null;
  return (
    <ThreeCanvas width={width} height={height} camera={{ fov: 50, position: [0, 0, 6] }} gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}>
      <Scene t={t} a={a} lines={lines} mode={mode} dur={dur} transparent={transparent} />
    </ThreeCanvas>
  );
};
