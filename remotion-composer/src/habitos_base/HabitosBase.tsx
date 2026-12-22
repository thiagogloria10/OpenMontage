import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import { useKit, Kit, Bob, Stick, ST_GOLD, Pose, F, Face, mixF, blink, STAND, HANG, FEET, walk, V3, lerp, er, bell, clamp01, mat, basic, B, Ball, Cyl, hash } from "./kit";
import {
  Bedroom, Blanket, Phone, Mug, Book, Papers, Laptop, Keyboard, Plant, Bag, Bottle, SaladBox, Remote, Kitchen, Pan, Juice, Toast, Plate,
  Fridge, Desk, Chair, Office, BreakRoom, VendingMachine, Garden, Bench, SunsetHall, LivingRoom, Gym, GlowS, Beam, RoundTable, Mood,
} from "./sets";

// "A mesma pessoa": dois bonecos (dourado = hábitos que ajudam, cinza = hábitos que atrapalham) no mesmo dia,
// noite → manhã → trabalho → almoço → fim de tarde → noite. Legendas brancas, frase final, águia e cartão da Foco.
export const FPS = 30;
const D = "habitos_base";
const MONT = "MontHB";
const GOLD = "#e8b04b";
export const END_T = 57.95;
export const CARD_T = 61.5;
export const TOTAL = CARD_T + CARTAO_DUR;

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const fs = [
      new FontFace(MONT, `url(${staticFile(`${D}/montserrat-latin-800-normal.woff2`)})`, { weight: "800" }),
      new FontFace(MONT, `url(${staticFile(`${D}/montserrat-latin-700-normal.woff2`)})`, { weight: "700" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => setOk(true)).catch(() => setOk(true));
  }, [h]);
  useEffect(() => { if (ok) continueRender(h); }, [ok, h]);
  return ok;
};

// ------------------------------------------------------------------ poses prontas
const BED_HIP: V3 = [0, 0.66, -0.5];
const bedFeet: [V3, V3] = [[0.14, -0.06, 0.6], [-0.14, -0.06, 0.6]];
const seatFeet: [V3, V3] = [[0.14, -0.5, 0.32], [-0.14, -0.5, 0.32]];
const P = (face: Face, hands: [V3, V3], o: Partial<Pose> = {}): Pose => ({ face, hands, feet: FEET, ...o });

type Cam = { pos: V3; look: V3; fov: number };
type Shot = { a: number; b: number; far?: number; draw: (K: Kit, lt: number, d: number, t: number) => { cam: Cam; node: React.ReactNode; bg?: string } };
const cm = (pos: V3, look: V3, fov = 40): Cam => ({ pos, look, fov });
const camLerp = (a: Cam, b: Cam, k: number): Cam => ({ pos: [lerp(a.pos[0], b.pos[0], k), lerp(a.pos[1], b.pos[1], k), lerp(a.pos[2], b.pos[2], k)], look: [lerp(a.look[0], b.look[0], k), lerp(a.look[1], b.look[1], k), lerp(a.look[2], b.look[2], k)], fov: lerp(a.fov, b.fov, k) });

// ------------------------------------------------------------------ luzes
const LNight: React.FC<{ phone?: V3; k?: number }> = ({ phone, k = 1 }) => (
  <>
    <ambientLight intensity={0.35} color="#6a86d8" />
    <hemisphereLight args={["#4a64b8", "#0a0e20", 0.6]} />
    <directionalLight position={[-3, 3, 2]} intensity={0.7} color="#7d9cff" />
    {phone && <pointLight position={phone} intensity={2.6 * k} distance={2.2} decay={1.4} color="#a8ccff" />}
  </>
);
const LWarm: React.FC<{ lamp: V3; k?: number }> = ({ lamp, k = 1 }) => (
  <>
    <ambientLight intensity={0.25} color="#ffcf9a" />
    <hemisphereLight args={["#ffd8a8", "#2a1a10", 0.45]} />
    <pointLight position={lamp} intensity={5.5 * k} distance={6} decay={1.6} color="#ffb060" />
    <directionalLight position={[2, 3, 3]} intensity={0.55} color="#ffd8b0" />
  </>
);
const LSun: React.FC = () => (
  <>
    <ambientLight intensity={0.45} color="#fff0d8" />
    <hemisphereLight args={["#fff2dc", "#5a4030", 0.7]} />
    <directionalLight position={[-4, 4, 2]} intensity={2.4} color="#ffe2a8" />
    <directionalLight position={[3, 2, 4]} intensity={0.6} color="#dce8ff" />
  </>
);
const LDay: React.FC<{ k?: number }> = ({ k = 0.62 }) => (
  <>
    <ambientLight intensity={0.55 * k} color="#f4f6ff" />
    <hemisphereLight args={["#ffffff", "#6a6458", 0.8 * k]} />
    <directionalLight position={[4, 5, 3]} intensity={1.6 * k} color="#fff4e0" />
    <directionalLight position={[-3, 3, 4]} intensity={0.7 * k} color="#dfe8ff" />
  </>
);
const LSunset: React.FC = () => (
  <>
    <ambientLight intensity={0.35} color="#ffb070" />
    <hemisphereLight args={["#ffc890", "#3a2214", 0.6]} />
    <directionalLight position={[0, 2, -6]} intensity={2.2} color="#ffa040" />
    <directionalLight position={[2, 3, 4]} intensity={0.6} color="#ffd8b0" />
  </>
);
const LGym: React.FC = () => (
  <>
    <ambientLight intensity={0.4} color="#e8ecf4" />
    <hemisphereLight args={["#ffffff", "#202024", 0.6]} />
    <directionalLight position={[0, 6, 2]} intensity={1.6} color="#ffffff" />
    <directionalLight position={[-3, 2, 4]} intensity={0.6} color="#dfe8ff" />
  </>
);

