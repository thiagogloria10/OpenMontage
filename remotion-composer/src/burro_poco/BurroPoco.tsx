import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, Img, Sequence, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CartaoFoco, CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import PAL from "./palavras.json";

// "O burro no poço": fábula narrada (Voz 2). Poço em corte, de noite; vizinhos jogam terra,
// o burro se sacode e sobe. Estrada ao pôr do sol com a pedra que vira escada.
// Depois os pesos (demissão, traição, dívida...) caem nele e viram degraus. Pergunta final.
export const FPS = 30;
const D = "burro_poco";
const BG = "#05070c";
const GOLD = "#e8b04b";
const WHITE = "#f4f1ea";
const INTER = "InterOT";
const BARLOW = "BarlowOT";

const W = (PAL as any).words as { w: string; s: number; e: number }[];
const ws = (i: number) => W[i].s;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (x: number) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const er = (t: number, a: number, b: number) => ease((t - a) / (b - a));
const hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const hopY = (k: number, h: number) => 4 * h * k * (1 - k);

export const CARD_T = 59.4;
export const TOTAL = CARD_T + CARTAO_DUR;

// ------------------------------------------------------------------ poço
const SW = 1.25;   // meia largura do poço
const SZ = 1.3;    // profundidade (z) do poço
const SD = 3.6;    // fundo do poço (y = -SD)
const DZ = -0.65;  // z do burro e das coisas dentro do poço
const X_ROAD = 200;

// tempos-chave
const T_STORY = ws(23);            // 6.32 começa a história
const T_FALL = ws(27) - 0.1;       // cai
const T_OWNER = ws(34);
const T_DECIDE = ws(48);
const T_CALL = ws(54);
const T_SHOUT = ws(69) - 0.2;
const T_QUIET = ws(70);
const T_DEAD = ws(73);
const T_ALIVE = ws(82);
const T_SHAKE1 = ws(92);
const T_STEP1 = ws(96);
const T_RISE = ws(99);
const T_OUT = ws(110);
const T_ROAD = ws(112);
const T_VIRA = ws(126);
const T_CH2 = ws(129);
const T_SACODE = ws(152);
const T_Q = ws(178);
const BLOCK_T = [ws(130), ws(132), ws(134), ws(136)];

// nível da terra dentro do poço
const FILL2 = -2.0;
const fillAt = (t: number) => {
  if (t < T_STORY) return lerp(-2.2, -1.95, er(t, 4.3, 4.9));
  if (t < 16.8) return -SD;
  if (t < 26.8) return lerp(-SD, -3.0, er(t, 16.8, 26.8));
  if (t < T_RISE) return lerp(-3.0, -2.75, er(t, T_SHAKE1 + 0.3, T_STEP1 + 0.2)) + lerp(0, 0.2, er(t, 27.2, 27.8));
  if (t < T_ROAD) return lerp(-2.55, 0, er(t, T_RISE, T_OUT - 0.1));
  if (t < T_CH2) return 0;
  return FILL2;
};

// ------------------------------------------------------------------ rosto
type Face = { brow: number; browUp: number; smile: number; open: number; eye: number; lid: number; look: number; tears: number; ear: number };
const FACE: Record<string, Face> = {
  neutro: { brow: 0, browUp: 0, smile: 0.25, open: 0, eye: 1, lid: 0.1, look: 0, tears: 0, ear: 0.75 },
  preocupado: { brow: -0.7, browUp: 0.012, smile: -0.35, open: 0, eye: 1.05, lid: 0.05, look: 0.6, tears: 0, ear: 0.45 },
  triste: { brow: -0.9, browUp: 0.01, smile: -0.8, open: 0, eye: 0.95, lid: 0.45, look: -0.4, tears: 1, ear: 0 },
  grito: { brow: -0.6, browUp: 0.018, smile: -0.3, open: 1, eye: 1.15, lid: 0, look: 0.8, tears: 1, ear: 0.3 },
  quieto: { brow: -0.5, browUp: 0.006, smile: -0.4, open: 0, eye: 0.9, lid: 1, look: -0.5, tears: 0.6, ear: 0 },
  susto: { brow: -0.5, browUp: 0.024, smile: 0, open: 0.7, eye: 1.3, lid: 0, look: 0.6, tears: 0, ear: 1 },
  firme: { brow: 0.75, browUp: -0.006, smile: -0.05, open: 0, eye: 1, lid: 0.35, look: 0.3, tears: 0, ear: 1 },
  forca: { brow: 0.9, browUp: -0.008, smile: -0.5, open: 0.15, eye: 0.9, lid: 0.55, look: 0.3, tears: 0, ear: 1 },
  feliz: { brow: -0.15, browUp: 0.008, smile: 1, open: 0, eye: 1, lid: 0.3, look: 0, tears: 0, ear: 1 },
  orgulho: { brow: 0.25, browUp: 0, smile: 0.85, open: 0, eye: 1, lid: 0.35, look: 0.1, tears: 0, ear: 1 },
};
const mixFace = (a: Face, b: Face, k: number): Face => { const o: any = {}; (Object.keys(a) as (keyof Face)[]).forEach((n) => (o[n] = lerp(a[n], b[n], k))); return o; };
const BLINKS = [1.9, 5.6, 9.6, 13.0, 15.2, 18.0, 24.0, 27.5, 30.6, 33.0, 36.5, 41.9, 45.2, 49.9, 52.2, 55.6, 57.0];

const faceAt = (t: number): Face => {
  let f: Face;
  if (t < T_STORY) {
    f = mixFace(FACE.preocupado, FACE.firme, er(t, ws(16) - 0.2, ws(16) + 0.3));
    f = mixFace(f, FACE.orgulho, er(t, 5.0, 5.6));
  } else if (t < T_FALL) f = FACE.neutro;
  else if (t < ws(31) - 0.2) f = FACE.susto;
  else if (t < T_SHOUT) f = mixFace(FACE.triste, FACE.preocupado, er(t, T_OWNER + 0.5, T_OWNER + 1.2) * (1 - er(t, T_DECIDE, T_DECIDE + 0.6)));
  else if (t < T_QUIET) f = FACE.grito;
  else if (t < T_ALIVE) f = mixFace(FACE.grito, FACE.quieto, er(t, T_QUIET, T_QUIET + 0.6));
  else if (t < T_RISE) {
    f = mixFace(FACE.susto, FACE.firme, er(t, T_ALIVE + 0.6, 26.8));
    if (t > T_SHAKE1 - 0.1 && t < T_SHAKE1 + 0.7) f = FACE.forca;
  } else if (t < T_ROAD) f = mixFace(FACE.firme, FACE.feliz, er(t, T_OUT - 1.0, T_OUT));
  else if (t < T_CH2) f = mixFace(FACE.preocupado, FACE.firme, er(t, T_VIRA - 0.3, T_VIRA + 0.3));
  else if (t < ws(148)) f = mixFace(FACE.preocupado, FACE.triste, er(t, BLOCK_T[0] + 0.3, BLOCK_T[1] + 0.3));
  else if (t < T_SACODE) f = mixFace(FACE.triste, FACE.firme, er(t, ws(151) - 0.1, ws(151) + 0.35));
  else if (t < T_SACODE + 0.7) f = FACE.forca;
  else if (t < T_Q) f = mixFace(FACE.firme, FACE.orgulho, er(t, ws(172), ws(172) + 0.5));
  else f = FACE.feliz;
  if (t > T_SHOUT && t < T_QUIET) f = { ...f, open: 0.65 + 0.35 * Math.abs(Math.sin((t - T_SHOUT) * 9)) };
  if (BLINKS.some((b) => t > b && t < b + 0.12)) f = { ...f, lid: 1 };
  return f;
};

// ------------------------------------------------------------------ burro (estado)
type DState = { x: number; y: number; z: number; rot: number; walk: number; walkAmt: number; crouch: number; shake: number; pitch: number; look: number; tuck: number };
const FRONT = -Math.PI / 2;           // cabeça para a câmera
const RIGHT = 0, LEFT = Math.PI;
const base = (x: number, y: number, rot = FRONT + 0.35): DState => ({ x, y, z: DZ, rot, walk: 0, walkAmt: 0, crouch: 0, shake: 0, pitch: 0, look: 0, tuck: 0 });
const shakeEnv = (t: number, a: number, d = 0.75) => (t > a && t < a + d ? Math.sin(((t - a) / d) * Math.PI) : 0);
const hopTo = (s: DState, t: number, a: number, x0: number, y0: number, x1: number, y1: number, dur = 0.45) => {
  const k = clamp01((t - a) / dur);
  if (t < a) return s;
  s.x = lerp(x0, x1, ease(k)); s.y = lerp(y0, y1, k) + hopY(k, 0.45);
  s.tuck = Math.sin(k * Math.PI) * 0.8;
  s.rot = x1 > x0 ? FRONT + 0.75 : FRONT - 0.75;
  if (k >= 1) { s.rot = FRONT + (x1 > x0 ? 0.35 : -0.35); s.tuck = 0; }
  return s;
};

