import React from "react";
import { Composition, registerRoot } from "remotion";
import { CARTAO_DUR } from "../cartao_foco/CartaoFoco";
import { FPS, Vistos, DUR1, DiaRuim, DUR2, Porta, DUR3, Montanha, DUR4, Pedra, DUR5 } from "./Pictos";
const d = (x: number) => Math.round((x + CARTAO_DUR) * FPS);
const Root: React.FC = () => (
  <>
    <Composition id="Vistos" component={Vistos} durationInFrames={d(DUR1)} fps={FPS} width={1080} height={1920} />
    <Composition id="DiaRuim" component={DiaRuim} durationInFrames={d(DUR2)} fps={FPS} width={1080} height={1920} />
    <Composition id="Porta" component={Porta} durationInFrames={d(DUR3)} fps={FPS} width={1080} height={1920} />
    <Composition id="Montanha" component={Montanha} durationInFrames={d(DUR4)} fps={FPS} width={1080} height={1920} />
    <Composition id="Pedra" component={Pedra} durationInFrames={d(DUR5)} fps={FPS} width={1080} height={1920} />
  </>
);
registerRoot(Root);
