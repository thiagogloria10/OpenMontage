import React from "react";
import { Composition, registerRoot } from "remotion";
import { Rampa, TOTAL_RAMPA } from "./FaixaRasgada";

const Root: React.FC = () => (
  <Composition id="Rampa" component={Rampa} durationInFrames={Math.round(TOTAL_RAMPA * 30)} fps={30} width={1080} height={1920} />
);
registerRoot(Root);
