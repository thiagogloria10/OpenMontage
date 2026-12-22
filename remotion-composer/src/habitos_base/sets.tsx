import React from "react";
import * as THREE from "three";
import { Kit, B, Ball, Cyl, V3, mat, basic, texMat, drawCity, hash, lerp } from "./kit";

// Cenários: quarto, corredor da casa, cozinha, geladeira, mesa do café, escritório, copa, máquina de salgadinhos,
// jardim, corredor ao pôr do sol, sala com sofá, academia.

const glowMat = (color: string, op: number, key: string) => {
  return texMat(`glow-${key}`, 128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,.35)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  }, { basic: true, extra: { color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false } });
};
export const GlowS: React.FC<{ p: V3; s: number | [number, number]; color: string; op: number; k: string }> = ({ p, s, color, op, k }) => {
  const m = glowMat(color, op, k);
  const sc: V3 = typeof s === "number" ? [s, s, 1] : [s[0], s[1], 1];
  return <sprite position={p} scale={sc} material={m as any} />;
};
// feixe de luz (faixa aditiva)
export const Beam: React.FC<{ K: Kit; p: V3; r: V3; s: V3; color: string; op: number; k: string }> = ({ K, p, r, s, color, op, k }) => {
  const m = texMat(`beam-${k}`, 64, 256, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 256);
    const h = x.createLinearGradient(0, 0, 64, 0); h.addColorStop(0, "rgba(0,0,0,1)"); h.addColorStop(0.5, "rgba(0,0,0,0)"); h.addColorStop(1, "rgba(0,0,0,1)");
    x.globalCompositeOperation = "destination-out"; x.fillStyle = h; x.fillRect(0, 0, 64, 256);
  }, { basic: true, extra: { color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide } });
  return <mesh geometry={K.G.plane} material={m} position={p} rotation={r} scale={s} />;
};

const fabric = (color: string, k: string) => mat(color, 0.95, 0, {}, "fab" + k);
const wallMat = (color: string) => mat(color, 0.92);

