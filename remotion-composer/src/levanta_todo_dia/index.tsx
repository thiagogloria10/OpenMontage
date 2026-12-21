import React from "react";
import { Composition, registerRoot } from "remotion";
import { LevantaTodoDia, FPS, TOTAL } from "./LevantaTodoDia";

const Root: React.FC = () => (
  <Composition id="LevantaTodoDia" component={LevantaTodoDia} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
