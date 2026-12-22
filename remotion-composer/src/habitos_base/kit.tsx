import React, { useMemo } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

// Base 3D: boneco de cabeça grande (cabeça redonda, corpo pequeno, braços e pernas curtos), rosto com emoções,
// materiais e formas usadas pelos cenários.
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
export const bell = (t: number, a: number, b: number, f = 0.25) => er(t, a, a + f) * (1 - er(t, b - f, b));
export const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
export const mixV = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

// ------------------------------------------------------------------ texturas em canvas
export const canvasTex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, rx = 1, ry = 1) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (rx !== 1 || ry !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); }
  return t;
};
const noiseTex = (w: number, amp: number, rx = 4, ry = 4) => canvasTex(w, w, (x) => {
  x.fillStyle = "#808080"; x.fillRect(0, 0, w, w);
  for (let i = 0; i < w * w / 6; i++) { const v = 128 + (Math.random() - 0.5) * amp; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.random() * w, Math.random() * w, 2, 2); }
}, rx, ry);
const glow = () => canvasTex(128, 128, (x) => {
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
});
const shadowT = () => canvasTex(64, 64, (x) => {
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "rgba(0,0,0,.7)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
});
const wood = (base: string, line: string) => (x: CanvasRenderingContext2D) => {
  x.fillStyle = base; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8; i++) {
    x.fillStyle = `rgba(0,0,0,${0.05 + hash(i, 4) * 0.1})`; x.fillRect(0, i * 64, 512, 64);
    x.fillStyle = "rgba(0,0,0,.35)"; x.fillRect(0, i * 64, 512, 2);
    x.fillRect(hash(i, 2) * 512, i * 64, 2, 64);
  }
  for (let i = 0; i < 160; i++) { x.strokeStyle = line; x.globalAlpha = 0.08 + hash(i, 1) * 0.12; x.beginPath(); const y = hash(i, 3) * 512; x.moveTo(0, y); x.bezierCurveTo(170, y + 6, 340, y - 6, 512, y + 2); x.stroke(); }
  x.globalAlpha = 1;
};
export const drawCity = (sunset: boolean) => (x: CanvasRenderingContext2D) => {
  const g = x.createLinearGradient(0, 0, 0, 512);
  if (sunset) { g.addColorStop(0, "#f0a55a"); g.addColorStop(0.55, "#ffcf7a"); g.addColorStop(1, "#ff9a3c"); }
  else { g.addColorStop(0, "#9cc7ef"); g.addColorStop(0.6, "#d9ecfb"); g.addColorStop(1, "#eef6ff"); }
  x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
  if (sunset) { const s = x.createRadialGradient(520, 360, 0, 520, 360, 260); s.addColorStop(0, "rgba(255,240,190,1)"); s.addColorStop(1, "rgba(255,200,120,0)"); x.fillStyle = s; x.fillRect(0, 0, 1024, 512); }
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 26; i++) {
      const w = 26 + hash(i, layer + 1) * 46, h = 90 + hash(i, layer + 5) * (layer ? 220 : 300);
      const bx = i * 40 + hash(i, 9) * 20 - 10;
      x.fillStyle = sunset ? (layer ? "#5a3a42" : "#8a5a52") : (layer ? "#7f93ab" : "#aebcd0");
      x.fillRect(bx, 512 - h, w, h);
      if (sunset && layer) { x.fillStyle = "rgba(255,210,120,.7)"; for (let k = 0; k < 10; k++) if (hash(i * 10 + k, 3) > 0.6) x.fillRect(bx + 4 + (k % 3) * 8, 512 - h + 12 + Math.floor(k / 3) * 22, 4, 6); }
    }
  }
};

// ------------------------------------------------------------------ cache de materiais e texturas (criados uma vez só)
const MC = new Map<string, THREE.Material>();
export const mat = (color: string, rough = 0.8, metal = 0, extra: any = {}, key = "") => {
  const k = `${color}|${rough}|${metal}|${key}`;
  let m = MC.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.5, ...extra }); MC.set(k, m); }
  return m;
};
export const basic = (color: string, extra: any = {}, key = "") => {
  const k = `B|${color}|${key}`;
  let m = MC.get(k);
  if (!m) { m = new THREE.MeshBasicMaterial({ color, toneMapped: false, ...extra }); MC.set(k, m); }
  return m;
};
const TC = new Map<string, THREE.Texture>();
export const tex = (key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, rx = 1, ry = 1) => {
  let t = TC.get(key);
  if (!t) { t = canvasTex(w, h, draw, rx, ry); TC.set(key, t); }
  return t;
};
export const texMat = (key: string, w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, opts: any = {}, rx = 1, ry = 1) => {
  const k = `T|${key}`;
  let m = MC.get(k);
  if (!m) { const t = tex(key, w, h, draw, rx, ry); m = opts.basic ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false, ...(opts.extra || {}) }) : new THREE.MeshStandardMaterial({ map: t, roughness: opts.rough ?? 0.8, metalness: opts.metal ?? 0, envMapIntensity: 0.4, ...(opts.extra || {}) }); MC.set(k, m); }
  return m;
};