// ------------------------------------------------------------------ objetos pequenos
export const Phone: React.FC<{ K: Kit; p: V3; r?: V3; on?: number; s?: number }> = ({ K, p, r, on = 1, s = 1 }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={s}>
    <B K={K} p={[0, 0, 0]} s={[0.15, 0.012, 0.3]} m={mat("#16171c", 0.3, 0.4)} g="rbox" />
    <B K={K} p={[0, 0.007, 0]} s={[0.135, 0.002, 0.28]} m={on > 0.5 ? basic("#bcd8ff") : mat("#0a0b0f", 0.2)} />
  </group>
);
export const Mug: React.FC<{ K: Kit; p: V3; color?: string; r?: V3; s?: number; coffee?: boolean }> = ({ K, p, color = "#f2f0ea", r, s = 1, coffee = true }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={s}>
    <Cyl K={K} p={[0, 0.07, 0]} r={0.065} h={0.14} m={mat(color, 0.35)} />
    {coffee && <Cyl K={K} p={[0, 0.135, 0]} r={0.058} h={0.01} m={mat("#3a2112", 0.3)} />}
    <mesh position={[0.075, 0.075, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat(color, 0.35)}><torusGeometry args={[0.035, 0.012, 10, 20]} /></mesh>
  </group>
);
export const Book: React.FC<{ K: Kit; p: V3; r?: V3; open?: number; color?: string; s?: number }> = ({ K, p, r, open = 0, color = "#2e5f8a", s = 1 }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={s}>
    {open > 0.5 ? (
      <>
        <B K={K} p={[-0.11, 0, 0]} s={[0.22, 0.02, 0.3]} m={mat(color, 0.7)} r={[0, 0, 0.12]} />
        <B K={K} p={[0.11, 0, 0]} s={[0.22, 0.02, 0.3]} m={mat(color, 0.7)} r={[0, 0, -0.12]} />
        <B K={K} p={[-0.105, 0.018, 0]} s={[0.2, 0.012, 0.28]} m={K.M.paper} r={[0, 0, 0.12]} />
        <B K={K} p={[0.105, 0.018, 0]} s={[0.2, 0.012, 0.28]} m={K.M.paper} r={[0, 0, -0.12]} />
      </>
    ) : (
      <>
        <B K={K} p={[0, 0, 0]} s={[0.22, 0.04, 0.3]} m={mat(color, 0.7)} />
        <B K={K} p={[0.006, 0, 0]} s={[0.21, 0.032, 0.29]} m={K.M.paper} />
      </>
    )}
  </group>
);
export const Papers: React.FC<{ K: Kit; p: V3; n?: number; mess?: number; seed?: number }> = ({ K, p, n = 6, mess = 1, seed = 1 }) => {
  const doc = texMat("doc", 128, 170, (x) => { x.fillStyle = "#f6f4ee"; x.fillRect(0, 0, 128, 170); x.fillStyle = "#9a9ca4"; for (let i = 0; i < 14; i++) x.fillRect(14, 18 + i * 10, 80 + hash(i, 2) * 20, 3); }, { rough: 0.9 });
  return (
    <group position={p}>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} geometry={K.G.box} material={doc} position={[(hash(i, seed) - 0.5) * 0.4 * mess, 0.004 + i * 0.004, (hash(i, seed + 3) - 0.5) * 0.25 * mess]}
          rotation={[0, (hash(i, seed + 7) - 0.5) * 1.2 * mess, 0]} scale={[0.21, 0.003, 0.29]} />
      ))}
    </group>
  );
};
export const Laptop: React.FC<{ K: Kit; p: V3; r?: V3; open?: number; on?: number; s?: number }> = ({ K, p, r, open = 1, on = 1, s = 1 }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={s}>
    <B K={K} p={[0, 0.01, 0]} s={[0.5, 0.02, 0.34]} m={mat("#c9ccd2", 0.3, 0.8)} g="rbox" />
    <B K={K} p={[0, 0.022, 0.03]} s={[0.42, 0.004, 0.16]} m={mat("#2a2c31", 0.6)} />
    <group position={[0, 0.02, -0.16]} rotation-x={-(Math.PI / 2) * open + 0.25 * open}>
      <B K={K} p={[0, 0.17, 0]} s={[0.5, 0.34, 0.014]} m={mat("#c9ccd2", 0.3, 0.8)} g="rbox" />
      <B K={K} p={[0, 0.17, 0.009]} s={[0.46, 0.3, 0.002]} m={on > 0.5 ? basic("#d9e6f5") : mat("#0d0e12", 0.2)} />
    </group>
  </group>
);
export const Keyboard: React.FC<{ K: Kit; p: V3; r?: V3 }> = ({ K, p, r }) => {
  const km = texMat("kb", 256, 96, (x) => { x.fillStyle = "#18191d"; x.fillRect(0, 0, 256, 96); x.fillStyle = "#2a2c31"; for (let j = 0; j < 5; j++) for (let i = 0; i < 15; i++) x.fillRect(4 + i * 16.8, 4 + j * 18, 14, 15); }, { rough: 0.6 });
  return (
    <group position={p} rotation={r ?? [0, 0, 0]}>
      <B K={K} p={[0, 0.012, 0]} s={[0.5, 0.024, 0.17]} m={mat("#141518", 0.5)} g="rbox" />
      <mesh geometry={K.G.plane} material={km} position={[0, 0.025, 0]} rotation-x={-Math.PI / 2} scale={[0.48, 0.15, 1]} />
    </group>
  );
};
export const Plant: React.FC<{ K: Kit; p: V3; s?: number }> = ({ K, p, s = 1 }) => (
  <group position={p} scale={s}>
    <Cyl K={K} p={[0, 0.12, 0]} r={0.12} r2={0.15} h={0.24} m={mat("#f2f0ea", 0.6)} />
    {Array.from({ length: 9 }, (_, i) => (
      <Ball key={i} K={K} p={[Math.cos(i * 2.4) * 0.1, 0.32 + hash(i, 4) * 0.25, Math.sin(i * 2.4) * 0.1]} s={[0.06, 0.16, 0.025]} r={[Math.cos(i) * 0.6, i * 0.7, Math.sin(i * 2.4) * 0.6]} m={mat(i % 2 ? "#3f8a3a" : "#2f6e2c", 0.6)} lo />
    ))}
  </group>
);
export const Bag: React.FC<{ K: Kit; p: V3; r?: V3; s?: number }> = ({ K, p, r, s = 1 }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={s}>
    <B K={K} p={[0, 0.15, 0]} s={[0.5, 0.28, 0.26]} m={mat("#17181c", 0.35, 0.1, { clearcoat: 0 })} g="rbox2" />
    <B K={K} p={[0, 0.3, 0]} s={[0.42, 0.012, 0.03]} m={mat("#2a2b30", 0.5)} />
    <mesh position={[0, 0.34, 0]} material={mat("#101114", 0.5)}><torusGeometry args={[0.16, 0.014, 8, 24, Math.PI]} /></mesh>
  </group>
);
export const Bottle: React.FC<{ K: Kit; p: V3; r?: V3; s?: number }> = ({ K, p, r, s = 1 }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={s}>
    <Cyl K={K} p={[0, 0.11, 0]} r={0.045} h={0.22} m={mat("#dff1ff", 0.05, 0, { transparent: true, opacity: 0.55 }, "bottle")} />
    <Cyl K={K} p={[0, 0.11, 0]} r={0.047} h={0.06} m={mat("#2f7fd0", 0.4)} />
    <Cyl K={K} p={[0, 0.235, 0]} r={0.025} h={0.03} m={mat("#2f7fd0", 0.4)} />
  </group>
);
export const SaladBox: React.FC<{ K: Kit; p: V3; r?: V3; s?: number; open?: boolean }> = ({ K, p, r, s = 1, open }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={s}>
    <B K={K} p={[0, 0.05, 0]} s={[0.34, 0.1, 0.22]} m={mat("#e8f2f6", 0.1, 0, { transparent: true, opacity: 0.55 }, "boxclear")} g="rbox" />
    {Array.from({ length: 18 }, (_, i) => (
      <Ball key={i} K={K} p={[(hash(i, 1) - 0.5) * 0.28, 0.07 + hash(i, 2) * 0.04, (hash(i, 3) - 0.5) * 0.16]} s={0.028 + hash(i, 5) * 0.02}
        m={mat(["#4c9a35", "#6cbf3c", "#d6382c", "#f2c230", "#2f7a2a"][i % 5], 0.6)} lo />
    ))}
    {!open && <B K={K} p={[0, 0.105, 0]} s={[0.35, 0.012, 0.23]} m={mat("#2f9a54", 0.4)} g="rbox" />}
  </group>
);
export const Remote: React.FC<{ K: Kit; p: V3; r?: V3; s?: number }> = ({ K, p, r, s = 1 }) => (
  <group position={p} rotation={r ?? [0, 0, 0]} scale={s}>
    <B K={K} p={[0, 0, 0]} s={[0.07, 0.025, 0.26]} m={mat("#141518", 0.4)} g="rbox" />
    {Array.from({ length: 8 }, (_, i) => <Ball key={i} K={K} p={[(i % 2 - 0.5) * 0.028, 0.014, -0.08 + Math.floor(i / 2) * 0.04]} s={[0.01, 0.004, 0.01]} m={mat(["#d83a3a", "#e6e6e6", "#3a8ad8", "#e6e6e6"][i % 4], 0.5)} lo />)}
  </group>
);