// passos do capítulo 2 (pesos viram degraus)
const XR = 0.62, XL = -0.62;
const H_B = 0.5;
const T_HOP1 = ws(157) - 0.25, T_LCOL = T_HOP1 + 0.55, T_HOP2 = ws(160) - 0.15;
const T_B3 = ws(164) - 0.15, T_RCOL = T_B3 + 0.2, T_HOP3 = ws(168) - 0.1;
const T_B4 = ws(170) - 0.2, T_LCOL2 = T_B4 + 0.2, T_HOP4 = ws(172) - 0.05, T_EXIT = T_HOP4 + 0.6;
const lcol = (t: number) => 0.5 * er(t, T_LCOL, T_LCOL + 0.45) + 0.5 * er(t, T_LCOL2, T_LCOL2 + 0.4);
const rcol = (t: number) => 0.5 * er(t, T_RCOL, T_RCOL + 0.4);

const donkeyAt = (t: number): DState => {
  // gancho: dentro do poço, terra caindo
  if (t < T_STORY) {
    const s = base(0, fillAt(t), FRONT + 0.2);
    s.shake = shakeEnv(t, ws(16) - 0.05, 0.8);
    s.pitch = -0.35 * (1 - er(t, ws(16), ws(16) + 0.4));
    if (t > 4.3 && t < 4.9) { s.tuck = Math.sin(((t - 4.3) / 0.6) * Math.PI) * 0.6; s.y += hopY((t - 4.3) / 0.6, 0.25); }
    return s;
  }
  // anda na superfície e cai
  if (t < T_FALL + 1.2) {
    const xw = lerp(-2.9, -0.95, clamp01((t - T_STORY) / (T_FALL - T_STORY)));
    const s = base(xw, 0, RIGHT + 0.0);
    s.rot = -0.25; s.walk = (xw + 2.9) / 0.55 * Math.PI; s.walkAmt = 1;
    s.look = 0.6;
    if (t > T_FALL) {
      const k = t - T_FALL;
      s.walkAmt = 0;
      s.x = lerp(-0.95, 0, ease(clamp01(k / 0.6)));
      s.y = Math.max(-SD, -4.9 * k * k * 1.0);
      s.tuck = 0.5; s.rot = lerp(-0.25, FRONT + 0.2, clamp01(k / 0.8));
      if (s.y <= -SD + 0.001) { const b = k - Math.sqrt(SD / 4.9); s.y = -SD + Math.max(0, hopY(clamp01(b / 0.25), 0.12)); s.tuck = 0; }
      s.pitch = -0.3;
    }
    return s;
  }
  // fundo do poço: chora, dono, vizinhos, grito, quieto
  if (t < T_ALIVE) {
    const s = base(0, fillAt(t), FRONT + 0.25);
    s.crouch = er(t, T_FALL + 1.3, T_FALL + 1.9) * (1 - er(t, T_CALL + 1.5, T_CALL + 2.2));
    s.pitch = 0.25 * s.crouch;
    if (t > T_OWNER + 0.8 && t < T_DECIDE + 1.0) s.pitch = lerp(s.pitch, -0.5, er(t, T_OWNER + 0.8, T_OWNER + 1.3) * (1 - er(t, T_DECIDE + 0.4, T_DECIDE + 1.0)));
    if (t > T_CALL + 1.5) s.pitch = -0.3;
    if (t > T_SHOUT) s.pitch = lerp(-0.6, 0.45, er(t, T_QUIET, T_QUIET + 0.7));
    s.crouch = Math.max(s.crouch, 0.85 * er(t, T_QUIET + 0.2, T_QUIET + 0.9));
    return s;
  }
  // vivo! se sacode, sobe, terra enche
  if (t < T_ROAD) {
    const s = base(0, fillAt(t), FRONT + 0.25);
    s.crouch = 0.85 * (1 - er(t, T_ALIVE - 0.1, T_ALIVE + 0.5));
    s.pitch = -0.2;
    s.shake = Math.max(shakeEnv(t, 27.3, 0.7), shakeEnv(t, T_SHAKE1, 0.8), shakeEnv(t, 31.6, 0.6), shakeEnv(t, 32.7, 0.6));
    const sk = t - T_STEP1; if (sk > 0 && sk < 0.45) { s.y += hopY(sk / 0.45, 0.28); s.tuck = Math.sin((sk / 0.45) * Math.PI) * 0.6; }
    if (t > T_OUT - 0.3) {
      const xw = lerp(0, -3.0, clamp01((t - (T_OUT - 0.3)) / 1.7));
      s.x = xw; s.walk = -xw / 0.55 * Math.PI; s.walkAmt = 1; s.rot = LEFT + 0.3; s.y = 0; s.look = -0.5;
    }
    return s;
  }
  // estrada: anda até a pedra, sobe a escada
  if (t < T_CH2) {
    const zw = lerp(-1.5, -5.6, er(t, T_ROAD, T_ROAD + 2.4));
    const s: DState = { x: X_ROAD - 0.1, y: 0, z: zw, rot: Math.PI / 2 - 0.25, walk: (-zw) / 0.55 * Math.PI, walkAmt: t < T_ROAD + 2.4 ? 1 : 0, crouch: 0, shake: 0, pitch: -0.15, look: 0, tuck: 0 };
    // sobe os degraus
    for (let i = 0; i < 4; i++) {
      const a = T_VIRA + 0.45 + i * 0.27;
      if (t > a) { const k = clamp01((t - a) / 0.27); s.z = lerp(-5.6 - 0.42 * i, -6.02 - 0.42 * i, ease(k)); s.y = lerp(0.36 * i, 0.36 * (i + 1), k) + hopY(k, 0.18); s.tuck = Math.sin(k * Math.PI) * 0.5; }
    }
    s.rot = Math.PI / 2 - 0.15;
    return s;
  }
  // capítulo 2: deitado, pesos caem nas costas
  if (t < T_SACODE) {
    const s = base(0, FILL2, FRONT + 0.45);
    s.crouch = 0.4 + 0.6 * er(t, BLOCK_T[0], BLOCK_T[0] + 0.25);
    s.pitch = 0.1 + 0.25 * er(t, BLOCK_T[1], BLOCK_T[2]);
    if (t > ws(151) - 0.1) s.pitch = lerp(s.pitch, -0.2, er(t, ws(151) - 0.1, ws(151) + 0.3));
    return s;
  }
  // sacode e sobe degrau por degrau
  const s = base(0, FILL2, FRONT);
  s.crouch = 1 - er(t, T_SACODE + 0.1, T_SACODE + 0.7);
  s.shake = shakeEnv(t, T_SACODE, 0.8);
  s.pitch = -0.15;
  hopTo(s, t, T_HOP1, 0, FILL2, XR, FILL2 + H_B);
  hopTo(s, t, T_HOP2, XR, FILL2 + H_B, XL, FILL2 + H_B + lcol(T_HOP2));
  hopTo(s, t, T_HOP3, XL, FILL2 + 1.0, XR, FILL2 + 1.0 + rcol(T_HOP3) + H_B - 0.5);
  hopTo(s, t, T_HOP4, XR, FILL2 + 1.5, XL, FILL2 + 2.0);
  if (t > T_EXIT) {
    const k = clamp01((t - T_EXIT) / 1.0);
    s.x = lerp(XL, -2.15, ease(k)); s.y = 0; s.walk = (t - T_EXIT) * 9; s.walkAmt = 1 - er(t, T_EXIT + 0.8, T_EXIT + 1.0); s.rot = LEFT + 0.3;
    if (k >= 1) s.rot = lerp(LEFT + 0.3, FRONT - 0.3, er(t, T_EXIT + 1.0, T_EXIT + 1.5));
    s.look = 0;
  }
  return s;
};

// ------------------------------------------------------------------ blocos (pesos)
const LABELS = ["DEMISSÃO", "TRAIÇÃO", "DÍVIDA", "VOCÊ NÃO|CONSEGUE"];
const BW = 0.6, BH = H_B, BDEP = 0.6;
type BState = { p: [number, number, number]; r: [number, number, number]; vis: boolean };
const blockAt = (i: number, t: number, d: DState): BState => {
  const hide: BState = { p: [0, -50, 0], r: [0, 0, 0], vis: false };
  if (t < BLOCK_T[i] - 0.6 || t < T_CH2) return hide;
  const backY = FILL2 + 0.61;   // costas do burro deitado
  const restY = backY + BH / 2 + i * (BH - 0.02);
  const rest: [number, number, number] = [(hash(i, 3) - 0.5) * 0.12, restY, DZ - 0.12 + (hash(i, 4) - 0.5) * 0.06];
  const rr: [number, number, number] = [0, (hash(i, 5) - 0.5) * 0.5, (hash(i, 6) - 0.5) * 0.12];
  const fall = clamp01((t - (BLOCK_T[i] - 0.6)) / 0.6);
  if (t < T_SACODE) {
    const y = lerp(2.6, rest[1], fall * fall);
    const imp = t > BLOCK_T[i] ? Math.exp(-(t - BLOCK_T[i]) * 9) * Math.sin((t - BLOCK_T[i]) * 30) * 0.03 : 0;
    // os blocos de cima balançam junto quando o de baixo cai
    return { p: [rest[0], y + imp, rest[2]], r: [rr[0], rr[1] * fall, rr[2]], vis: true };
  }
  // sacode: 1 e 2 vão para os lados; 3 e 4 voam pra fora do poço e caem depois
  const k = clamp01((t - T_SACODE - 0.05) / 0.55);
  if (i < 2) {
    const tx = i === 0 ? XR : XL;
    const ty = FILL2 + BH / 2 + (i === 1 ? lcol(t) : 0);
    const p: [number, number, number] = [lerp(rest[0], tx, ease(k)), lerp(rest[1], ty, k) + hopY(k, 0.5), lerp(rest[2], DZ, k)];
    const spin = (1 - k) * (i === 0 ? -1 : 1) * 2.2 * Math.sin(k * Math.PI);
    return { p, r: [0, rr[1] * (1 - k), spin], vis: true };
  }
  const tFall = i === 2 ? T_B3 : T_B4;
  if (t < tFall - 0.55) {
    const y = lerp(rest[1], 4.5, k);
    return k >= 1 ? hide : { p: [lerp(rest[0], i === 2 ? 0.4 : -0.4, k), y, DZ], r: [k * 2, 0, k * 3], vis: true };
  }
  const tx = i === 2 ? XR : XL;
  const ty = FILL2 + BH + BH / 2 + (i === 2 ? rcol(t) : lcol(t));
  const fk = clamp01((t - (tFall - 0.55)) / 0.55);
  return { p: [tx, lerp(3.0, ty, fk * fk), DZ], r: [0, 0.15 * (1 - fk), 0], vis: true };
};