// ------------------------------------------------------------------ kit
export const useKit = () => {
  const { scene, gl } = useThree();
  return useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 0.85;
    const std = (color: string, rough = 0.8, metal = 0, extra: any = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMapIntensity: 0.5, ...extra });
    const skinBump = noiseTex(256, 18, 3, 3);
    const fab = noiseTex(256, 60, 6, 6);
    const glowT = glow();
    const add = (color: string, op: number) => new THREE.MeshBasicMaterial({ map: glowT, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const M = {
      gold: new THREE.MeshPhysicalMaterial({ color: "#d99a2b", roughness: 0.4, metalness: 0.22, clearcoat: 0.45, clearcoatRoughness: 0.4, sheen: 0.6, sheenColor: new THREE.Color("#ffcf6a"), bumpMap: skinBump, bumpScale: 0.15, envMapIntensity: 0.7 }),
      grey: new THREE.MeshPhysicalMaterial({ color: "#787c86", roughness: 0.55, metalness: 0.02, sheen: 0.5, sheenColor: new THREE.Color("#d8dae2"), bumpMap: skinBump, bumpScale: 0.15, envMapIntensity: 0.55 }),
      eye: new THREE.MeshPhysicalMaterial({ color: "#08080a", roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false }),
      line: new THREE.MeshStandardMaterial({ color: "#1b1210", roughness: 0.5 }),
      mouth: new THREE.MeshStandardMaterial({ color: "#3a0f12", roughness: 0.6 }),
      tongue: new THREE.MeshStandardMaterial({ color: "#d25a62", roughness: 0.5 }),
      teeth: new THREE.MeshStandardMaterial({ color: "#f4f1ea", roughness: 0.4 }),
      sweat: new THREE.MeshPhysicalMaterial({ color: "#cfe8ff", roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.85, clearcoat: 1 }),
      shadow: new THREE.MeshBasicMaterial({ map: shadowT(), transparent: true, depthWrite: false }),
      fab, std,
      white: std("#f2f0ea", 0.7), black: std("#141518", 0.5), paper: std("#f4f2ec", 0.9),
      wood: new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, wood("#8a5a34", "#3a2414")), roughness: 0.55, envMapIntensity: 0.4 }),
      woodDark: new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, wood("#5a3a22", "#2a180c")), roughness: 0.5, envMapIntensity: 0.4 }),
      woodLight: new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, wood("#c89a62", "#7a5430")), roughness: 0.5, envMapIntensity: 0.4 }),
      floorWood: new THREE.MeshStandardMaterial({ map: canvasTex(512, 512, wood("#7a4a28", "#2a1608"), 3, 3), roughness: 0.32, metalness: 0.05, envMapIntensity: 0.9 }),
      metal: std("#c8ccd4", 0.3, 0.85), steel: std("#8a8f99", 0.35, 0.8), glass: new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.05, transmission: 0.9, transparent: true, opacity: 0.35, envMapIntensity: 1 }),
      glowW: add("#fff4dc", 0.8), glowB: add("#7fb0ff", 0.8), glowO: add("#ffb24a", 0.8),
      emitWarm: new THREE.MeshBasicMaterial({ color: "#ffe1a8", toneMapped: false }),
      emitCool: new THREE.MeshBasicMaterial({ color: "#e8f2ff", toneMapped: false }),
      emitPhone: new THREE.MeshBasicMaterial({ color: "#b8d6ff", toneMapped: false }),
    };
    const G = {
      ball: new THREE.SphereGeometry(1, 40, 28), ballLo: new THREE.SphereGeometry(1, 16, 12),
      cyl: new THREE.CylinderGeometry(1, 1, 1, 24), cylO: new THREE.CylinderGeometry(1, 1, 1, 32, 1, true),
      box: new THREE.BoxGeometry(1, 1, 1), plane: new THREE.PlaneGeometry(1, 1),
      rbox: new RoundedBoxGeometry(1, 1, 1, 4, 0.12), rbox2: new RoundedBoxGeometry(1, 1, 1, 4, 0.3), rbox3: new RoundedBoxGeometry(1, 1, 1, 4, 0.45),
      cone: new THREE.ConeGeometry(1, 1, 32, 1, true), torus: new THREE.TorusGeometry(1, 0.08, 12, 40),
      arc: new THREE.TorusGeometry(0.09, 0.014, 10, 32, 2.0), arcS: new THREE.TorusGeometry(0.055, 0.011, 10, 24, 2.2),
      brow: new THREE.CapsuleGeometry(0.016, 0.09, 6, 10).rotateZ(Math.PI / 2),
      head: new THREE.SphereGeometry(0.5, 64, 48),
    };
    return { M, G };
  }, []);
};
export type Kit = ReturnType<typeof useKit>;