// ------------------------------------------------------------------ quarto
export type Mood = "blue" | "warm" | "sun" | "dark" | "dawn";
const MOOD: Record<Mood, { wall: string; blanket: string; sheet: string }> = {
  blue: { wall: "#2c3d6e", blanket: "#283d86", sheet: "#9fb2e0" },
  dark: { wall: "#1a2444", blanket: "#22336e", sheet: "#7086c0" },
  warm: { wall: "#8a6a4c", blanket: "#c8ad8c", sheet: "#efe2cc" },
  sun: { wall: "#c9b08c", blanket: "#a88e70", sheet: "#f2e8d8" },
  dawn: { wall: "#3a4466", blanket: "#3a4a80", sheet: "#9aa6c8" },
};
export const Bedroom: React.FC<{ K: Kit; mood: Mood; lamp?: number; window?: boolean; tea?: boolean; sideWall?: boolean; wallW?: number; art?: boolean }> = ({ K, mood, lamp = 0, window: win = true, tea, sideWall = true, wallW = 6, art = true }) => {
  const c = MOOD[mood];
  const frameArt = texMat("art", 160, 120, (x) => { const g = x.createLinearGradient(0, 0, 0, 120); g.addColorStop(0, "#7aa0c8"); g.addColorStop(1, "#c8b080"); x.fillStyle = g; x.fillRect(0, 0, 160, 120); x.fillStyle = "#4a6a5a"; x.beginPath(); x.moveTo(0, 90); x.lineTo(50, 50); x.lineTo(90, 80); x.lineTo(130, 40); x.lineTo(160, 70); x.lineTo(160, 120); x.lineTo(0, 120); x.fill(); }, { rough: 0.7 });
  return (
    <group>
      <B K={K} p={[0, 1.6, -1.45]} s={[wallW, 3.2, 0.1]} m={wallMat(c.wall)} />
      {sideWall && <B K={K} p={[-2.2, 1.6, 0]} s={[0.1, 3.2, 3]} m={wallMat(c.wall)} />}
      <mesh geometry={K.G.plane} material={K.M.floorWood} rotation-x={-Math.PI / 2} position={[0, 0, 0.5]} scale={[wallW, 5, 1]} />
      {/* cama */}
      <B K={K} p={[0, 0.85, -1.3]} s={[1.8, 1.0, 0.1]} m={K.M.woodDark} g="rbox" />
      <B K={K} p={[0, 0.22, -0.2]} s={[1.76, 0.3, 2.3]} m={K.M.woodDark} g="rbox" />
      <B K={K} p={[0, 0.46, -0.22]} s={[1.64, 0.22, 2.16]} m={mat(c.sheet, 0.9)} g="rbox2" />
      <B K={K} p={[-0.38, 0.66, -0.98]} s={[0.66, 0.2, 0.36]} m={mat(c.sheet, 0.9)} g="rbox3" />
      <B K={K} p={[0.38, 0.66, -0.98]} s={[0.66, 0.2, 0.36]} m={mat(c.sheet, 0.9)} g="rbox3" />
      {/* criado-mudo e abajur */}
      <B K={K} p={[1.25, 0.3, -1.1]} s={[0.5, 0.6, 0.45]} m={K.M.woodDark} g="rbox" />
      <B K={K} p={[1.25, 0.42, -0.87]} s={[0.4, 0.02, 0.02]} m={mat("#c8a060", 0.3, 0.7)} />
      <Cyl K={K} p={[1.3, 0.66, -1.15]} r={0.07} h={0.12} m={mat("#e8dcc4", 0.5)} />
      <Cyl K={K} p={[1.3, 0.78, -1.15]} r={0.015} h={0.16} m={mat("#c8a060", 0.3, 0.7)} />
      <mesh position={[1.3, 0.92, -1.15]} material={lamp > 0.1 ? basic("#ffd99a", { side: THREE.DoubleSide }, "shade") : mat("#e8dcc4", 0.8, 0, { side: THREE.DoubleSide }, "shadeOff")}><cylinderGeometry args={[0.1, 0.16, 0.2, 28, 1, true]} /></mesh>
      {lamp > 0.1 && <GlowS p={[1.3, 0.9, -1.1]} s={1.6} color="#ffb860" op={0.55 * lamp} k="lamp" />}
      {tea && <Mug K={K} p={[1.1, 0.6, -1.0]} color="#f4efe6" />}
      {/* quadro e janela */}
      {art && <B K={K} p={[0.0, 2.05, -1.39]} s={[0.9, 0.62, 0.04]} m={mat("#2a1d14", 0.6)} />}
      {art && <mesh geometry={K.G.plane} material={frameArt} position={[0, 2.05, -1.365]} scale={[0.8, 0.52, 1]} />}
      {win && (
        <group position={[-1.5, 1.6, -1.39]}>
          <B K={K} p={[0, 0, 0]} s={[0.95, 1.2, 0.05]} m={mat("#e8e2d6", 0.6)} />
          <mesh geometry={K.G.plane} position={[0, 0, 0.03]} scale={[0.85, 1.1, 1]} material={mood === "sun" ? basic("#fff3d6") : mood === "warm" ? basic("#20294a") : basic("#0e1630")} />
          <B K={K} p={[0, 0, 0.04]} s={[0.04, 1.1, 0.02]} m={mat("#e8e2d6", 0.6)} />
          <B K={K} p={[0, 0, 0.04]} s={[0.85, 0.04, 0.02]} m={mat("#e8e2d6", 0.6)} />
          <B K={K} p={[-0.6, 0, 0.1]} s={[0.25, 1.5, 0.06]} m={fabric(mood === "sun" ? "#e8dcc4" : "#4a5070", "c")} g="rbox" />
        </group>
      )}
    </group>
  );
};
// cobertor por cima de quem está na cama
export const Blanket: React.FC<{ K: Kit; mood: Mood; z?: number; h?: number; up?: number }> = ({ K, mood, z = 0.1, h = 0.62, up = 0 }) => {
  const c = MOOD[mood];
  return (
    <group>
      <B K={K} p={[0, h + up * 0.12, z]} s={[1.72, 0.2 + up * 0.25, 1.7]} m={fabric(c.blanket, mood)} g="rbox2" />
      {Array.from({ length: 5 }, (_, i) => (
        <B key={i} K={K} p={[-0.6 + i * 0.3, h + 0.09 + up * 0.24, z + (hash(i, 1) - 0.5) * 0.6]} s={[0.25, 0.06, 0.9]} r={[0, (hash(i, 2) - 0.5) * 0.6, 0]} m={fabric(c.blanket, mood)} g="rbox3" />
      ))}
    </group>
  );
};

