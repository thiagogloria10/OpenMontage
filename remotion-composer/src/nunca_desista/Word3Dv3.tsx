import React, { useEffect, useMemo, useState } from "react";
import { continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";

// v3: letras 3D em canvas de qualquer tamanho; face com vídeo OU dourado sólido (uma cor por linha);
// fundo transparente (para ficar por cima do vídeo); câmera "float" (só flutua) ou "calm" (chega de lado e assenta).
const D = "nunca_desista";
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

type Props = {
  lines: string[]; frames?: string; solid?: string[]; mode: "float" | "calm"; dur: number;
  w: number; h: number; fw: number; fh: number; bevel?: number; transparent?: boolean;
};
type Assets = { tex: THREE.Texture[]; font: any };
const useAssets = (frames?: string): Assets | null => {
  const [a, setA] = useState<Assets | null>(null);
  const [hd] = useState(() => delayRender("3D " + (frames || "solido")));
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    const FR = frames ? Array.from({ length: 10 }).map((_, k) => `${D}/fr/${frames}_${String(k + 1).padStart(2, "0")}.jpg`) : [];
    const texs = FR.map((src) => new Promise<THREE.Texture>((res, rej) => loader.load(staticFile(src), (t) => { t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej)));
    const font = fetch(staticFile(`${D}/barlow700.typeface.json`)).then((r) => r.json()).then((j) => new FontLoader().parse(j));
    Promise.all([Promise.all(texs), font]).then(([tex, f]) => { setA({ tex, font: f }); continueRender(hd); }).catch((e) => { console.error(e); continueRender(hd); });
  }, [hd, frames]);
  return a;
};

const Scene: React.FC<Props & { t: number; a: Assets }> = ({ t, a, lines, solid, mode, dur, w, h, fw, fh, bevel = 0.05, transparent }) => {
  const { camera } = useThree();
  const word = useMemo(() => {
    const gs = lines.map((s, i) => {
      const g = new TextGeometry(s, { font: a.font, size: 3, depth: 1.1, curveSegments: 6, bevelEnabled: true, bevelThickness: bevel * 1.6, bevelSize: bevel, bevelSegments: 2 });
      g.computeBoundingBox();
      const b = g.boundingBox!;
      g.translate(-(b.max.x + b.min.x) / 2, 0.25 - i * 3.5, -0.55);
      return g;
    });
    const box = new THREE.Box3();
    gs.forEach((g) => { g.computeBoundingBox(); box.union(g.boundingBox!); });
    const ww = box.max.x - box.min.x, hh = box.max.y - box.min.y;
    gs.forEach((g) => {
      const pos = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) - box.min.x) / ww, (pos.getY(i) - box.min.y) / hh);
      uv.needsUpdate = true;
      g.translate(0, -(box.max.y + box.min.y) / 2, 0);
    });
    return { gs, w: ww, h: hh };
  }, [a.font, lines.join("|"), bevel]);

  const sideGold = useMemo(() => new THREE.MeshStandardMaterial({ color: "#b8801f", metalness: 0.9, roughness: 0.3 }), []);
  const faceTex = a.tex.length ? a.tex[Math.floor(t * 8) % a.tex.length] : null;
  const ft = useMemo(() => (faceTex ? faceTex.clone() : null), [faceTex]);
  if (ft) {
    const imgA = 405 / 720, wordA = word.w / word.h;
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
    ft.repeat.set(1, imgA / wordA > 1 ? 1 : imgA / wordA);
    ft.offset.set(Math.sin(t * 0.9) * 0.04, (1 - ft.repeat.y) / 2 + t * 0.025);
    ft.needsUpdate = true;
  }
  const faces = useMemo(() => lines.map((_, i) => solid
    ? new THREE.MeshStandardMaterial({ color: solid[Math.min(i, solid.length - 1)], metalness: 0.75, roughness: 0.28, emissive: new THREE.Color(solid[Math.min(i, solid.length - 1)]), emissiveIntensity: 0.18 })
    : new THREE.MeshBasicMaterial({ map: ft!, color: new THREE.Color(1.0, 0.9, 0.82) })), [ft, solid?.join("|"), lines.length]);

  const persp = camera as THREE.PerspectiveCamera;
  persp.fov = 50; persp.near = 0.05; persp.far = 200; persp.aspect = w / h;
  const tanH = Math.tan((50 / 2) * Math.PI / 180);
  const F0 = Math.max((word.w / fw) / (2 * tanH * (w / h)), (word.h / fh) / (2 * tanH));
  if (mode === "float") {
    persp.position.set(Math.sin(t * 0.7) * F0 * 0.035, Math.sin(t * 0.9 + 1) * F0 * 0.02, F0);
    persp.up.set(Math.sin(t * 0.6) * 0.012, 1, 0);
    persp.lookAt(0, 0, 0);
  } else {
    const KT = [0, dur * 0.45, dur];
    const KP = [V(-F0 * 0.45, 1.0, F0 * 1.5), V(F0 * 0.05, 0.15, F0 * 1.02), V(0, 0, F0 * 0.94)];
    const KR = [-0.2, 0.02, 0.0];
    const cur = new THREE.CatmullRomCurve3(KP, false, "centripetal");
    let seg = t >= KT[1] ? 1 : 0;
    const lt = clamp01((t - KT[seg]) / (KT[seg + 1] - KT[seg]));
    const sm = seg === 0 ? 1 - Math.pow(1 - lt, 2.2) : lt;
    persp.position.copy(cur.getPoint(Math.min(1, (seg + sm) / 2)));
    const roll = lerp(KR[seg], KR[seg + 1], lt * lt * (3 - 2 * lt));
    persp.up.set(Math.sin(roll), Math.cos(roll), 0);
    persp.lookAt(0, 0, 0);
  }
  persp.updateProjectionMatrix();

  return (
    <>
      {!transparent && <color attach="background" args={["#050303"]} />}
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, 8, 10]} intensity={2.4} color="#fff1d6" />
      <directionalLight position={[-8, -4, 6]} intensity={1.2} color="#ffb070" />
      <pointLight position={[0, 0, 6]} intensity={30} color="#ffd29a" />
      <pointLight position={[Math.sin(t * 1.4) * 9, Math.cos(t * 1.1) * 4, 5]} intensity={70} color="#fff3d0" />
      <group>{word.gs.map((g, i) => <mesh key={i} geometry={g} material={[faces[i], sideGold]} />)}</group>
    </>
  );
};

export const Word3Dv3: React.FC<Props> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = useAssets(p.frames);
  if (!a) return null;
  return (
    <ThreeCanvas width={p.w} height={p.h} camera={{ fov: 50, position: [0, 0, 6] }} gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true }}>
      <Scene {...p} t={frame / fps} a={a} />
    </ThreeCanvas>
  );
};