// ------------------------------------------------------------------ pessoas e terra
type Person = { x: number; z: number; rot: number; tone: number; owner?: boolean };
const PEOPLE: Person[] = [
  { x: 1.85, z: -0.55, rot: -Math.PI / 2, tone: 0, owner: true },
  { x: -1.85, z: -0.55, rot: Math.PI / 2, tone: 1 },
  { x: -0.75, z: -2.05, rot: 0.25, tone: 2 },
  { x: 0.85, z: -2.15, rot: -0.3, tone: 1 },
];
const THROW_WIN: [number, number][] = [[-1, 3.9], [16.9, 20.2], [21.4, 22.6], [26.6, 33.4], [44.0, 46.6]];
const PERIOD = 1.55;
const peopleVisible = (t: number, i: number) => {
  if (t < T_STORY) return true;
  if (t >= T_ROAD && t < T_CH2) return false;
  if (t >= T_CH2) return t > 43.4 && t < 47.2;
  if (i === 0) return t >= T_OWNER;
  return t >= T_CALL - 0.4;
};
const throwing = (t: number) => THROW_WIN.some(([a, b]) => t >= a && t <= b);
// ângulo do braço (0 = para baixo, 1.5 = para frente) e fase
const armAt = (t: number, i: number) => {
  if (!throwing(t)) return { phi: 0.35, scoop: false, cyc: -1 };
  const u0 = (t + i * 0.41) / PERIOD;
  const u = u0 - Math.floor(u0);
  let phi;
  if (u < 0.42) phi = lerp(0.55, 0.12, ease(u / 0.42));
  else if (u < 0.6) phi = lerp(0.12, 1.5, ease((u - 0.42) / 0.18));
  else phi = lerp(1.5, 0.55, ease((u - 0.6) / 0.4));
  return { phi, scoop: u > 0.3 && u < 0.6, cyc: Math.floor(u0) };
};
const bladeWorld = (p: Person, phi: number, lean = 0): THREE.Vector3 => {
  const local = new THREE.Vector3(0, 1.38 - 1.45 * Math.cos(phi), 1.45 * Math.sin(phi) + 0.1 + lean * 0.4);
  local.applyAxisAngle(new THREE.Vector3(0, 1, 0), p.rot);
  return local.add(new THREE.Vector3(p.x, 0, p.z));
};
type Clump = { p: THREE.Vector3; size: number; land: number; puff: number; key: string };
const clumpsAt = (t: number): Clump[] => {
  const out: Clump[] = [];
  PEOPLE.forEach((pp, i) => {
    for (let c = Math.floor((t + i * 0.41) / PERIOD) - 2; c <= Math.floor((t + i * 0.41) / PERIOD); c++) {
      const tr = (c + 0.6) * PERIOD - i * 0.41;     // instante em que solta a terra
      if (!throwing(tr - 0.05) || !peopleVisible(tr, i)) continue;
      const start = bladeWorld(pp, 1.5);
      const d = donkeyAt(tr + 0.6);
      const onBack = hash(c, i + 7) < 0.4 && d.y < -0.4 && tr < T_CH2;
      const side = hash(c, i + 9) < 0.5 ? -1 : 1;
      const tx = onBack ? d.x + (hash(c, i + 11) - 0.5) * 0.25 : Math.max(-1.05, Math.min(1.05, d.x + side * (0.55 + hash(c, i + 13) * 0.45)));
      const ty0 = fillAt(tr + 0.6);
      const ty = onBack ? d.y + (d.crouch > 0.5 ? 0.6 : 0.9) : ty0 + 0.05;
      const tz = DZ + (hash(c, i + 15) - 0.5) * 0.6;
      const drop = Math.max(0.3, start.y - ty);
      const T = 0.28 + 0.19 * Math.sqrt(drop);
      const tau = t - tr;
      const size = 0.06 + hash(c, i + 17) * 0.04;
      if (tau < 0) continue;
      if (tau < T) {
        const vy = (ty - start.y + 4.9 * T * T) / T;
        const k = tau / T;
        out.push({ p: new THREE.Vector3(lerp(start.x, tx, k), start.y + vy * tau - 4.9 * tau * tau, lerp(start.z, tz, k)), size, land: -1, puff: 0, key: `${i}_${c}` });
      } else if (tau < T + 0.5) {
        out.push({ p: new THREE.Vector3(tx, ty, tz), size, land: tau - T, puff: 1, key: `${i}_${c}` });
      }
    }
  });
  return out;
};

// ------------------------------------------------------------------ câmera
type Shot = { pos: [number, number, number]; look: [number, number, number] };
const wellCam = (tx: number, ty: number, d: number): Shot => ({ pos: [tx, ty + 0.35 + 0.03 * d, d], look: [tx, ty, DZ] });
const mixShot = (a: Shot, b: Shot, k: number): Shot => ({
  pos: a.pos.map((v, i) => lerp(v, b.pos[i], k)) as any,
  look: a.look.map((v, i) => lerp(v, b.look[i], k)) as any,
});
const WIDE = wellCam(0, -0.75, 17.5);
const close = (d: DState, dist = 4.6, up = 0.85) => wellCam(d.x * 0.6, d.y + up, dist);
const shotAt = (t: number): Shot => {
  const d = donkeyAt(t);
  if (t < T_STORY) return close(d, lerp(4.4, 3.8, t / T_STORY), 0.75);
  if (t < ws(31) - 0.15) return mixShot(WIDE, wellCam(0, -0.6, 16.5), er(t, T_STORY, T_FALL));
  if (t < T_OWNER) return close(d, 4.0, 0.62);
  if (t < T_DECIDE) return mixShot(wellCam(0.9, 0.95, 7.2), wellCam(0.75, 0.85, 6.6), er(t, T_OWNER, T_DECIDE));
  if (t < T_SHOUT) return mixShot(WIDE, wellCam(0, -0.85, 16.8), er(t, T_DECIDE, T_SHOUT));
  if (t < T_DEAD) return close(d, lerp(4.3, 3.7, er(t, T_SHOUT, T_DEAD)), 0.7);
  if (t < T_ALIVE) return mixShot(WIDE, wellCam(0, -0.9, 15.5), er(t, T_DEAD, T_ALIVE));
  if (t < T_RISE) return close(d, 4.4, 0.75);
  if (t < T_ROAD) return mixShot(wellCam(0, -0.85, 17), wellCam(-0.4, -0.5, 15), er(t, T_RISE, T_ROAD));
  if (t < T_CH2) {
    const k = er(t, T_ROAD, T_ROAD + 4.6);
    return { pos: [X_ROAD + lerp(2.4, 1.6, k), lerp(2.6, 2.1, k), lerp(4.0, -1.0, k)], look: [X_ROAD - 0.2, 1.05, lerp(-6.0, -6.8, k)] };
  }
  if (t < ws(148)) return mixShot(wellCam(0, -0.9, 7.6), wellCam(0, -0.9, 6.8), er(t, T_CH2, ws(148)));
  if (t < T_SACODE) return close(d, 4.2, 0.85);
  if (t < T_Q) return mixShot(wellCam(0, -0.55, 9.4), wellCam(-0.3, -0.25, 8.6), er(t, T_SACODE, T_Q));
  return mixShot(wellCam(-2.1, 0.55, 6.6), wellCam(-2.2, 0.5, 5.8), er(t, T_Q, CARD_T));
};
const FOV = 34;
const makeCam = (t: number) => {
  const s = shotAt(t);
  const cam = new THREE.PerspectiveCamera(FOV, 1080 / 1920, 0.1, 300);
  cam.position.set(...s.pos);
  cam.lookAt(new THREE.Vector3(...s.look));
  cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  return cam;
};
// cortes com fundo preto rápido
const CUTS = [T_STORY, T_ROAD, T_CH2];
const dip = (t: number) => Math.max(...CUTS.map((c) => 1 - clamp01(Math.abs(t - c) / 0.22)));

