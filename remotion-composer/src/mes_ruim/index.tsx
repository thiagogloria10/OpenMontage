import React from "react";
import { Composition, registerRoot } from "remotion";
import { MesRuim, FPS, TOTAL } from "./MesRuim";

const Root: React.FC = () => (
  <Composition id="MesRuim" component={MesRuim} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
