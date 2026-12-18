import React from "react";
import { Composition, registerRoot } from "remotion";
import { Plateia, TOTAL, FPS } from "./Plateia";
const Root: React.FC = () => (
  <Composition id="Plateia" component={Plateia} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