// ------------------------------------------------------------------ cozinha
export const Kitchen: React.FC<{ K: Kit }> = ({ K }) => {
  const tile = texMat("tile", 256, 256, (x) => { x.fillStyle = "#e9e4da"; x.fillRect(0, 0, 256, 256); x.strokeStyle = "#c9c2b4"; x.lineWidth = 3; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(0, i * 32); x.lineTo(256, i * 32); x.stroke(); x.beginPath(); x.moveTo(i * 32 + (i % 2) * 0, 0); x.lineTo(i * 32, 256); x.stroke(); } }, { rough: 0.3 }, 4, 2);
  return (
    <group>
      <B K={K} p={[0, 1.6, -1.2]} s={[6, 3.2, 0.1]} m={wallMat("#d8c8ac")} />
      <mesh geometry={K.G.plane} material={tile} position={[0, 1.3, -1.14]} scale={[4, 0.8, 1]} />
      {/* armários de cima */}
      {[-1.4, -0.7, 0.7, 1.4].map((x) => <B key={x} K={K} p={[x, 2.15, -1.0]} s={[0.66, 0.8, 0.36]} m={K.M.wood} g="rbox" />)}
      {/* coifa */}
      <B K={K} p={[0, 2.2, -0.95]} s={[0.8, 0.15, 0.5]} m={K.M.steel} />
      <B K={K} p={[0, 2.6, -1.05]} s={[0.3, 0.7, 0.3]} m={K.M.steel} />
      {/* bancada atrás */}
      <B K={K} p={[0, 0.36, -0.85]} s={[4, 0.72, 0.6]} m={K.M.wood} />
      <B K={K} p={[0, 0.74, -0.85]} s={[4.1, 0.05, 0.64]} m={mat("#d8d4cc", 0.25)} />
      <Cyl K={K} p={[-1.2, 0.87, -0.95]} r={0.08} h={0.22} m={mat("#c8ccd4", 0.3, 0.8)} />
      <Cyl K={K} p={[1.3, 0.9, -0.95]} r={0.06} h={0.28} m={mat("#f4f2ec", 0.6)} />
      {/* bancada da frente com fogão */}
      <B K={K} p={[0, 0.34, 0.6]} s={[3, 0.68, 0.7]} m={K.M.wood} />
      <B K={K} p={[0, 0.7, 0.6]} s={[3.1, 0.05, 0.74]} m={mat("#e2ded6", 0.25)} />
      <B K={K} p={[-0.32, 0.73, 0.55]} s={[0.62, 0.02, 0.5]} m={mat("#18191d", 0.15, 0.3)} />
      {[[-0.47, 0.42], [-0.17, 0.42], [-0.47, 0.66], [-0.17, 0.66]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.745, z]} rotation-x={-Math.PI / 2} material={i === 0 ? basic("#4a8aff") : mat("#2a2b30", 0.5)}><ringGeometry args={[0.05, 0.075, 24]} /></mesh>
      ))}
    </group>
  );
};
export const Pan: React.FC<{ K: Kit; p: V3; egg?: number }> = ({ K, p, egg = 1 }) => (
  <group position={p}>
    <Cyl K={K} p={[0, 0.02, 0]} r={0.17} r2={0.19} h={0.05} m={mat("#1a1b1f", 0.3, 0.5)} />
    <B K={K} p={[0.32, 0.04, 0]} s={[0.26, 0.025, 0.04]} m={mat("#1a1b1f", 0.4)} />
    {egg > 0 && <>
      <mesh position={[0, 0.048, 0]} rotation-x={-Math.PI / 2} scale={egg} material={mat("#f8f6ef", 0.3)}><circleGeometry args={[0.11, 28]} /></mesh>
      <Ball K={K} p={[0.01, 0.055, 0]} s={[0.045 * egg, 0.02, 0.045 * egg]} m={mat("#f4a01c", 0.2)} />
    </>}
  </group>
);
export const Juice: React.FC<{ K: Kit; p: V3; level?: number; r?: V3 }> = ({ K, p, level = 0.8, r }) => (
  <group position={p} rotation={r ?? [0, 0, 0]}>
    <Cyl K={K} p={[0, 0.08, 0]} r={0.05} h={0.16} m={mat("#ffffff", 0.05, 0, { transparent: true, opacity: 0.35 }, "glass")} />
    <Cyl K={K} p={[0, 0.08 * level, 0]} r={0.046} h={0.16 * level} m={mat("#f59a1a", 0.3, 0, { transparent: true, opacity: 0.92 }, "oj")} />
  </group>
);
export const Toast: React.FC<{ K: Kit; p: V3 }> = ({ K, p }) => (
  <group position={p}>
    <Cyl K={K} p={[0, 0.01, 0]} r={0.16} h={0.02} m={mat("#f4f2ec", 0.3)} />
    <B K={K} p={[0, 0.035, 0]} s={[0.16, 0.025, 0.16]} m={mat("#d89a50", 0.8)} g="rbox" r={[0, 0.3, 0]} />
  </group>
);
export const Plate: React.FC<{ K: Kit; p: V3 }> = ({ K, p }) => (
  <group position={p}>
    <Cyl K={K} p={[0, 0.012, 0]} r={0.22} r2={0.25} h={0.025} m={mat("#f6f4ee", 0.25)} />
    {Array.from({ length: 14 }, (_, i) => <Ball key={i} K={K} p={[0.05 + (hash(i, 1) - 0.5) * 0.14, 0.04, (hash(i, 2) - 0.5) * 0.14]} s={[0.035, 0.025, 0.035]} m={mat("#f2c84a", 0.5)} lo />)}
    {[0, 1, 2].map((i) => <Ball key={`t${i}`} K={K} p={[-0.12 + i * 0.03, 0.05, -0.08 + i * 0.05]} s={0.03} m={mat("#d8352a", 0.3)} lo />)}
    {[0, 1, 2].map((i) => <Ball key={`b${i}`} K={K} p={[-0.13 + i * 0.04, 0.055, 0.06]} s={0.035} m={mat("#3f8a32", 0.7)} lo />)}
  </group>
);