// ------------------------------------------------------------------ cenas que se repetem
const HallHouse: React.FC<{ K: Kit; t: number; morning?: boolean }> = ({ K, t, morning }) => {
  const sx = 0.58;
  const W = mat("#4a3a30", 0.9);
  return (
    <group>
      <LNight />
      <ambientLight intensity={0.15} color="#ffd2a0" />
      {/* quarto esquerdo (cinza) */}
      <group position={[-1.12, 0, -1.1]} scale={sx}>
        <Bedroom K={K} mood={morning ? "dark" : "blue"} sideWall={false} wallW={2.7} art={false} window={false} />
        <Bob K={K} m={K.M.grey} pos={morning ? [0, 0.9, -0.15] : BED_HIP} rx={morning ? -1.3 : 0}
          p={P(morning ? F.sono : F.cansado, [[0.1, 0.36, 0.34], [-0.1, 0.36, 0.34]], { feet: bedFeet, lean: -0.12, hx: 0.25 })}
          hold={!morning ? (h) => <Phone K={K} p={[(h[0].x + h[1].x) / 2, (h[0].y + h[1].y) / 2 + 0.05, (h[0].z + h[1].z) / 2 + 0.02]} r={[-1.0, 0, 0]} s={1.1} /> : undefined} />
        <Blanket K={K} mood={morning ? "dark" : "blue"} h={morning ? 0.82 : 0.62} up={morning ? 1 : 0} />
        {!morning && <pointLight position={[0, 1.3, 0.1]} intensity={3.5} distance={1.6} decay={1.4} color="#a8ccff" />}
        {!morning && <GlowS p={[0, 1.08, -0.1]} s={0.9} color="#8fb8ff" op={0.6} k="phoneH" />}
      </group>
      {/* quarto direito (dourado) */}
      <group position={[1.12, 0, -1.1]} scale={sx}>
        <Bedroom K={K} mood={morning ? "sun" : "warm"} lamp={morning ? 0 : 1} sideWall={false} wallW={2.7} art={false} window={!!morning} />
        <Bob K={K} m={K.M.gold} pos={BED_HIP}
          p={morning ? P(F.riso, [[0.6, 0.78, 0.05], [-0.6, 0.76, 0.05]], { feet: bedFeet, lean: -0.05 }) : P(F.feliz, [[0.13, 0.3, 0.34], [-0.13, 0.3, 0.34]], { feet: bedFeet, lean: -0.1, hx: 0.2 })}
          hold={!morning ? (h) => <Book K={K} p={[(h[0].x + h[1].x) / 2, (h[0].y + h[1].y) / 2 + 0.04, (h[0].z + h[1].z) / 2]} r={[-0.9, 0, 0]} open={1} color="#3a6a8a" s={1.3} /> : undefined} />
        <Blanket K={K} mood={morning ? "sun" : "warm"} />
        {!morning ? <pointLight position={[1.3, 1.0, -1.0]} intensity={6} distance={3} decay={1.5} color="#ffb060" /> : <pointLight position={[-1.2, 1.8, -0.8]} intensity={7} distance={4} decay={1.3} color="#ffe0a0" />}
        {morning && <Beam K={K} p={[-0.6, 1.2, -0.6]} r={[0, 0.4, -0.7]} s={[0.9, 3, 1]} color="#ffe2a0" op={0.35} k="sunH" />}
      </group>
      {/* parede do corredor com as duas portas */}
      {[[-2.4, 0.5], [0, 0.5], [2.4, 0.5]].map(([x, w], i) => <B key={i} K={K} p={[x, 1.25, 0.0]} s={[i === 1 ? 0.5 : 1.4, 2.5, 0.12]} m={W} />)}
      <B K={K} p={[0, 2.7, 0.0]} s={[6.2, 0.6, 0.12]} m={W} />
      {[-1.12, 1.12].map((x) => (
        <group key={x}>
          <B K={K} p={[x - 0.7, 1.1, 0.07]} s={[0.07, 2.2, 0.05]} m={K.M.woodDark} />
          <B K={K} p={[x + 0.7, 1.1, 0.07]} s={[0.07, 2.2, 0.05]} m={K.M.woodDark} />
          <B K={K} p={[x, 2.2, 0.07]} s={[1.47, 0.07, 0.05]} m={K.M.woodDark} />
        </group>
      ))}
      <B K={K} p={[0, 1.2, -1.5]} s={[0.12, 2.4, 3.0]} m={W} />
      {/* corredor */}
      <mesh geometry={K.G.plane} material={K.M.floorWood} rotation-x={-Math.PI / 2} position={[0, 0.002, 3.5]} scale={[6, 7, 1]} />
      <B K={K} p={[0, 0.008, 2.8]} s={[1.3, 0.01, 0.9]} m={mat("#2a2622", 0.95)} />
      {[-2.6, 2.6].map((x) => <B key={x} K={K} p={[x, 1.3, 3]} s={[0.1, 2.6, 6]} m={W} />)}
      <Plant K={K} p={[-2.2, 0, 1.2]} s={1.3} /><Plant K={K} p={[2.2, 0, 1.2]} s={1.3} />
      <pointLight position={[1.1, 1.0, 0.5]} intensity={morning ? 3 : 2.5} distance={4} decay={1.5} color={morning ? "#ffe2a8" : "#ffb060"} />
      <pointLight position={[-1.1, 1.0, 0.5]} intensity={1.6} distance={3.5} decay={1.5} color="#6a8cff" />
    </group>
  );
};
const OfficeDay: React.FC<{ K: Kit; win?: number }> = ({ K, win }) => (<><LDay /><Office K={K} win={win} /></>);
// boneco sentado à mesa (mesa no ponto dx,dz; boneco atrás dela olhando para a câmera)
const SeatAtDesk: React.FC<{ K: Kit; dx: number; dz: number; m: THREE.Material; p: Pose; handsS?: [V3, V3]; hold?: (h: THREE.Vector3[]) => React.ReactNode; mess?: number; laptop?: boolean; mug?: boolean; seed?: number; monitor?: boolean; back?: number; extra?: React.ReactNode }> = ({ K, dx, dz, m, p, handsS, hold, mess = 0, laptop = true, mug = true, seed = 3, monitor, back = 0, extra }) => (
  <group>
    <Desk K={K} p={[dx, 0, dz]} mess={mess} laptop={laptop} mug={mug} seed={seed} monitor={monitor} />
    <Chair K={K} p={[dx, 0, dz - 0.66]} back={back} />
    <Bob K={K} m={m} pos={[dx, 0.66, dz - 0.62]} p={{ ...p, feet: seatFeet }} hold={hold} handsS={handsS} />
    {extra}
  </group>
);
const typing = (t: number, z = 0.36): [V3, V3] => [[0.2, 0.2 + Math.max(0, Math.sin(t * 18)) * 0.03, z], [-0.2, 0.2 + Math.max(0, Math.sin(t * 18 + 2)) * 0.03, z]];