// ------------------------------------------------------------------ texturas
const canvasTex = (w: number, h: number, draw: (x: CanvasRenderingContext2D) => void, srgb = true) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d")!);
  const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; if (srgb) tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  return tx;
};
const glowTex = () => canvasTex(128, 128, (x) => {
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.45)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
}, false);
const speckle = (x: CanvasRenderingContext2D, seed: number, n: number, spread: number, alpha = 0.2, w = 512, h = 512) => {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(spread * hash(i, seed));
    x.fillStyle = `rgba(${v},${v * 0.9},${v * 0.8},${0.06 + hash(i, seed + 1) * alpha})`;
    x.beginPath(); x.arc(hash(i, seed + 3) * w, hash(i, seed + 4) * h, 0.8 + hash(i, seed + 2) * 3.5, 0, Math.PI * 2); x.fill();
  }
};
const brickTex = () => canvasTex(512, 512, (x) => {
  x.fillStyle = "#2a1c16"; x.fillRect(0, 0, 512, 512);
  const rows = 12, bw = 86;
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let c = -1; c < 7; c++) {
      const h = hash(r * 13 + c, 2);
      const R = 95 + h * 45, G = 58 + h * 26, B = 40 + h * 18;
      x.fillStyle = `rgb(${R},${G},${B})`;
      x.fillRect(c * bw + off + 3, r * (512 / rows) + 3, bw - 6, 512 / rows - 6);
    }
  }
  speckle(x, 5, 5000, 90, 0.2);
});
const soilTex = () => canvasTex(512, 512, (x) => {
  const layers = ["#3d2a1d", "#4a3322", "#36261b", "#523a27", "#2f2118", "#45301f"];
  let y = 0, i = 0;
  while (y < 512) { const h = 50 + hash(i, 3) * 70; x.fillStyle = layers[i % layers.length]; x.fillRect(0, y, 512, h + 2); y += h; i++; }
  speckle(x, 8, 7000, 110, 0.25);
  for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(120,110,100,${0.3 + hash(k, 1) * 0.3})`; x.beginPath(); x.ellipse(hash(k, 2) * 512, hash(k, 3) * 512, 4 + hash(k, 4) * 10, 3 + hash(k, 5) * 7, 0, 0, Math.PI * 2); x.fill(); }
});
const dirtTex = () => canvasTex(512, 512, (x) => { x.fillStyle = "#4b3424"; x.fillRect(0, 0, 512, 512); speckle(x, 12, 9000, 120, 0.3); });
const grassTex = () => canvasTex(512, 512, (x) => {
  x.fillStyle = "#18200f"; x.fillRect(0, 0, 512, 512); speckle(x, 15, 8000, 70, 0.3);
  for (let i = 0; i < 1500; i++) { x.strokeStyle = `rgba(${60 + hash(i, 1) * 50},${80 + hash(i, 2) * 50},40,0.35)`; x.beginPath(); const px = hash(i, 3) * 512, py = hash(i, 4) * 512; x.moveTo(px, py); x.lineTo(px + (hash(i, 5) - 0.5) * 6, py - 6 - hash(i, 6) * 8); x.stroke(); }
});
const stoneTex = (seed: number, baseC: string) => canvasTex(512, 512, (x) => {
  x.fillStyle = baseC; x.fillRect(0, 0, 512, 512); speckle(x, seed, 8000, 140, 0.25);
  for (let i = 0; i < 30; i++) { x.strokeStyle = `rgba(20,16,12,${0.3 + hash(i, seed) * 0.4})`; x.lineWidth = 1 + hash(i, seed + 1) * 2; x.beginPath(); let px = hash(i, seed + 2) * 512, py = hash(i, seed + 3) * 512; x.moveTo(px, py); for (let k = 0; k < 5; k++) { px += (hash(i * 7 + k, seed) - 0.5) * 80; py += (hash(i * 5 + k, seed + 9) - 0.5) * 80; x.lineTo(px, py); } x.stroke(); }
});
const cobbleTex = () => canvasTex(512, 512, (x) => {
  x.fillStyle = "#2b2420"; x.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) {
    const h = hash(r * 7 + c, 4); const v = 105 + h * 60;
    x.fillStyle = `rgb(${v},${v * 0.86},${v * 0.72})`;
    x.beginPath(); x.ellipse(c * 86 + (r % 2) * 43 + 43, r * 57 + 28, 38 + h * 4, 24 + h * 3, h, 0, Math.PI * 2); x.fill();
  }
  speckle(x, 21, 5000, 90, 0.2);
});
const skyTex = (stops: [number, string][], stars: number) => canvasTex(512, 1024, (x) => {
  const gr = x.createLinearGradient(0, 0, 0, 1024); stops.forEach(([o, c]) => gr.addColorStop(o, c));
  x.fillStyle = gr; x.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < stars; i++) { const a = 0.3 + hash(i, 31) * 0.7; x.fillStyle = `rgba(255,250,235,${a})`; x.beginPath(); x.arc(hash(i, 32) * 512, hash(i, 33) * 700, 0.5 + hash(i, 34) * 1.4, 0, Math.PI * 2); x.fill(); }
});
const labelTex = (text: string, i: number) => canvasTex(512, 427, (x) => {
  x.fillStyle = "#3a2618"; x.fillRect(0, 0, 512, 427);
  for (let k = 0; k < 6; k++) { x.fillStyle = k % 2 ? "#43301f" : "#3a2819"; x.fillRect(0, k * 72, 512, 70); }
  speckle(x, 40 + i, 2500, 80, 0.2, 512, 427);
  x.strokeStyle = "#1a100a"; x.lineWidth = 18; x.strokeRect(9, 9, 494, 409);
  const lines = text.split("|");
  const fs = lines.length > 1 ? 92 : (text.length > 7 ? 100 : 118);
  x.font = `800 ${fs}px Inter, DejaVu Sans, sans-serif`;
  x.textAlign = "center"; x.textBaseline = "middle";
  lines.forEach((ln, k) => {
    const y = 213 + (k - (lines.length - 1) / 2) * fs * 1.05;
    x.fillStyle = "rgba(0,0,0,.5)"; x.fillText(ln, 260, y + 6);
    x.fillStyle = "#f4efe4"; x.fillText(ln, 256, y);
  });
  x.fillStyle = "#c8402e"; x.fillRect(110, 360, 292, 12);
});

// ------------------------------------------------------------------ modelos
type Mats = Record<string, THREE.Material>;
const Donkey: React.FC<{ s: DState; f: Face; M: Mats; t: number; camYaw: number }> = ({ s, f, M, t, camYaw }) => {
  const cr = s.crouch, tuck = s.tuck;
  const bodyY = lerp(0.62, 0.34, cr) + 0.06 * tuck;
  const roll = 0.22 * s.shake * Math.sin(t * 42);
  // cabeça olha para a câmera (limitada)
  let hr = camYaw - s.rot + s.look;
  while (hr > Math.PI) hr -= 2 * Math.PI; while (hr < -Math.PI) hr += 2 * Math.PI;
  hr = Math.max(Math.PI / 2 - 1.35, Math.min(Math.PI / 2 + 1.35, hr));
  const headShake = 0.35 * s.shake * Math.sin(t * 38 + 1);
  const legs: [number, number, number][] = [[0.27, 0.13, 0], [0.27, -0.13, Math.PI], [-0.27, 0.13, Math.PI], [-0.27, -0.13, 0]];
  const sm = Math.abs(f.smile), arc = 2.0;
  const vis = Math.max(0.08, 1 - f.lid * 0.85);
  const tearsOn = f.tears > 0.2;
  const earA = 0.18 + (1 - f.ear) * 1.2 + 0.25 * s.shake * Math.sin(t * 30);
  const tail = 0.5 + 0.25 * Math.sin(t * 2.3);
  return (
    <group position={[s.x, s.y, s.z]} rotation-y={s.rot}>
      <group position-y={bodyY} rotation-x={roll}>
        {/* corpo */}
        <mesh material={M.donkey} rotation-z={Math.PI / 2} castShadow receiveShadow scale={[1, 1, 0.92]}><capsuleGeometry args={[0.27, 0.48, 10, 20]} /></mesh>
        <mesh material={M.belly} position={[0, -0.12, 0]} rotation-z={Math.PI / 2} scale={[0.85, 0.86, 0.8]}><capsuleGeometry args={[0.27, 0.4, 8, 16]} /></mesh>
        {/* pernas */}
        {legs.map(([lx, lz, ph], k) => {
          const front = lx > 0;
          const sw = s.walkAmt * 0.55 * Math.sin(s.walk + ph);
          const fold = cr * (front ? -1.45 : 1.45) + tuck * (front ? -0.9 : 0.9);
          return (
            <group key={k} position={[lx, -0.12, lz]} rotation-z={sw + fold}>
              <mesh material={M.donkey} position-y={-0.2} castShadow><capsuleGeometry args={[0.066, 0.26, 6, 12]} /></mesh>
              <mesh material={M.hoof} position-y={-0.42} castShadow><cylinderGeometry args={[0.07, 0.078, 0.08, 14]} /></mesh>
            </group>
          );
        })}
        {/* rabo */}
        <group position={[-0.45, 0.12, 0]} rotation-z={-tail - 1.2}>
          <mesh material={M.donkey} position-y={-0.16}><capsuleGeometry args={[0.025, 0.28, 4, 8]} /></mesh>
          <mesh material={M.dark} position-y={-0.36} scale={[1, 1.6, 1]}><sphereGeometry args={[0.05, 10, 8]} /></mesh>
        </group>
        {/* pescoço */}
        <mesh material={M.donkey} position={[0.36, 0.15, 0]} rotation-z={-1.0} castShadow><capsuleGeometry args={[0.14, 0.2, 8, 14]} /></mesh>
        {[0, 1, 2, 3].map((k) => <mesh key={k} material={M.dark} position={[0.24 + k * 0.075, 0.27 + k * 0.06, 0]} scale={[0.8, 1, 0.5]}><sphereGeometry args={[0.055, 8, 6]} /></mesh>)}
        {/* cabeça */}
        <group position={[0.54, 0.4, 0]} rotation-y={hr + headShake} scale={1.12}>
          <group rotation-x={s.pitch}>
            <mesh material={M.donkey} scale={[1, 0.95, 0.95]} castShadow><sphereGeometry args={[0.21, 28, 20]} /></mesh>
            {/* focinho */}
            <mesh material={M.muzzle} position={[0, -0.095, 0.15]} scale={[1.05, 0.85, 1.05]}><sphereGeometry args={[0.135, 24, 16]} /></mesh>
            {[1, -1].map((sd) => <mesh key={sd} material={M.dark} position={[0.05 * sd, -0.055, 0.262]} scale={[1, 0.65, 0.5]}><sphereGeometry args={[0.018, 8, 6]} /></mesh>)}
            {/* cabresto dourado */}
            <mesh material={M.gold} position={[0, -0.07, 0.1]} rotation-x={Math.PI / 2 - 0.25} scale={[1.08, 1, 0.85]}><torusGeometry args={[0.135, 0.011, 8, 32]} /></mesh>
            {/* boca */}
            <group position={[0, -0.155 + (f.smile > 0 ? 0.012 : -0.008) * sm, 0.232]} rotation-x={-0.5}>
              {f.open > 0.12 ? (
                <mesh material={M.mouth} scale={[1 + sm * 0.3 - f.open * 0.15, 0.55 + f.open * 1.1, 0.45]}><sphereGeometry args={[0.055, 16, 12]} /></mesh>
              ) : (
                <mesh material={M.dark} rotation-z={f.smile >= 0 ? -Math.PI / 2 - arc / 2 : Math.PI / 2 - arc / 2} scale={[1, Math.max(0.25, sm), 1]}><torusGeometry args={[0.048, 0.01, 8, 24, arc]} /></mesh>
              )}
            </group>
            {/* olhos */}
            {[1, -1].map((sd) => {
              const h = f.eye * vis;
              return (
                <group key={sd}>
                  <group position={[0.085 * sd, 0.045, 0.168]} rotation-y={0.38 * sd}>
                    <mesh material={M.white} scale={[0.85, 1.12 * h, 0.5]}><sphereGeometry args={[0.052, 20, 14]} /></mesh>
                    {vis > 0.15 && <mesh material={M.pupil} position={[0, f.look * 0.012 * vis - 0.004, 0.022]} scale={[1, Math.min(1, 1.15 * h), 0.6]}><sphereGeometry args={[0.031, 14, 10]} /></mesh>}
                    {vis > 0.3 && <mesh material={M.shine} position={[0.01, 0.014 + f.look * 0.01, 0.04]}><sphereGeometry args={[0.009, 8, 6]} /></mesh>}
                  </group>
                  {/* sobrancelha */}
                  <group position={[0.088 * sd, 0.118 + f.browUp, 0.178]} rotation-y={0.38 * sd} rotation-z={f.brow * 0.5 * sd}>
                    <mesh material={M.dark}><capsuleGeometry args={[0.011, 0.06, 4, 8]} /></mesh>
                  </group>
                  {/* orelhas */}
                  <group position={[0.1 * sd, 0.15, -0.04]} rotation-z={-sd * earA} rotation-x={-0.15}>
                    <mesh material={M.donkey} position-y={0.16} scale={[1, 1, 0.55]} castShadow><coneGeometry args={[0.06, 0.34, 14]} /></mesh>
                    <mesh material={M.earIn} position={[0, 0.14, 0.022]} scale={[0.55, 0.85, 0.2]}><coneGeometry args={[0.06, 0.3, 12]} /></mesh>
                    <mesh material={M.dark} position-y={0.3} scale={[0.6, 0.6, 0.35]}><coneGeometry args={[0.05, 0.08, 10]} /></mesh>
                  </group>
                  {/* lágrimas */}
                  {tearsOn && [0, 0.5].map((o) => {
                    const k = ((t * 0.9 + o + (sd > 0 ? 0.25 : 0)) % 1);
                    return <mesh key={o} material={M.tear} position={[0.1 * sd + 0.012 * sd * k, 0.0 - k * 0.17, 0.19 - k * 0.02]} scale={[0.7, 1.2, 0.7].map((v) => v * f.tears) as any}><sphereGeometry args={[0.016, 10, 8]} /></mesh>;
                  })}
                </group>
              );
            })}
            {/* topete */}
            {[0, 1, 2].map((k) => <mesh key={k} material={M.dark} position={[(k - 1) * 0.035, 0.2, 0.02 - k * 0.015]} rotation-z={(k - 1) * 0.4} scale={[0.6, 1.3, 0.6]}><sphereGeometry args={[0.04, 8, 6]} /></mesh>)}
          </group>
        </group>
      </group>
    </group>
  );
};

const PersonM: React.FC<{ p: Person; t: number; M: Mats; i: number }> = ({ p, t, M, i }) => {
  const arm = armAt(t, i);
  // dono chega andando, olha para baixo, balança a cabeça
  let x = p.x, phi = arm.phi, lean = 0.12 + 0.18 * Math.sin(arm.phi * 1.3);
  let walk = 0, headNo = 0, armsUp = 0, hasShovel = true;
  if (p.owner && t < T_DECIDE + 0.3 && t > T_STORY) {
    const k = clamp01((t - T_OWNER) / 1.0);
    x = lerp(3.2, p.x, ease(k)); walk = k < 1 ? (t - T_OWNER) * 10 : 0;
    phi = 0.25; lean = 0.35 * er(t, T_OWNER + 0.9, T_OWNER + 1.4);
    headNo = er(t, ws(39), ws(39) + 0.2) * (1 - er(t, ws(47), ws(47) + 0.3)) * Math.sin(t * 9) * 0.35;
    hasShovel = t > T_DECIDE;
  }
  // espiando / susto
  if (t > T_DEAD && t < T_ALIVE + 0.2) { lean = 0.45; phi = 0.3; }
  if ((t > T_ALIVE && t < 26.6) || (t > ws(105) && t < T_ROAD)) { armsUp = er(t, t > 30 ? ws(105) : T_ALIVE, (t > 30 ? ws(105) : T_ALIVE) + 0.3); lean = -0.2 * armsUp; }
  const cloth = [M.cloth0, M.cloth1, M.cloth2][p.tone];
  const legSw = walk ? 0.5 * Math.sin(walk) : 0;
  const armRot = armsUp > 0 ? lerp(-phi, -2.9, armsUp) : -phi;
  return (
    <group position={[x, 0, p.z]} rotation-y={p.rot}>
      {[1, -1].map((sd) => (
        <group key={sd} position={[0.1 * sd, 0.85, 0]} rotation-x={legSw * sd}>
          <mesh material={M.pants} position-y={-0.42} castShadow><capsuleGeometry args={[0.075, 0.68, 6, 10]} /></mesh>
          <mesh material={M.hoof} position={[0, -0.82, 0.05]} scale={[1, 0.6, 1.6]}><sphereGeometry args={[0.07, 10, 8]} /></mesh>
        </group>
      ))}
      <group position-y={0.85} rotation-x={lean}>
        <mesh material={cloth} position-y={0.36} castShadow><capsuleGeometry args={[0.18, 0.4, 8, 14]} /></mesh>
        <group position-y={0.78} rotation-y={headNo}>
          <mesh material={M.skin} castShadow><sphereGeometry args={[0.14, 18, 14]} /></mesh>
          <mesh material={M.hat} position-y={0.09}><cylinderGeometry args={[0.26, 0.26, 0.025, 24]} /></mesh>
          <mesh material={M.hat} position-y={0.16}><cylinderGeometry args={[0.12, 0.14, 0.13, 18]} /></mesh>
        </group>
        {/* braços + pá */}
        <group position-y={0.55} rotation-x={armRot}>
          {[1, -1].map((sd) => <mesh key={sd} material={cloth} position={[0.21 * sd, -0.24, 0.02]} rotation-z={-0.12 * sd} castShadow><capsuleGeometry args={[0.055, 0.42, 6, 10]} /></mesh>)}
          {hasShovel && armsUp < 0.5 && (
            <group position={[0, -0.5, 0.05]}>
              <mesh material={M.wood} position-y={-0.35}><cylinderGeometry args={[0.022, 0.022, 1.0, 8]} /></mesh>
              <mesh material={M.metal} position={[0, -0.92, 0.02]} rotation-x={0.25} castShadow><boxGeometry args={[0.24, 0.3, 0.02]} /></mesh>
              {arm.scoop && <mesh material={M.dirt} position={[0, -0.9, 0.07]} scale={[1.2, 0.7, 1]}><dodecahedronGeometry args={[0.08, 0]} /></mesh>}
            </group>
          )}
        </group>
      </group>
      {p.owner && t > T_STORY && t < T_DECIDE + 0.3 && (
        <group position={[0.25, 0.95, 0.25]}>
          <mesh material={M.lamp}><boxGeometry args={[0.12, 0.17, 0.12]} /></mesh>
          <pointLight intensity={2.2} distance={4.5} decay={1.4} color="#ffb24a" />
        </group>
      )}
    </group>
  );
};

// ------------------------------------------------------------------ mundo
const World: React.FC<{ t: number }> = ({ t }) => {
  const { camera, scene, gl } = useThree();
  const R = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.background = new THREE.Color(BG);
    scene.fog = new THREE.Fog(BG, 14, 48);
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
    gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
    const std = (o: any) => new THREE.MeshStandardMaterial(o);
    const brick = brickTex(); brick.repeat.set(2, 3.2);
    const brickS = brickTex(); brickS.repeat.set(1.2, 3.2);
    const soil = soilTex(); soil.repeat.set(4, 1.2);
    const grass = grassTex(); grass.repeat.set(14, 10);
    const dirt = dirtTex(); dirt.repeat.set(2, 2);
    const rimT = stoneTex(4, "#5d5850"); rimT.repeat.set(3, 0.6);
    const rockT = stoneTex(9, "#7a6c5c"); rockT.repeat.set(2, 2);
    const cob = cobbleTex(); cob.repeat.set(1.5, 18);
    const glow = glowTex();
    const sprite = (color: string, op: number) => new THREE.SpriteMaterial({ map: glow, color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const M: Mats = {
      donkey: std({ color: "#6f7179", roughness: 0.7, metalness: 0.02, envMapIntensity: 0.45 }),
      belly: std({ color: "#b5afa6", roughness: 0.75 }),
      muzzle: std({ color: "#cfc4b3", roughness: 0.6 }),
      dark: std({ color: "#2a2426", roughness: 0.7 }),
      earIn: std({ color: "#c9a3a0", roughness: 0.7 }),
      hoof: std({ color: "#1c1818", roughness: 0.6 }),
      white: std({ color: "#fbf6ea", roughness: 0.3, emissive: "#3a3328", emissiveIntensity: 0.45 }),
      pupil: std({ color: "#120b06", roughness: 0.3 }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      mouth: std({ color: "#3a1010", roughness: 0.6 }),
      tear: new THREE.MeshPhysicalMaterial({ color: "#bfe4ff", roughness: 0.05, emissive: "#6fb8ff", emissiveIntensity: 0.6 }),
      gold: new THREE.MeshPhysicalMaterial({ color: "#f2bb56", metalness: 0.85, roughness: 0.25, clearcoat: 1, emissive: "#ff8a1a", emissiveIntensity: 0.25 }),
      brick: std({ map: brick, bumpMap: brick, bumpScale: 2, roughness: 0.9, color: "#c7a48c" }),
      brickS: std({ map: brickS, bumpMap: brickS, bumpScale: 2, roughness: 0.9, color: "#a88a76" }),
      soil: std({ map: soil, roughness: 1, color: "#a08a76", side: THREE.DoubleSide }),
      grass: std({ map: grass, roughness: 1, color: "#8a9a78", side: THREE.DoubleSide }),
      dirt: std({ map: dirt, bumpMap: dirt, bumpScale: 2, roughness: 1, color: "#b39478" }),
      rim: std({ map: rimT, bumpMap: rimT, bumpScale: 3, roughness: 0.9, color: "#bdb5a8" }),
      wood: std({ color: "#6b4a2e", roughness: 0.8 }),
      metal: std({ color: "#8b8f96", roughness: 0.4, metalness: 0.7 }),
      cloth0: std({ color: "#3e4a5c", roughness: 0.85 }),
      cloth1: std({ color: "#5a4433", roughness: 0.85 }),
      cloth2: std({ color: "#46503e", roughness: 0.85 }),
      pants: std({ color: "#2a2b30", roughness: 0.9 }),
      skin: std({ color: "#a87a5e", roughness: 0.7 }),
      hat: std({ color: "#8a7350", roughness: 0.9 }),
      lamp: std({ color: "#ffcf7a", emissive: "#ffae3a", emissiveIntensity: 3 }),
      post: std({ color: "#3a2a1d", roughness: 0.9 }),
      mount: std({ color: "#0c1220", roughness: 1 }),
      rock: std({ map: rockT, bumpMap: rockT, bumpScale: 4, roughness: 0.95, color: "#b09c86" }),
      road: std({ map: cob, bumpMap: cob, bumpScale: 3, roughness: 0.9, color: "#c9ab8a" }),
      roadSide: std({ color: "#3d3020", roughness: 1 }),
      cypress: std({ color: "#1e2c1b", roughness: 0.95 }),
      step: std({ map: rockT, bumpMap: rockT, bumpScale: 3, roughness: 0.85, color: "#c8b49a" }),
      edge: new THREE.MeshBasicMaterial({ color: "#ffc865", fog: false }),
      skyN: new THREE.MeshBasicMaterial({ map: skyTex([[0, "#020409"], [0.55, "#0a1428"], [0.72, "#16223e"], [1, "#16223e"]], 260), fog: false }),
      skyD: new THREE.MeshBasicMaterial({ map: skyTex([[0, "#0b1430"], [0.45, "#3a3a6a"], [0.62, "#c06a3a"], [0.72, "#ffb45a"], [1, "#ffb45a"]], 30), fog: false, transparent: true, opacity: 0 }),
      skyS: new THREE.MeshBasicMaterial({ map: skyTex([[0, "#1c1030"], [0.4, "#6a2c3a"], [0.62, "#e0703a"], [0.74, "#ffc46a"], [1, "#ffc46a"]], 0), fog: false }),
    };
    const crate = std({ color: "#5a3e28", roughness: 0.85 });
    const BM = LABELS.map((l, i) => { const lt = labelTex(l, i); const face = std({ map: lt, roughness: 0.8 }); return [crate, crate, crate, crate, face, crate]; });
    const S = {
      moon: sprite("#cfe0ff", 0.55), moonCore: new THREE.MeshBasicMaterial({ color: "#f4f1e4", fog: false }),
      lamp: sprite("#ffb24a", 0.75), puff: sprite("#a68566", 0.5), sun: sprite("#ffcf7a", 0.9), sunBig: sprite("#ff8a3a", 0.5), dust: sprite("#c9a27a", 0.35),
    };
    // geometrias do terreno (corte)
    const topShape = new THREE.Shape();
    topShape.moveTo(-30, 0); topShape.lineTo(-SW, 0); topShape.lineTo(-SW, SZ); topShape.lineTo(SW, SZ); topShape.lineTo(SW, 0); topShape.lineTo(30, 0); topShape.lineTo(30, 40); topShape.lineTo(-30, 40); topShape.closePath();
    const top = new THREE.ShapeGeometry(topShape); top.rotateX(-Math.PI / 2);
    const fr = new THREE.Shape();
    fr.moveTo(-30, 0); fr.lineTo(-SW, 0); fr.lineTo(-SW, -SD); fr.lineTo(SW, -SD); fr.lineTo(SW, 0); fr.lineTo(30, 0); fr.lineTo(30, -9); fr.lineTo(-30, -9); fr.closePath();
    const front = new THREE.ShapeGeometry(fr);
    const uvScale = (g: THREE.BufferGeometry, sx: number, sy: number) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); };
    uvScale(top, 0.05, 0.05); uvScale(front, 0.08, 0.2);
    const rockG = (() => { const g = new THREE.IcosahedronGeometry(1.15, 4); const p = g.attributes.position; const v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.12 * Math.sin(v.x * 3.1 + v.y * 2.3) + 0.08 * Math.sin(v.z * 4.7 - v.y * 3.3); v.multiplyScalar(n); v.y *= 0.95; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; })();
    const clumpG = new THREE.DodecahedronGeometry(1, 0);
    return { M, S, BM, top, front, rockG, clumpG };
  }, [gl, scene]);
  const { M, S, BM } = R;

  const cam = makeCam(t);
  camera.position.copy(cam.position); camera.quaternion.copy(cam.quaternion);
  (camera as THREE.PerspectiveCamera).fov = FOV; (camera as THREE.PerspectiveCamera).updateProjectionMatrix();

  const road = t >= T_ROAD && t < T_CH2;
  const dawn = er(t, T_Q - 0.5, T_Q + 2.5);
  const nightBg = new THREE.Color("#060a14").lerp(new THREE.Color("#2a2034"), dawn);
  scene.background = road ? new THREE.Color("#2a1410") : nightBg;
  (scene.fog as THREE.Fog).color.copy(road ? new THREE.Color("#5a2a18") : nightBg);
  (scene.fog as THREE.Fog).near = road ? 12 : 14; (scene.fog as THREE.Fog).far = road ? 75 : 48;
  (M.skyD as THREE.MeshBasicMaterial).opacity = dawn;

  const d = donkeyAt(t);
  const f = faceAt(t);
  const fill = fillAt(t);
  const camYaw = Math.atan2(cam.position.x - d.x, cam.position.z - d.z);
  const clumps = road ? [] : clumpsAt(t);
  const showWellDonkey = !road;
  const moonL = 1 - dawn;
  const lampsOn = 1 - dawn * 0.7;
  const shakeDust = d.shake > 0.05 ? Array.from({ length: 8 }, (_, k) => {
    const a = (k / 8) * Math.PI * 2 + t * 3; const r = 0.45 + 0.25 * ((t * 2 + k * 0.13) % 1);
    return <sprite key={k} material={S.dust} position={[d.x + Math.cos(a) * r, d.y + 0.55 + Math.sin(a * 1.7) * 0.25, d.z + Math.sin(a) * 0.3]} scale={[0.35 * d.shake, 0.35 * d.shake, 1]} />;
  }) : null;

  // blocos e colunas do capítulo 2
  const ch2 = t >= T_CH2;
  const blocks = ch2 ? LABELS.map((_, i) => {
    const b = blockAt(i, t, d);
    if (!b.vis) return null;
    return <mesh key={i} material={BM[i] as any} position={b.p} rotation={b.r} castShadow receiveShadow><boxGeometry args={[BW, BH, BDEP]} /></mesh>;
  }) : null;
  const lc = ch2 ? lcol(t) : 0, rc = ch2 ? rcol(t) : 0;

  return (
    <>
      {/* luzes */}
      <hemisphereLight args={[road ? "#ffb07a" : "#5a6c9a", road ? "#3a2014" : "#1a140e", road ? 0.7 : lerp(0.55, 0.9, dawn)]} />
      <directionalLight position={road ? [X_ROAD - 4, 6, -30] : [-4, 9, 6]} intensity={road ? 2.2 : lerp(0.9, 1.6, dawn)} color={road ? "#ffb35a" : new THREE.Color("#9fb6e8").lerp(new THREE.Color("#ffc58a"), dawn)} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-bias={-0.0005} target-position={road ? [X_ROAD, 0, -6] : [0, -1, -0.6]} />
      {!road && <pointLight position={[0.3, fill + 1.7, 0.9]} intensity={1.15} distance={4.2} decay={1.3} color="#ffcf8a" />}
      {!road && <pointLight position={[-1.2, fill + 0.8, 1.6]} intensity={0.8} distance={3.5} decay={1.5} color="#8fb0ff" />}
      {road && <pointLight position={[X_ROAD + 1.4, 2.2, -4.0]} intensity={1.2} distance={6} decay={1.4} color="#ffd29a" />}

      {/* ---------- poço ---------- */}
      <mesh position={[0, -40, -38]} material={M.skyN} scale={[140, 100, 1]}><planeGeometry args={[1, 1]} /></mesh>
      <mesh position={[0, 8, -38]} material={M.skyN} scale={[140, 70, 1]}><planeGeometry args={[1, 1]} /></mesh>
      <mesh position={[0, 8, -37.9]} material={M.skyD} scale={[140, 70, 1]}><planeGeometry args={[1, 1]} /></mesh>
      <mesh position={[-7, 11, -36]} material={S.moonCore as any} scale={[1.5, 1.5, 1]}><circleGeometry args={[1, 32]} /></mesh>
      <sprite material={S.moon} position={[-7, 11, -35.8]} scale={[10 * moonL, 10 * moonL, 1]} />
      <sprite material={S.sun} position={[4, -1.5, -36]} scale={[22 * dawn, 9 * dawn, 1]} />
      {[[-14, -24, 7, 8], [-3, -26, 9, 7], [9, -24, 8, 9], [20, -27, 10, 7], [-22, -27, 9, 6]].map(([x, z, h, r], k) => (
        <mesh key={k} material={M.mount} position={[x, h / 2 - 0.2, z]} scale={[r, h, r * 0.6]}><coneGeometry args={[1, 1, 7]} /></mesh>
      ))}
      <mesh geometry={R.top} material={M.grass} receiveShadow />
      <mesh geometry={R.front} material={M.soil} />
      {/* paredes do poço */}
      <mesh position={[0, -SD / 2, -SZ]} material={M.brick} receiveShadow><planeGeometry args={[SW * 2, SD]} /></mesh>
      {[1, -1].map((sd) => <mesh key={sd} position={[sd * SW, -SD / 2, -SZ / 2]} rotation-y={-sd * Math.PI / 2} material={M.brickS} receiveShadow><planeGeometry args={[SZ, SD]} /></mesh>)}
      {[1, -1].map((sd) => <mesh key={sd} position={[sd * (SW + 0.09), -SD / 2, 0.005]} material={M.brickS}><planeGeometry args={[0.18, SD]} /></mesh>)}
      <mesh position={[0, -SD - 0.01, -SZ / 2]} rotation-x={-Math.PI / 2} material={M.dirt} receiveShadow><planeGeometry args={[SW * 2, SZ]} /></mesh>
      {/* terra que enche */}
      {fill > -SD + 0.01 && (
        <group>
          <mesh position={[0, (fill - SD) / 2, -SZ / 2]} material={M.dirt} receiveShadow castShadow><boxGeometry args={[SW * 2 - 0.01, fill + SD, SZ - 0.01]} /></mesh>
          {[0, 1, 2, 3, 4, 5].map((k) => <mesh key={k} material={M.dirt} position={[-1 + k * 0.4 + (hash(k, 1) - 0.5) * 0.2, fill + 0.02, -0.25 - hash(k, 2) * 0.9]} scale={[0.25, 0.08, 0.2]} receiveShadow><sphereGeometry args={[1, 10, 6]} /></mesh>)}
        </group>
      )}
      {/* colunas de terra do capítulo 2 */}
      {ch2 && lc > 0.01 && <mesh position={[XL, FILL2 + lc / 2, DZ]} material={M.dirt} castShadow receiveShadow><boxGeometry args={[BW + 0.04, lc, BDEP + 0.04]} /></mesh>}
      {ch2 && rc > 0.01 && <mesh position={[XR, FILL2 + BH + rc / 2, DZ]} material={M.dirt} castShadow receiveShadow><boxGeometry args={[BW + 0.04, rc, BDEP + 0.04]} /></mesh>}
      {/* borda de pedra (só atrás) */}
      <mesh position={[0, 0.22, -SZ - 0.14]} material={M.rim} castShadow receiveShadow><boxGeometry args={[SW * 2 + 0.6, 0.45, 0.28]} /></mesh>
      {[1, -1].map((sd) => <mesh key={sd} position={[sd * (SW + 0.15), 0.3, -SZ + 0.05]} material={M.rim} castShadow><boxGeometry args={[0.3, 0.6, 0.5]} /></mesh>)}
      {/* postes com lampião */}
      {[[-3.0, -1.6], [3.1, -1.7]].map(([x, z], k) => (
        <group key={k} position={[x, 0, z]}>
          <mesh material={M.post} position-y={1.1} castShadow><cylinderGeometry args={[0.05, 0.06, 2.2, 8]} /></mesh>
          <mesh material={M.lamp} position-y={2.25}><boxGeometry args={[0.18, 0.24, 0.18]} /></mesh>
          <sprite material={S.lamp} position-y={2.25} scale={[1.6 * lampsOn, 1.6 * lampsOn, 1]} />
          <pointLight position-y={2.2} intensity={2.0 * lampsOn} distance={6} decay={1.3} color="#ffb24a" />
        </group>
      ))}
      {PEOPLE.map((p, i) => (peopleVisible(t, i) && !road ? <PersonM key={i} p={p} t={t} M={M} i={i} /> : null))}
      {clumps.map((c) => c.land < 0
        ? <mesh key={c.key} geometry={R.clumpG} material={M.dirt} position={c.p} scale={[c.size, c.size * 0.8, c.size]} rotation={[t * 5, t * 3, 0]} castShadow />
        : <sprite key={c.key} material={S.puff} position={[c.p.x, c.p.y + 0.08, c.p.z]} scale={[0.2 + c.land * 1.2, 0.2 + c.land * 0.8, 1]} />)}
      {blocks}
      {showWellDonkey && <Donkey s={d} f={f} M={M} t={t} camYaw={camYaw} />}
      {shakeDust}

      {/* ---------- estrada ao pôr do sol ---------- */}
      {road && (
        <group>
          <mesh position={[X_ROAD, 15, -72]} material={M.skyS} scale={[220, 90, 1]}><planeGeometry args={[1, 1]} /></mesh>
          <sprite material={S.sunBig} position={[X_ROAD + 2, 3.5, -70]} scale={[40, 26, 1]} />
          <sprite material={S.sun} position={[X_ROAD + 2, 3.2, -69.5]} scale={[12, 12, 1]} />
          <mesh position={[X_ROAD, -0.01, -20]} rotation-x={-Math.PI / 2} material={M.roadSide} receiveShadow><planeGeometry args={[80, 120]} /></mesh>
          <mesh position={[X_ROAD, 0, -20]} rotation-x={-Math.PI / 2} material={M.road} receiveShadow><planeGeometry args={[2.2, 60]} /></mesh>
          {Array.from({ length: 22 }, (_, k) => {
            const sd = k % 2 ? 1 : -1, z = 2 - Math.floor(k / 2) * 4.2 - (sd > 0 ? 1.4 : 0);
            const h = 3.2 + hash(k, 3) * 1.4;
            return <mesh key={k} material={M.cypress} position={[X_ROAD + sd * (2.4 + hash(k, 4) * 0.8), h / 2, z]} scale={[0.55, h, 0.55]} castShadow><sphereGeometry args={[1, 12, 10]} /></mesh>;
          })}
          {[[-30, -55, 14, 9], [-8, -60, 18, 7], [18, -58, 16, 8], [36, -52, 12, 9]].map(([x, z, r, h], k) => (
            <mesh key={k} material={M.mount} position={[X_ROAD + x, 0, z]} scale={[r, h, r * 0.5]}><sphereGeometry args={[1, 16, 10]} /></mesh>
          ))}
          <mesh geometry={R.rockG} material={M.rock} position={[X_ROAD, 1.0, -8.0]} castShadow receiveShadow />
          {/* degraus que nascem da pedra */}
          {[0, 1, 2, 3, 4].map((i) => {
            const k = er(t, T_VIRA + i * 0.1, T_VIRA + i * 0.1 + 0.35);
            if (k <= 0) return null;
            const h = 0.36 * (i + 1), z = -5.6 - 0.42 * i - 0.21;
            return (
              <group key={i} position={[X_ROAD, h * k - h / 2 - 0.001, z]}>
                <mesh material={M.step} castShadow receiveShadow><boxGeometry args={[1.3, h, 0.44]} /></mesh>
                <mesh material={M.edge} position={[0, h / 2 + 0.005, 0.21]}><boxGeometry args={[1.3, 0.018, 0.02]} /></mesh>
              </group>
            );
          })}
          <sprite material={S.lamp} position={[X_ROAD, 2.3, -8]} scale={[4 * er(t, T_VIRA + 0.3, T_VIRA + 0.9), 4 * er(t, T_VIRA + 0.3, T_VIRA + 0.9), 1]} />
          <Donkey s={d} f={f} M={M} t={t} camYaw={d.rot + Math.PI / 2} />
        </group>
      )}
    </>
  );
};

// ------------------------------------------------------------------ legenda
const GROUPS: [number, number][] = [[0, 6], [7, 15], [16, 22], [23, 30], [31, 33], [34, 41], [42, 47], [48, 53], [54, 58], [59, 64], [65, 69], [70, 72], [73, 81], [82, 83], [84, 91], [92, 98], [99, 101], [102, 106], [107, 111], [112, 115], [116, 120], [121, 125], [126, 128], [129, 134], [135, 138], [139, 147], [148, 151], [152, 159], [160, 168], [169, 177], [178, 185], [186, 189]];
const SHOW: Record<number, string> = { 113: "Aurélio", 136: "“você", 138: "consegue”.", 139: "As", 181: "jogam", 182: "", 183: "terra", 189: "fica?" };
const GOLD_IDX = new Set([92, 96, 121, 122, 123, 124, 125, 126, 127, 128, 152, 157, 159, 172, 187]);
const KEY_W = /^(poço|terra|enterrar|gritou|quieto|morto|ninguém|acreditou|demissão|traição|dívida|chorando|fica)$/i;
const Legenda: React.FC<{ t: number }> = ({ t }) => {
  let gi = -1;
  GROUPS.forEach(([s], i) => { if (t >= ws(s) - 0.12) gi = i; });
  if (gi < 0 || t > CARD_T) return null;
  const [s, e] = GROUPS[gi];
  const words = Array.from({ length: e - s + 1 }, (_, k) => ({ i: s + k, txt: SHOW[s + k] ?? W[s + k].w })).filter((w) => w.txt);
  const lines: (typeof words)[] = [[]];
  let len = 0;
  for (const w of words) {
    if (len + w.txt.length > 26 && lines[lines.length - 1].length) { lines.push([]); len = 0; }
    lines[lines.length - 1].push(w); len += w.txt.length + 1;
  }
  const gin = er(t, ws(s) - 0.12, ws(s) + 0.1);
  return (
    <div style={{ position: "absolute", top: 330, left: 120, width: 840, textAlign: "center", opacity: gin }}>
      {lines.map((ln, li) => (
        <div key={li} style={{ fontFamily: INTER, fontSize: 52, lineHeight: 1.24, color: WHITE, textShadow: "0 3px 14px rgba(0,0,0,0.85)" }}>
          {ln.map((w) => {
            const on = er(t, W[w.i].s - 0.08, W[w.i].s + 0.06);
            const bare = w.txt.replace(/[.,!?“”]/g, "");
            const g = GOLD_IDX.has(w.i), k = KEY_W.test(bare);
            return <span key={w.i} style={{ display: "inline-block", marginRight: 13, opacity: 0.14 + 0.86 * on, transform: `translateY(${(1 - on) * 10}px)`, fontWeight: g || k ? 800 : 600, color: g ? GOLD : WHITE }}>{w.txt}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

const Botoes: React.FC<{ t: number }> = ({ t }) => {
  const a = er(t, ws(187) - 0.15, ws(187) + 0.2), b = er(t, ws(189) - 0.15, ws(189) + 0.2);
  if (a <= 0 || t > CARD_T) return null;
  const pulse = er(t, ws(189) + 0.5, ws(189) + 0.8) * (0.5 + 0.5 * Math.sin((t - ws(189)) * 7));
  const pill = (k: number, gold: boolean): React.CSSProperties => ({
    opacity: k, transform: `scale(${0.7 + 0.3 * k + (gold ? 0.05 * pulse : 0)})`, width: 300, height: 120, borderRadius: 60,
    display: "flex", alignItems: "center", justifyContent: "center", gap: 14, fontFamily: BARLOW, fontWeight: 700, fontSize: 64, letterSpacing: 2,
    background: gold ? `linear-gradient(180deg, #ffd27a, ${GOLD})` : "rgba(10,12,18,.72)", color: gold ? "#1a1206" : WHITE,
    border: gold ? "none" : "3px solid rgba(244,241,234,.75)", boxShadow: gold ? `0 0 ${30 + 40 * pulse}px rgba(232,176,75,.7)` : "0 6px 20px rgba(0,0,0,.5)",
  });
  return (
    <div style={{ position: "absolute", top: 1300, left: 120, width: 840, display: "flex", justifyContent: "center", gap: 60 }}>
      <div style={pill(a, true)}><span>SUBO</span><span style={{ fontSize: 56 }}>↑</span></div>
      <div style={pill(b, false)}><span>FICO</span><span style={{ fontSize: 56 }}>↓</span></div>
    </div>
  );
};