export const B: React.FC<{ K: Kit; p: V3; s: V3; m: THREE.Material; r?: V3; g?: "box" | "rbox" | "rbox2" | "rbox3" }> = ({ K, p, s, m, r, g = "box" }) => (
  <mesh geometry={K.G[g]} material={m} position={p} scale={s} rotation={r ?? [0, 0, 0]} />
);
export const Ball: React.FC<{ K: Kit; p: V3; s: V3 | number; m: THREE.Material; r?: V3; lo?: boolean }> = ({ K, p, s, m, r, lo }) => (
  <mesh geometry={lo ? K.G.ballLo : K.G.ball} material={m} position={p} scale={typeof s === "number" ? [s, s, s] : s} rotation={r ?? [0, 0, 0]} />
);
export const Cyl: React.FC<{ K: Kit; p: V3; r: number; h: number; m: THREE.Material; rot?: V3; r2?: number }> = ({ K, p, r, h, m, rot, r2 }) => (
  r2 !== undefined
    ? <mesh position={p} rotation={rot ?? [0, 0, 0]} material={m}><cylinderGeometry args={[r2, r, h, 28]} /></mesh>
    : <mesh geometry={K.G.cyl} material={m} position={p} scale={[r, h, r]} rotation={rot ?? [0, 0, 0]} />
);
export const Shadow: React.FC<{ K: Kit; p: V3; w: number; d?: number; o?: number }> = ({ K, p, w, d, o = 1 }) => (
  <mesh geometry={K.G.plane} material={K.M.shadow} position={p} rotation-x={-Math.PI / 2} scale={[w, d ?? w * 0.6, 1]} renderOrder={1} material-opacity={o} />
);
export const Glow: React.FC<{ K: Kit; p: V3; s: number; m: THREE.Material; o?: number }> = ({ K, p, s, m }) => (
  <sprite position={p} scale={[s, s, s]}><spriteMaterial map={(m as any).map} color={(m as any).color} transparent opacity={(m as any).opacity} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} /></sprite>
);