// flexão: mãos no chão embaixo dos ombros (boneco deitado com rotation-x 1.45 em volta do quadril)
const plankHands = (y: number): [V3, V3] => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.45, 0, 0)).invert();
  const sh = new THREE.Vector3(0, 0.54, 0).applyEuler(new THREE.Euler(1.45, 0, 0));
  return [1, -1].map((k) => { const w = new THREE.Vector3(k * 0.17, -y + 0.07, sh.z); const l = w.applyQuaternion(q); return [l.x, l.y, l.z]; }) as [V3, V3];
};
// ------------------------------------------------------------------ planos (mesmos cortes do vídeo)
const SHOTS: Shot[] = [
  // 0 — casa à noite, os dois quartos
  { a: 0, b: 1.27, far: 1, draw: (K, lt) => ({ cam: camLerp(cm([0, 1.45, 6.2], [0, 1.0, -0.6], 46), cm([0, 1.42, 5.9], [0, 1.0, -0.6], 46), lt / 1.27), node: <HallHouse K={K} t={lt} />, bg: "#05070f" }) },
  // 1 — cinza na cama com o celular
  { a: 1.27, b: 4.63, draw: (K, lt) => {
    const drink = bell(lt, 1.0, 2.0, 0.3), reach = bell(lt, 2.4, 3.36, 0.3);
    const face = mixF(blink(F.cansado, lt, 1), F.exausto, er(lt, 2.4, 3.3));
    const hands: [V3, V3] = [[lerp(0.1, 0.22, drink), lerp(0.34, 0.62, drink), lerp(0.34, 0.33, drink)], [lerp(-0.1, -0.38, reach), lerp(0.34, 0.35, reach), lerp(0.34, 0.38, reach)]];
    return {
      cam: camLerp(cm([0.05, 1.5, 0.8], [0, 1.28, -0.5], 44), cm([0.05, 1.5, 0.65], [0, 1.3, -0.5], 44), lt / 3.36),
      node: <group>
        <LNight phone={[0, 1.15, -0.1]} />
        <Bedroom K={K} mood="blue" />
        <Bob K={K} m={K.M.grey} pos={BED_HIP} p={P(face, hands, { feet: bedFeet, lean: -0.1, hx: 0.22 })}
          hold={(h) => <>
            <Phone K={K} p={[lerp(0, -0.06, drink), 0.45 + (drink > 0.5 ? -0.05 : 0), 0.38]} r={[-0.9, 0, 0]} />
            {drink > 0.05 && <Cyl K={K} p={[h[0].x, h[0].y + 0.06, h[0].z + 0.04]} r={0.04} h={0.14} rot={[drink * 1.2, 0, 0]} m={mat("#3a8ad8", 0.3, 0.6)} />}
          </>} />
        <Blanket K={K} mood="blue" />
        <GlowS p={[0, 1.05, -0.05]} s={0.7} color="#8fb8ff" op={0.5} k="ph1" />
      </group>, bg: "#060a18",
    };
  } },
  // 2 — dourado lendo com chá e abajur
  { a: 4.63, b: 6.97, draw: (K, lt) => {
    const page = bell(lt, 1.3, 1.9, 0.2);
    return {
      cam: camLerp(cm([0.45, 1.5, 0.85], [0.1, 1.2, -0.5], 44), cm([0.4, 1.48, 0.7], [0.1, 1.2, -0.5], 44), lt / 2.34),
      node: <group>
        <LWarm lamp={[1.3, 1.05, -1.0]} />
        <Bedroom K={K} mood="warm" lamp={1} tea />
        <Bob K={K} m={K.M.gold} pos={BED_HIP} p={P(blink(F.feliz, lt, 2), [[0.16 + page * 0.08, 0.3 + page * 0.06, 0.36], [-0.14, 0.3, 0.36]], { feet: bedFeet, lean: -0.1, hx: 0.25, hy: -0.08 })}
          hold={() => <Book K={K} p={[0.0, 0.33, 0.42]} r={[-0.7, 0, 0]} open={1} color="#3a6a8a" s={1.4} />} />
        <Blanket K={K} mood="warm" />
        <GlowS p={[1.1, 0.85, -0.95]} s={0.25} color="#ffffff" op={0.25 + 0.1 * Math.sin(lt * 4)} k="steam" />
      </group>, bg: "#1a1008",
    };
  } },
  // 3 — dourado dormindo tranquilo
  { a: 6.97, b: 7.67, draw: (K, lt) => ({
    cam: camLerp(cm([0.9, 1.75, 1.0], [0, 0.95, -0.6], 44), cm([0.85, 1.7, 0.9], [0, 0.95, -0.6], 44), lt / 0.7),
    node: <group>
      <LNight />
      <Bedroom K={K} mood="dark" tea />
      <Bob K={K} m={K.M.gold} pos={[0, 0.92, -0.2]} rx={-1.25} handsS={[[0.14, 0.22, 0.06], [-0.14, 0.22, 0.06]]} p={P(F.sono, [[0.3, 0.2, 0.25], [-0.3, 0.2, 0.25]], { feet: bedFeet, hx: 0.35 })} />
      <Blanket K={K} mood="dark" h={0.72} up={1} z={0.3} />
      <Book K={K} p={[0.5, 1.12, 0.35]} r={[0, 0.4, 0]} color="#2a5a3a" />
    </group>, bg: "#05070f",
  }) },
  // 4 — cinza de manhã, rosto cansado
  { a: 7.67, b: 8.9, draw: (K, lt) => {
    const face = lt < 0.6 ? mixF(F.cansado, F.preocupado, er(lt, 0.1, 0.4)) : mixF(F.preocupado, { ...F.triste, eye: 0.03 }, er(lt, 0.7, 1.0));
    return {
      cam: camLerp(cm([0, 1.52, 0.45], [0, 1.46, -0.5], 40), cm([0, 1.5, 0.35], [0, 1.45, -0.5], 40), lt / 1.23),
      node: <group>
        <LNight phone={[0, 1.05, 0.0]} k={0.8} />
        <Bedroom K={K} mood="dawn" />
        <Bob K={K} m={K.M.grey} pos={BED_HIP} p={P(face, [[0.12, 0.3, 0.34], [-0.12, 0.3, 0.34]], { feet: bedFeet, lean: -0.08, hx: 0.05 })} />
        <Blanket K={K} mood="dawn" />
      </group>, bg: "#060a18",
    };
  } },
  // 5 — dourado acorda e se espreguiça no sol
  { a: 8.9, b: 10.2, draw: (K, lt) => {
    const up = er(lt, 0.05, 0.5);
    return {
      cam: camLerp(cm([0.25, 1.55, 1.3], [0, 1.3, -0.5], 46), cm([0.22, 1.55, 1.15], [0, 1.3, -0.5], 46), lt / 1.3),
      node: <group>
        <LSun />
        <Bedroom K={K} mood="sun" />
        <Bob K={K} m={K.M.gold} pos={BED_HIP} p={P(mixF(F.feliz, F.riso, up), [[lerp(0.3, 0.6, up), lerp(0.3, 0.78, up), lerp(0.3, 0.05, up)], [lerp(-0.3, -0.6, up), lerp(0.3, 0.76, up), lerp(0.3, 0.08, up)]], { feet: bedFeet, lean: -0.08 * up, side: Math.sin(lt * 3) * 0.05 })} />
        <Blanket K={K} mood="sun" />
        <Beam K={K} p={[-0.9, 1.4, -0.6]} r={[0, 0.5, -0.75]} s={[1.0, 3.4, 1]} color="#ffe2a0" op={0.4} k="sunbed" />
        <Beam K={K} p={[-0.5, 1.3, -0.4]} r={[0, 0.5, -0.75]} s={[0.5, 3.4, 1]} color="#ffe2a0" op={0.3} k="sunbed2" />
      </group>, bg: "#2a2014",
    };
  } },
  // 6 — casa de manhã
  { a: 10.2, b: 11.0, far: 1, draw: (K, lt) => ({ cam: camLerp(cm([0, 1.45, 6.0], [0, 1.0, -0.6], 46), cm([0, 1.43, 5.8], [0, 1.0, -0.6], 46), lt / 0.8), node: <HallHouse K={K} t={lt} morning />, bg: "#05070f" }) },
  // 7 — cozinha: frita o ovo e toma suco
  { a: 11.0, b: 13.2, draw: (K, lt) => {
    const drink = er(lt, 1.15, 1.45) * (1 - er(lt, 2.0, 2.2));
    const stir = Math.sin(lt * 7) * 0.04;
    return {
      cam: camLerp(cm([0.15, 1.55, 1.95], [0, 1.3, 0], 42), cm([0.12, 1.53, 1.8], [0, 1.3, 0], 42), lt / 2.2),
      node: <group>
        <LSun />
        <Kitchen K={K} />
        <Bob K={K} m={K.M.gold} pos={[0, STAND, 0.0]} p={P(drink > 0.5 ? { ...F.feliz, eye: 0.85 } : blink(F.feliz, lt, 3), [[lerp(0.32, 0.12, drink), lerp(0.4, 0.86, drink), lerp(0.42, 0.36, drink)], [-0.2 + stir, 0.42, 0.46]], { lean: 0.14, hx: drink * -0.25 })}
          hold={(h) => <>
            <B K={K} p={[h[1].x, h[1].y - 0.05, h[1].z + 0.08]} s={[0.02, 0.012, 0.2]} r={[0.5, 0, 0]} m={K.M.metal} />
            <Juice K={K} p={[h[0].x - 0.05, h[0].y - 0.06, h[0].z + 0.05]} r={[drink * 1.3, 0, 0]} level={0.8 - drink * 0.3} />
          </>} />
        <Pan K={K} p={[-0.32, 0.74, 0.55]} />
        <Toast K={K} p={[0.55, 0.725, 0.6]} />
        {drink < 0.05 && <Juice K={K} p={[0.32, 0.725, 0.45]} />}
      </group>, bg: "#3a2a1a",
    };
  } },
  // 8 — cinza abre a geladeira (de costas)
  { a: 13.2, b: 14.83, draw: (K, lt) => {
    const door = er(lt, 0.0, 0.8);
    return {
      cam: camLerp(cm([0.15, 1.35, 1.15], [0, 1.2, -1.2], 48), cm([0.12, 1.32, 1.0], [0, 1.2, -1.2], 48), lt / 1.63),
      node: <group>
        <ambientLight intensity={0.25} color="#8aa0d0" />
        <pointLight position={[0, 1.2, -0.9]} intensity={6} distance={4} decay={1.3} color="#e0ecff" />
        <Fridge K={K} door={door} />
        <Bob K={K} m={K.M.grey} pos={[0, STAND, -0.25]} yaw={Math.PI} p={P(F.cansado, [[-0.1, 0.5, 0.45], [lerp(-0.36, -0.55, door), lerp(0.2, 0.6, door), lerp(0.1, 0.55, door)]], { lean: 0.05, hy: 0.1 })} />
      </group>, bg: "#0a0e18",
    };
  } },
  // 9 — dourado toma café da manhã; cinza passa ao fundo
  { a: 14.83, b: 16.0, draw: (K, lt) => {
    const bite = bell(lt, 0.2, 0.75, 0.2);
    return {
      cam: cm([0.05, 1.25, 1.35], [0, 1.05, -0.2], 44),
      node: <group>
        <LSun />
        <B K={K} p={[0, 1.6, -2.4]} s={[6, 3.2, 0.1]} m={mat("#c8a882", 0.9)} />
        <B K={K} p={[0.95, 1.05, -2.33]} s={[0.9, 2.1, 0.04]} m={mat("#1a1612", 0.7)} />
        <B K={K} p={[-1.3, 1.0, -2.0]} s={[0.8, 2.0, 0.6]} m={mat("#c8ccd4", 0.3, 0.6)} />
        <mesh geometry={K.G.plane} material={K.M.floorWood} rotation-x={-Math.PI / 2} scale={[6, 6, 1]} />
        <Bob K={K} m={K.M.grey} pos={[0.95, STAND, -2.0]} p={P(F.cansado, HANG)} scale={1} />
        <B K={K} p={[0, 0.72, 0.15]} s={[1.6, 0.05, 0.9]} m={K.M.woodLight} />
        <B K={K} p={[0, 0.35, 0.15]} s={[0.08, 0.7, 0.08]} m={K.M.woodLight} />
        <Chair K={K} p={[0, 0, -0.62]} />
        <Bob K={K} m={K.M.gold} pos={[0, 0.6, -0.52]} p={P(bite > 0.5 ? F.sorriso : blink(F.feliz, lt, 1), [[0.3, 0.22, 0.5], [-0.16, 0.26 + bite * 0.36, lerp(0.5, 0.32, bite)]], { feet: seatFeet, lean: 0.1 })}
          hold={(h) => <B K={K} p={[h[1].x, h[1].y, h[1].z + 0.06]} s={[0.02, 0.012, 0.2]} r={[0.6 - bite, 0, 0]} m={K.M.metal} />} />
        <Plate K={K} p={[0, 0.745, 0.28]} />
        <Juice K={K} p={[-0.38, 0.745, 0.3]} />
      </group>, bg: "#2a2014",
    };
  } },
  // 10 — escritório aberto, os dois nas mesas
  { a: 16.0, b: 17.43, far: 1, draw: (K, lt) => ({
    cam: camLerp(cm([0, 2.0, 5.2], [0, 0.9, -1.2], 50), cm([0, 1.95, 5.0], [0, 0.9, -1.2], 50), lt / 1.43),
    node: <group>
      <OfficeDay K={K} />
      <SeatAtDesk K={K} dx={-1.05} dz={0.4} m={K.M.grey} p={P(F.cansado, typing(lt))} mess={1} seed={2} />
      <SeatAtDesk K={K} dx={1.05} dz={0.4} m={K.M.gold} p={P(F.feliz, typing(lt + 1))} seed={5} />
    </group>, bg: "#cfd8e4",
  }) },
  // 11 — cinza cansado no notebook, apoia a cabeça
  { a: 17.43, b: 19.4, draw: (K, lt) => {
    const rest = er(lt, 0.8, 1.3);
    return {
      cam: camLerp(cm([0.05, 1.5, 1.4], [0, 1.25, -0.4], 42), cm([0.05, 1.48, 1.25], [0, 1.25, -0.4], 42), lt / 1.97),
      node: <group>
        <OfficeDay K={K} />
        <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.grey} mess={1} seed={2} p={P(mixF(F.cansado, F.exausto, rest), [[lerp(0.2, 0.25, rest), lerp(0.22, 0.82, rest), lerp(0.4, 0.3, rest)], [-0.2, 0.22, 0.4]], { lean: 0.08, side: -0.1 * rest, hz: -0.12 * rest })} />
      </group>, bg: "#cfd8e4",
    };
  } },
  // 12 — dourado no telefone, tudo sob controle
  { a: 19.4, b: 22.4, draw: (K, lt) => {
    const talk = lt < 2.9 ? Math.abs(Math.sin(lt * 11)) * 0.45 * (lt > 0 && lt < 2.9 ? 1 : 0) : 0;
    return {
      cam: camLerp(cm([-0.05, 1.5, 1.4], [0, 1.28, -0.4], 42), cm([-0.05, 1.5, 1.25], [0, 1.28, -0.4], 42), lt / 3),
      node: <group>
        <OfficeDay K={K} />
        <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.gold} seed={5} handsS={[[0.15, 0.8, 0.06], [-0.2, 0.33, 0.36]]} p={P({ ...blink(F.sorriso, lt, 2), mouth: 0.15 + talk }, [[0.38, 0.85, 0.12], typing(lt)[1]], { hz: 0.12, hy: -0.15, poleA: [[1, -1, -0.2], [-0.6, -1, -0.6]] })}
          hold={(h) => <Phone K={K} p={[h[0].x + 0.03, h[0].y + 0.02, h[0].z + 0.02]} r={[0, -0.4, 0.2]} s={0.9} on={0} />} />
      </group>, bg: "#cfd8e4",
    };
  } },
  // 13 — cinza em pânico, papéis voando
  { a: 22.4, b: 23.63, draw: (K, lt) => {
    const sh = Math.sin(lt * 25) * 0.05;
    return {
      cam: camLerp(cm([0.0, 1.5, 1.3], [0, 1.28, -0.4], 44), cm([0.02, 1.5, 1.15], [0, 1.28, -0.4], 44), lt / 1.23),
      node: <group>
        <OfficeDay K={K} />
        <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.grey} mess={1.2} seed={7} p={P(F.panico, [[0.38 + sh, 0.55, 0.3], [-0.4, 0.6 - sh, 0.28]], { hz: sh })} />
        {Array.from({ length: 6 }, (_, i) => (
          <B key={i} K={K} p={[(hash(i, 1) - 0.5) * 1.4, 1.2 + ((lt * (0.4 + hash(i, 2) * 0.6) + hash(i, 3)) % 1) * 1.0, (hash(i, 4) - 0.3) * 0.8]} s={[0.21, 0.003, 0.29]} r={[lt * 3 + i, lt * 2, i]} m={K.M.paper} />
        ))}
      </group>, bg: "#cfd8e4",
    };
  } },
  // 14 — mão dourada escrevendo na prancheta, depois o rosto calmo
  { a: 23.63, b: 24.97, draw: (K, lt) => {
    const up = er(lt, 0.75, 1.1);
    const wr = Math.sin(lt * 14) * 0.03;
    const clip = (
      <group position={[0.05, 0.765, 0.05]} rotation-y={0.2}>
        <B K={K} p={[0, 0.01, 0]} s={[0.3, 0.02, 0.4]} m={K.M.woodDark} g="rbox" />
        <B K={K} p={[0, 0.022, 0.01]} s={[0.26, 0.004, 0.34]} m={K.M.paper} />
        {Array.from({ length: 7 }, (_, i) => <B key={i} K={K} p={[0.02, 0.026, -0.12 + i * 0.045]} s={[0.16, 0.002, 0.006]} m={mat("#9a9ca4", 0.8)} />)}
        {Array.from({ length: 4 }, (_, i) => <B key={`c${i}`} K={K} p={[-0.1, 0.027, -0.12 + i * 0.045]} s={[0.025, 0.002, 0.008]} r={[0, 0.7, 0]} m={mat("#d03a2a", 0.6)} />)}
        <B K={K} p={[0, 0.03, -0.18]} s={[0.1, 0.02, 0.03]} m={K.M.metal} />
      </group>
    );
    return {
      cam: camLerp(cm([0.25, 1.15, 0.65], [0.05, 0.77, 0.0], 40), cm([0.1, 1.45, 1.2], [0, 1.3, -0.3], 42), up),
      node: <group>
        <OfficeDay K={K} />
        <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.gold} laptop={false} seed={9} p={P(F.foco, [[0.1 + wr, 0.24, 0.42], [-0.25, 0.2, 0.42]], { lean: 0.12, hx: 0.25 * (1 - up) })}
          hold={(h) => <group>
            <B K={K} p={[h[0].x - 0.02, h[0].y - 0.04, h[0].z + 0.08]} s={[0.014, 0.014, 0.22]} r={[0.9, 0.3, 0]} m={mat("#1a1b1f", 0.3, 0.5)} />
          </group>}
          extra={<group position={[0, 0, 0.3]}>{clip}</group>} />
      </group>, bg: "#cfd8e4",
    };
  } },
  // 15 — cinza derruba o café e grita
  { a: 24.97, b: 26.63, draw: (K, lt) => {
    const tip = er(lt, 0.1, 0.4), yell = er(lt, 0.9, 1.1);
    const sp = er(lt, 0.3, 1.0);
    return {
      cam: camLerp(cm([0.0, 1.42, 1.35], [0, 1.15, -0.3], 44), cm([0.0, 1.45, 1.2], [0, 1.2, -0.3], 44), lt / 1.66),
      node: <group>
        <OfficeDay K={K} />
        <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.grey} mess={1} mug={false} seed={11}
          p={P(yell > 0.5 ? F.raiva : mixF(F.cansado, F.panico, tip), yell > 0.5 ? [[0.62, 0.78, 0.2], [-0.62, 0.78, 0.2]] : [[0.2, 0.22, 0.42], [-0.3, 0.24, 0.45]], { lean: -0.05 * yell })} />
        <group position={[-0.32, 0.765, 0.52]} rotation={[0, 0, tip * 1.45]}>
          <Mug K={K} p={[0, 0, 0]} coffee={tip < 0.5} />
        </group>
        <mesh position={[-0.12, 0.768, 0.52]} rotation-x={-Math.PI / 2} scale={[0.05 + sp * 0.3, 0.04 + sp * 0.18, 1]} material={mat("#3a1e0c", 0.15)}><circleGeometry args={[1, 28]} /></mesh>
        {sp > 0.4 && <B K={K} p={[0.1, 0.7, 0.68]} s={[0.02, 0.1 * sp, 0.02]} m={mat("#3a1e0c", 0.15)} />}
      </group>, bg: "#cfd8e4",
    };
  } },
  // 16 — dourado caminha calmo pelo escritório; cinza grita ao fundo
  { a: 26.63, b: 28.23, far: 1, draw: (K, lt) => {
    const w = walk(lt * 1.6);
    const z = lerp(-1.6, 0.6, lt / 1.6);
    return {
      cam: camLerp(cm([0.1, 1.2, 3.2], [0, 1.0, -1.0], 44), cm([0.1, 1.2, 3.0], [0, 1.0, -0.8], 44), lt / 1.6),
      node: <group>
        <OfficeDay K={K} />
        <SeatAtDesk K={K} dx={-1.0} dz={-2.2} m={K.M.grey} mess={1} seed={13} p={P(F.raiva, [[0.62, 0.78 + Math.sin(lt * 10) * 0.05, 0.2], [-0.62, 0.78, 0.2]])} />
        <Bob K={K} m={K.M.gold} pos={[0.25, STAND + w.bob, z]} p={P(blink(F.feliz, lt, 4), w.hands, { feet: w.feet, side: w.sway })} shadow />
      </group>, bg: "#cfd8e4",
    };
  } },
  // 17 — cinza triste, cobre o rosto
  { a: 28.23, b: 29.9, draw: (K, lt) => {
    const cover = er(lt, 0.7, 1.05);
    return {
      cam: camLerp(cm([0.0, 1.45, 1.3], [0, 1.25, -0.4], 42), cm([0.0, 1.45, 1.15], [0, 1.25, -0.4], 42), lt / 1.67),
      node: <group>
        <OfficeDay K={K} />
        <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.grey} mess={1} mug={false} seed={11} handsS={[[lerp(0.2, 0.06, cover), lerp(0.35, 0.82, cover), lerp(0.4, 0.2, cover)], [lerp(-0.2, -0.06, cover), lerp(0.35, 0.82, cover), lerp(0.4, 0.2, cover)]]} p={P(F.triste, [[lerp(0.22, 0.16, cover), lerp(0.22, 0.86, cover), lerp(0.42, 0.62, cover)], [lerp(-0.22, -0.16, cover), lerp(0.22, 0.86, cover), lerp(0.42, 0.62, cover)]], { lean: 0.1 * cover, hx: 0.15 * cover, arm: lerp(1, 1.75, cover), poleA: [[1, -1, 0], [-1, -1, 0]] })} />
        <group position={[-0.3, 0.765, 0.5]} rotation-z={1.45}><Mug K={K} p={[0, 0, 0]} coffee={false} /></group>
        <mesh position={[-0.1, 0.768, 0.5]} rotation-x={-Math.PI / 2} scale={[0.35, 0.22, 1]} material={mat("#3a1e0c", 0.15)}><circleGeometry args={[1, 28]} /></mesh>
      </group>, bg: "#cfd8e4",
    };
  } },
  // 18 — dourado relaxa na cadeira, mãos atrás da cabeça
  { a: 29.9, b: 31.07, draw: (K, lt) => ({
    cam: camLerp(cm([0.1, 1.42, 1.45], [0, 1.25, -0.4], 42), cm([0.1, 1.42, 1.3], [0, 1.25, -0.4], 42), lt / 1.17),
    node: <group>
      <OfficeDay K={K} />
      <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.gold} laptop={false} seed={9} back={0.15} handsS={[[0.07, 0.86, -0.1], [-0.07, 0.86, -0.1]]}
        p={P(lt < 0.6 ? F.sorriso : F.feliz, [[0.22, 1.0, -0.3], [-0.22, 1.0, -0.3]], { lean: -0.18, hx: -0.12, arm: 1.7, poleA: [[1, 0.6, 0.4], [-1, 0.6, 0.4]] })}
        extra={<Laptop K={K} p={[0.2, 0.765, 0.45]} open={0} r={[0, 0.2, 0]} />} />
    </group>, bg: "#cfd8e4",
  }) },
  // 19 — copa: cinza com salgadinho, dourado com salada
  { a: 31.07, b: 33.0, far: 1, draw: (K, lt) => ({
    cam: camLerp(cm([0, 1.55, 4.6], [0, 0.95, -3.0], 50), cm([0, 1.52, 4.3], [0, 0.95, -3.0], 50), lt / 1.93),
    node: <group>
      <LDay /><pointLight position={[0, 2, -6]} intensity={4} distance={10} decay={1.2} color="#fff2d0" />
      <BreakRoom K={K} />
      <Bob K={K} m={K.M.grey} pos={[-0.95, 0.62, -3.1]} p={P(F.bravo, [[0.15, 0.4 + Math.sin(lt * 6) * 0.05, 0.4], [-0.2, 0.25, 0.42]], { feet: seatFeet, lean: 0.1 })}
        hold={(h) => <B K={K} p={[h[0].x, h[0].y + 0.05, h[0].z + 0.05]} s={[0.2, 0.28, 0.05]} m={mat("#e8452a", 0.4)} g="rbox" />} />
      <Bob K={K} m={K.M.gold} pos={[1.05, 0.62, -3.3]} p={P(F.feliz, [[0.2, 0.25, 0.42], [-0.2, 0.25, 0.42]], { feet: seatFeet, lean: 0.1 })} />
      <SaladBox K={K} p={[1.05, 0.76, -2.75]} open />
    </group>, bg: "#dfe6ee",
  }) },
  // 20 — cinza na máquina de salgadinhos (de costas)
  { a: 33.0, b: 34.57, draw: (K, lt) => {
    const reach = er(lt, 0.3, 0.9);
    return {
      cam: camLerp(cm([0.55, 1.4, 1.2], [-0.1, 1.2, -0.8], 46), cm([0.5, 1.38, 1.05], [-0.1, 1.2, -0.8], 46), lt / 1.57),
      node: <group>
        <LDay k={0.8} />
        <pointLight position={[0, 1.4, 0]} intensity={2} distance={3} decay={1.5} color="#ffffff" />
        <B K={K} p={[0, 1.6, -1.5]} s={[6, 3.2, 0.1]} m={mat("#d8d4cc", 0.9)} />
        <mesh geometry={K.G.plane} material={mat("#b8b6b2", 0.3)} rotation-x={-Math.PI / 2} scale={[6, 6, 1]} />
        <VendingMachine K={K} p={[-0.2, 0, -1.05]} />
        <Bob K={K} m={K.M.grey} pos={[0.35, STAND, 0.05]} yaw={Math.PI - 0.15} p={P(F.cansado, [[lerp(-0.2, -0.4, reach), lerp(0.2, 0.75, reach), lerp(0.2, 0.62, reach)], [0.32, 0.12, 0.05]], { hy: 0.1 })} />
      </group>, bg: "#dfe6ee",
    };
  } },
  // 21 — dourado sai para o jardim com a marmita
  { a: 34.57, b: 36.1, far: 1, draw: (K, lt) => {
    const w = walk(lt * 1.5, 0.8);
    return {
      cam: camLerp(cm([0, 1.55, 2.6], [0, 1.3, -1.0], 44), cm([0, 1.53, 2.4], [0, 1.3, -0.8], 44), lt / 1.53),
      node: <group>
        <LSun />
        <Garden K={K} />
        <mesh geometry={K.G.plane} material={mat("#8a8884", 0.3, 0.1)} rotation-x={-Math.PI / 2} position={[0, 0.003, 1.4]} scale={[6, 3, 1]} />
        {[-0.95, 0.95].map((x) => <B key={x} K={K} p={[x, 1.4, 0.6]} s={[0.08, 2.8, 0.08]} m={mat("#1a1b1f", 0.4, 0.4)} />)}
        <B K={K} p={[0, 2.8, 0.6]} s={[2.0, 0.08, 0.08]} m={mat("#1a1b1f", 0.4, 0.4)} />
        <Bob K={K} m={K.M.gold} pos={[0, STAND + w.bob, lerp(-0.4, 0.9, lt / 1.53)]} p={P(blink(F.feliz, lt, 2), [[0.2, 0.32, 0.36], [-0.2, 0.32, 0.36]], { feet: w.feet, side: w.sway * 0.5 })} shadow
          hold={(h) => <SaladBox K={K} p={[0, h[0].y - 0.02, h[0].z + 0.04]} />} />
      </group>, bg: "#cfe6ff",
    };
  } },
  // 22 — cinza come hambúrguer na mesa, bravo
  { a: 36.1, b: 37.83, draw: (K, lt) => {
    const bite = bell(lt, 0.2, 1.4, 0.3);
    return {
      cam: camLerp(cm([0.05, 1.42, 1.3], [0, 1.2, -0.4], 42), cm([0.05, 1.42, 1.15], [0, 1.2, -0.4], 42), lt / 1.73),
      node: <group>
        <OfficeDay K={K} />
        <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.grey} laptop={false} mug={false} mess={1.3} seed={15}
          p={P(mixF(F.bravo, { ...F.bravo, mouth: 0.5 }, bite), [[0.12, lerp(0.55, 0.7, bite), lerp(0.48, 0.42, bite)], [-0.12, lerp(0.55, 0.7, bite), lerp(0.48, 0.42, bite)]], { lean: 0.1 })}
          hold={(h) => <group position={[0, (h[0].y + h[1].y) / 2 + 0.02, (h[0].z + h[1].z) / 2 + 0.07]}>
            <Cyl K={K} p={[0, 0.06, 0]} r={0.12} h={0.05} m={mat("#d8963a", 0.6)} />
            <Cyl K={K} p={[0, 0.025, 0]} r={0.125} h={0.03} m={mat("#4a2414", 0.7)} />
            <Cyl K={K} p={[0, 0.005, 0]} r={0.13} h={0.012} m={mat("#5aa83a", 0.6)} />
            <Cyl K={K} p={[0, -0.02, 0]} r={0.12} h={0.04} m={mat("#d8963a", 0.6)} />
          </group>}
          extra={<group><Keyboard K={K} p={[0, 0.765, 0.55]} />{Array.from({ length: 8 }, (_, i) => <Ball key={i} K={K} p={[(hash(i, 1) - 0.5) * 0.6, 0.775, 0.45 + hash(i, 2) * 0.3]} s={0.012} m={mat("#d89a3a", 0.7)} lo />)}</group>} />
      </group>, bg: "#cfd8e4",
    };
  } },
  // 23 — dourado no banco do jardim comendo salada
  { a: 37.83, b: 39.83, draw: (K, lt) => {
    const bite = bell(lt, 0.15, 0.9, 0.25);
    return {
      cam: camLerp(cm([0.35, 1.3, 1.6], [0, 1.0, -0.2], 42), cm([0.3, 1.28, 1.45], [0, 1.0, -0.2], 42), lt / 2),
      node: <group>
        <LSun /><pointLight position={[1.5, 2.5, -2]} intensity={5} distance={8} decay={1.2} color="#fff0c0" />
        <Garden K={K} />
        <Bench K={K} p={[0, 0, -0.35]} />
        <Bob K={K} m={K.M.gold} pos={[0, 0.82, -0.4]} handsS={[[0.16, 0.36, 0.36], [-0.12, lerp(0.38, 0.74, bite), lerp(0.4, 0.22, bite)]]} p={P(bite > 0.4 ? { ...F.feliz, mouth: 0.3 } : blink(F.feliz, lt, 1), [[0.2, 0.18, 0.42], [-0.15, lerp(0.25, 0.82, bite), lerp(0.42, 0.36, bite)]], { feet: [[0.14, -0.6, 0.3], [-0.14, -0.6, 0.3]], lean: -0.05 })}
          hold={(h) => <>
            <SaladBox K={K} p={[h[0].x - 0.12, h[0].y - 0.06, h[0].z + 0.02]} open />
            <B K={K} p={[h[1].x, h[1].y, h[1].z + 0.05]} s={[0.015, 0.012, 0.18]} r={[0.6 - bite * 1.2, 0, 0]} m={K.M.metal} />
          </>} />
      </group>, bg: "#cfe6ff",
    };
  } },
  // 24 — cinza cansado com a mão na barriga
  { a: 39.83, b: 41.13, draw: (K, lt) => ({
    cam: camLerp(cm([0.2, 1.42, 1.3], [0, 1.2, -0.4], 42), cm([0.18, 1.42, 1.15], [0, 1.2, -0.4], 42), lt / 1.3),
    node: <group>
      <OfficeDay K={K} />
      <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.grey} laptop={false} mug={false} mess={1} seed={17} monitor
        p={P({ ...F.exausto, mouth: 0.3 }, [[0.1, 0.18, 0.28], [-0.24, 0.24, 0.4]], { lean: -0.12, side: 0.05, hx: -0.05 })}
        extra={<Keyboard K={K} p={[-0.05, 0.765, 0.55]} />} />
    </group>, bg: "#cfd8e4",
  }) },
  // 25 — dourado digitando focado
  { a: 41.13, b: 42.63, draw: (K, lt) => ({
    cam: camLerp(cm([0.3, 1.38, 1.25], [0, 1.15, -0.3], 42), cm([0.28, 1.36, 1.1], [0, 1.15, -0.3], 42), lt / 1.5),
    node: <group>
      <OfficeDay K={K} />
      <SeatAtDesk K={K} dx={0} dz={0.3} m={K.M.gold} laptop={false} seed={19} monitor
        p={P(blink(F.foco, lt, 3), typing(lt, 0.44), { lean: 0.12, hx: 0.12 })}
        extra={<><Keyboard K={K} p={[0, 0.765, 0.5]} /><Ball K={K} p={[0.38, 0.78, 0.5]} s={[0.035, 0.02, 0.055]} m={mat("#141518", 0.4)} /></>} />
    </group>, bg: "#cfd8e4",
  }) },
  // 26 — corredor ao pôr do sol, os dois voltando com as bolsas
  { a: 42.63, b: 43.87, far: 1, draw: (K, lt) => {
    const wg = walk(lt * 1.4, 0.9), wc = walk(lt * 1.1 + 0.3, 0.5);
    return {
      cam: camLerp(cm([0, 1.35, 2.8], [0, 1.0, -3.0], 46), cm([0, 1.35, 2.6], [0, 1.0, -3.0], 46), lt / 1.24),
      node: <group>
        <LSunset />
        <SunsetHall K={K} />
        <Bob K={K} m={K.M.grey} pos={[-0.45, STAND + wc.bob, lerp(-3.0, -2.6, lt / 1.24)]} p={P(F.cansado, [[0.34, 0.05, 0.05], wc.hands[1]], { feet: wc.feet, lean: 0.1, hx: 0.2 })} shadow
          hold={(h) => <Bag K={K} p={[h[0].x + 0.05, h[0].y - 0.42, h[0].z]} s={0.8} r={[0, Math.PI / 2, 0]} />} />
        <Bob K={K} m={K.M.gold} pos={[0.45, STAND + wg.bob, lerp(-2.7, -2.1, lt / 1.24)]} p={P(F.feliz, [wg.hands[0], [-0.34, 0.05, 0.05]], { feet: wg.feet })} shadow
          hold={(h) => <Bag K={K} p={[h[1].x - 0.05, h[1].y - 0.42, h[1].z]} s={0.8} r={[0, Math.PI / 2, 0]} />} />
      </group>, bg: "#3a2414",
    };
  } },
  // 27 — cinza parado na entrada, exausto
  { a: 43.87, b: 45.6, draw: (K, lt) => ({
    cam: camLerp(cm([0, 1.6, 1.3], [0, 1.35, -0.6], 44), cm([0, 1.6, 1.15], [0, 1.35, -0.6], 44), lt / 1.73),
    node: <group>
      <LSunset />
      <SunsetHall K={K} />
      <Bob K={K} m={K.M.grey} pos={[0, STAND, -0.4]} p={P(blink(F.cansado, lt, 2), [[0.36, 0.05, 0.05], [-0.33, 0.1, 0.05]], { lean: 0.05, hx: 0.12 })} shadow
        hold={(h) => <Bag K={K} p={[h[0].x + 0.05, h[0].y - 0.42, h[0].z]} s={0.8} r={[0, Math.PI / 2, 0]} />} />
    </group>, bg: "#3a2414",
  }) },
  // 28 — dourado arruma a bolsa da academia (toalha e garrafa)
  { a: 45.6, b: 46.93, draw: (K, lt) => {
    const put = er(lt, 0.3, 0.9);
    return {
      cam: camLerp(cm([0.2, 1.6, 1.55], [0, 1.38, -0.4], 44), cm([0.18, 1.6, 1.4], [0, 1.38, -0.4], 44), lt / 1.33),
      node: <group>
        <LWarm lamp={[-1.0, 1.6, 0.5]} k={0.7} /><LSunset />
        <B K={K} p={[0, 1.6, -1.2]} s={[6, 3.2, 0.1]} m={mat("#b89070", 0.9)} />
        <mesh geometry={K.G.plane} material={K.M.floorWood} rotation-x={-Math.PI / 2} scale={[6, 6, 1]} />
        <B K={K} p={[-0.85, 0.45, -0.8]} s={[0.8, 0.9, 0.5]} m={K.M.wood} g="rbox" />
        <B K={K} p={[-0.85, 0.62, -0.45 + put * 0.0]} s={[0.7, 0.25, 0.45]} m={K.M.woodDark} g="rbox" />
        <Bottle K={K} p={[-1.05, 0.9, -0.8]} s={1.3} />
        <Bob K={K} m={K.M.gold} pos={[0, STAND, -0.35]} p={P(blink(F.feliz, lt, 1), [[lerp(-0.1, 0.25, put), lerp(0.5, 0.25, put), lerp(0.4, 0.5, put)], [lerp(-0.25, 0.0, put), lerp(0.5, 0.25, put), lerp(0.4, 0.5, put)]], { lean: 0.15 * put, hy: 0.15 })}
          hold={(h) => <B K={K} p={[(h[0].x + h[1].x) / 2, (h[0].y + h[1].y) / 2, (h[0].z + h[1].z) / 2 + 0.06]} s={[0.36, 0.12, 0.22]} m={mat("#f4f2ec", 0.95)} g="rbox2" />} />
        <Bag K={K} p={[0.5, 0, 0.15]} r={[0, 0.3, 0]} s={0.8} />
      </group>, bg: "#3a2414",
    };
  } },
  // 29 — cinza largado no sofá com o controle
  { a: 46.93, b: 48.9, draw: (K, lt) => ({
    cam: camLerp(cm([0.3, 1.3, 1.4], [0, 0.9, -0.6], 44), cm([0.28, 1.28, 1.25], [0, 0.9, -0.6], 44), lt / 1.97),
    node: <group>
      <ambientLight intensity={0.3} color="#8aa0d8" /><hemisphereLight args={["#7a90c8", "#1a1c24", 0.5]} />
      <pointLight position={[0.2, 1.1, 1.0]} intensity={4} distance={4} decay={1.4} color="#9cc0ff" />
      <LivingRoom K={K} />
      <Bob K={K} m={K.M.grey} pos={[0, 0.78, -0.62]} hip={0.72} feetS={[[0.13, -0.68, 0.5], [-0.13, -0.68, 0.47]]} handsS={[[0.16, 0.3, 0.34], [-0.33, 0.18, 0.05]]} p={P(blink({ ...F.cansado, smile: -0.5 }, lt, 2), [[0.25, 0.1, 0.38], [-0.35, 0.05, 0.1]], { feet: [[0.14, -0.5, 0.55], [-0.14, -0.5, 0.55]], lean: -0.38, side: 0.1, hz: 0.1 })}
        hold={(h) => <Remote K={K} p={[h[0].x, h[0].y + 0.04, h[0].z + 0.06]} r={[0, 0.3, 0]} />} />
      <Remote K={K} p={[-0.45, 0.67, -0.3]} r={[0, 0.6, 0]} />
    </group>, bg: "#121420",
  }) },
  // 30 — tênis: dourado amarra o cadarço
  { a: 48.9, b: 51.4, far: 2.4, draw: (K, lt) => {
    const pull = Math.sin(lt * 5) * 0.04;
    return {
      cam: camLerp(cm([0.5, 0.42, 0.95], [0.02, 0.3, 0.02], 40), cm([0.46, 0.41, 0.88], [0.02, 0.3, 0.02], 40), lt / 2.5),
      node: <group>
        <LGym />
        <mesh geometry={K.G.plane} material={mat("#232428", 0.9)} rotation-x={-Math.PI / 2} scale={[8, 8, 1]} />
        <B K={K} p={[0, 1.5, -2.5]} s={[8, 3, 0.1]} m={mat("#2a2b2e", 0.9)} />
        <B K={K} p={[0, 0.22, -0.35]} s={[1.4, 0.06, 0.36]} m={mat("#1c1d21", 0.6)} g="rbox2" />
        {[-0.55, 0.55].map((x) => <B key={x} K={K} p={[x, 0.1, -0.35]} s={[0.06, 0.2, 0.3]} m={mat("#2a2b30", 0.3, 0.7)} />)}
        <Bob K={K} m={K.M.gold} pos={[0, 0.62, -0.32]} shoes hip={0.3} feetS={[[0.12, -0.265, 0.38], [-0.14, -0.265, 0.2]]} handsS={[[0.16 + pull, -0.12, 0.5], [0.06 - pull, -0.1, 0.46]]}
          p={P(F.foco, [[0, 0, 0], [0, 0, 0]], { lean: 0.95, hx: -0.3, feet: [[0.15, -0.6, 0.22], [-0.15, -0.6, 0.1]] })} />
        <mesh position={[0.11, 0.075, 0.12]} rotation-x={-0.4} material={mat("#f4f4f4", 0.8)}><torusGeometry args={[0.03, 0.006, 6, 16]} /></mesh>
      </group>, bg: "#141518",
    };
  } },
  // 31 — cinza deitado no sofá de perto
  { a: 51.4, b: 53.23, draw: (K, lt) => ({
    cam: camLerp(cm([-0.2, 1.2, 0.85], [-0.4, 1.0, -0.6], 40), cm([-0.2, 1.18, 0.75], [-0.4, 1.0, -0.6], 40), lt / 1.83),
    node: <group>
      <ambientLight intensity={0.3} color="#8aa0d8" /><hemisphereLight args={["#7a90c8", "#1a1c24", 0.5]} />
      <pointLight position={[0.2, 1.1, 0.8]} intensity={4} distance={4} decay={1.4} color="#9cc0ff" />
      <LivingRoom K={K} />
      <group position={[0.55, 0.98, -0.62]} rotation-z={Math.PI / 2 - 0.15}>
        <Bob K={K} m={K.M.grey} pos={[0, 0, 0]} p={P(blink({ ...F.triste, eye: 0.6 }, lt, 3), [[0.05, 0.25, 0.42], [-0.3, 0.1, 0.3]], { feet: [[0.14, -0.35, 0.05], [-0.14, -0.33, -0.05]], hz: -0.9, hy: 0.15 })}
          hold={(h) => <Remote K={K} p={[h[0].x, h[0].y, h[0].z + 0.06]} r={[Math.PI / 2, 0, 0.3]} />} />
      </group>
    </group>, bg: "#121420",
  }) },
  // 32 — dourado chega na academia com bolsa e garrafa
  { a: 53.23, b: 54.93, far: 1, draw: (K, lt) => {
    const w = walk(lt * 1.4, 0.8);
    return {
      cam: camLerp(cm([0, 1.5, 2.2], [0, 1.2, -1.0], 44), cm([0, 1.48, 2.0], [0, 1.2, -0.8], 44), lt / 1.7),
      node: <group>
        <LGym />
        <Gym K={K} />
        <Bob K={K} m={K.M.gold} shoes pos={[0, STAND + w.bob + 0.04, lerp(-0.9, 0.0, lt / 1.7)]} p={P(blink(F.feliz, lt, 2), [[0.33, 0.1, 0.1], [-0.3, 0.25, 0.2]], { feet: w.feet, side: w.sway * 0.5 })} shadow
          hold={(h) => <>
            <Bag K={K} p={[h[0].x + 0.06, h[0].y - 0.38, h[0].z]} s={0.75} r={[0, Math.PI / 2, 0]} />
            <B K={K} p={[0.2, 0.6, -0.05]} s={[0.04, 0.6, 0.04]} r={[0, 0, -0.3]} m={mat("#141518", 0.5)} />
            <Bottle K={K} p={[h[1].x, h[1].y - 0.12, h[1].z + 0.03]} s={1.1} />
          </>} />
      </group>, bg: "#141518",
    };
  } },
  // 33 — cinza no sofá de novo
  { a: 54.93, b: 56.53, draw: (K, lt) => ({
    cam: camLerp(cm([0.0, 1.2, 0.9], [-0.25, 1.0, -0.6], 40), cm([0.0, 1.18, 0.8], [-0.25, 1.0, -0.6], 40), lt / 1.6),
    node: <group>
      <ambientLight intensity={0.3} color="#8aa0d8" /><hemisphereLight args={["#7a90c8", "#1a1c24", 0.5]} />
      <pointLight position={[0.2, 1.1, 0.8]} intensity={4} distance={4} decay={1.4} color="#9cc0ff" />
      <LivingRoom K={K} />
      <group position={[0.55, 0.98, -0.62]} rotation-z={Math.PI / 2 - 0.15}>
        <Bob K={K} m={K.M.grey} pos={[0, 0, 0]} p={P(blink({ ...F.cansado, eye: 0.5, smile: -0.4 }, lt, 1), [[0.05, 0.25, 0.42], [-0.3, 0.1, 0.3]], { feet: [[0.14, -0.35, 0.05], [-0.14, -0.33, -0.05]], hz: -0.9, hy: 0.15 })}
          hold={(h) => <Remote K={K} p={[h[0].x, h[0].y, h[0].z + 0.06]} r={[Math.PI / 2, 0, 0.3]} />} />
      </group>
    </group>, bg: "#121420",
  }) },
  // 34 — dourado faz flexão no tapete azul
  { a: 56.53, b: END_T, draw: (K, lt) => {
    const dn = 0.5 - 0.5 * Math.cos(lt * 4.2);
    const y = lerp(0.42, 0.24, dn);
    return {
      cam: camLerp(cm([1.6, 0.55, 0.7], [0, 0.3, 0.2], 40), cm([1.5, 0.53, 0.65], [0, 0.3, 0.2], 40), lt / 1.42),
      node: <group>
        <LGym />
        <Gym K={K} />
        <B K={K} p={[0, 0.01, -0.2]} s={[0.8, 0.02, 1.9]} m={mat("#2f62c8", 0.7)} g="rbox" />
        <Stick K={K} m={ST_GOLD} shoes pos={[0, y, -0.2]} rx={1.45}
          p={{ face: { ...F.firme, eye: 0.8 }, sweat: 1, hx: -1.1, hands: plankHands(y), feet: [[0.08, -0.86, -0.13 + y * 0.15], [-0.08, -0.86, -0.13 + y * 0.15]], poleA: [[1, 0, 0.6], [-1, 0, 0.6]] }} />
      </group>, bg: "#141518",
    };
  } },
];

