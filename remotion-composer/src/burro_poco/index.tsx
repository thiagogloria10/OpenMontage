import React from "react";
import { Composition, registerRoot } from "remotion";
import { BurroPoco, TOTAL, FPS } from "./BurroPoco";
const Root: React.FC = () => (
  <Composition id="BurroPoco" component={BurroPoco} durationInFrames={Math.round(TOTAL * FPS)} fps={FPS} width={1080} height={1920} />
);
registerRoot(Root);
