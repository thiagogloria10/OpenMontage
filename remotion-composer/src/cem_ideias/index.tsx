import React from "react";
import { Composition, registerRoot } from "remotion";
import { CemIdeias, TOTAL, FPS } from "./CemIdeias";
const Root: React.FC = () => (
  <Composition id="CemIdeias" component={CemIdeias} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
