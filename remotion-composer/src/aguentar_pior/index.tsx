import React from "react";
import { Composition, registerRoot } from "remotion";
import { AguentarPior, FPS, TOTAL } from "./AguentarPior";

const Root: React.FC = () => (
  <Composition id="AguentarPior" component={AguentarPior} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