// ------------------------------------------------------------------ cena 3D
const World: React.FC<{ t: number }> = ({ t }) => {
  const K = useKit();
  const { camera, scene } = useThree();
  const s = SHOTS.find((x) => t >= x.a && t < x.b) ?? SHOTS[SHOTS.length - 1];
  const lt = t - s.a, d = s.b - s.a;
  const r = s.draw(K, lt, d, t);
  scene.background = new THREE.Color(r.bg ?? "#000");
  const c = camera as THREE.PerspectiveCamera;
  c.fov = r.cam.fov; c.near = 0.03; c.far = 80;
  const kd = s.far ?? 1.85;
  const L = r.cam.look, Pp = r.cam.pos;
  c.position.set(L[0] + (Pp[0] - L[0]) * kd, L[1] + (Pp[1] - L[1]) * kd, L[2] + (Pp[2] - L[2]) * kd); c.lookAt(new THREE.Vector3(...r.cam.look)); c.updateProjectionMatrix();
  return <>{r.node}</>;
};

// ------------------------------------------------------------------ legendas
const CAPS = [
  { a: 0, b: 7.35, top: 300, txt: ["POV: A mesma pessoa,", "diferentes hábitos..."] },
  { a: 16.0, b: 21.3, top: 300, txt: ["A mesma pressão pesa", "menos quando existe", "uma base"] },
  { a: 31.07, b: 35.75, top: 1300, txt: ["Quem não decide", "antes, decide cansado"] },
  { a: 42.63, b: 47.4, top: 300, txt: ["Amanhã, um", "continua de onde", "parou. O outro volta", "ao começo"] },
];
const Caption: React.FC<{ t: number }> = ({ t }) => (
  <>
    {CAPS.map((c, i) => {
      const o = er(t, c.a, c.a + 0.12) * (1 - er(t, c.b - 0.45, c.b));
      if (o <= 0) return null;
      return (
        <div key={i} style={{ position: "absolute", left: 120, width: 840, top: c.top, textAlign: "center", fontFamily: MONT, fontWeight: 800, fontSize: 56, lineHeight: 1.12, color: "#fff", opacity: o, WebkitTextStroke: "2px rgba(0,0,0,.55)", paintOrder: "stroke fill", textShadow: "0 3px 10px rgba(0,0,0,.55), 0 0 2px rgba(0,0,0,.8)" }}>
          {c.txt.map((l, j) => <div key={j}>{l}</div>)}
        </div>
      );
    })}
  </>
);

