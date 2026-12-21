import React from "react";
import { Composition, registerRoot } from "remotion";
import { CincoMinutos, FPS, TOTAL } from "./CincoMinutos";

const Root: React.FC = () => (
  <Composition id="CincoMinutos" component={CincoMinutos} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
