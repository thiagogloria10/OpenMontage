import React from "react";

// Boneco pictograma 2D: cabeça redonda solta, tronco e membros grossos de ponta redonda, cor chapada.
// Ângulos em graus: 0 = apontando para baixo, positivo = gira para a frente (+x quando olha para a direita).
export type Pose = {
  tor: number; // inclinação do tronco (0 = em pé, + = para a frente)
  head?: number; // inclinação extra da cabeça
  arms: [[number, number], [number, number]]; // [braço, antebraço] de cada braço (0 = da frente, 1 = de trás)
  legs: [[number, number], [number, number]]; // [coxa, canela]
};
export const U = { head: 1, gap: 0.38, torso: 2.85, tw: 1.55, aw: 0.92, ua: 1.6, fa: 1.5, lw: 1.08, th: 1.95, sh: 1.95, ft: 0.55 };
const dir = (a: number) => [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)] as const;
export type Joints = { hip: number[]; neck: number[]; sh: number[]; head: number[]; el: number[][]; ha: number[][]; kn: number[][]; an: number[][]; to: number[][] };
export const joints = (p: Pose): Joints => {
  const up = dir(180 - p.tor); // tronco aponta para cima (+ inclina para a frente)
  const hip = [0, 0];
  const neck = [up[0] * U.torso, up[1] * U.torso];
  const sh = [up[0] * (U.torso - 0.35), up[1] * (U.torso - 0.35)];
  const hd = dir(180 - p.tor - (p.head ?? 0));
  const head = [neck[0] + hd[0] * (U.gap + U.head + U.tw / 2 - 0.55), neck[1] + hd[1] * (U.gap + U.head + U.tw / 2 - 0.55)];
  const el: number[][] = [], ha: number[][] = [], kn: number[][] = [], an: number[][] = [], to: number[][] = [];
  for (let i = 0; i < 2; i++) {
    const [a1, a2] = p.arms[i];
    const d1 = dir(a1), d2 = dir(a2);
    const e = [sh[0] + d1[0] * U.ua, sh[1] + d1[1] * U.ua];
    el.push(e); ha.push([e[0] + d2[0] * U.fa, e[1] + d2[1] * U.fa]);
    const [l1, l2] = p.legs[i];
    const g1 = dir(l1), g2 = dir(l2);
    const k = [hip[0] + g1[0] * U.th, hip[1] + g1[1] * U.th];
    kn.push(k);
    const a = [k[0] + g2[0] * U.sh, k[1] + g2[1] * U.sh];
    an.push(a);
    const f = dir(l2 + 90); // pé aponta para a frente, perpendicular à canela
    to.push([a[0] + f[0] * U.ft, a[1] + f[1] * U.ft]);
  }
  return { hip, neck, sh, head, el, ha, kn, an, to };
};
// menor distância do quadril até o chão (para apoiar o boneco)
export const lowest = (p: Pose, rot = 0) => {
  const j = joints(p);
  const pts = [...j.an, ...j.to, ...j.kn, ...j.ha, j.hip, j.head];
  const c = Math.cos((rot * Math.PI) / 180), s = Math.sin((rot * Math.PI) / 180);
  let m = -1e9;
  pts.forEach(([x, y]) => { const yy = x * s + y * c; if (yy > m) m = yy; });
  return m + U.lw / 2;
};

export const mixPose = (a: Pose, b: Pose, k: number): Pose => {
  const l = (x: number, y: number) => x + (y - x) * k;
  return {
    tor: l(a.tor, b.tor), head: l(a.head ?? 0, b.head ?? 0),
    arms: [[l(a.arms[0][0], b.arms[0][0]), l(a.arms[0][1], b.arms[0][1])], [l(a.arms[1][0], b.arms[1][0]), l(a.arms[1][1], b.arms[1][1])]],
    legs: [[l(a.legs[0][0], b.legs[0][0]), l(a.legs[0][1], b.legs[0][1])], [l(a.legs[1][0], b.legs[1][0]), l(a.legs[1][1], b.legs[1][1])]],
  };
};