// ------------------------------------------------------------------ rosto
export type Face = { eye: number; brow: number; browY: number; smile: number; mouth: number; lx: number; ly: number; teeth?: number; happyEyes?: number };
export const F: Record<string, Face> = {
  neutro: { eye: 1, brow: 0, browY: 0, smile: 0.25, mouth: 0, lx: 0, ly: 0 },
  feliz: { eye: 1, brow: -0.15, browY: 0.02, smile: 0.9, mouth: 0, lx: 0, ly: 0 },
  sorriso: { eye: 1, brow: -0.1, browY: 0.02, smile: 0.7, mouth: 0.35, lx: 0, ly: 0, teeth: 1 },
  riso: { eye: 0.05, brow: -0.2, browY: 0.04, smile: 1, mouth: 0.6, lx: 0, ly: 0, happyEyes: 1 },
  sono: { eye: 0.02, brow: -0.1, browY: 0, smile: 0.35, mouth: 0, lx: 0, ly: 0, happyEyes: 0 },
  cansado: { eye: 0.45, brow: -0.6, browY: 0.0, smile: -0.35, mouth: 0, lx: 0, ly: -0.3 },
  exausto: { eye: 0.3, brow: -0.75, browY: -0.01, smile: -0.55, mouth: 0.15, lx: 0, ly: -0.4 },
  triste: { eye: 0.85, brow: -0.85, browY: 0.03, smile: -0.6, mouth: 0, lx: 0, ly: -0.2 },
  preocupado: { eye: 1, brow: -0.8, browY: 0.04, smile: -0.4, mouth: 0.12, lx: 0, ly: 0 },
  panico: { eye: 1.1, brow: -0.9, browY: 0.05, smile: -0.5, mouth: 0.55, lx: 0, ly: 0, teeth: 1 },
  raiva: { eye: 0.75, brow: 0.95, browY: -0.03, smile: -0.4, mouth: 0.75, lx: 0, ly: 0, teeth: 1 },
  bravo: { eye: 0.7, brow: 0.9, browY: -0.03, smile: -0.45, mouth: 0, lx: 0, ly: 0 },
  foco: { eye: 0.9, brow: 0.2, browY: -0.01, smile: 0.35, mouth: 0, lx: 0, ly: -0.5 },
  boceja: { eye: 0.15, brow: -0.6, browY: 0.02, smile: 0, mouth: 0.9, lx: 0, ly: 0 },
  firme: { eye: 0.95, brow: 0.35, browY: -0.01, smile: 0.2, mouth: 0, lx: 0, ly: 0 },
};
export const mixF = (a: Face, b: Face, k: number): Face => ({
  eye: lerp(a.eye, b.eye, k), brow: lerp(a.brow, b.brow, k), browY: lerp(a.browY, b.browY, k), smile: lerp(a.smile, b.smile, k),
  mouth: lerp(a.mouth, b.mouth, k), lx: lerp(a.lx, b.lx, k), ly: lerp(a.ly, b.ly, k), teeth: lerp(a.teeth ?? 0, b.teeth ?? 0, k), happyEyes: lerp(a.happyEyes ?? 0, b.happyEyes ?? 0, k),
});
export const blink = (f: Face, t: number, seed = 0): Face => {
  const p = (t + seed * 1.37) % 3.1;
  const k = p < 0.14 ? Math.sin((p / 0.14) * Math.PI) : 0;
  return k > 0 ? { ...f, eye: f.eye * (1 - k * 0.95) } : f;
};

// coloca um objeto na superfície da cabeça (raio R); z local = para fora
const S: React.FC<{ yaw: number; el: number; r?: number; children: React.ReactNode; rz?: number }> = ({ yaw, el, r = 0.5, children, rz = 0 }) => (
  <group rotation={[-el, yaw, 0, "YXZ"]}><group position={[0, 0, r]} rotation-z={rz}>{children}</group></group>
);
const FaceBlob: React.FC<{ f: Face; K: Kit; body: THREE.Material }> = ({ f, K, body }) => {
  const { M, G } = K;
  const eo = clamp01(f.eye);
  const closed = eo < 0.14;
  return (
    <group>
      {[1, -1].map((sd) => (
        <group key={sd}>
          <S yaw={0.3 * sd + f.lx * 0.05} el={0.06 + f.ly * 0.04}>
            {!closed ? (
              <group>
                <mesh geometry={G.ball} material={M.eye} position={[0, -0.05 * (1 - Math.min(1, eo)), -0.008]} scale={[0.072, 0.1 * Math.min(1.15, Math.max(0.3, eo)), 0.028]} />
                {eo > 0.35 && <mesh geometry={G.ball} material={M.shine} position={[0.02, 0.03 * Math.min(1, eo) - 0.03 * (1 - Math.min(1, eo)), 0.02]} scale={0.016} />}
                {eo > 0.5 && <mesh geometry={G.ball} material={M.shine} position={[-0.018, -0.03, 0.018]} scale={0.007} />}
                {eo < 0.85 && <mesh geometry={G.brow} material={M.line} position={[0, 0.1 * Math.max(0.3, eo) - 0.05 * (1 - eo) + 0.004, 0.012]} rotation-z={sd * f.brow * 0.12} scale={[0.82, 0.7, 0.5]} />}
              </group>
            ) : (
              <mesh geometry={G.arcS} material={M.line} rotation-z={(f.happyEyes ?? 0) > 0.5 ? Math.PI / 2 - 1.1 : -Math.PI / 2 - 1.1} position={[0, (f.happyEyes ?? 0) > 0.5 ? -0.03 : 0.02, 0.002]} />
            )}
          </S>
          <S yaw={0.3 * sd} el={0.25 + f.browY + Math.abs(f.brow) * 0.015 + (f.brow < 0 ? 0.01 : 0)} rz={sd * f.brow * 0.38}>
            <mesh geometry={G.brow} material={M.line} scale={[1, 1, 0.6]} />
          </S>
        </group>
      ))}
      <S yaw={0} el={-0.2 - (f.smile < 0 ? 0.02 : 0) - f.mouth * 0.03}>
        {f.mouth > 0.12 ? (
          <group>
            <mesh geometry={G.ball} material={M.mouth} position={[0, -0.01, -0.012]} scale={[0.085 + Math.max(0, f.smile) * 0.03, 0.03 + f.mouth * 0.07, 0.03]} />
            <mesh geometry={G.ball} material={M.tongue} position={[0, -0.04 * f.mouth - 0.008, 0.0]} scale={[0.05, 0.022 * f.mouth + 0.006, 0.02]} />
            {false && <mesh geometry={G.box} material={M.teeth} position={[0, 0.018 + f.mouth * 0.035, 0.006]} scale={[0.1, 0.018, 0.01]} />}
          </group>
        ) : (
          <mesh geometry={G.arc} material={M.line}
            rotation-z={f.smile >= 0 ? -Math.PI / 2 - 1.0 : Math.PI / 2 - 1.0}
            position={[0, f.smile >= 0 ? 0.075 - 0.02 * (1 - Math.abs(f.smile)) : -0.09, 0]}
            scale={[0.85, Math.max(0.25, Math.abs(f.smile)), 1]} />
        )}
      </S>
    </group>
  );
};