// ------------------------------------------------------------------ geladeira
export const Fridge: React.FC<{ K: Kit; door: number }> = ({ K, door }) => (
  <group>
    <B K={K} p={[0, 1.6, -1.9]} s={[6, 3.2, 0.1]} m={wallMat("#3a4256")} />
    <mesh geometry={K.G.plane} material={K.M.floorWood} rotation-x={-Math.PI / 2} position={[0, 0, 0]} scale={[6, 6, 1]} />
    <B K={K} p={[0, 1.0, -1.45]} s={[1.1, 2.0, 0.75]} m={mat("#c8ccd4", 0.25, 0.7)} />
    <B K={K} p={[0, 1.0, -1.08]} s={[0.98, 1.88, 0.02]} m={basic("#e9f2ff")} />
    {[0.45, 0.9, 1.35].map((y) => <B key={y} K={K} p={[0, y, -1.3]} s={[0.96, 0.02, 0.5]} m={mat("#ffffff", 0.05, 0, { transparent: true, opacity: 0.5 }, "shelf")} />)}
    {[[-0.3, 0.47], [0.1, 0.92], [0.3, 0.47], [-0.2, 1.37], [0.25, 1.37]].map(([x, y], i) => <B key={i} K={K} p={[x, y + 0.08, -1.3]} s={[0.14, 0.16, 0.14]} m={mat(["#e8e2d0", "#d83a2a", "#f2c230", "#5aa03a", "#f4f2ec"][i], 0.5)} g="rbox" />)}
    <GlowS p={[0, 1.1, -0.9]} s={[2.6, 3.2]} color="#cfe2ff" op={0.4} k="fridge" />
    <group position={[0.55, 1.0, -1.08]} rotation-y={-door * 1.6}>
      <B K={K} p={[0.5, 0, 0.04]} s={[1.0, 1.98, 0.08]} m={mat("#c8ccd4", 0.25, 0.7)} />
      <B K={K} p={[0.5, 0, -0.01]} s={[0.92, 1.85, 0.02]} m={mat("#e8eef6", 0.4)} />
    </group>
  </group>
);