// x,y = quadril na tela; u = raio da cabeça em px; flip = olha para a esquerda; rot = gira o boneco inteiro
export const Fig: React.FC<{ p: Pose; x: number; y: number; u: number; flip?: boolean; rot?: number; color?: string; children?: React.ReactNode; extra?: (j: Joints) => React.ReactNode }> = ({ p, x, y, u, flip, rot = 0, color = "#fff", children, extra }) => {
  const j = joints(p);
  const L = (a: number[], b: number[], w: number, k: string) => <line key={k} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={color} strokeWidth={w} strokeLinecap="round" />;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${(flip ? -1 : 1) * u} ${u})`}>
      {L(j.sh, j.el[1], U.aw, "ua1")}{L(j.el[1], j.ha[1], U.aw * 0.94, "fa1")}
      {L(j.hip, j.kn[1], U.lw, "th1")}{L(j.kn[1], j.an[1], U.lw * 0.95, "sh1")}{L(j.an[1], j.to[1], U.lw * 0.78, "ft1")}
      {L(j.hip, j.sh, U.tw, "tor")}
      {L(j.hip, j.kn[0], U.lw, "th0")}{L(j.kn[0], j.an[0], U.lw * 0.95, "sh0")}{L(j.an[0], j.to[0], U.lw * 0.78, "ft0")}
      {L(j.sh, j.el[0], U.aw, "ua0")}{L(j.el[0], j.ha[0], U.aw * 0.94, "fa0")}
      <circle cx={j.head[0]} cy={j.head[1]} r={U.head} fill={color} />
      {extra?.(j)}
      {children}
    </g>
  );
};

// ---------------- poses (olhando para a direita)
export const P: Record<string, Pose> = {
  stand: { tor: 0, arms: [[6, 2], [-6, -2]], legs: [[3, 2], [-3, -2]] },
  sad: { tor: 6, head: 28, arms: [[2, -2], [-4, -6]], legs: [[2, 1], [-2, -1]] },
  victory: { tor: -2, head: -10, arms: [[128, 150], [-130, -158]], legs: [[9, 6], [-9, -6]] },
  sitHug: { tor: 22, head: 30, arms: [[70, 120], [62, 112]], legs: [[118, 12], [112, 6]] },
  sitHeadHands: { tor: 30, head: 40, arms: [[95, 175], [88, 168]], legs: [[115, 15], [108, 8]] },
  bentKnees: { tor: 72, head: 18, arms: [[-28, -22], [-34, -26]], legs: [[12, -8], [-8, -14]] },
  vomit: { tor: 80, head: 35, arms: [[40, 120], [10, 5]], legs: [[10, 0], [-10, -6]] },
  punch: { tor: 8, arms: [[90, 90], [55, 160]], legs: [[28, 18], [-26, -18]] },
  kick: { tor: -28, head: 10, arms: [[60, 95], [-70, -40]], legs: [[100, 100], [-8, -8]] },
  plankUp: { tor: 80, head: 5, arms: [[0, 0], [2, 2]], legs: [[-100, -100], [-100, -100]] },
  plankDown: { tor: 86, head: 6, arms: [[-35, 40], [-33, 42]], legs: [[-94, -94], [-94, -94]] },
  benchUp: { tor: 0, arms: [[90, 90], [86, 86]], legs: [[5, -85], [0, -88]] },
  benchDown: { tor: 0, arms: [[-25, 80], [-28, 78]], legs: [[5, -85], [0, -88]] },
  climbA: { tor: 10, arms: [[165, 175], [40, 120]], legs: [[50, -20], [-5, -10]] },
  climbB: { tor: 10, arms: [[40, 120], [165, 175]], legs: [[-5, -10], [50, -20]] },
  point: { tor: 0, arms: [[92, 92], [-8, -4]], legs: [[6, 4], [-6, -4]] },
  hipsHands: { tor: -2, arms: [[45, -40], [-45, 40]], legs: [[8, 5], [-8, -5]] },
  laughBent: { tor: 48, head: -15, arms: [[30, 70], [18, 60]], legs: [[12, 4], [-10, -6]] },
  armsOut: { tor: -6, head: -10, arms: [[130, 150], [-125, -150]], legs: [[14, 8], [-14, -8]] },
  push: { tor: 50, head: -14, arms: [[104, 96], [98, 92]], legs: [[28, -14], [-34, -36]] },
  pushDoor: { tor: 62, head: -8, arms: [[100, 92], [95, 88]], legs: [[34, -10], [-48, -50]] },
};
export const runPose = (ph: number, amp = 1): Pose => {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  return {
    tor: 22, head: -6,
    arms: [[-55 * s * amp, -55 * s * amp + 95], [55 * s * amp, 55 * s * amp + 95]],
    legs: [[55 * s * amp + 10, 55 * s * amp - 45 - 50 * Math.max(0, c) * amp], [-55 * s * amp + 10, -55 * s * amp - 45 - 50 * Math.max(0, -c) * amp]],
  };
};
export const walkPose = (ph: number, amp = 1): Pose => {
  const s = Math.sin(ph * Math.PI * 2), c = Math.cos(ph * Math.PI * 2);
  return {
    tor: 4, arms: [[-22 * s * amp, -22 * s * amp + 10], [22 * s * amp, 22 * s * amp + 10]],
    legs: [[25 * s * amp, 25 * s * amp - 18 * Math.max(0, c)], [-25 * s * amp, -25 * s * amp - 18 * Math.max(0, -c)]],
  };
};
export const climbPose = (ph: number): Pose => mixPose(P.climbA, P.climbB, 0.5 - 0.5 * Math.cos(ph * Math.PI * 2));