const useFonts = () => {
  const [h] = useState(() => delayRender("fontes"));
  useEffect(() => {
    const fs = [
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-600-normal.woff2`)})`, { weight: "600" }),
      new FontFace(INTER, `url(${staticFile(`${D}/inter-latin-800-normal.woff2`)})`, { weight: "800" }),
      new FontFace(BARLOW, `url(${staticFile(`${D}/barlow-condensed-latin-700-normal.woff2`)})`, { weight: "700" }),
    ];
    Promise.all(fs.map((f) => f.load())).then((l) => { l.forEach((f) => document.fonts.add(f)); return document.fonts.ready; }).then(() => continueRender(h)).catch(() => continueRender(h));
  }, [h]);
};

export const BurroPoco: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const fadeIn = 1 - er(t, 0, 0.5);
  return (
    <AbsoluteFill style={{ background: BG }}>
      <Audio src={staticFile(`${D}/audio.wav`)} />
      <ThreeCanvas width={width} height={height} camera={{ fov: FOV, position: [0, 1, 8] }} shadows gl={{ antialias: true, preserveDrawingBuffer: true }}>
        <World t={t} />
      </ThreeCanvas>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 55%, rgba(0,0,0,0) 40%, rgba(0,0,0,.62) 100%)" }} />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(5,7,12,.78) 0%, rgba(5,7,12,.35) 22%, rgba(5,7,12,0) 30%)" }} />
      <Legenda t={t} />
      <Botoes t={t} />
      <Img src={staticFile(`${D}/aguia_branca.png`)} style={{ position: "absolute", left: 500, top: 236, width: 80, opacity: 0.75, filter: "drop-shadow(0 2px 6px rgba(0,0,0,.6))" }} />
      <AbsoluteFill style={{ background: "#000", opacity: Math.max(fadeIn, dip(t)) }} />
      <Sequence from={Math.round(CARD_T * FPS)}><CartaoFoco fundo={BG} /></Sequence>
    </AbsoluteFill>
  );
};