// ------------------------------------------------------------------ escritório
export const Desk: React.FC<{ K: Kit; p: V3; r?: number; laptop?: boolean; mess?: number; mug?: boolean; seed?: number; monitor?: boolean }> = ({ K, p, r = 0, laptop = true, mess = 0, mug = true, seed = 1, monitor }) => (
  <group position={p} rotation-y={r}>
    <B K={K} p={[0, 0.74, 0]} s={[1.5, 0.05, 0.75]} m={K.M.woodLight} />
    {[[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]].map(([x, z], i) => <B key={i} K={K} p={[x, 0.36, z]} s={[0.04, 0.72, 0.04]} m={mat("#2a2b30", 0.4, 0.5)} />)}
    <B K={K} p={[0, 0.95, -1.12]} s={[1.6, 0.6, 0.04]} m={mat("#5a5e68", 0.8)} />
    {laptop && <Laptop K={K} p={[0, 0.765, 0.02]} r={[0, Math.PI, 0]} />}
    {monitor && <group position={[0.35, 0.77, -0.15]} rotation-y={Math.PI + 0.3}>
      <B K={K} p={[0, 0.3, 0]} s={[0.55, 0.34, 0.03]} m={mat("#111216", 0.3)} />
      <B K={K} p={[0, 0.3, -0.017]} s={[0.51, 0.3, 0.002]} m={basic("#cfdcf0")} />
      <B K={K} p={[0, 0.07, 0]} s={[0.05, 0.14, 0.05]} m={mat("#111216", 0.3)} />
    </group>}
    {mug && <Mug K={K} p={[-0.48, 0.765, 0.12]} />}
    <Papers K={K} p={[0.38, 0.765, 0.1]} n={4 + Math.round(mess * 6)} mess={0.3 + mess} seed={seed} />
    {mess > 0.5 && <>
      {[0, 1, 2, 3].map((i) => <B key={i} K={K} p={[0.62, 0.8 + i * 0.05, -0.2]} s={[0.24, 0.05, 0.3]} m={mat(["#f4f2ec", "#e8e2d0", "#f4f2ec", "#ddd6c4"][i], 0.9)} r={[0, i * 0.1, 0]} />)}
    </>}
  </group>
);
export const Chair: React.FC<{ K: Kit; p: V3; r?: number; back?: number }> = ({ K, p, r = 0, back = 0 }) => (
  <group position={p} rotation-y={r}>
    <B K={K} p={[0, 0.48, 0]} s={[0.55, 0.1, 0.52]} m={mat("#1c1d21", 0.6)} g="rbox2" />
    <group position={[0, 0.55, -0.26]} rotation-x={-0.12 - back}>
      <B K={K} p={[0, 0.38, 0]} s={[0.55, 0.7, 0.08]} m={mat("#1c1d21", 0.6)} g="rbox2" />
    </group>
    <Cyl K={K} p={[0, 0.25, 0]} r={0.03} h={0.4} m={mat("#2a2b30", 0.3, 0.7)} />
    {[0, 1, 2, 3, 4].map((i) => <B key={i} K={K} p={[Math.cos(i * 1.256) * 0.2, 0.05, Math.sin(i * 1.256) * 0.2]} s={[0.4, 0.03, 0.04]} r={[0, -i * 1.256, 0]} m={mat("#2a2b30", 0.3, 0.7)} />)}
  </group>
);
export const Office: React.FC<{ K: Kit; desks?: boolean; sunset?: boolean; win?: number }> = ({ K, desks = true, win = 1 }) => {
  const city = texMat("cityday", 1024, 512, drawCity(false), { basic: true });
  const carpet = texMat("carpet", 256, 256, (x) => { x.fillStyle = "#6a6e78"; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { const v = 90 + Math.random() * 40; x.fillStyle = `rgb(${v},${v + 3},${v + 10})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } }, { rough: 0.95 }, 10, 10);
  return (
    <group>
      <mesh geometry={K.G.plane} material={carpet} rotation-x={-Math.PI / 2} position={[0, 0, 0]} scale={[30, 30, 1]} />
      <B K={K} p={[0, 3.2, 0]} s={[30, 0.05, 30]} m={mat("#e8e8ea", 0.9)} />
      {Array.from({ length: 30 }, (_, i) => <B key={i} K={K} p={[-6 + (i % 6) * 2.4, 3.16, -10 + Math.floor(i / 6) * 3]} s={[1.2, 0.02, 0.6]} m={basic("#ffffff")} />)}
      {/* janelas do fundo e da direita */}
      <mesh geometry={K.G.plane} material={city} position={[0, 1.7, -11]} scale={[30, 3.2 * win, 1]} />
      {Array.from({ length: 14 }, (_, i) => <B key={i} K={K} p={[-13 + i * 2, 1.7, -10.95]} s={[0.08, 3.2, 0.08]} m={mat("#2a2b30", 0.5)} />)}
      <mesh geometry={K.G.plane} material={city} position={[7, 1.7, -2]} rotation-y={-Math.PI / 2} scale={[20, 3.2, 1]} />
      {Array.from({ length: 10 }, (_, i) => <B key={`r${i}`} K={K} p={[6.95, 1.7, -11 + i * 2]} s={[0.08, 3.2, 0.08]} m={mat("#2a2b30", 0.5)} />)}
      {desks && Array.from({ length: 10 }, (_, i) => {
        const x = -4.2 + (i % 5) * 2.1, z = -3 - Math.floor(i / 5) * 2.6;
        return <group key={i}><Desk K={K} p={[x, 0, z]} r={Math.PI} mess={hash(i, 3)} seed={i + 4} /><Chair K={K} p={[x, 0, z - 0.6]} r={0} /></group>;
      })}
      {[-5.5, 5.2].map((x, i) => <Plant key={i} K={K} p={[x, 0, -6]} s={2.4} />)}
    </group>
  );
};

// ------------------------------------------------------------------ copa / máquina / jardim
const garden = (k: string, sunny = true) => texMat(`garden-${k}`, 512, 512, (x) => {
  const g = x.createLinearGradient(0, 0, 0, 512); g.addColorStop(0, sunny ? "#cfe6ff" : "#a8c0d8"); g.addColorStop(0.45, "#f4f0d0"); g.addColorStop(0.5, "#6a9a40"); g.addColorStop(1, "#3a6a28");
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(${40 + hash(i, 1) * 40},${100 + hash(i, 2) * 60},${30 + hash(i, 3) * 20},.9)`; x.beginPath(); x.arc(hash(i, 4) * 512, 160 + hash(i, 5) * 140, 30 + hash(i, 6) * 50, 0, Math.PI * 2); x.fill(); }
  const s = x.createRadialGradient(400, 120, 0, 400, 120, 260); s.addColorStop(0, "rgba(255,250,220,.9)"); s.addColorStop(1, "rgba(255,240,200,0)"); x.fillStyle = s; x.fillRect(0, 0, 512, 512);
}, { basic: true });
export const BreakRoom: React.FC<{ K: Kit }> = ({ K }) => {
  const tileF = texMat("tilefloor", 256, 256, (x) => { x.fillStyle = "#b8b6b2"; x.fillRect(0, 0, 256, 256); x.strokeStyle = "#8a8884"; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * 64); x.lineTo(256, i * 64); x.stroke(); x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke(); } }, { rough: 0.25, metal: 0.1 }, 8, 8);
  return (
    <group>
      <mesh geometry={K.G.plane} material={tileF} rotation-x={-Math.PI / 2} scale={[16, 16, 1]} />
      <B K={K} p={[0, 3.2, 0]} s={[16, 0.05, 16]} m={mat("#efeff0", 0.9)} />
      {Array.from({ length: 12 }, (_, i) => <B key={i} K={K} p={[-3 + (i % 4) * 2, 3.16, -6 + Math.floor(i / 4) * 2.5]} s={[1.0, 0.02, 0.5]} m={basic("#ffffff")} />)}
      {/* parede do fundo com porta de vidro para o jardim */}
      <mesh geometry={K.G.plane} material={garden("br")} position={[0, 1.5, -7.6]} scale={[10, 4, 1]} />
      {[-3.6, -1.2, 1.2, 3.6].map((x) => <B key={x} K={K} p={[x, 1.6, -7.5]} s={[0.12, 3.2, 0.12]} m={mat("#1a1b1f", 0.4, 0.4)} />)}
      <B K={K} p={[0, 3.0, -7.5]} s={[10, 0.4, 0.2]} m={wallMat("#d8d4cc")} />
      {[-6, 6].map((x) => <B key={x} K={K} p={[x, 1.6, -3]} s={[0.2, 3.2, 10]} m={wallMat("#d8d4cc")} />)}
      {/* máquina de salgadinhos na parede esquerda */}
      <VendingMachine K={K} p={[-5.5, 0, -3.2]} r={Math.PI / 2} />
      <B K={K} p={[-5.6, 1.0, -1.6]} s={[0.6, 2.0, 0.9]} m={mat("#2a2c31", 0.3, 0.4)} />
      {/* mesas redondas */}
      {[[-0.95, -2.45], [1.05, -2.65], [-1.6, -5.0], [1.8, -5.2]].map(([x, z], i) => <RoundTable key={i} K={K} p={[x, 0, z]} />)}
      <Plant K={K} p={[4.6, 0, -6.6]} s={2.2} /><Plant K={K} p={[-4.8, 0, -6.8]} s={2} />
    </group>
  );
};
export const RoundTable: React.FC<{ K: Kit; p: V3 }> = ({ K, p }) => (
  <group position={p}>
    <Cyl K={K} p={[0, 0.74, 0]} r={0.55} h={0.04} m={K.M.woodLight} />
    <Cyl K={K} p={[0, 0.37, 0]} r={0.04} h={0.72} m={mat("#2a2b30", 0.3, 0.6)} />
    <Cyl K={K} p={[0, 0.02, 0]} r={0.25} h={0.03} m={mat("#2a2b30", 0.3, 0.6)} />
    {[0.9, -0.9, 2.5].map((a, i) => (
      <group key={i} position={[Math.sin(a) * 0.75, 0, Math.cos(a) * 0.75]} rotation-y={a + Math.PI}>
        <B K={K} p={[0, 0.46, 0]} s={[0.42, 0.05, 0.42]} m={mat("#e8e4dc", 0.6)} g="rbox" />
        <B K={K} p={[0, 0.72, 0.2]} s={[0.42, 0.45, 0.05]} m={mat("#e8e4dc", 0.6)} g="rbox" />
        {[[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]].map(([x, z], j) => <B key={j} K={K} p={[x, 0.22, z]} s={[0.03, 0.44, 0.03]} m={K.M.woodLight} />)}
      </group>
    ))}
  </group>
);
const drawChips = (x: CanvasRenderingContext2D) => {
  x.fillStyle = "#0e0f12"; x.fillRect(0, 0, 512, 1024);
  const cols = ["#e8452a", "#f0b22a", "#2a7ad8", "#3aa848", "#7a3ac8", "#e8452a", "#f0b22a"];
  for (let r = 0; r < 7; r++) {
    x.fillStyle = "#3a3c42"; x.fillRect(0, 128 + r * 135, 512, 8);
    for (let c = 0; c < 5; c++) {
      const col = cols[(r + c * 2) % cols.length];
      const bx = 10 + c * 100, by = 20 + r * 135;
      x.fillStyle = col; x.beginPath(); x.moveTo(bx, by + 6); x.lineTo(bx + 86, by); x.lineTo(bx + 84, by + 104); x.lineTo(bx + 2, by + 108); x.closePath(); x.fill();
      x.fillStyle = "rgba(255,255,255,.85)"; x.font = "bold 20px sans-serif"; x.fillText("CRISP", bx + 12, by + 40);
      x.fillStyle = "#f6c64a"; x.beginPath(); x.ellipse(bx + 44, by + 72, 22, 14, 0, 0, Math.PI * 2); x.fill();
      x.fillStyle = "rgba(255,255,255,.25)"; x.fillRect(bx + 8, by + 6, 10, 96);
    }
  }
};
export const VendingMachine: React.FC<{ K: Kit; p: V3; r?: number }> = ({ K, p, r = 0 }) => {
  const front = texMat("chips", 512, 1024, drawChips, { basic: true, extra: { color: "#d8d8d8" } });
  return (
    <group position={p} rotation-y={r}>
      <B K={K} p={[0, 1.05, 0]} s={[1.2, 2.1, 0.8]} m={mat("#141518", 0.35, 0.3)} />
      <mesh geometry={K.G.plane} material={front} position={[-0.1, 1.15, 0.405]} scale={[0.9, 1.75, 1]} />
      <mesh geometry={K.G.plane} material={mat("#ffffff", 0.05, 0, { transparent: true, opacity: 0.12 }, "vglass")} position={[-0.1, 1.15, 0.41]} scale={[0.92, 1.78, 1]} />
      <B K={K} p={[0.48, 1.25, 0.41]} s={[0.16, 0.5, 0.02]} m={mat("#2a2c31", 0.4)} />
      <B K={K} p={[0.48, 1.42, 0.42]} s={[0.12, 0.08, 0.01]} m={basic("#7ad8ff")} />
    </group>
  );
};
export const Garden: React.FC<{ K: Kit }> = ({ K }) => {
  const sky = garden("park");
  return (
    <group>
      <mesh geometry={K.G.plane} material={sky} position={[0, 2.5, -9]} scale={[22, 9, 1]} />
      <mesh geometry={K.G.plane} material={mat("#c8b090", 0.9)} rotation-x={-Math.PI / 2} position={[0, 0, -2]} scale={[30, 20, 1]} />
      {Array.from({ length: 22 }, (_, i) => (
        <Ball key={i} K={K} p={[-6 + (i % 11) * 1.2, 0.5 + hash(i, 2) * 0.2, -3.5 - Math.floor(i / 11) * 2.8]} s={[0.75, 0.6 + hash(i, 1) * 0.3, 0.6]} m={mat(i % 3 ? "#3f7a2e" : "#4c8a34", 0.85)} lo />
      ))}
      {Array.from({ length: 30 }, (_, i) => <Ball key={`f${i}`} K={K} p={[-4 + hash(i, 3) * 8, 0.95 + hash(i, 4) * 0.25, -3.0 - hash(i, 5) * 0.6]} s={0.05} m={mat(["#e86aa0", "#f2f2f2", "#c86ae8", "#f2c230"][i % 4], 0.6)} lo />)}
      {/* copa de árvore em cima */}
      {Array.from({ length: 14 }, (_, i) => <Ball key={`t${i}`} K={K} p={[1.6 + (hash(i, 1) - 0.5) * 3, 3.2 + hash(i, 2) * 0.8, -1.5 + (hash(i, 3) - 0.5) * 2]} s={[0.7, 0.45, 0.6]} m={mat(i % 2 ? "#5a9a36" : "#78b042", 0.8)} lo />)}
    </group>
  );
};
export const Bench: React.FC<{ K: Kit; p: V3; r?: number }> = ({ K, p, r = 0 }) => (
  <group position={p} rotation-y={r}>
    {[0, 1, 2].map((i) => <B key={i} K={K} p={[0, 0.45, -0.12 + i * 0.14]} s={[1.6, 0.05, 0.11]} m={K.M.wood} />)}
    {[0, 1, 2].map((i) => <B key={`b${i}`} K={K} p={[0, 0.65 + i * 0.13, -0.25]} s={[1.6, 0.1, 0.04]} r={[-0.15, 0, 0]} m={K.M.wood} />)}
    {[-0.75, 0.75].map((x) => (
      <group key={x}>
        <B K={K} p={[x, 0.22, 0]} s={[0.06, 0.45, 0.5]} m={mat("#1a1b1f", 0.4, 0.6)} />
        <B K={K} p={[x, 0.65, 0.0]} s={[0.06, 0.06, 0.45]} m={mat("#1a1b1f", 0.4, 0.6)} />
        <B K={K} p={[x, 0.55, 0.2]} s={[0.05, 0.2, 0.05]} m={mat("#1a1b1f", 0.4, 0.6)} />
      </group>
    ))}
  </group>
);

