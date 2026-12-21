import React from "react";
import { Composition, registerRoot } from "remotion";
import { BateriaVideo, TOTAL, FPS } from "./Bateria";
const Root: React.FC = () => (
  <Composition id="Bateria" component={BateriaVideo} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