// ------------------------------------------------------------------ boneco
// origem no quadril; frente = +z; +x = lado esquerdo do boneco
export type Pose = { arm?: number; lean?: number; side?: number; hx?: number; hy?: number; hz?: number; hands: [V3, V3]; feet?: [V3, V3]; face: Face; sweat?: number; poleA?: [V3, V3] };
const UP = new THREE.Vector3(0, 1, 0);
const v3 = (a: V3) => new THREE.Vector3(a[0], a[1], a[2]);
const ik = (Sh: THREE.Vector3, T: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3) => {
  const d0 = T.clone().sub(Sh); let d = d0.length(); const dir = d0.clone().normalize();
  if (d > l1 + l2 - 0.002) { d = l1 + l2 - 0.002; T = Sh.clone().add(dir.clone().multiplyScalar(d)); }
  if (d < 0.03) d = 0.03;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d); const h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const p = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))); if (p.lengthSq() < 1e-6) p.set(0, 0, 1); p.normalize();
  return { E: Sh.clone().add(dir.multiplyScalar(a)).add(p.multiplyScalar(h)), T };
};
const Limb: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; r2?: number; m: THREE.Material }> = ({ a, b, r, r2, m }) => {
  const d = b.clone().sub(a); const L = d.length(); const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const mid = a.clone().add(b).multiplyScalar(0.5);
  return (
    <>
      <mesh position={mid} quaternion={q} material={m}><cylinderGeometry args={[r2 ?? r, r, L, 24, 1, true]} /></mesh>
      <mesh position={b} scale={r2 ?? r} material={m}><sphereGeometry args={[1, 24, 16]} /></mesh>
    </>
  );
};
export const STAND = 0.36;
export const FEET: [V3, V3] = [[0.13, -0.33, 0.02], [-0.13, -0.33, 0.02]];
export const HANG: [V3, V3] = [[0.33, 0.12, 0.06], [-0.33, 0.12, 0.06]];
export type Hold = (hands: THREE.Vector3[]) => React.ReactNode;
export const BobOld: React.FC<{ K: Kit; p: Pose; pos: V3; yaw?: number; m: THREE.Material; hold?: Hold; shoes?: boolean; shadow?: boolean; scale?: number; rx?: number }> = ({ K, p, pos, yaw = 0, m, hold, shoes, shadow, scale = 1, rx = 0 }) => {
  const { M } = K;
  const lean = p.lean ?? 0, side = p.side ?? 0;
  const e = new THREE.Euler(lean, 0, side);
  const rot = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyEuler(e);
  const chest = rot(0, 0.26, 0);
  const headC = rot(0, 0.86, 0);
  const handsW: THREE.Vector3[] = [];
  const limbs: React.ReactNode[] = [];
  [0, 1].forEach((i) => {
    const sx = i === 0 ? 1 : -1;
    const Sh = rot(sx * 0.25, 0.4, 0.0);
    const pole = p.poleA ? v3(p.poleA[i]) : new THREE.Vector3(sx * 0.6, -1, -0.6);
    const al = p.arm ?? 1; const a = ik(Sh, v3(p.hands[i]), 0.2 * al, 0.19 * al, pole);
    handsW.push(a.T);
    limbs.push(<mesh key={`s${i}`} position={Sh} scale={0.095} material={m} geometry={K.G.ball} />);
    limbs.push(<Limb key={`u${i}`} a={Sh} b={a.E} r={0.088} r2={0.082} m={m} />);
    limbs.push(<Limb key={`f${i}`} a={a.E} b={a.T} r={0.08} r2={0.076} m={m} />);
    // mão em luva com polegar
    limbs.push(<mesh key={`h${i}`} position={a.T} scale={[0.1, 0.095, 0.1]} material={m} geometry={K.G.ball} />);
    limbs.push(<mesh key={`t${i}`} position={a.T.clone().add(new THREE.Vector3(-sx * 0.05, 0.04, 0.06))} scale={[0.045, 0.04, 0.05]} material={m} geometry={K.G.ball} />);
    // perna curta
    const Hj = new THREE.Vector3(sx * 0.13, -0.02, 0);
    const ft = p.feet ? p.feet[i] : FEET[i];
    const l = ik(Hj, v3(ft), 0.17, 0.17, new THREE.Vector3(0, 0.3, 1));
    limbs.push(<Limb key={`l${i}`} a={Hj} b={l.E} r={0.12} r2={0.115} m={m} />);
    limbs.push(<Limb key={`k${i}`} a={l.E} b={l.T} r={0.112} r2={0.105} m={m} />);
    const Fp = l.T.clone().add(new THREE.Vector3(0, -0.035, 0.05));
    if (!shoes) limbs.push(<mesh key={`p${i}`} position={Fp} scale={[0.115, 0.075, 0.16]} material={m} geometry={K.G.ball} />);
    else limbs.push(
      <group key={`p${i}`} position={Fp}>
        <mesh scale={[0.13, 0.085, 0.18]} material={mat("#9a9ea6", 0.55)} geometry={K.G.ball} position={[0, 0.01, 0.01]} />
        <mesh scale={[0.135, 0.03, 0.19]} material={K.M.white} geometry={K.G.ball} position={[0, -0.045, 0.01]} />
        <mesh scale={[0.106, 0.06, 0.106]} material={K.M.white} geometry={K.G.cyl} position={[0, 0.08, -0.05]} />
      </group>
    );
  });
  return (
    <group position={pos} rotation={[rx, yaw, 0]} scale={scale}>
      {shadow && <mesh geometry={K.G.plane} material={M.shadow} position={[0, -STAND + 0.004, 0.02]} rotation-x={-Math.PI / 2} scale={[0.95, 0.7, 1]} />}
      <mesh position={rot(0, 0.2, 0)} rotation={[lean, 0, side]} scale={[0.33, 0.44, 0.3]} material={m} geometry={K.G.ball} />
      {limbs}
      <group position={headC} rotation={[lean + (p.hx ?? 0), p.hy ?? 0, side + (p.hz ?? 0), "YXZ"]}>
        <mesh geometry={K.G.head} material={m} />
        <FaceBlob f={p.face} K={K} body={m} />
        {(p.sweat ?? 0) > 0.02 && <mesh geometry={K.G.ball} material={M.sweat} position={[0.27, 0.3, 0.33]} scale={[0.028, 0.045, 0.028]} />}
        {(p.sweat ?? 0) > 0.5 && <mesh geometry={K.G.ball} material={M.sweat} position={[0.2, 0.36, 0.34]} scale={[0.02, 0.032, 0.02]} />}
      </group>
      {hold && hold(handsW)}
    </group>
  );
};
// ------------------------------------------------------------------ boneco palito 3D (o mesmo dos últimos vídeos)
// cápsulas lisas de cor chapada, contorno preto só na silhueta, cabeça redonda separada do tronco, braços sem mão,
// pé em "L" curto, rosto com expressões. As poses dos planos (feitas no corpo antigo) são convertidas:
// mãos e pés continuam no mesmo ponto do cenário; o quadril sobe para a altura de uma pessoa.
const OPEN_CYL = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);
const LINE = 0.016;
const ST_OUT = new THREE.MeshBasicMaterial({ color: "#0a0a0c", side: THREE.BackSide });
export const ST_GOLD = new THREE.MeshBasicMaterial({ color: "#e8b04b" });
export const ST_GREY = new THREE.MeshBasicMaterial({ color: "#9b9b9e" });
const ST_SOLE = new THREE.MeshBasicMaterial({ color: "#f4f4f4" });
const ST_SHOE = new THREE.MeshBasicMaterial({ color: "#6f737c" });
const Cap: React.FC<{ a: THREE.Vector3; b: THREE.Vector3; r: number; m: THREE.Material; K: Kit }> = ({ a, b, r, m, K }) => {
  const d = b.clone().sub(a); const L = Math.max(d.length(), 1e-4);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const c = a.clone().add(b).multiplyScalar(0.5);
  return (<>
    <mesh geometry={OPEN_CYL} material={ST_OUT} position={c} quaternion={q} scale={[r + LINE, L, r + LINE]} />
    <mesh geometry={K.G.ball} material={ST_OUT} position={a} scale={r + LINE} />
    <mesh geometry={K.G.ball} material={ST_OUT} position={b} scale={r + LINE} />
    <mesh geometry={K.G.cyl} material={m} position={c} quaternion={q} scale={[r, L, r]} />
    <mesh geometry={K.G.ball} material={m} position={a} scale={r} />
    <mesh geometry={K.G.ball} material={m} position={b} scale={r} />
  </>);
};
export const S_UA = 0.31, S_FA = 0.29, S_TH = 0.425, S_SH = 0.425, S_HIP = 0.875, S_FOOT = -0.84;
const RL = 0.05, RT = 0.066, HR = 0.142;
// pose nativa do palito (origem no quadril, frente +z)
export type SPose = { lean?: number; side?: number; hx?: number; hy?: number; hz?: number; hands: [V3, V3]; feet: [V3, V3]; face: Face; sweat?: number; poleA?: [V3, V3] };
export const Stick: React.FC<{ K: Kit; p: SPose; pos: V3; yaw?: number; rx?: number; rz?: number; m: THREE.Material; shoes?: boolean; shadowY?: number; hold?: Hold; toBob?: THREE.Vector3; acc?: React.ReactNode; outline?: THREE.Material }> = ({ K, p, pos, yaw = 0, rx = 0, rz = 0, m, shoes, shadowY, hold, toBob, acc }) => {
  const e = new THREE.Euler(p.lean ?? 0, 0, p.side ?? 0);
  const qi = new THREE.Quaternion().setFromEuler(e).invert();
  const parts: React.ReactNode[] = [];
  const handsOut: THREE.Vector3[] = [];
  [0, 1].forEach((i) => {
    const sx = i === 0 ? 1 : -1;
    const S = new THREE.Vector3(sx * 0.012, 0.54, 0);
    const T = v3(p.hands[i]).applyQuaternion(qi);
    const pole = (p.poleA ? v3(p.poleA[i]) : new THREE.Vector3(sx * 0.7, -1, -0.5)).applyQuaternion(qi);
    const a = ik(S, T, S_UA, S_FA, pole);
    parts.push(<Cap key={`ua${i}`} a={S} b={a.E} r={RL} m={m} K={K} />);
    parts.push(<Cap key={`fa${i}`} a={a.E} b={a.T} r={RL} m={m} K={K} />);
    handsOut.push(a.T.clone().applyEuler(e));
  });
  const legs: React.ReactNode[] = [];
  [0, 1].forEach((i) => {
    const sx = i === 0 ? 1 : -1;
    const Hj = new THREE.Vector3(sx * 0.03, 0, 0);
    const l = ik(Hj, v3(p.feet[i]), S_TH, S_SH, new THREE.Vector3(sx * 0.15, 0.2, 1));
    legs.push(<Cap key={`th${i}`} a={Hj} b={l.E} r={RL} m={m} K={K} />);
    legs.push(<Cap key={`sh${i}`} a={l.E} b={l.T} r={RL} m={m} K={K} />);
    const toe = new THREE.Vector3(l.T.x, l.T.y - 0.004, l.T.z + 0.085);
    if (!shoes) legs.push(<Cap key={`ft${i}`} a={l.T} b={toe} r={RL} m={m} K={K} />);
    else legs.push(<group key={`ft${i}`}><Cap a={l.T} b={toe} r={RL + 0.012} m={ST_SHOE} K={K} /><Cap a={l.T.clone().add(new THREE.Vector3(0, -0.04, 0))} b={toe.clone().add(new THREE.Vector3(0, -0.04, 0.01))} r={0.03} m={ST_SOLE} K={K} /></group>);
  });
  const hc = new THREE.Vector3(0, 0.58 + RT + HR + 0.04, 0);
  return (
    <><group position={pos} rotation={[rx, yaw, rz]}>
      {shadowY !== undefined && <mesh geometry={K.G.plane} material={K.M.shadow} position={[0, shadowY, 0.04]} rotation-x={-Math.PI / 2} scale={[0.5, 0.34, 1]} />}
      {legs}
      <group rotation={[p.lean ?? 0, 0, p.side ?? 0]}>
        <Cap a={new THREE.Vector3(0, 0.02, 0)} b={new THREE.Vector3(0, 0.58, 0)} r={RT} m={m} K={K} />
        {parts}
        <group position={hc} rotation={[p.hx ?? 0, p.hy ?? 0, p.hz ?? 0, "YXZ"]}>
          <mesh geometry={K.G.ball} material={ST_OUT} scale={HR + LINE} />
          <mesh geometry={K.G.ball} material={m} scale={HR} />
          <group scale={HR / 0.5}><FaceBlob f={p.face} K={K} body={m} /></group>
          {acc}
          {(p.sweat ?? 0) > 0.02 && <mesh geometry={K.G.ball} material={K.M.sweat} position={[0.09, 0.1, 0.11]} scale={[0.014, 0.022, 0.014]} />}
          {(p.sweat ?? 0) > 0.5 && <mesh geometry={K.G.ball} material={K.M.sweat} position={[0.06, 0.13, 0.11]} scale={[0.01, 0.016, 0.01]} />}
        </group>
      </group>
    </group>
    {hold && hold(handsOut.map((h) => h.clone().applyEuler(new THREE.Euler(rx, yaw, rz)).add(v3(pos))))}
    </>
  );
};
// conversão do corpo antigo para o palito
export const Bob: React.FC<{ K: Kit; p: Pose; pos: V3; yaw?: number; m: THREE.Material; hold?: Hold; shoes?: boolean; shadow?: boolean; scale?: number; rx?: number; hip?: number; feetS?: [V3, V3]; handsS?: [V3, V3] }> = ({ K, p, pos, yaw = 0, m, hold, shoes, shadow, rx = 0, hip, feetS, handsS }) => {
  const flat = m === K.M.gold ? ST_GOLD : m === K.M.grey ? ST_GREY : m;
  const f = p.feet ?? FEET;
  const fy = (f[0][1] + f[1][1]) / 2, fz = (f[0][2] + f[1][2]) / 2;
  let mode: "stand" | "chair" | "legs" | "lie";
  if (Math.abs(rx) > 0.8) mode = "lie";
  else if (fz < 0.2) mode = "stand";
  else if (fy < -0.4) mode = "chair";
  else mode = "legs";
  const bobY = pos[1];
  let hipW = mode === "stand" ? bobY + (S_HIP - STAND) : mode === "chair" ? 0.53 : mode === "lie" ? 0.64 : bobY - 0.04;
  if (hip !== undefined) hipW = hip;
  const dy = bobY - hipW;
  let feet: [V3, V3];
  if (feetS) feet = feetS;
  else if (mode === "stand") feet = [0, 1].map((i) => [f[i][0] * 0.55, S_FOOT + (f[i][1] - FEET[i][1]) * 1.6, f[i][2] * 2.2]) as [V3, V3];
  else if (mode === "chair") feet = [[0.11, 0.035 - hipW, 0.46], [-0.11, 0.035 - hipW, 0.44]];
  else if (mode === "lie") feet = [[0.07, S_FOOT, 0.04], [-0.07, S_FOOT, 0.0]];
  else feet = [[0.08, -0.01, 0.84], [-0.08, -0.01, 0.84]];
  const hands = handsS ?? (p.hands.map((h) => [h[0], h[1] + dy, h[2]]) as [V3, V3]);
  const sp: SPose = { lean: p.lean, side: p.side, hx: p.hx, hy: p.hy, hz: p.hz, hands, feet, face: p.face, sweat: p.sweat, poleA: p.poleA };
  return (
    <group position={pos} rotation={[rx, yaw, 0]}>
      <Stick K={K} p={sp} pos={[0, -dy, 0]} m={flat} shoes={shoes} shadowY={shadow && mode === "stand" ? -hipW + 0.006 : undefined} hold={hold} />
    </group>
  );
};
export const walk = (ph: number, amp = 1) => {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  const feet: [V3, V3] = [[0.13, -0.33 + Math.max(0, c) * 0.08 * amp, s * 0.14 * amp], [-0.13, -0.33 + Math.max(0, -c) * 0.08 * amp, -s * 0.14 * amp]];
  const hands: [V3, V3] = [[0.34, 0.12, 0.08 - s * 0.12 * amp], [-0.34, 0.12, 0.08 + s * 0.12 * amp]];
  return { feet, hands, bob: Math.abs(c) * 0.025 * amp, sway: s * 0.05 * amp };
};