// ------------------------------------------------------------------ corredor ao pôr do sol (entrada de casa)
export const SunsetHall: React.FC<{ K: Kit }> = ({ K }) => {
  const city = texMat("citysun", 1024, 512, drawCity(true), { basic: true });
  return (
    <group>
      <mesh geometry={K.G.plane} material={K.M.floorWood} rotation-x={-Math.PI / 2} position={[0, 0, -3]} scale={[3.2, 14, 1]} />
      {[-1.5, 1.5].map((x) => <B key={x} K={K} p={[x, 1.5, -3]} s={[0.1, 3, 14]} m={wallMat("#6a4a36")} />)}
      <B K={K} p={[0, 3.0, -3]} s={[3.2, 0.1, 14]} m={wallMat("#5a3e2c")} />
      <mesh geometry={K.G.plane} material={city} position={[0, 1.4, -9.5]} scale={[3, 2.8, 1]} />
      <B K={K} p={[0, 1.4, -9.45]} s={[0.08, 2.8, 0.06]} m={mat("#1a1b1f", 0.5)} />
      {[-1.44, 1.44].map((x, i) => [-2, -5].map((z) => <B key={`${x}${z}`} K={K} p={[x, 1.7, z]} s={[0.04, 0.55, 0.42]} m={mat("#2a1d14", 0.5)} />))}
      <B K={K} p={[0, 0.005, -1.4]} s={[1.4, 0.01, 0.8]} m={fabric("#4a3a30", "rug")} />
      <GlowS p={[0, 1.3, -9]} s={[4, 3]} color="#ffb060" op={0.6} k="sunh" />
    </group>
  );
};

