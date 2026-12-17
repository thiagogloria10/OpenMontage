import React from "react";
import { Composition, registerRoot } from "remotion";
import { CincoLeis, TOTAL, FPS } from "./CincoLeis";
const Root: React.FC = () => (
  <Composition id="CincoLeis" component={CincoLeis} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