export const HabitosBase: React.FC = () => {
  const ok = useFonts();
  const f = useCurrentFrame();
  const t = f / FPS;
  const fadeEnd = er(t, END_T - 0.5, END_T);
  const a1 = er(t, END_T + 0.05, END_T + 0.35), a2 = er(t, END_T + 0.5, END_T + 1.1);
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {ok && t < END_T && (
        <ThreeCanvas width={1080} height={1920} camera={{ fov: 40, position: [0, 1.5, 3] }} gl={{ antialias: true, preserveDrawingBuffer: true }}>
          <World t={t} />
        </ThreeCanvas>
      )}
      {t < END_T && <Caption t={t} />}
      <AbsoluteFill style={{ background: "#000", opacity: fadeEnd }} />
      {t >= END_T && t < CARD_T && (
        <div style={{ position: "absolute", left: 120, width: 840, top: 720, textAlign: "center", fontFamily: MONT, fontWeight: 800, color: "#fff" }}>
          <div style={{ fontSize: 60, letterSpacing: 1, opacity: a1 }}>A MESMA PESSOA</div>
          <div style={{ marginTop: 52, fontSize: 96, lineHeight: 1.0, opacity: a2 }}>ESTRUTURAS</div>
          <div style={{ fontSize: 96, lineHeight: 1.0, color: GOLD, opacity: a2, textShadow: "0 0 30px rgba(232,176,75,.35)" }}>DIFERENTES...</div>
        </div>
      )}
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", top: 222, left: 512, width: 56, opacity: 0.65, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo="#000" /></Sequence>
      <Audio src={staticFile(`${D}/audio.wav`)} />
    </AbsoluteFill>
  );
};
