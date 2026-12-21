import React from "react";
import { Composition, registerRoot } from "remotion";
import { PrazoParkinson, FPS, TOTAL } from "./PrazoParkinson";

const Root: React.FC = () => (
  <Composition id="PrazoParkinson" component={PrazoParkinson} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