// ------------------------------------------------------------------ sala com sofá
export const LivingRoom: React.FC<{ K: Kit; dusk?: number }> = ({ K, dusk = 0 }) => (
  <group>
    <B K={K} p={[0, 1.6, -1.4]} s={[7, 3.2, 0.1]} m={wallMat(dusk > 0.5 ? "#4a4a52" : "#3a3e4a")} />
    <mesh geometry={K.G.plane} material={K.M.floorWood} rotation-x={-Math.PI / 2} scale={[7, 6, 1]} />
    {/* sofá */}
    <B K={K} p={[0, 0.25, -0.75]} s={[2.6, 0.5, 1.0]} m={fabric("#3e4048", "sofa")} g="rbox2" />
    <B K={K} p={[-0.62, 0.55, -0.62]} s={[1.2, 0.22, 0.85]} m={fabric("#46484f", "sofa2")} g="rbox3" />
    <B K={K} p={[0.62, 0.55, -0.62]} s={[1.2, 0.22, 0.85]} m={fabric("#46484f", "sofa2")} g="rbox3" />
    <B K={K} p={[0, 0.85, -1.15]} s={[2.6, 0.75, 0.3]} m={fabric("#3e4048", "sofa")} g="rbox2" />
    <B K={K} p={[-1.38, 0.55, -0.75]} s={[0.3, 0.7, 1.0]} m={fabric("#3e4048", "sofa")} g="rbox2" />
    <B K={K} p={[1.38, 0.55, -0.75]} s={[0.3, 0.7, 1.0]} m={fabric("#3e4048", "sofa")} g="rbox2" />
    <B K={K} p={[0.0, 2.1, -1.34]} s={[1.0, 0.6, 0.04]} m={mat("#1a1b1f", 0.5)} />
    <B K={K} p={[0.0, 2.1, -1.32]} s={[0.92, 0.52, 0.01]} m={mat("#6a7a8a", 0.7)} />
  </group>
);

// ------------------------------------------------------------------ academia
export const Gym: React.FC<{ K: Kit }> = ({ K }) => {
  const rubber = texMat("rubber", 256, 256, (x) => { x.fillStyle = "#1c1d20"; x.fillRect(0, 0, 256, 256); for (let i = 0; i < 6000; i++) { const v = 20 + Math.random() * 30; x.fillStyle = `rgb(${v},${v},${v + 2})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } }, { rough: 0.9 }, 8, 8);
  return (
    <group>
      <mesh geometry={K.G.plane} material={rubber} rotation-x={-Math.PI / 2} scale={[24, 24, 1]} />
      <B K={K} p={[0, 3.6, -4]} s={[24, 0.05, 24]} m={mat("#2a2b2e", 0.9)} />
      {Array.from({ length: 18 }, (_, i) => <B key={i} K={K} p={[-4 + (i % 3) * 4, 3.56, -14 + Math.floor(i / 3) * 3]} s={[2.4, 0.03, 0.4]} m={basic("#ffffff")} />)}
      <B K={K} p={[0, 1.8, -12]} s={[24, 3.6, 0.1]} m={wallMat("#3a3c40")} />
      {/* racks e aparelhos */}
      {Array.from({ length: 8 }, (_, i) => {
        const x = -5 + (i % 4) * 3.2, z = -5 - Math.floor(i / 4) * 3.4;
        return (
          <group key={i} position={[x, 0, z]}>
            {[[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]].map(([a, b], j) => <B key={j} K={K} p={[a, 1.2, b]} s={[0.08, 2.4, 0.08]} m={mat("#18191c", 0.4, 0.6)} />)}
            <B K={K} p={[0, 2.4, 0]} s={[1.3, 0.08, 1.1]} m={mat("#18191c", 0.4, 0.6)} />
            <Cyl K={K} p={[0, 1.35, -0.5]} r={0.025} h={2.0} rot={[0, 0, Math.PI / 2]} m={mat("#b8bcc4", 0.3, 0.9)} />
            {[-0.9, 0.9].map((s) => <Cyl key={s} K={K} p={[s, 1.35, -0.5]} r={0.22} h={0.06} rot={[0, 0, Math.PI / 2]} m={mat("#141518", 0.5)} />)}
          </group>
        );
      })}
    </group>
  );
};
