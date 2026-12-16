import React from "react";
import { Composition, registerRoot } from "remotion";
import { ProximoPasso, FPS, TOTAL } from "./ProximoPasso";

const Root: React.FC = () => (
  <Composition id="ProximoPasso" component={ProximoPasso} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
